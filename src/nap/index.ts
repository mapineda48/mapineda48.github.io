import { WRITE_TIME, type Plot, type Rect } from './field';
import { palette } from './palette';
import { createRenderer, type Renderer, type Scene } from './webgpu';

export interface Nap {
  pause(): void;
  play(): void;
}

interface Options {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Element whose box the mark must fill. */
  mark: Element;
  /** Text that must stay readable. */
  calm: Element[];
  still: boolean;
  onReady(): void;
  onFail(): void;
}

const STEP = 1 / 60;

export async function startNap(o: Options): Promise<Nap | null> {
  let renderer: Renderer | null = null;
  try {
    renderer = await createRenderer(o.canvas, palette);
  } catch {
    renderer = null;
  }
  if (!renderer) return null;
  const nap = renderer;

  const scene: Scene = {
    time: 20,
    reveal: o.still ? 99 : -0.35,
    light: [-0.35, -0.75, 0.6],
    brush: { x: -999, y: -999, prevX: -999, prevY: -999, dirX: 1, dirY: 0, force: 0, radius: 60 },
    ring: { x: 0, y: 0, age: 99 },
  };

  // Quality: start sharp, back off if the machine cannot keep up.
  const small = Math.min(innerWidth, innerHeight) < 600;
  let maxDpr = small ? 2 : 1.5;
  let spacing = small ? 2.7 : 3.6;
  const LIMIT = 170_000;

  const box = (el: Element, origin: DOMRect): Rect => {
    const r = el.getBoundingClientRect();
    return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
  };

  const layout = () => {
    const origin = o.stage.getBoundingClientRect();
    const mark = box(o.mark, origin);
    const s = Math.max(spacing, Math.sqrt((origin.width * origin.height) / LIMIT));
    const plot: Plot = {
      width: origin.width,
      height: origin.height,
      mark,
      calm: o.calm.map((el) => box(el, origin)),
      spacing: s,
      length: Math.min(19, Math.max(11, mark.w * 0.036)),
    };
    scene.brush.radius = Math.min(78, Math.max(42, mark.w * 0.14));
    nap.resize(plot, Math.min(devicePixelRatio || 1, maxDpr));
  };

  const settle = (seconds: number) => {
    for (let t = 0; t < seconds; t += STEP) nap.step(scene, STEP);
  };

  layout();
  let dead = false;
  nap.lost.then(() => {
    dead = true;
    o.onFail();
  });

  if (o.still) settle(2);
  nap.paint();
  await nap.settled();
  o.onReady();

  // --- pointer -------------------------------------------------------------
  const pointer = { x: 0, y: 0, seen: false };
  const move = (e: PointerEvent) => {
    const r = o.stage.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (!pointer.seen) {
      scene.brush.x = scene.brush.prevX = x;
      scene.brush.y = scene.brush.prevY = y;
    }
    pointer.x = x;
    pointer.y = y;
    pointer.seen = true;
  };
  const leave = () => {
    pointer.seen = false;
  };

  // --- loop ----------------------------------------------------------------
  let raf = 0;
  let last = 0;
  let slow = 0;
  let playing = false;

  const frame = (now: number) => {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const gap = last ? (now - last) / 1000 : STEP;
    last = now;
    const dt = Math.min(gap, 1 / 30);

    // Sustained slow frames: first drop resolution, then plant fewer fibres.
    slow = gap > 0.026 && gap < 0.5 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 50 && spacing < 6) {
      slow = 0;
      if (maxDpr > 1) maxDpr = 1;
      else spacing *= 1.3;
      layout();
      settle(1.2);
    }

    const b = scene.brush;
    b.prevX = b.x;
    b.prevY = b.y;
    if (pointer.seen) {
      b.x += (pointer.x - b.x) * Math.min(1, dt * 22);
      b.y += (pointer.y - b.y) * Math.min(1, dt * 22);
      const vx = b.x - b.prevX;
      const vy = b.y - b.prevY;
      const speed = Math.hypot(vx, vy) / dt;
      if (speed > 12) {
        b.dirX = vx / (speed * dt);
        b.dirY = vy / (speed * dt);
      }
      b.force = Math.min(1, Math.max(0, (speed - 12) / 260));
      const lean = (b.x / o.stage.clientWidth - 0.5) * 1.3 - 0.1;
      scene.light[0] += (lean - scene.light[0]) * Math.min(1, dt * 3);
    } else {
      b.force = 0;
    }

    scene.time += dt;
    scene.reveal += dt;
    scene.ring.age += dt;
    nap.step(scene, dt);
    nap.paint();
  };

  const play = () => {
    if (playing || dead || o.still) return;
    playing = true;
    last = 0;
    raf = requestAnimationFrame(frame);
  };
  const pause = () => {
    playing = false;
    cancelAnimationFrame(raf);
  };

  let pending = 0;
  new ResizeObserver(() => {
    clearTimeout(pending);
    pending = window.setTimeout(() => {
      if (dead) return;
      const origin = o.stage.getBoundingClientRect();
      const same =
        Math.abs(origin.width - lastSize.w) < 1 && Math.abs(origin.height - lastSize.h) < 1;
      if (same) return;
      lastSize = { w: origin.width, h: origin.height };
      if (scene.reveal > 0) scene.reveal = Math.max(scene.reveal, WRITE_TIME);
      layout();
      settle(1.5);
      nap.paint();
    }, 120);
  }).observe(o.stage);
  const first = o.stage.getBoundingClientRect();
  let lastSize = { w: first.width, h: first.height };

  if (!o.still) {
    o.stage.addEventListener('pointermove', move, { passive: true });
    o.stage.addEventListener('pointerdown', (e) => {
      move(e);
      if ((e.target as Element).closest('a, button')) return;
      scene.ring = { x: pointer.x, y: pointer.y, age: 0 };
    });
    o.stage.addEventListener('pointerleave', leave);
    o.stage.addEventListener('pointercancel', leave);
    o.stage.addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && leave());
  }

  return { pause, play };
}
