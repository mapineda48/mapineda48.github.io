import { GRAIN, STRIDE, plant, type Plot } from './field';
import { rgb, type Palette } from './palette';
import { FIBRE_FLOATS, SEGMENTS, draw, simulate } from './shaders';

export interface Brush {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  dirX: number;
  dirY: number;
  force: number;
  radius: number;
}

export interface Scene {
  time: number;
  reveal: number;
  light: [number, number, number];
  brush: Brush;
  ring: { x: number; y: number; age: number };
}

export interface Renderer {
  resize(plot: Plot, dpr: number): void;
  step(scene: Scene, dt: number): void;
  paint(): void;
  settled(): Promise<undefined>;
  destroy(): void;
  /** Resolves if the device is lost or refuses something: nothing drawn after that can be trusted. */
  failed: Promise<unknown>;
}

const SAMPLES = 4;

/** Resolves to null when this browser or machine has no usable WebGPU. */
export async function createRenderer(canvas: HTMLCanvasElement, palette: Palette): Promise<Renderer | null> {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter || adapter.info?.isFallbackAdapter) return null;
  const device = await adapter.requestDevice();
  const failed = Promise.race([
    device.lost,
    new Promise((resolve) => device.addEventListener('uncapturederror', resolve, { once: true })),
  ]);
  const context = canvas.getContext('webgpu');
  if (!context) return null;

  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });

  const simModule = device.createShaderModule({ code: simulate });
  const drawModule = device.createShaderModule({ code: draw });
  const [simPipeline, drawPipeline] = await Promise.all([
    device.createComputePipelineAsync({ layout: 'auto', compute: { module: simModule, entryPoint: 'main' } }),
    device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: {
        module: drawModule,
        entryPoint: 'vs',
        buffers: [
          {
            arrayStride: STRIDE * 4,
            stepMode: 'instance',
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x4' },
              { shaderLocation: 1, offset: 16, format: 'float32x4' },
            ],
          },
          {
            arrayStride: FIBRE_FLOATS * 4,
            stepMode: 'instance',
            attributes: [{ shaderLocation: 2, offset: 0, format: 'float32x2' }],
          },
        ],
      },
      fragment: { module: drawModule, entryPoint: 'fs', targets: [{ format }] },
      primitive: { topology: 'triangle-strip' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
      multisample: { count: SAMPLES },
    }),
  ]);

  const uniforms = new Float32Array(52);
  const uniformBuffer = device.createBuffer({
    size: uniforms.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  palette.front.forEach((c, i) => uniforms.set(rgb(c), 28 + i * 4));
  palette.back.forEach((c, i) => uniforms.set(rgb(c), 40 + i * 4));
  // Between fibres you glimpse the cloth itself, halfway between root and body.
  const body = rgb(palette.front[1]);
  const [r, g, b] = rgb(palette.front[0]).map((v, i) => (v + body[i]) / 2);

  let count = 0;
  let turn = 0;
  let seed: GPUBuffer | undefined;
  let fibres: GPUBuffer[] = [];
  let simGroups: GPUBindGroup[] = [];
  let colour: GPUTexture | undefined;
  let depth: GPUTexture | undefined;
  const drawGroup = device.createBindGroup({
    layout: drawPipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
  });

  const release = () => {
    for (const x of [seed, ...fibres, colour, depth]) x?.destroy();
  };

  return {
    failed,

    resize(plot, dpr) {
      release();
      const field = plant(plot);
      count = field.count;
      turn = 0;

      const start = new Float32Array(count * FIBRE_FLOATS);
      for (let i = 0; i < count; i++) {
        start[i * FIBRE_FLOATS] = GRAIN[0] * 0.84;
        start[i * FIBRE_FLOATS + 1] = GRAIN[1] * 0.84;
      }
      const usage = GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST;
      const fill = (data: Float32Array<ArrayBuffer>) => {
        const buffer = device.createBuffer({ size: data.byteLength, usage });
        device.queue.writeBuffer(buffer, 0, data);
        return buffer;
      };
      seed = fill(field.data);
      fibres = [fill(start), fill(start)];
      simGroups = [0, 1].map((k) =>
        device.createBindGroup({
          layout: simPipeline.getBindGroupLayout(0),
          entries: [uniformBuffer, seed!, fibres[k], fibres[1 - k]].map((buffer, binding) => ({
            binding,
            resource: { buffer },
          })),
        }),
      );

      canvas.width = Math.max(1, Math.round(plot.width * dpr));
      canvas.height = Math.max(1, Math.round(plot.height * dpr));
      const target = (fmt: GPUTextureFormat) =>
        device.createTexture({
          size: [canvas.width, canvas.height],
          format: fmt,
          sampleCount: SAMPLES,
          usage: GPUTextureUsage.RENDER_ATTACHMENT,
        });
      colour = target(format);
      depth = target('depth24plus');

      uniforms.set([plot.width, plot.height], 0);
      uniforms.set([field.cols, field.rows, plot.spacing, plot.length], 4);
      uniforms[23] = plot.spacing * 0.52;
      uniforms.set(GRAIN, 24);
    },

    step(scene, dt) {
      const { brush, ring } = scene;
      uniforms.set([scene.time, dt], 2);
      uniforms.set([brush.x, brush.y, brush.prevX, brush.prevY, brush.dirX, brush.dirY, brush.force, brush.radius], 8);
      uniforms.set([...scene.light, scene.reveal, ring.x, ring.y, ring.age], 16);
      device.queue.writeBuffer(uniformBuffer, 0, uniforms);

      const encoder = device.createCommandEncoder();
      const pass = encoder.beginComputePass();
      pass.setPipeline(simPipeline);
      pass.setBindGroup(0, simGroups[turn]);
      pass.dispatchWorkgroups(Math.ceil(count / 64));
      pass.end();
      device.queue.submit([encoder.finish()]);
      turn = 1 - turn;
    },

    paint() {
      if (!colour || !depth || !seed) return;
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: colour.createView(),
            resolveTarget: context.getCurrentTexture().createView(),
            clearValue: { r, g, b, a: 1 },
            loadOp: 'clear',
            storeOp: 'discard',
          },
        ],
        depthStencilAttachment: {
          view: depth.createView(),
          depthClearValue: 1,
          depthLoadOp: 'clear',
          depthStoreOp: 'discard',
        },
      });
      pass.setPipeline(drawPipeline);
      pass.setBindGroup(0, drawGroup);
      pass.setVertexBuffer(0, seed);
      pass.setVertexBuffer(1, fibres[turn]);
      pass.draw((SEGMENTS + 1) * 2, count);
      pass.end();
      device.queue.submit([encoder.finish()]);
    },

    settled: () => device.queue.onSubmittedWorkDone(),

    destroy() {
      release();
      uniformBuffer.destroy();
      device.destroy();
    },
  };
}
