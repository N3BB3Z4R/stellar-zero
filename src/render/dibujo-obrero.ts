// Corre en otro hilo: calcula el dibujo de las nubes, lo entrega y se acaba.
import { dibujaNube } from './dibujo-calculo.ts';
const D = dibujaNube(); (self as any).postMessage(D, [D.buffer]);
