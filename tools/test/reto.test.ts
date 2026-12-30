// Retos por enlace y reto del día: ida y vuelta de fantasmas de verdad, enlaces rotos o con mala idea, semilla de la fecha y racha.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { attempt, planLevel, rng } from '../bot/plan.ts'; import { LEVELS } from '../../src/levels/index.ts'; import { rev } from '../../src/levels/rev.ts';
import { LARGO, type Reto, cifraReto, enlace, idDe, iniciales, leeReto, textoDe } from '../../src/run/reto.ts';
import { apunta, esDia, hoy, leeDia, racha, rotuloDia, semillaDe } from '../../src/run/dia.ts'; import { cartasDe, leePartida, MODS } from '../../src/run/mods.ts'; import { ruta } from '../../src/run/ruta.ts';
const largo = (i: number) => LEVELS[i]!().length;
/** Una vuelta del robot, grabada como la graba el juego. */
function vuelta(nivel: number): Reto { const lv = LEVELS[nivel]!(), ghost: number[] = [], st = attempt(lv, planLevel(lv, 60)!, 60, 0.03, rng(7919 + nivel), (s) => { if (ghost.length / 3 < s.t * 10) ghost.push(s.s, s.x, s.y); }); assert.ok(st.done, `el robot no acaba ${lv.id}`); return { nivel, tiempo: st.t, quien: 'NEB', ayudas: false, ghost }; }
/** Una inventada, barata, para romperla. */
const falsa = (nivel = 0, o: Partial<Reto> = {}): Reto => { const L = largo(nivel), n = 700; return { nivel, tiempo: 70, quien: 'A1Z', ayudas: true, ghost: Array.from({ length: n }, (_, i) => [(L * i) / (n - 1), Math.sin(i / 9) * 6, i % 7]).flat(), ...o }; };
const deflata = async (b: number[]) => Buffer.from(await new Response(new Blob([Uint8Array.from(b)]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()).toString('base64url');
const infla = async (t: string) => [...new Uint8Array(await new Response(new Blob([Buffer.from(t, 'base64url')]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())];

test('tres fantasmas del robot van y vuelven con menos de 0,3 m de error y en menos de 2.000 caracteres', async () => {
  for (const n of [0, 5, 14]) { const q = vuelta(n), t = await cifraReto(q), r = await leeReto(t, largo); assert.ok(typeof r !== 'string', `${idDe(n)}: ${r}`); assert.ok(t.length < 2000, `${t.length} caracteres`); assert.equal(r.ghost.length, q.ghost.length); assert.ok(q.ghost.every((v, i) => Math.abs(v - r.ghost[i]!) < 0.3)); assert.ok(Math.abs(r.tiempo - q.tiempo) < 0.001); assert.deepEqual([r.nivel, r.quien, r.ayudas], [n, 'NEB', false]); }
});
test('un enlace cortado, cambiado o de otra cosa no pasa', async () => {
  const t = await cifraReto(falsa()); assert.ok(typeof (await leeReto(t, largo)) !== 'string');
  for (const q of [null, undefined, 7, '', 'hola', t.slice(0, -9), t.slice(0, 40), t.slice(9), 'A'.repeat(500), t + '<img src=x onerror=alert(1)>', '../../../etc/passwd', 'x'.repeat(LARGO + 1), encodeURIComponent('<script>')]) assert.equal(await leeReto(q, largo), 'roto', String(q).slice(0, 40));
  for (let i = 8; i < t.length - 1; i += 37) { const c = t[i] === 'A' ? 'B' : 'A'; assert.equal(await leeReto(t.slice(0, i) + c + t.slice(i + 1), largo), 'roto', `letra ${i}`); }
});
test('bien cifrado pero con mala idea: iniciales, tiempos, mapas y sitios imposibles', async () => {
  const mal = async (o: Partial<Reto>, n = 0) => assert.equal(await leeReto(await cifraReto(falsa(n, o)), largo), 'roto', JSON.stringify(o).slice(0, 60));
  for (const quien of ['<b>', 'neb', 'A B', '"><']) await mal({ quien }); await mal({ tiempo: 1 }); await mal({ tiempo: 4000 }); await mal({ tiempo: 90 }); await mal({ ghost: [] });
  await mal({ ghost: falsa().ghost.map((v, i) => (i === 300 ? 90000 : v)) }); await mal({ ghost: falsa().ghost.map((v, i) => (i === 301 ? -5000 : v)) }); await mal({ ghost: falsa().ghost.map((v, i) => (i % 3 ? v : v / 2)) });
  const b = await infla(await cifraReto(falsa())); assert.ok(typeof (await leeReto(await deflata(b), largo)) !== 'string'); const con = async (i: number, v: number) => leeReto(await deflata(b.map((x, k) => (k === i ? v : x))), largo);
  assert.equal(await con(1, 22), 'roto'); assert.equal(await con(1, 255), 'roto'); assert.equal(await con(3, 2), 'roto'); assert.equal(await leeReto(await deflata([...b, 0]), largo), 'roto'); assert.equal(await leeReto(await deflata([...b.slice(0, 7), 255, 255, 255, 255, 255]), largo), 'roto');
  const bomba = await deflata(new Array(3e6).fill(0)); assert.ok(bomba.length < LARGO); assert.equal(await leeReto(bomba, largo), 'roto');
});
test('un reto de un mapa ya rehecho, o de otra versión del formato, se dice aparte', async () => { const b = await infla(await cifraReto(falsa())); assert.equal(b[2], rev('w1l1')); for (const i of [0, 2]) assert.equal(await leeReto(await deflata(b.map((x, k) => (k === i ? x + 1 : x))), largo), 'viejo'); });
test('el enlace deja fuera lo que hubiera en la dirección', () => { const u = new URL('https://a.b/juego/?q=2&nivel=3#otra'), e = enlace('abc-_9', u); assert.equal(e, 'https://a.b/juego/#reto=abc-_9'); assert.equal(textoDe(new URL(e).hash), 'abc-_9'); assert.equal(textoDe('#otra'), null); assert.equal(iniciales('NEB'), 'NEB'); for (const q of ['NE', 'NEBE', 'ÑAA', 3, null]) assert.equal(iniciales(q), undefined); });
test('la semilla sale de la fecha en horario universal, y con ella los mapas y las cartas', () => {
  assert.equal(hoy(Date.UTC(2026, 11, 29, 23, 59)), '2026-12-29'); assert.equal(hoy(Date.UTC(2026, 11, 30, 0, 0)), '2026-12-30'); assert.equal(semillaDe('2026-12-29'), 429446651);
  const l = Array.from({ length: 365 }, (_, i) => semillaDe(hoy(Date.UTC(2027, 0, 1 + i)))); assert.equal(new Set(l).size, 365); assert.ok(l.every((z) => Number.isInteger(z) && z >= 0 && z < 1e9));
  const dado = (z: number) => () => { z = (Math.imul(z, 1103515245) + 12345) & 0x7fffffff; return z / 0x7fffffff; }; assert.deepEqual(ruta(dado(l[3]!)), ruta(dado(semillaDe('2027-01-04')))); assert.deepEqual(cartasDe({}, dado(l[3]!), [], MODS), cartasDe({}, dado(l[3]!), [], MODS));
  assert.ok(new Set(l.map((z) => ruta(dado(z)).join())).size > 200, 'los días se parecen demasiado'); assert.equal(rotuloDia('2026-12-29', 'es'), '29 dic'); assert.equal(rotuloDia('2026-12-29', 'en'), '29 Dec');
});
test('racha: días seguidos, viva hasta que acaba hoy, y una partida de ayer acabada hoy cuenta para ayer', () => {
  assert.equal(racha([], '2027-01-02'), 0); assert.equal(racha(['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-02'), 3); assert.equal(racha(['2026-12-30', '2027-01-01', '2027-01-02'], '2027-01-02'), 2); assert.equal(racha(['2026-12-30'], '2027-01-02'), 0);
  const n = (fecha: string, mapas: number, derribos = 9, completa = false, tiempo = 300) => ({ fecha, mapas, derribos, tiempo, completa }); let r = apunta(undefined, n('2027-01-01', 3)); assert.ok(r.record); r = apunta(r.dia, n('2027-01-01', 2)); assert.ok(!r.record && r.dia.mejor!.mapas === 3); r = apunta(r.dia, n('2027-01-01', 7, 1, true)); assert.ok(r.record); r = apunta(r.dia, n('2027-01-01', 7, 1, true, 290)); assert.ok(r.record);
  r = apunta(r.dia, n('2027-01-03', 1)); assert.ok(r.record); assert.equal(racha(r.dia.dias, '2027-01-03'), 1); r = apunta(r.dia, n('2027-01-02', 6)); assert.ok(!r.record); assert.equal(r.dia.mejor!.fecha, '2027-01-03'); assert.equal(racha(r.dia.dias, '2027-01-03'), 3);
});
test('lo guardado del día se lee con cuidado, y una partida a medias recuerda de qué día es', () => {
  for (const q of [undefined, null, 5, 'x', {}, { dias: 4 }]) assert.equal(leeDia(q), undefined); assert.deepEqual(leeDia({ dias: ['2027-01-01', '2027-02-31', '<b>', 4, '2027-01-01'], mejor: { fecha: 'x', mapas: 1 } }), { dias: ['2027-01-01'] }); assert.ok(!esDia('2027-13-01'));
  const p = { semilla: 5, larga: false, tramo: 0, vidas: 3, equipo: {}, orden: [], hay: ['arco'], cartas: ['arco'], tiradas: 1, hechos: 1, derribos: 0, tiempo: 60, carga: 0, barra: [0, 12, 0], sumada: false, fecha: '' }; assert.equal(leePartida({ ...p, dia: '2026-12-29' })!.dia, '2026-12-29'); assert.ok(!('dia' in leePartida(p)!)); assert.ok(!('dia' in leePartida({ ...p, dia: '<img>' })!));
});
