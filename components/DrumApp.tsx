'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { HandLandmarkerResult } from '@mediapipe/tasks-vision';
import { Tracker } from '@/lib/tracker';
import { HitDetector } from '@/lib/hitDetector';
import { SoundEngine } from '@/lib/soundEngine';
import { Visualizer } from '@/lib/visualizer';
import { DRUM_ZONES, getZone } from '@/lib/drumZones';

type Status = 'idle' | 'loading' | 'running' | 'error';

export default function DrumApp() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const trackerRef = useRef<Tracker | null>(null);
  const hitDetectorRef = useRef<HitDetector | null>(null);
  const soundEngineRef = useRef<SoundEngine | null>(null);
  const visualizerRef = useRef<Visualizer | null>(null);

  const rafRef = useRef<number>(0);
  const lastResultsRef = useRef<HandLandmarkerResult | null>(null);
  const isRunningRef = useRef(false);
  const hitTimesRef = useRef<number[]>([]);

  const [status, setStatus] = useState<Status>('idle');
  const [statusMsg, setStatusMsg] = useState('Ready');
  const [sensitivity, setSensitivity] = useState(5);
  const [hitCount, setHitCount] = useState(0);
  const [bpm, setBpm] = useState<number | null>(null);
  const [lastHit, setLastHit] = useState<string | null>(null);
  const [activeZoneId, setActiveZoneId] = useState<string | null>(null);

  const recordHit = useCallback((zoneId: string) => {
    setHitCount((c) => c + 1);
    setLastHit(zoneId.toUpperCase());
    setActiveZoneId(zoneId);
    setTimeout(() => setActiveZoneId(null), 220);

    const now = Date.now();
    hitTimesRef.current.push(now);
    // Keep only last 8 hits within 10 s
    hitTimesRef.current = hitTimesRef.current.filter((t) => now - t < 10_000).slice(-8);

    if (hitTimesRef.current.length >= 4) {
      const times = hitTimesRef.current;
      const intervals: number[] = [];
      for (let i = 1; i < times.length; i++) intervals.push(times[i] - times[i - 1]);
      const avg = intervals.reduce((a, b) => a + b) / intervals.length;
      const calculated = Math.round(60_000 / avg);
      setBpm(calculated > 20 && calculated < 600 ? calculated : null);
    }
  }, []);

  const loop = useCallback(() => {
    if (!isRunningRef.current) return;

    const video = videoRef.current;
    const tracker = trackerRef.current;
    const detector = hitDetectorRef.current;
    const viz = visualizerRef.current;

    if (video && tracker && detector && viz) {
      const result = tracker.detect(video, performance.now());
      if (result) {
        lastResultsRef.current = result;
        detector.update(result);
      }
      viz.draw(lastResultsRef.current, DRUM_ZONES);
    }

    rafRef.current = requestAnimationFrame(loop);
  }, []);

  const start = useCallback(async () => {
    setStatus('loading');
    setStatusMsg('Loading AI model…');

    try {
      // Sound engine
      const se = new SoundEngine();
      await se.init();
      soundEngineRef.current = se;

      // Tracker (MediaPipe)
      const tracker = new Tracker();
      await tracker.init();
      trackerRef.current = tracker;

      // Camera
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });

      const video = videoRef.current!;
      video.srcObject = stream;
      await new Promise<void>((res) => { video.onloadedmetadata = () => res(); });
      await video.play();

      // Hit detector wired to zones + sound
      const detector = new HitDetector();
      detector.setSensitivity(sensitivity);
      detector.onHit = ({ screenX, screenY, velocity }) => {
        const zone = getZone(screenX, screenY);
        if (!zone) return;
        se.play(zone.sound, velocity);
        visualizerRef.current?.flash(zone.id);
        recordHit(zone.id);
      };
      hitDetectorRef.current = detector;

      // Visualizer
      const canvas = canvasRef.current!;
      const viz = new Visualizer(canvas);
      viz.resize(video);
      visualizerRef.current = viz;

      // Resize handler
      const onResize = () => viz.resize(video);
      window.addEventListener('resize', onResize);

      isRunningRef.current = true;
      setStatus('running');
      setStatusMsg('Running — swing into a zone!');
      rafRef.current = requestAnimationFrame(loop);

      return () => window.removeEventListener('resize', onResize);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus('error');
      setStatusMsg(`Error: ${msg}`);
    }
  }, [sensitivity, loop, recordHit]);

  const stop = useCallback(() => {
    isRunningRef.current = false;
    cancelAnimationFrame(rafRef.current);

    const video = videoRef.current;
    if (video?.srcObject) {
      (video.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    }

    trackerRef.current?.destroy();
    trackerRef.current = null;
    soundEngineRef.current?.destroy();
    soundEngineRef.current = null;
    hitDetectorRef.current = null;
    lastResultsRef.current = null;

    // Clear canvas
    const canvas = canvasRef.current;
    if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);

    setStatus('idle');
    setStatusMsg('Stopped');
    setHitCount(0);
    setBpm(null);
    setLastHit(null);
    hitTimesRef.current = [];
  }, []);

  // Spacebar → kick
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !isRunningRef.current) return;
      e.preventDefault();
      soundEngineRef.current?.resume();
      soundEngineRef.current?.play('kick', 1);
      visualizerRef.current?.flash('kick');
      recordHit('kick');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [recordHit]);

  // Update sensitivity on slider change while running
  useEffect(() => {
    hitDetectorRef.current?.setSensitivity(sensitivity);
  }, [sensitivity]);

  // Cleanup on unmount
  useEffect(() => () => stop(), [stop]);

  const isRunning = status === 'running';
  const isLoading = status === 'loading';

  return (
    <div className="flex flex-col h-screen bg-[#05070a] text-slate-100 font-sans select-none overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-8 py-4 glass border-b border-white/5 z-50">
        <div className="flex items-center gap-6">
          <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent">
            DRUMMIN&apos; FREE
          </h1>

          <div className="flex items-center gap-4 bg-black/20 rounded-full px-4 py-1.5 border border-white/5">
            <button
              onClick={isRunning ? stop : start}
              disabled={isLoading}
              className={`flex items-center gap-2 px-6 py-1 rounded-full text-sm font-semibold transition-all-smooth ${isRunning
                ? 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/20'
                : 'bg-blue-500 text-white hover:bg-blue-600 shadow-lg shadow-blue-500/20'
                } disabled:opacity-50`}
            >
              {isLoading ? (
                <span className="flex items-center gap-2 animate-pulse">
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" />
                  LOADING
                </span>
              ) : isRunning ? 'STOP' : 'START SESSION'}
            </button>

            <div className="h-4 w-[1px] bg-white/10" />

            <div className="flex items-center gap-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Sens</span>
              <input
                type="range"
                min={1}
                max={10}
                value={sensitivity}
                onChange={(e) => setSensitivity(Number(e.target.value))}
                className="w-24 h-1 bg-slate-700/50 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
              <span className="text-xs font-mono text-blue-400 w-4">{sensitivity}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full ${isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-slate-700'}`} />
          <span className="text-xs font-medium text-slate-400 tracking-wide uppercase">
            {statusMsg}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 overflow-hidden p-6 gap-6 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-blue-900/10 via-transparent to-transparent">
        {/* Stage Container */}
        <div className="relative flex-1 rounded-3xl overflow-hidden glass shadow-2xl border border-white/10 flex items-center justify-center bg-black/40">
          <video
            ref={videoRef}
            className="w-full h-full object-cover opacity-80"
            style={{ transform: 'scaleX(-1)' }}
            playsInline
            muted
          />
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full z-20 pointer-events-none"
          />

          {!isRunning && !isLoading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/40 backdrop-blur-sm z-30 transition-all-smooth">
              <div className="p-8 rounded-full bg-blue-500/10 border border-blue-500/20 mb-6 group cursor-pointer hover:bg-blue-500/20 transition-all-smooth" onClick={start}>
                <svg className="w-12 h-12 text-blue-400 fill-current ml-1" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              <p className="text-slate-300 text-sm font-medium tracking-widest uppercase">
                READY TO DRUM? PRESS START
              </p>
              <p className="text-slate-500 text-[10px] mt-2 uppercase tracking-[0.2em]">
                USES WEBCAM + MEDIAPIPE AI
              </p>
            </div>
          )}

          {/* Subtle overlay gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none z-10" />
        </div>

        {/* Sidebar Dashboard */}
        <aside className="w-72 flex flex-col gap-6 no-scrollbar">
          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="glass p-5 rounded-2xl border border-white/5 flex flex-col gap-1">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Total Hits</span>
              <span className="text-3xl font-bold text-blue-400 tabular-nums">{hitCount}</span>
            </div>
            <div className="glass p-5 rounded-2xl border border-white/5 flex flex-col gap-1">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Tempo</span>
              <span className="text-3xl font-bold text-blue-400 tabular-nums">{bpm ?? '--'} <span className="text-xs font-normal text-slate-500">BPM</span></span>
            </div>
          </div>

          {/* Last Hit Indicator */}
          <div className="glass p-6 rounded-2xl border border-white/5">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-4">Live Activity</span>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-300">Target</span>
              <span className={`text-xl font-bold tracking-tighter transition-all-smooth ${lastHit ? 'text-blue-400 text-glow scale-110' : 'text-slate-600'}`}>
                {lastHit || 'SILENT'}
              </span>
            </div>
            <div className="mt-4 h-1 w-full bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-300 ease-out shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                style={{ width: activeZoneId ? '100%' : '0%' }}
              />
            </div>
          </div>

          {/* Kit Explorer */}
          <div className="glass p-6 rounded-2xl border border-white/5 flex-1 flex flex-col">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-6 px-1">Active Kit</span>
            <div className="space-y-3">
              {DRUM_ZONES.map((zone) => (
                <div
                  key={zone.id}
                  className={`flex items-center gap-4 p-3 rounded-xl transition-all-smooth border ${activeZoneId === zone.id
                      ? 'bg-blue-500/10 border-blue-500/30 ring-1 ring-blue-500/20'
                      : 'bg-white/5 border-transparent hover:bg-white/10'
                    }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all-smooth ${activeZoneId === zone.id ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/40' : 'bg-slate-800 text-slate-500'
                    }`}>
                    <span className="text-[10px] font-bold uppercase">{zone.id.slice(0, 2)}</span>
                  </div>
                  <div>
                    <h3 className={`text-xs font-bold uppercase tracking-wide transition-colors ${activeZoneId === zone.id ? 'text-blue-400' : 'text-slate-300'}`}>
                      {zone.label}
                    </h3>
                    <p className="text-[9px] text-slate-500 font-medium uppercase tracking-tighter">Trigger: Downstroke</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-auto pt-6">
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-slate-950/40 border border-white/5">
                <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400">
                  <span className="text-[10px] font-bold">KB</span>
                </div>
                <div className="flex-1">
                  <p className="text-[10px] font-bold text-slate-300 uppercase leading-none">Spacebar</p>
                  <p className="text-[9px] text-slate-500 uppercase tracking-tight mt-1">Manual Kick Trigger</p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </main>

      {/* Subtle background glow */}
      <div className="fixed -bottom-48 -left-48 w-96 h-96 bg-blue-600/10 blur-[120px] pointer-events-none" />
      <div className="fixed -top-48 -right-48 w-96 h-96 bg-blue-400/5 blur-[120px] pointer-events-none" />
    </div>
  );
}
