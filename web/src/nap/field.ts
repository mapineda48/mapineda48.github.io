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

/** The letter and the bars as pixels, one per logo unit. */
let ink: { letter: ImageData; bars: ImageData } | undefined;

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

function rasterise(paths: string[]) {
  const canvas = document.createElement('canvas');
  canvas.width = MW;
  canvas.height = MH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.translate(PAD, PAD);
  for (const d of paths) ctx.fill(new Path2D(d));
  return ctx.getImageData(0, 0, MW, MH);
}

/** The strokes cut into short straight pieces, each with the time the hand enters and leaves it. */
const cut = (group: typeof strokes) =>
  group.flatMap(({ points, from, to }) => {
    const line = spline(points, 6);
    const last = line.length - 1;
    return line.slice(0, last).map(([x, y], k) => {
      const ex = line[k + 1][0] - x;
      const ey = line[k + 1][1] - y;
      return { x, y, ex, ey, l: Math.hypot(ex, ey), from: from + (k / last) * (to - from), span: (to - from) / last };
    });
  });
const letterPieces = cut(strokes.slice(0, 4));
const barPieces = cut(strokes.slice(4));

/** Which way the hand moves at a point of the logo, and when it gets there. */
function follow(x: number, y: number, pieces: typeof letterPieces) {
  let best = Infinity;
  let near = pieces[0];
  let along = 0;
  for (const p of pieces) {
    const rx = x - p.x;
    const ry = y - p.y;
    const u = Math.min(1, Math.max(0, (rx * p.ex + ry * p.ey) / (p.l * p.l)));
    const qx = rx - p.ex * u;
    const qy = ry - p.ey * u;
    const dist = qx * qx + qy * qy;
    if (dist < best) {
      best = dist;
      near = p;
      along = u;
    }
  }
  return { dx: near.ex / near.l, dy: near.ey / near.l, time: near.from + along * near.span };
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
  ink ??= { letter: rasterise([outline[0]]), bars: rasterise(outline.slice(1)) };
  const letter = ink.letter.data;
  const bars = ink.bars.data;
  const alpha = (px: number, py: number) => (Math.floor(py) * MW + Math.floor(px)) * 4 + 3;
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
        if (dx < feather && dy < feather) quiet = Math.max(quiet, 1 - smooth(0, feather, Math.sqrt(dx * dx + dy * dy)));
      }

      data[o] = x;
      data[o + 1] = y;
      data[o + 2] = rnd;
      data[o + 3] = quiet;

      const mx = (x - mark.x) * scale + PAD;
      const my = (y - mark.y) * scale + PAD;
      if (mx < 0 || my < 0 || mx >= MW || my >= MH) continue;
      const cx = Math.floor(mx) - PAD + 0.5;
      const cy = Math.floor(my) - PAD + 0.5;
      const k = alpha(mx, my);
      const onBar = cy > 150 && bars[k] >= letter[k] && cy > 172 - cx * 0.12;
      const hand = follow(cx, cy, onBar ? barPieces : letterPieces);
      // A fibre covers the cloth ahead of its root, so test the mask at its middle.
      const reach = length * 0.45 * scale;
      const tx = Math.min(MW - 1, Math.max(0, mx + hand.dx * reach));
      const ty = Math.min(MH - 1, Math.max(0, my + hand.dy * reach));
      const tip = alpha(tx, ty);
      // Lean every stroke a little to the right: against the grain, so its back shows.
      const dx = hand.dx + 0.45;
      const dy = hand.dy;
      const l = Math.hypot(dx, dy) || 1;
      data[o + 4] = dx / l;
      data[o + 5] = dy / l;
      data[o + 6] = Math.max(letter[tip], bars[tip]) / 255;
      data[o + 3] *= 1 - data[o + 6];
      data[o + 7] = hand.time;
    }
  }
  return { cols, rows, count: cols * rows, data };
}
