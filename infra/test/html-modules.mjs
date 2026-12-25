// Node cannot import .html files. Cloudflare gives worker.js the pages in www/
// as text modules, so do the same here.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.endsWith('.html')) return next(specifier, context);
    const url = new URL(`../www/${specifier.replace('./', '')}`, import.meta.url).href;
    return { url, format: 'module', shortCircuit: true };
  },
  load(url, context, next) {
    if (!url.endsWith('.html')) return next(url, context);
    const source = `export default ${JSON.stringify(readFileSync(new URL(url), 'utf8'))};`;
    return { source, format: 'module', shortCircuit: true };
  },
});
