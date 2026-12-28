// Luces que se prestan de un nivel a otro. three ordena las variables de cada sombreador por antigüedad: con luces nuevas en cada nivel, el mismo material salía con otro texto y se compilaba entero otra vez.
import * as THREE from 'three/webgpu';
const P: THREE.PointLight[] = [], S: THREE.SpotLight[] = []; let p = 0, s = 0;
const libre = <T extends THREE.Light>(l: T, c: THREE.ColorRepresentation, i: number): T => { l.removeFromParent(); l.position.set(0, 0, 0); l.color.set(c); l.intensity = i; l.visible = true; l.userData.prestada = true; return l; };
/** Las del nivel anterior quedan libres. Se llama antes de montar el siguiente. */
export const soltarLuces = () => { p = s = 0; for (const l of [...P, ...S]) { l.removeFromParent(); if (l instanceof THREE.SpotLight) l.target.removeFromParent(); } };
/** Como `new THREE.PointLight(…)`. */
export const punto = (c: THREE.ColorRepresentation, i: number, d: number, k: number) => { const l = libre((P[p++] ??= new THREE.PointLight()), c, i); l.distance = d; l.decay = k; return l; };
/** Como `new THREE.SpotLight(…)`. */
export const foco = (c: THREE.ColorRepresentation, i: number, d: number, a: number, b: number, k: number) => { const l = libre((S[s++] ??= new THREE.SpotLight()), c, i); l.distance = d; l.angle = a; l.penumbra = b; l.decay = k; l.shadow.needsUpdate = true; return l; };
