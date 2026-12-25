# mapineda48.github.io

Personal site of Miguel Pineda, full-stack software engineer. One screen, in [English](https://www.mapineda48.com/) and [Spanish](https://www.mapineda48.com/es/).

## The idea

The background is a piece of cloth: tens of thousands of identical two-faced fibres. None of them knows anything about the logo. The mark appears only because some fibres are combed the other way, against the grain, so their dark side shows. That is the pitch too: AI supplies the material, someone has to give it direction.

Move the pointer to the right to comb against the grain and write. Move it to the left to brush it back. Click to send a ripple.

## How it works

Plain WebGPU, no graphics library, about 16 KB of JavaScript.

| File | What it does |
| --- | --- |
| `src/mark.ts` | The logo: its outline, and the pen strokes that write it |
| `src/nap/field.ts` | Plants one fibre per cell and works out which way it should lie |
| `src/nap/shaders.ts` | Compute shader (each fibre is a damped spring) and the ribbon drawing |
| `src/nap/webgpu.ts` | Device, buffers and pipelines |
| `src/nap/index.ts` | Pointer, quality control, pause and resize |
| `src/contact/` | The contact form: its endpoint and Turnstile key, the spam check, the dialog |
| `src/i18n.ts` | All the copy |

The page adapts when it has to:

- Without WebGPU, or if the GPU is lost, the logo is shown as a static SVG in the same place.
- With `prefers-reduced-motion`, a single finished frame is drawn.
- If frames are slow, it lowers the resolution first and then plants fewer fibres.
- Motion can be paused, and it stops when the tab is hidden.

## Development

```bash
pnpm install
pnpm dev
pnpm build
```

The contact form sends to `https://api.mapineda48.com/contact`. To point it somewhere else in development, set `PUBLIC_CONTACT_ENDPOINT`.

Pushing to `main` deploys to GitHub Pages.

## Infrastructure

DNS, CDN and storage are managed with Terraform in [`infra/`](infra/README.md).

## License

Code is MIT. The logo and personal assets are not; see [LICENSE](LICENSE).
