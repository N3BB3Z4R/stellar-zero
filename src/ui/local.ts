/** ¿Se juega en el propio ordenador o en la red de casa? Lo que solo sirve para probar no sale en la página pública. */
export const esLocal = (h: string) => /^(localhost|[\w-]+\.(localhost|local)|\[?::1\]?|127(\.\d{1,3}){3}|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})$/i.test(h);
/** Pantalla de dedos: es lo que decide el panel compacto y con qué calidad se empieza. */
export const esMovil = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
