// Los grandes momentos (src/fx/remate.ts): las cuentas por metros, sin gráfica.
import * as THREE from 'three/webgpu';
import { fase, rem, remates } from '../../src/fx/remate.ts';
let mal = 0; const ok = (q: string, v: boolean, d: unknown = '') => { if (!v) mal++; console.log(`${v ? 'bien' : 'MAL '}  ${q} ${d}`); };
const g = { at: 1000 }, F = (x: number) => fase(g, x);
ok('lejos no hay nada', !F(-330).on && !F(560).on && F(-330).sube === 0);
ok('la sombra adelanta a la nave antes del golpe', F(-300).cabeza < 0 && F(-120).cabeza > 0 && F(0).cabeza > 380);
ok('la sombra se va por delante al salir', F(200).cola < 0 && F(260).cola === 0 && F(400).cola > 700, `${F(400).cola.toFixed(0)} m`);
ok('el rumor crece hasta el silencio', F(-250).sube < F(-150).sube && F(-150).sube < F(-60).sube && F(-60).sube > 0.6, F(-60).sube.toFixed(2));
ok('silencio justo antes', F(-20).calla === 1 && F(-20).sube < 0.15 && F(-50).calla === 0 && F(5).calla === 0);
ok('cristal: limpio antes, cubierto dentro, limpio después', F(-10).cristal === 0 && F(60).cristal > 0.85 && F(455).cristal < 0.02);
ok('la luz deslumbra solo al salir', F(100).sale === 0 && F(290).sale > 0.9 && F(505).sale < 0.02);
const p = new THREE.Vector3(), f = new THREE.Vector3(0, 0, -1), paso = (s: number, vivo = true) => remates.mueve(s, 1 / 60, p.set(0, 0, -s), f, vivo);
remates.limpia(); remates.pon({ at: 1000, cristal: 'ceniza', tinte: [1.2, 0.8, 0.5] }); remates.pon({ at: 3000, dentro: 100 }); let golpes = 0, salidas = 0, tope = 0; for (let s = 500; s < 3600; s += 80 / 60) { paso(s); golpes += rem.golpe ? 1 : 0; salidas += rem.sale ? 1 : 0; tope = Math.max(tope, rem.tiembla); }
ok('un golpe y una salida por momento', golpes === 2 && salidas === 2, `${golpes} y ${salidas}`); ok('el temblor no se desmanda', tope < 0.9, tope.toFixed(2)); ok('al acabar queda todo a cero', rem.sube === 0 && rem.expo === 1 && rem.tinte.x === 1 && rem.ceniza === 0);
paso(900); paso(1050); ok('al reaparecer dentro no hay golpe', rem.golpe === 0 && rem.ceniza > 0.8 && rem.tinte.z < 0.6); paso(1051, false); ok('con la nave perdida, nada', rem.ceniza === 0 && rem.expo === 1); remates.limpia(); paso(1000); ok('al cambiar de nivel no queda ninguno', rem.sube === 0);
console.log(mal ? `${mal} fallos` : '0 fallos'); process.exit(mal ? 1 : 0);
