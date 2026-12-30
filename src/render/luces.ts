// Luces que se prestan de un nivel a otro. three ordena las variables de cada sombreador por antigüedad: con luces nuevas en cada nivel, el mismo material salía con otro texto y se compilaba entero otra vez.
import * as THREE from 'three/webgpu';
const P: THREE.PointLight[] = [], S: THREE.SpotLight[] = []; let p = 0, s = 0;
const libre = <T extends THREE.Light>(l: T, c: THREE.ColorRepresentation, i: number): T => { l.removeFromParent(); l.position.set(0, 0, 0); l.color.set(c); l.intensity = i; l.visible = true; l.userData.prestada = true; return l; };
/** Las del nivel anterior quedan libres. Se llama antes de montar el siguiente. */
export const soltarLuces = () => { if (!P.length) { for (let i = 0; i < 6; i++) P.push(new THREE.PointLight()); for (let i = 0; i < 4; i++) S.push(new THREE.SpotLight()); } /* todas de una vez: three las recorre por antigüedad, y creadas según hacían falta cada mapa las tenía en otro orden y salía otro código */ p = s = 0; for (const l of [...P, ...S]) { l.removeFromParent(); if (l instanceof THREE.SpotLight) l.target.removeFromParent(); } };
/** Como `new THREE.PointLight(…)`. */
export const punto = (c: THREE.ColorRepresentation, i: number, d: number, k: number) => { const l = libre((P[p++] ??= new THREE.PointLight()), c, i); l.distance = d; l.decay = k; return l; };
/** Como `new THREE.SpotLight(…)`. */
export const foco = (c: THREE.ColorRepresentation, i: number, d: number, a: number, b: number, k: number) => { const l = libre((S[s++] ??= new THREE.SpotLight()), c, i); l.distance = d; l.angle = a; l.penumbra = b; l.decay = k; l.shadow.needsUpdate = true; return l; };
/** Todos los mapas con las mismas luces (unos traían cuatro puntos y otros cinco): si no, la nave, las trampas y los enemigos se compilaban otra vez al cambiar de mundo. Las que faltan se ponen apagadas. */
export const igualaLuces = (sc: THREE.Scene, n = 5) => { sc.traverse((o) => { if ((o as THREE.PointLight).isPointLight) n--; }); while (n-- > 0) { const l = punto(0, 0, 1, 2); l.position.y = -9000; sc.add(l); } };
