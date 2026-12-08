// Builds 1200x630 PNG share images (WhatsApp, LinkedIn, Facebook, X) from each post's hero.
// Runs before every build; output goes to public/og/ (not committed).
import { readFileSync, readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const POSTS = 'src/content/posts';
const OUT = 'public/og';
const W = 1200, H = 630;
mkdirSync(OUT, { recursive: true });

const mime = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
let made = 0;
for (const file of readdirSync(POSTS).filter((f) => f.endsWith('.md'))) {
  const slug = file.replace(/\.md$/, '');
  const fm = readFileSync(join(POSTS, file), 'utf8').split('---')[1] ?? '';
  const hero = fm.match(/^hero:\s*["']?([^"'\n]+)["']?\s*$/m)?.[1];
  if (!hero) continue;
  const src = join('public', hero);
  if (!existsSync(src)) { console.warn(`og: hero missing for ${slug}: ${hero}`); continue; }
  const ext = extname(src).toLowerCase();
  let svg;
  if (ext === '.svg') {
    svg = readFileSync(src, 'utf8');
  } else if (mime[ext]) {
    const data = readFileSync(src).toString('base64');
    svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><image width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" xlink:href="data:${mime[ext]};base64,${data}"/></svg>`;
  } else continue;
  // Scale to cover 1200x630, then crop the centre.
  const full = new Resvg(svg, { fitTo: { mode: 'height', value: H }, font: { loadSystemFonts: true } }).render();
  let img = full;
  if (full.width < W) img = new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render();
  const png = cropCentre(img, W, H);
  writeFileSync(join(OUT, `${slug}.png`), png);
  made++;
}
console.log(`og: ${made} share images in ${OUT}`);

function cropCentre(rendered, w, h) {
  if (rendered.width === w && rendered.height === h) return rendered.asPng();
  // Re-render inside an SVG that crops the centre, so no extra image library is needed.
  const b64 = rendered.asPng().toString('base64');
  const x = Math.round((w - rendered.width) / 2), y = Math.round((h - rendered.height) / 2);
  const wrap = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}"><image x="${x}" y="${y}" width="${rendered.width}" height="${rendered.height}" xlink:href="data:image/png;base64,${b64}"/></svg>`;
  return new Resvg(wrap).render().asPng();
}
