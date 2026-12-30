// Planta de un mapa: por dónde va en el mundo, rumbo, altura y cuánto se acerca a sí mismo. Uso: node tools/bot/planta.ts <índice>
import { LEVELS, TALLER } from '../../src/levels/index.ts'; import { Curve } from '../../src/track/curve.ts';
const lv = [...LEVELS, ...TALLER][+process.argv[2]!]!(), cu = new Curve(lv.curve, lv.length), o = new Float64Array(12), P: number[][] = [];
for (let s = 0; s < lv.length; s += 20) { cu.at(s, 0, 0, o, true); P.push([s, o[0]!, o[1]!, o[2]!, (Math.atan2(o[9]!, -o[11]!) * 180) / Math.PI, (Math.asin(o[10]!) * 180) / Math.PI]); }
for (let i = 0; i < P.length; i += 10) console.log(P[i]!.map((v) => String(Math.round(v)).padStart(6)).join(' '), [...lv.sections].reverse().find((q) => q.s <= P[i]![0]!)?.name);
console.log('largo', lv.length); for (const a of P) for (const b of P) if (b[0]! > a[0]! + 200 && (a[0]! / 20) % 4 === 0) { const d = Math.hypot(a[1]! - b[1]!, a[3]! - b[3]!), h = a[2]! - b[2]!; if (d < 45 && Math.abs(h) < 90) console.log('se cruza', a[0], b[0], 'altura', Math.round(h)); }
