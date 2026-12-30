/** La foto del gran momento en los resultados: papel revelado, pegado con cinta al borde del panel, con su botón para guardarla. */
import type { Foto } from '../run/instante.ts';
import { L } from './i18n.ts';
import './revelado.css';

export function revela(donde: HTMLElement, f: Foto, nombre: string, id: string): { boton: HTMLElement; guarda: () => void } {
  const e = document.createElement('figure'), cv = document.createElement('canvas'), pie = document.createElement('figcaption'), b = document.createElement('button'), m = `${Math.round(f.s).toLocaleString(L.locale)} m`;
  e.className = 'ec-papel'; cv.width = f.bm.width; cv.height = f.bm.height; cv.getContext('2d')!.drawImage(f.bm, 0, 0);
  const n = document.createElement('b'), k = document.createElement('small'); n.textContent = nombre; k.textContent = m; pie.append(n, k); b.textContent = L.result.foto; e.append(cv, pie, b); donde.insertBefore(e, donde.querySelector('.ec-menu')); // en vertical va en su sitio, dentro de la columna; en ancho, a la derecha
  return { boton: b, guarda: () => cv.toBlob((q) => { if (!q) return; const a = document.createElement('a'), u = URL.createObjectURL(q); a.href = u; a.download = `stellar-zero-${id}-${Math.round(f.s)}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }, 'image/png') };
}
