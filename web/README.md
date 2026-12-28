# Site

The site at [www.mapineda48.com](https://www.mapineda48.com/), made with Astro. One screen, in English and [Spanish](https://www.mapineda48.com/es/).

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

`src/layouts/Layout.astro` sets a Content-Security-Policy in a `<meta>` tag: only files of the site, Turnstile and the contact endpoint. The dev server goes without it, so check a new script, style or connection with `pnpm build && pnpm preview`. A `<meta>` cannot set `frame-ancestors` or HSTS, which need a response header, and GitHub Pages does not let a site choose its headers.

## Development

In this folder, with Node 26 and pnpm:

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm build
```

The contact form sends to `https://api.mapineda48.com/contact`. To point it somewhere else in development, set `PUBLIC_CONTACT_ENDPOINT`.

Astro brings svgo, which this site does not use, and svgo asks for versions of two packages with known vulnerabilities. The `overrides` in `pnpm-workspace.yaml` put patched ones in their place. Remove them when `pnpm audit` is clean without them.
