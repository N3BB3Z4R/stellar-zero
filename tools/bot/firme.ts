// ¿Hay carril firme en cada tramo con marea? Recorre cada marea de metro en metro y dice dónde no queda losa seca (o suelo de otro piso) de 5,9 m o más, y dónde no se puede pasar rodando a la siguiente.
// Uso: node tools/bot/firme.ts "30 31 32"
import { TODOS } from '../../src/levels/index.ts';
for (const n of (process.argv[2] ?? '30 31 32').split(' ').map(Number)) {
  const lv = TODOS[n]!(); for (const m of lv.mareas ?? []) {
    let antes: [number, number][] = [], sin = 0, cambios = 0, minimo = 99, seg = 0; const mal: string[] = [];
    for (let s = m.s0 + 1; s < m.s1; s++) {
      const L = lv.blocks.filter((b) => b.role === 'floor' && !b.motion && !b.trigger && s >= b.s0 && s < b.s1 && (b.seco || (m.piso !== undefined && b.y0 < m.piso))).map((b) => [b.x0, b.x1] as [number, number]).filter(([a, b]) => b - a >= 5.9);
      if (!L.length) { sin++; seg++; if (seg > 25) mal.push(`${s} sin firme`); continue; } if (seg) { antes = []; seg = 0; }
      minimo = Math.min(minimo, Math.max(...L.map(([a, b]) => b - a))); if (antes.length && !L.some(([a, b]) => antes.some(([c, d]) => Math.min(b, d) - Math.max(a, c) > 3))) mal.push(`${s} no empalma`); if (JSON.stringify(L) !== JSON.stringify(antes)) cambios++; antes = L;
    }
    console.log(`${lv.id} ${m.s0}-${m.s1}: ${sin} m de hueco, ${cambios} cambios, mínimo ${minimo.toFixed(0)} m${mal.length ? ' · MAL ' + mal.slice(0, 6).join(', ') : ''}`);
  }
}
