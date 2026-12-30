/** Textos de los retos por enlace, el reto del día y la tarjeta, en los dos idiomas. */
import { getLang } from '../ui/i18n.ts';
const es = {
  teReta: (q: string) => `${q} te reta`, en: 'Mapa', suya: 'Su tiempo', tuya: 'Tu marca', sinMarca: 'Sin correr', acepta: 'Aceptar', luego: 'Ahora no', corre: 'Corres contra su nave. Sin conexión con nadie: su vuelta viene dentro del enlace.', cerrado: 'Aún no lo has abierto. Este reto te deja correrlo igual.', ayudas: 'Corrió con ayudas',
  ganas: (t: string) => `Ganas por ${t} s`, faltan: (t: string) => `Te faltan ${t} s`, empate: 'Empate a la centésima', contra: (q: string, t: string) => `${q} hizo ${t}`, retar: 'Retar', devolver: 'Devolver el reto', copiado: 'Enlace copiado. Pégalo donde quieras: quien lo abra correrá contra tu vuelta.', aMano: 'El navegador no deja copiar. Aquí está el enlace, ya seleccionado:', falla: 'No se ha podido preparar el enlace.',
  roto: 'El enlace del reto está incompleto', viejo: 'Ese reto es de una versión anterior del mapa',
  firma: 'Tus iniciales', firmaNota: 'Las verá quien abra tu reto.', firmaLista: 'Listo', firmaFila: ['Iniciales', 'Con las que firmas tus retos.'] as [string, string], poner: 'Poner',
  dia: 'Reto del día', diaNota: 'La misma Huida para todo el mundo, con todas las piezas abiertas. Cambia cada día.', diaNada: 'Hoy aún no la has corrido', diaMejor: (m: number, d: number) => `Hoy: ${m} de 7 mapas, ${d} derribos`, diaHecha: (t: string) => `Hoy: completada en ${t}`, racha: (n: number) => `${n} días seguidos`, otraDia: 'Otra vez',
  tarjeta: 'Tarjeta', guardar: 'Guardar imagen', copiarImagen: 'Copiar imagen', copiarTexto: 'Copiar texto', volver: 'Volver', guardada: 'Guardada en tus descargas', copiada: 'Copiada', noCopia: 'El navegador no deja copiar. Guárdala.', pinta: 'Preparando la tarjeta…',
  mapas: 'mapas', derribos: 'derribos', tiempo: 'tiempo', gana: 'Escapaste', pierde: 'Te atrapó', deja: 'En plena huida', linea: (que: string, m: string, d: number, t: string) => `Stellar Zero, ${que}: ${m} mapas, ${d} derribos en ${t}`,
};
const en: typeof es = {
  teReta: (q) => `${q} challenges you`, en: 'Map', suya: 'Their time', tuya: 'Your best', sinMarca: 'Not raced', acepta: 'Accept', luego: 'Not now', corre: 'You race their ship. Nobody is online: their run travels inside the link.', cerrado: 'You have not unlocked it yet. This challenge lets you race it anyway.', ayudas: 'Raced with assists',
  ganas: (t) => `You win by ${t} s`, faltan: (t) => `${t} s short`, empate: 'Dead heat', contra: (q, t) => `${q} did ${t}`, retar: 'Challenge', devolver: 'Challenge back', copiado: 'Link copied. Paste it anywhere: whoever opens it races your run.', aMano: 'The browser will not let us copy. Here is the link, already selected:', falla: 'The link could not be prepared.',
  roto: 'The challenge link is incomplete', viejo: 'That challenge is from an older version of the map',
  firma: 'Your initials', firmaNota: 'Whoever opens your challenge will see them.', firmaLista: 'Done', firmaFila: ['Initials', 'How you sign your challenges.'], poner: 'Set',
  dia: 'Daily challenge', diaNota: 'The same Escape for everyone, with every part unlocked. New one each day.', diaNada: 'Not raced today', diaMejor: (m, d) => `Today: ${m} of 7 maps, ${d} kills`, diaHecha: (t) => `Today: completed in ${t}`, racha: (n) => `${n} days in a row`, otraDia: 'Again',
  tarjeta: 'Card', guardar: 'Save image', copiarImagen: 'Copy image', copiarTexto: 'Copy text', volver: 'Back', guardada: 'Saved to your downloads', copiada: 'Copied', noCopia: 'The browser will not let us copy. Save it instead.', pinta: 'Making the card…',
  mapas: 'maps', derribos: 'kills', tiempo: 'time', gana: 'You escaped', pierde: 'It got you', deja: 'Still running', linea: (que, m, d, t) => `Stellar Zero, ${que}: ${m} maps, ${d} kills in ${t}`,
};
export const TR = () => (getLang() === 'en' ? en : es);
