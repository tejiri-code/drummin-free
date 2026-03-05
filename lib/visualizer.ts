import type { HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { DrumZone } from './drumZones';

interface Flash {
  zoneId: string;
  startTime: number;
  duration: number;
}

interface VideoBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

// Hand landmark connections (pairs of indices)
const CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export class Visualizer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private flashes: Flash[] = [];
  private videoBounds: VideoBounds = { left: 0, top: 0, width: 0, height: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  resize(video: HTMLVideoElement): void {
    this.canvas.width = this.canvas.clientWidth;
    this.canvas.height = this.canvas.clientHeight;
    this.videoBounds = this._computeVideoBounds(video);
  }

  flash(zoneId: string): void {
    // Replace existing flash for same zone
    this.flashes = this.flashes.filter((f) => f.zoneId !== zoneId);
    this.flashes.push({ zoneId, startTime: performance.now(), duration: 220 });
  }

  draw(results: HandLandmarkerResult | null, zones: DrumZone[]): void {
    const { ctx, canvas } = this;
    const now = performance.now();

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Expire old flashes
    this.flashes = this.flashes.filter((f) => now - f.startTime < f.duration);

    zones.forEach((zone) => this._drawZone(zone, now));

    if (results?.landmarks) {
      results.landmarks.forEach((landmarks, i) => {
        const isRight = results.handedness[i]?.[0]?.categoryName === 'Right';
        this._drawHand(landmarks, isRight);
      });
    }
  }

  private _drawZone(zone: DrumZone, now: number): void {
    const { ctx } = this;
    const { cx, cy, rx, ry } = this._zonePixels(zone);

    const flash = this.flashes.find((f) => f.zoneId === zone.id);
    const alpha = flash ? Math.max(0, 1 - (now - flash.startTime) / flash.duration) : 0;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);

    // Glow on hit
    if (alpha > 0) {
      ctx.shadowBlur = 28 * alpha;
      ctx.shadowColor = zone.color;
      ctx.fillStyle = zone.color + Math.floor(alpha * 0x55).toString(16).padStart(2, '0');
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Dashed border
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = zone.color + (alpha > 0 ? 'ff' : '88');
    ctx.lineWidth = alpha > 0 ? 2.5 : 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // Label
    const fontSize = Math.max(10, Math.floor(ry * 0.45));
    ctx.font = `bold ${fontSize}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = zone.color + (alpha > 0 ? 'ff' : 'bb');
    ctx.fillText(zone.label, cx, cy);

    ctx.restore();
  }

  private _drawHand(
    landmarks: { x: number; y: number; z: number }[],
    isRight: boolean
  ): void {
    const { ctx } = this;
    const color = isRight ? '#34d399' : '#e879f9';

    // Connections
    ctx.save();
    ctx.strokeStyle = color + '70';
    ctx.lineWidth = 1.5;
    CONNECTIONS.forEach(([a, b]) => {
      const [ax, ay] = this._lmToPixel(landmarks[a]);
      const [bx, by] = this._lmToPixel(landmarks[b]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    });

    // Landmark dots
    landmarks.forEach((lm, i) => {
      const [px, py] = this._lmToPixel(lm);
      const r = i === 8 ? 6 : 2.5; // highlight index fingertip
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = i === 8 ? color : color + '99';
      ctx.fill();
    });

    ctx.restore();
  }

  private _lmToPixel(lm: { x: number; y: number }): [number, number] {
    const { left, top, width, height } = this.videoBounds;
    return [(1 - lm.x) * width + left, lm.y * height + top];
  }

  private _zonePixels(zone: DrumZone): { cx: number; cy: number; rx: number; ry: number } {
    const { left, top, width, height } = this.videoBounds;
    return {
      cx: zone.x * width + left,
      cy: zone.y * height + top,
      rx: zone.rx * width,
      ry: zone.ry * height,
    };
  }

  private _computeVideoBounds(video: HTMLVideoElement): VideoBounds {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    if (!video.videoWidth || !video.videoHeight) return { left: 0, top: 0, width: cw, height: ch };

    const videoAspect = video.videoWidth / video.videoHeight;
    const canvasAspect = cw / ch;

    let width: number, height: number, left: number, top: number;
    if (videoAspect > canvasAspect) {
      // Pillarbox: video wider than canvas
      height = ch;
      width = ch * videoAspect;
      left = (cw - width) / 2;
      top = 0;
    } else {
      // Letterbox: canvas wider than video
      width = cw;
      height = cw / videoAspect;
      left = 0;
      top = (ch - height) / 2;
    }

    return { left, top, width, height };
  }
}
