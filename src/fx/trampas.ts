// La trampa de cada caudillo: qué cuelga del mundo y se le echa encima. Para afinar la de un mapa basta su fila. `pieza` es un modelo de arte/models; `ancho`, metros que ocupa de lado (se escala entero); `estira`, si hace falta, por ejes.
import * as THREE from 'three/webgpu';
export interface Trampa { pieza: string; ancho: number; /** metros sobre la pista a los que cuelga */ alto: number; giro?: [number, number, number]; estira?: [number, number, number]; /** cables que la sujetan; 0, nada: viene sola */ cables: number; /** vueltas que da al caer */ vuelca: number; /** de qué salta hecha: color de los trozos y del polvo */ polvo: number }
export const TRAMPAS: Trampa[] = [
  /* 0 arco de coral */ { pieza: 'coral_arch', ancho: 46, alto: 46, cables: 3, vuelca: 0.25, polvo: 0xe88a7a },
  /* 1 pesquero colgado */ { pieza: 'hull_wreck', ancho: 40, alto: 54, cables: 2, vuelca: 0.3, polvo: 0xc9d6dc },
  /* 2 cabeza de piedra */ { pieza: 'ruin_head', ancho: 30, alto: 50, cables: 2, vuelca: 0.3, polvo: 0xcbb89a },
  /* 3 asteroide */ { pieza: 'asteroid_a', ancho: 60, alto: 72, cables: 0, vuelca: 0.9, polvo: 0x8c8178 },
  /* 4 cuchara de metal */ { pieza: 'furnace', ancho: 30, alto: 48, giro: [0, 0, 0.5], cables: 2, vuelca: 0.4, polvo: 0xffa040 },
  /* 5 rótulo de azotea */ { pieza: 'billboard', ancho: 44, alto: 48, cables: 2, vuelca: 0.35, polvo: 0xb0b6c0 },
  /* 6 rascacielos del revés */ { pieza: 'tower_b', ancho: 24, alto: 60, giro: [Math.PI, 0, 0], cables: 0, vuelca: 0.3, polvo: 0x9aa4c0 },
  /* 7 compuerta */ { pieza: 'pre_compuerta', ancho: 54, alto: 56, estira: [1, 1.25, 1.3], cables: 4, vuelca: 0.18, polvo: 0x9a7650 },
  /* 8 ola con un barco dentro */ { pieza: 'hull_wreck', ancho: 44, alto: 48, cables: 0, vuelca: 0.3, polvo: 0xbfe4ee },
  /* 9 chimenea del Acorazado */ { pieza: 'aco_chimenea', ancho: 30, alto: 52, giro: [0, 0, 1.3], cables: 2, vuelca: 0.35, polvo: 0x8a7468 },
  /* 10 muela */ { pieza: 'gear', ancho: 40, alto: 50, cables: 2, vuelca: 0.8, polvo: 0xd8ccb0 },
  /* 11 tronco */ { pieza: 'column', ancho: 14, alto: 50, giro: [1.35, 0, 0], cables: 2, vuelca: 0.3, polvo: 0x9a7a50 },
  /* 12 módulo lunar */ { pieza: 'dish', ancho: 34, alto: 56, cables: 0, vuelca: 0.6, polvo: 0xc8c8cc },
  /* 13 peñasco helado */ { pieza: 'boulder_b', ancho: 32, alto: 52, cables: 2, vuelca: 0.7, polvo: 0xe6eef4 },
  /* 14 cornisa de nieve */ { pieza: 'cornisa', ancho: 44, alto: 48, cables: 0, vuelca: 0.3, polvo: 0xeaf4ff },
];
type C = CanvasRenderingContext2D;
const caja = (c: C, x: number, y: number, w: number, h: number) => c.strokeRect(x, y, w, h), raya = (c: C, ...p: number[]) => { c.beginPath(); c.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.stroke(); }, aro = (c: C, x: number, y: number, r: number, a = 0, z = 7) => { c.beginPath(); c.arc(x, y, r, a, z); c.stroke(); };
/** Los dibujos, en un cuadro de 200 por 130: el mismo en la placa del suelo y en el cartel de la trampa. */
const DIBUJO: ((c: C) => void)[] = [
  (c) => { aro(c, 100, 120, 80, Math.PI, 0); aro(c, 100, 120, 44, Math.PI, 0); raya(c, 20, 120, 56, 120); raya(c, 144, 120, 180, 120); }, (c) => { raya(c, 15, 60, 40, 112, 150, 112, 185, 55, 15, 60); raya(c, 70, 56, 70, 22, 115, 22, 115, 56); raya(c, 140, 55, 140, 12); }, (c) => { raya(c, 58, 30, 100, 8, 142, 30, 138, 92, 100, 124, 62, 92, 58, 30); raya(c, 72, 52, 90, 56); raya(c, 128, 52, 110, 56); raya(c, 100, 56, 94, 80, 106, 80); raya(c, 82, 98, 118, 98); }, (c) => { aro(c, 100, 68, 56); aro(c, 80, 55, 13); aro(c, 122, 85, 17); }, (c) => { raya(c, 30, 45, 170, 45); aro(c, 100, 45, 66, 0, Math.PI); raya(c, 100, 8, 100, 40); }, (c) => { caja(c, 15, 12, 170, 78); raya(c, 48, 90, 48, 126); raya(c, 152, 90, 152, 126); raya(c, 108, 24, 86, 54, 114, 50, 92, 80); }, (c) => { raya(c, 40, 8, 160, 8); raya(c, 58, 10, 58, 70, 78, 70, 78, 122, 122, 122, 122, 70, 142, 70, 142, 10); for (const y of [30, 50]) raya(c, 76, y, 124, y); raya(c, 94, 88, 106, 88); }, (c) => { caja(c, 30, 12, 140, 110); for (const y of [38, 66, 94]) raya(c, 30, y, 170, y); }, (c) => { raya(c, 10, 120, 40, 70, 90, 30, 140, 34, 160, 66, 130, 58, 118, 84, 140, 120, 190, 120); }, (c) => { c.beginPath(); c.ellipse(105, 60, 82, 36, 0, 0, 7); c.stroke(); aro(c, 55, 112, 13); aro(c, 105, 112, 13); aro(c, 155, 112, 13); }, (c) => { aro(c, 100, 66, 40); aro(c, 100, 66, 12); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; raya(c, 100 + Math.cos(a) * 42, 66 + Math.sin(a) * 42, 100 + Math.cos(a) * 60, 66 + Math.sin(a) * 60); } }, (c) => { aro(c, 40, 66, 34); aro(c, 40, 66, 14); raya(c, 40, 32, 180, 32, 180, 100, 40, 100); }, (c) => { caja(c, 60, 20, 80, 56); raya(c, 65, 78, 30, 122); raya(c, 135, 78, 170, 122); raya(c, 85, 78, 75, 100, 125, 100, 115, 78); },
  (c) => { aro(c, 100, 66, 34); for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3, x = Math.cos(a) * 58, y = Math.sin(a) * 58; raya(c, 100 - x, 66 - y, 100 + x, 66 + y); } },
  (c) => { raya(c, 20, 124, 20, 20, 120, 20, 176, 38, 182, 62, 140, 58, 84, 74, 66, 124); raya(c, 104, 70, 100, 100, 118, 66); raya(c, 146, 60, 148, 96, 162, 62); },
];
/** Cartel nuestro: el dibujo y una flecha hacia abajo, en blanco sobre cian. Se pinta al cargar. */
export function cartel(n: number): THREE.CanvasTexture {
  const l = document.createElement('canvas'); l.width = l.height = 256; const c = l.getContext('2d')!; c.fillStyle = '#02303c'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#39e6ff'; c.lineWidth = 12; c.strokeRect(10, 10, 236, 236); c.lineJoin = c.lineCap = 'round'; c.save(); c.translate(28, 26); c.strokeStyle = '#ffffff'; c.lineWidth = 13; DIBUJO[n]?.(c); c.restore();
  c.fillStyle = '#39e6ff'; c.beginPath(); c.moveTo(78, 176); c.lineTo(178, 176); c.lineTo(128, 232); c.fill(); const t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
