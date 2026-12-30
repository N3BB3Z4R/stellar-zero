// Empaqueta arte/ (originales) en public/ (lo que se descarga). Uso: node tools/empaqueta.mjs [--todo]
// Solo rehace lo cambiado (huellas en arte/empaquetado.json). Necesita uv (para pillow y numpy); meshoptimizer viene con @types/three.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { glbz } from './empaqueta_glb.mjs';

const R = join(dirname(fileURLToPath(import.meta.url)), '..'), h = join(R, 'arte', 'empaquetado.json');
const TIPOS = [
  ['fx', /\.png$/, '.webp', ['empaqueta_img.py']],
  ['tex', /\.jpg$/, '.webp', ['empaqueta_img.py']],
  ['hdri', /\.hdr$/, '.cielo', ['empaqueta_img.py']],
  ['models', /\.glb$/, '.glbz', ['empaqueta_glb.mjs']],
];
const sha = (...f) => { const s = createHash('sha1'); for (const x of f) s.update(readFileSync(x)); return s.digest('hex').slice(0, 16); };
const antes = existsSync(h) && !process.argv.includes('--todo') ? JSON.parse(readFileSync(h, 'utf8')) : {}, ahora = {}, img = [], mallas = [];
for (const [dir, ext, fin, receta] of TIPOS) {
  const de = join(R, 'arte', dir), a = join(R, 'public', dir); if (!existsSync(de)) continue; mkdirSync(a, { recursive: true });
  const quiero = new Set();
  for (const f of readdirSync(de).filter((f) => ext.test(f)).sort()) {
    const src = join(de, f), sale = f.replace(ext, fin), dst = join(a, sale), k = `${dir}/${sale}`; quiero.add(sale);
    ahora[k] = sha(src, ...receta.map((r) => join(R, 'tools', r)));
    if (antes[k] === ahora[k] && existsSync(dst)) continue;
    if (dir === 'models') mallas.push([src, dst]); else img.push([dir, src, dst]);
  }
  for (const f of readdirSync(a)) if (!quiero.has(f) && `${dir}/${f}` in antes) rmSync(join(a, f)); // lo que ya no tiene original
}
if (img.length) {
  const l = join(tmpdir(), `empaqueta-${process.pid}.json`); writeFileSync(l, JSON.stringify(img));
  try { execFileSync('uv', ['run', '--with', 'pillow', '--with', 'numpy', 'python', '-I', join(R, 'tools', 'empaqueta_img.py'), l], { stdio: 'inherit' }); } finally { rmSync(l); }
}
for (const [src, dst] of mallas) { const [a, b] = await glbz(src, dst); console.log(`${dst}: ${a >> 10} -> ${b >> 10} KB`); }
writeFileSync(h, JSON.stringify(ahora, null, 1) + '\n');
console.log(`empaquetados ${img.length + mallas.length} de ${Object.keys(ahora).length}`);
