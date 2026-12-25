import { MARK_BOX, outline, strokes } from '../mark';

/** Floats per fibre: x, y, random, calm, then dirX, dirY, mask, time. */
export const STRIDE = 8;
/** Seconds the mark takes to write itself. */
export const WRITE_TIME = Math.max(...strokes.map((s) => s.to)) + 0.6;
/** The direction the pile lies in when nobody has touched it: right to left. */
export const GRAIN: [number, number] = [-0.995, 0.1];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Plot {
  width: number;
  height: number;
  /** Where the mark sits, in CSS pixels. */
  mark: Rect;
  /** Blocks of text: the pile is cropped short and quiet under them. */
  calm: Rect[];
  spacing: number;
  length: number;
}

export interface Field {
  cols: number;
  rows: number;
  count: number;
  data: Float32Array<ArrayBuffer>;
}

const PAD = 8;
const MW = MARK_BOX.w + PAD * 2;
const MH = MARK_BOX.h + PAD * 2;

type Map = { mask: Float32Array; dx: Float32Array; dy: Float32Array; t: Float32Array };
let map: Map | undefined;

function spline(points: [number, number][], steps: number) {
  const out: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** One cell per logo unit: is it inside the mark, which way does the hand move there, and when. */
function bake(): Map {
  const canvas = document.createElement('canvas');
  canvas.width = MW;
  canvas.height = MH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.translate(PAD, PAD);
  const read = (paths: string[]) => {
    ctx.clearRect(-PAD, -PAD, MW, MH);
    for (const d of paths) ctx.fill(new Path2D(d));
    return ctx.getImageData(0, 0, MW, MH).data;
  };
  const letter = read([outline[0]]);
  const bars = read(outline.slice(1));

  const lines = strokes.map((s) => ({ ...s, line: spline(s.points, 6) }));
  const n = MW * MH;
  const out: Map = {
    mask: new Float32Array(n),
    dx: new Float32Array(n),
    dy: new Float32Array(n),
    t: new Float32Array(n),
  };

  for (let i = 0; i < n; i++) {
    const inLetter = letter[i * 4 + 3];
    const inBar = bars[i * 4 + 3];
    const x = (i % MW) - PAD + 0.5;
    const y = Math.floor(i / MW) - PAD + 0.5;
    out.mask[i] = Math.max(inLetter, inBar) / 255;
    const pool = y > 150 && inBar >= inLetter && y > 172 - x * 0.12 ? lines.slice(4) : lines.slice(0, 4);
    let best = Infinity;
    for (const s of pool) {
      const last = s.line.length - 1;
      for (let k = 0; k < last; k++) {
        const [ax, ay] = s.line[k];
        const ex = s.line[k + 1][0] - ax;
        const ey = s.line[k + 1][1] - ay;
        const l2 = ex * ex + ey * ey;
        const u = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / l2));
        const qx = x - ax - ex * u;
        const qy = y - ay - ey * u;
        const dist = qx * qx + qy * qy;
        if (dist < best) {
          best = dist;
          const l = Math.sqrt(l2);
          out.dx[i] = ex / l;
          out.dy[i] = ey / l;
          out.t[i] = s.from + ((k + u) / last) * (s.to - s.from);
        }
      }
    }
  }
  return out;
}

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Plants one fibre per cell and tells it which way it should lie. */
export function plant(plot: Plot): Field {
  map ??= bake();
  const { spacing, length, mark, calm } = plot;
  const cols = Math.ceil(plot.width / spacing) + 6;
  const rows = Math.ceil(plot.height / spacing) + 6;
  const data = new Float32Array(cols * rows * STRIDE);
  const scale = MARK_BOX.w / mark.w;
  const feather = Math.min(110, Math.max(36, plot.width * 0.07));

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const o = i * STRIDE;
      const rnd = hash(i + 1);
      const x = (c - 2.5 + (r & 1) * 0.5 + (hash(i * 1.37 + 5) - 0.5) * 0.9) * spacing;
      const y = (r - 2.5 + (hash(i * 2.11 + 9) - 0.5) * 0.9) * spacing;

      let quiet = 0;
      for (const b of calm) {
        const dx = Math.max(b.x - x, 0, x - b.x - b.w);
        const dy = Math.max(b.y - y, 0, y - b.y - b.h);
        quiet = Math.max(quiet, 1 - smooth(0, feather, Math.hypot(dx, dy)));
      }

      data[o] = x;
      data[o + 1] = y;
      data[o + 2] = rnd;
      data[o + 3] = quiet;

      const mx = (x - mark.x) * scale + PAD;
      const my = (y - mark.y) * scale + PAD;
      const at = (px: number, py: number) => Math.floor(py) * MW + Math.floor(px);
      if (mx < 0 || my < 0 || mx >= MW || my >= MH) continue;
      const k = at(mx, my);
      // A fibre covers the cloth ahead of its root, so test the mask at its middle.
      const reach = length * 0.45 * scale;
      const tx = Math.min(MW - 1, Math.max(0, mx + map.dx[k] * reach));
      const ty = Math.min(MH - 1, Math.max(0, my + map.dy[k] * reach));
      // Lean every stroke a little to the right: against the grain, so its back shows.
      const dx = map.dx[k] + 0.45;
      const dy = map.dy[k];
      const l = Math.hypot(dx, dy) || 1;
      data[o + 4] = dx / l;
      data[o + 5] = dy / l;
      data[o + 6] = map.mask[at(tx, ty)];
      data[o + 3] *= 1 - data[o + 6];
      data[o + 7] = map.t[k];
    }
  }
  return { cols, rows, count: cols * rows, data };
}
