// Banco del hielo: un lago de 60 × 1200 m para mirarlo de cerca. ?hora=dia|noche &h=altura &v=velocidad &cab=grados hacia abajo
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { hielo, normalHielo } from './hielo.ts';
import { bloqueHielo } from './hielo-bloque.ts';
import { tempano, carambano } from './tempanos.ts';
import { uFogCol, uFogSun, uSun, uZen } from './environment.ts';
const { uv, clamp } = TSL as any, P = new URLSearchParams(location.search), num = (k: string, d: number) => +(P.get(k) ?? d), noche = P.get('hora') === 'noche', W = window as any;
const r = new THREE.WebGPURenderer({ antialias: true }); await r.init(); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; document.body.append(r.domElement);
const e = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 3000), hdr = await new HDRLoader().loadAsync('/arte/hdri/w2.hdr'); hdr.mapping = THREE.EquirectangularReflectionMapping; e.background = e.environment = hdr; e.environmentIntensity = noche ? 0.035 : 0.5; e.backgroundIntensity = noche ? 0.03 : 0.5;
const sol = new THREE.DirectionalLight(noche ? 0x9fc4ff : 0xffd0a0, noche ? 0.7 : 4); sol.position.set(-40, 22, -60); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 200 }); e.add(sol, sol.target);
const g = new THREE.PlaneGeometry(60, 1200, 1, 60); g.rotateX(-Math.PI / 2); const uva = g.attributes.uv!; for (let i = 0; i < uva.count; i++) uva.setXY(i, uva.getX(i) * 60, uva.getY(i) * 1200);
const m = new THREE.MeshStandardNodeMaterial(), I = hielo({ u: uv(), polvo: num('polvo', 0.6), hondo: num('hondo', 2.4) }); m.colorNode = I.col; m.roughnessNode = clamp(I.rough, 0.035, 1); m.normalNode = normalHielo(I.nxy, uv()); const lago = new THREE.Mesh(g, m); lago.receiveShadow = true; e.add(lago);
for (let i = 0; i < 40; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.7, 0.4), new THREE.MeshStandardNodeMaterial({ color: i % 2 ? 0x222222 : 0xb03018 })); b.position.set(i % 2 ? 6 : -6, 0.85, 580 - i * 30); b.castShadow = true; e.add(b); }
// bloques: témpanos a los lados, un muro y una fila de carámbanos delante
uSun.value.set(-40, 22, -60).normalize(); const kk = noche ? 0.05 : 1; uFogCol.value.setRGB(0.3 * kk, 0.36 * kk, 0.45 * kk); uFogSun.value.setRGB(1 * kk, 0.7 * kk, 0.45 * kk); uZen.value.setRGB(0.1 * kk, 0.17 * kk, 0.3 * kk);
const mb = bloqueHielo({ grosor: 2, alta: !P.has('baja') }), mc = bloqueHielo({ grosor: 0.35, nieve: 0, alta: !P.has('baja') }), suelto = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, e0 = 1, gy = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.setScalar(e0); o.rotation.y = gy; o.renderOrder = 900; o.castShadow = true; e.add(o); };
for (let i = 0; i < 14; i++) suelto(tempano(i), mb, (i % 2 ? 1 : -1) * (4.5 + (i * 2.7) % 5), -0.3, 440 - i * 7, 1.6 + (i * 1.37) % 2.4, i); for (let i = 0; i < 9; i++) suelto(carambano(i), mc, -2 + i * 0.5, 3.4, 443, 0.7 + (i * 0.37) % 0.8, i);
{ const v = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.3, 0.5), new THREE.MeshStandardNodeMaterial({ color: 0x552211 })); v.position.set(0, 3.5, 443); e.add(v); }
const pon = (s: number) => { cam.position.set(num('x', 0), num('h', 1.2), 590 - s); cam.rotation.set(-num('cab', 14) * Math.PI / 180, 0, 0); sol.position.set(-40, 22, 590 - s - 60); sol.target.position.set(0, 0, 590 - s - 10); };
let s = num('s', 20), t0 = performance.now(); W.__s = (v: number) => { s = v; }; W.__n = 0;
r.setAnimationLoop(() => { const t = performance.now(); s += num('v', 0) * (t - t0) / 1000; t0 = t; pon(s % 1100); r.render(e, cam); W.__n++; W.__ready = W.__n > 3; });
