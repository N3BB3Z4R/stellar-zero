// Hilo aparte que hornea los sonidos y los va entregando; al acabar manda `null`.
import { recipes } from './bake.ts';
const w = self as unknown as { onmessage: ((e: MessageEvent<number>) => void) | null; postMessage(m: unknown, t?: Transferable[]): void };
w.onmessage = (e) => { for (const [k, f] of recipes(e.data)) { const r = f(); w.postMessage([k, r], r.map((d) => d.buffer)); } w.postMessage(null); };
