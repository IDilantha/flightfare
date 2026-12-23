/**
 * Builds the website into dist/.
 *   node scripts/build.mjs             what GitHub Pages serves
 *   node scripts/build.mjs --serve     local site at http://localhost:3000, rebuilt on every change
 *   node scripts/build.mjs --one-file  one HTML file with sample fares only
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build, context } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url)), out = `${root}dist`;
const serve = process.argv.includes('--serve'), oneFile = process.argv.includes('--one-file');
const page = async (parts) => (await readFile(`${root}src/index.html`, 'utf8')).replace('{{head}}', () => parts.head).replace('{{script}}', () => parts.script);
const options = {
  absWorkingDir: root, bundle: true, format: 'esm', target: 'es2022', jsx: 'automatic', logLevel: 'warning', legalComments: 'none',
  minify: !serve, sourcemap: serve ? 'inline' : false, define: { 'process.env.NODE_ENV': serve ? '"development"' : '"production"' },
};

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

if (oneFile) {
  const files = await build({ ...options, format: 'iife', entryPoints: ['src/main.tsx', 'src/site.css'], outdir: out, write: false, loader: { '.woff2': 'dataurl', '.woff': 'empty' } });
  const text = (ext) => files.outputFiles.find((f) => f.path.endsWith(ext)).text;
  await writeFile(`${out}/FlightFare.html`, await page({ head: `<style>${text('.css')}</style>`, script: `<script>${text('.js').replace(/<\/script/gi, '<\\/script')}</script>` }));
  console.log('dist/FlightFare.html');
} else {
  const site = {
    ...options, entryPoints: { app: 'src/main.tsx', style: 'src/site.css' }, outdir: out, metafile: true, loader: { '.woff2': 'file', '.woff': 'empty' },
    entryNames: serve ? 'assets/[name]' : 'assets/[name]-[hash]', assetNames: 'assets/[name]-[hash]',
  };
  const finish = async (names) => {
    const pick = (ext) => names.find((n) => n.endsWith(ext)).replace(/^dist\//, '');
    const policy = `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; script-src 'self'${serve ? " 'unsafe-inline'" : ''}; object-src 'none'; base-uri 'none'; form-action 'none'`;
    await writeFile(`${out}/index.html`, await page({
      head: `<meta http-equiv="Content-Security-Policy" content="${policy}">\n<link rel="icon" href="icon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="icon-192.png">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="stylesheet" href="${pick('.css')}">`,
      script: `<script type="module" src="${pick('.js')}"></script>`,
    }));
    await cp(`${root}public`, out, { recursive: true });
    if (existsSync(`${root}data/index.json`)) await cp(`${root}data`, `${out}/data`, { recursive: true });
  };
  if (serve) {
    const c = await context(site);
    await finish(Object.keys((await c.rebuild()).metafile.outputs).filter((n) => /assets\/(app|style)\./.test(n)));
    await c.watch();
    await c.serve({ servedir: out, port: 3000 });
    console.log('FlightFare is running at http://localhost:3000. Press Ctrl+C to stop.');
  } else {
    const done = await build(site), names = Object.keys(done.metafile.outputs);
    await finish(names.filter((n) => /assets\/(app|style)-/.test(n)));
    const kb = names.filter((n) => /\.(js|css)$/.test(n)).reduce((s, n) => s + done.metafile.outputs[n].bytes, 0) / 1024;
    console.log(`Built dist/ (${kb.toFixed(0)} KB of code) with ${existsSync(`${root}data/index.json`) ? 'real prices' : 'sample fares'}`);
  }
}
