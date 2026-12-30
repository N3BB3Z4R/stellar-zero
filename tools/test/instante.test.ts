import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three/webgpu';
import { encaja, Instante, recorte } from '../../src/run/instante.ts'; import { defaultSettings } from '../../src/ui/store.ts';
const nada = () => new Promise((r) => setTimeout(r, 0));
test('el recorte cabe en el lienzo, no pilla el retrovisor y nunca pasa de 1280×720', () => {
  for (const [W, H] of [[1600, 900], [3840, 2160], [3440, 1440], [360, 640], [900, 700]] as const) for (const x of [-1, 0.2, 0.5, 0.9]) for (const libre of [0.84, 2]) {
    const [a, b, w, h] = recorte(W, H, x, libre), e = encaja(w, h); assert.ok(a >= 0 && b >= 0 && w > 0 && h > 0 && a + w <= W * Math.min(1, libre) + 1 && b + h <= H, `${W}×${H} ${x} ${libre}: ${a} ${b} ${w} ${h}`); assert.ok(e.resizeWidth <= 1280 && e.resizeHeight <= 720 && Math.abs(w / h - 1.5) < 0.02);
  }
});
test('una foto por vuelta: a 60 m del comienzo, o cuando lo diga el mapa, y ninguna muerto ni en La Huida', async () => {
  let abiertas = 0; (globalThis as any).createImageBitmap = async () => { abiertas++; return { close: () => { abiertas--; } }; };
  const g: any = { mode: 'run', huida: null, st: { s: 0, dead: 0, done: false }, act: { s: 1000 }, lv: { length: 5000 }, trasPintar: null, camera: new THREE.PerspectiveCamera(), ship: { root: new THREE.Object3D() } }, i = new Instante(g);
  const pinta = async (s: number) => { g.st.s = s; i.paso(); const f = g.trasPintar; g.trasPintar = null; f?.({ width: 1600, height: 900 }); await nada(); return !!f; };
  assert.equal(await pinta(1059), false); assert.equal(i.momento, 1000); g.st.dead = 1; assert.equal(await pinta(1061), false); g.st.dead = 0; assert.equal(await pinta(1062), true); assert.equal(i.foto!.s, 1062); assert.equal(await pinta(1100), false);
  i.ya(); assert.equal(await pinta(1300), true); assert.equal(i.foto!.s, 1300); assert.equal(i.momento, 1240); i.ya(); assert.equal(await pinta(1400), false); assert.equal(abiertas, 1);
  i.nueva(); assert.equal(i.foto, null); assert.equal(abiertas, 0); i.ya(); assert.equal(await pinta(500), true); assert.equal(await pinta(1100), false); assert.equal(i.foto!.s, 500);
  i.nueva(); g.huida = {}; i.ya(); assert.equal(await pinta(1100), false); g.huida = null; g.mode = 'menu'; i.ya(); assert.equal(await pinta(1100), false);
});
test('la vibración viene puesta', () => assert.equal(defaultSettings().vibra, true));
