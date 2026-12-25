import { WRITE_TIME, type Plot, type Rect } from './field';
import { palette } from './palette';
import { createRenderer, type Renderer, type Scene } from './webgpu';

export interface Nap {
  /** Stops where it is. */
  pause(): void;
  /** Stops on a finished picture: a half-written mark is completed first. */
  rest(): void;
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
  /** True once the static mark has been on screen: the cloth must not write it again. */
  written(): boolean;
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
  // The text has its final size only once the font is in.
  await document.fonts.ready;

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
  const maxSpacing = small ? 4 : 6;
  const LIMIT = 170_000;

  const box = (el: Element, origin: DOMRect): Rect => {
    const r = el.getBoundingClientRect();
    return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
  };

  const measure = () => {
    const { width: w, height: h } = o.stage.getBoundingClientRect();
    return {
      w,
      h,
      dpr: Math.min(devicePixelRatio || 1, maxDpr),
      spacing: Math.max(spacing, Math.sqrt((w * h) / LIMIT)),
    };
  };
  let size = measure();

  let dead = false;
  const fail = () => {
    if (dead) return;
    dead = true;
    nap.destroy();
    o.onFail();
  };
  nap.failed.then(fail);

  /** Lets the cloth come to rest with nobody touching it. */
  const settle = (seconds: number) => {
    scene.brush.force = 0;
    for (let t = 0; t < seconds; t += STEP) {
      scene.ring.age += STEP;
      nap.step(scene, STEP);
    }
    nap.paint();
  };

  /** Plants the cloth again for the current size and quality. */
  const layout = (seconds: number) => {
    size = measure();
    const origin = o.stage.getBoundingClientRect();
    const mark = box(o.mark, origin);
    const plot: Plot = {
      width: size.w,
      height: size.h,
      mark,
      calm: o.calm.map((el) => box(el, origin)),
      spacing: size.spacing,
      length: Math.min(19, Math.max(11, mark.w * 0.036)),
    };
    scene.brush.radius = Math.min(78, Math.max(42, mark.w * 0.14));
    try {
      nap.resize(plot, size.dpr);
      settle(seconds);
    } catch {
      fail();
    }
  };

  const finish = () => {
    if (dead || scene.reveal >= WRITE_TIME) return;
    scene.reveal = WRITE_TIME;
    settle(1.5);
  };

  layout(o.still ? 2 : 0);
  await nap.settled();
  if (dead) return null;
  if (o.written()) finish();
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
  let playing = false;
  let gaps: number[] = [];
  let adapting = true;
  /** The quality before stepping down, until we know whether it helped. */
  let before: { maxDpr: number; spacing: number; gap: number } | null = null;

  // Sustained slow frames: first drop resolution, then plant fewer fibres. If that does not
  // shorten them, undo it and stop: something else sets the pace, such as a 30 fps cap. No common
  // cap is slower than 34 ms, so above 40 ms fewer fibres are still worth a try.
  const adapt = (gap: number) => {
    if (gaps.push(gap) < 45) return;
    const median = gaps.sort((a, b) => a - b)[22];
    gaps = [];
    const thinnest = size.spacing >= maxSpacing;
    if (before && median > before.gap * 0.85) {
      if (median < 0.04 || thinnest) {
        ({ maxDpr, spacing } = before);
        adapting = false;
        layout(1.2);
        return;
      }
    } else {
      before = null;
    }
    if (median < 0.026 || (size.dpr <= 1 && thinnest)) return;
    before ??= { maxDpr, spacing, gap: median };
    if (size.dpr > 1) maxDpr = 1;
    else spacing = Math.min(maxSpacing, size.spacing * 1.3);
    layout(1.2);
  };

  const frame = (now: number) => {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const gap = last ? (now - last) / 1000 : STEP;
    last = now;
    const dt = Math.min(gap, 1 / 30);

    if (adapting) adapt(gap);
    if (dead) return;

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
    gaps = [];
    raf = requestAnimationFrame(frame);
  };
  const pause = () => {
    playing = false;
    cancelAnimationFrame(raf);
  };
  const rest = () => {
    pause();
    finish();
  };

  let pending = 0;
  const refit = () => {
    clearTimeout(pending);
    pending = window.setTimeout(() => {
      if (dead) return;
      const now = measure();
      const same = Math.abs(now.w - size.w) < 1 && Math.abs(now.h - size.h) < 1 && now.dpr === size.dpr;
      if (same) return;
      // Frame times from another size say nothing about a step still on trial.
      if (before) ({ maxDpr, spacing } = before);
      before = null;
      gaps = [];
      if (scene.reveal > 0) scene.reveal = Math.max(scene.reveal, WRITE_TIME);
      layout(1.5);
    }, 120);
  };
  new ResizeObserver(refit).observe(o.stage);

  // On a screen with another density the stage keeps its size in CSS pixels, so nothing else tells.
  const watchDensity = () => {
    const query = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    query.addEventListener('change', () => (watchDensity(), refit()), { once: true });
  };
  watchDensity();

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

  return { pause, rest, play };
}
