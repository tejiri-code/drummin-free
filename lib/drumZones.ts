export interface DrumZone {
  id: string;
  label: string;
  x: number;  // normalized screen-space center [0,1]
  y: number;
  rx: number; // normalized half-width
  ry: number; // normalized half-height
  color: string; // hex or CSS color
  sound: string;
}

// Positions are in mirrored screen-space: left = user's left hand
// All pairs satisfy the non-overlap condition: (dx/(rx1+rx2))² + (dy/(ry1+ry2))² >= 1.5
export const DRUM_ZONES: DrumZone[] = [
  { id: 'crash', label: 'CRASH', x: 0.12, y: 0.22, rx: 0.10, ry: 0.07, color: '#25cee8ff', sound: 'crash' },
  { id: 'hihat', label: 'HI-HAT', x: 0.20, y: 0.43, rx: 0.09, ry: 0.07, color: '#facc15', sound: 'hihat' },
  { id: 'tom1', label: 'TOM 1', x: 0.37, y: 0.30, rx: 0.09, ry: 0.07, color: '#fb923c', sound: 'tom1' },
  { id: 'snare', label: 'SNARE', x: 0.50, y: 0.56, rx: 0.10, ry: 0.08, color: '#f87171', sound: 'snare' },
  { id: 'tom2', label: 'TOM 2', x: 0.63, y: 0.30, rx: 0.09, ry: 0.07, color: '#fb923c', sound: 'tom2' },
  { id: 'tom3', label: 'TOM 3', x: 0.80, y: 0.43, rx: 0.09, ry: 0.07, color: '#fdba74', sound: 'tom3' },
  { id: 'ride', label: 'RIDE', x: 0.88, y: 0.22, rx: 0.10, ry: 0.07, color: '#c084fc', sound: 'ride' },
  { id: 'kick', label: 'KICK', x: 0.50, y: 0.82, rx: 0.13, ry: 0.07, color: '#2dd4bf', sound: 'kick' },
];

export function getZone(screenX: number, screenY: number): DrumZone | null {
  for (const zone of DRUM_ZONES) {
    const dx = (screenX - zone.x) / zone.rx;
    const dy = (screenY - zone.y) / zone.ry;
    if (dx * dx + dy * dy <= 1) return zone;
  }
  return null;
}
