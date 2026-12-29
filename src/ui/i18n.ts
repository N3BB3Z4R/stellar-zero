/**
 * Textos visibles en español e inglés. `en` se declara con el tipo de `es`: si falta una clave, no compila.
 * Nombres de nivel y pistas en español salen de src/levels; aquí solo va su versión inglesa, por id.
 */
import type { ModId } from '../run/mods.ts';
export type Lang = 'es' | 'en';
type Three = [string, string, string];

const es = {
  locale: 'es-ES', decimal: ',', title: 'Stellar Zero',
  pct: (n: number) => `${n} %`,
  worlds: ['Arrecife de nubes', 'Astillero helado', 'La Montaña Caída', 'Cinturón de asteroides', 'Forja estelar', 'Ciudad en la tormenta', 'Horizonte'] as string[],
  bosses: ['La Reina Coral', 'Quijada de Hielo', 'El Viejo Derrumbe', 'Tragalunas', 'Madre Escoria', 'Don Apagón', 'El Último Acreedor'] as string[],
  keys: {
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Espacio', Escape: 'Esc', Enter: 'Intro', Backspace: 'Retroceso', Tab: 'Tab',
    ShiftLeft: 'Mayús izq', ShiftRight: 'Mayús der', ControlLeft: 'Ctrl izq', ControlRight: 'Ctrl der', AltLeft: 'Alt', AltRight: 'Alt Gr',
  } as Record<string, string>,
  actions: { left: 'Izquierda', right: 'Derecha', up: 'Acelerar', down: 'Frenar', jump: 'Saltar', turbo: 'Turbo', warp: 'Salto warp (La Huida)', restart: 'Reiniciar', pause: 'Pausa' },
  legend: { choose: 'Elegir', play: 'Jugar', back: 'Volver', change: 'Cambiar', resume: 'Continuar', levels: 'Niveles', tab: 'Q E  pestaña' },
  menu: { resume: 'Continuar', start: 'Empezar', levels: 'Niveles', settings: 'Ajustes', howto: 'Cómo se juega', back: 'Volver' },
  run: {
    title: 'La Huida', lema: 'Siete mundos seguidos con la Cosechadora detrás.', reglas: [['3', 'vidas', 'Cada mapa te da una más, hasta cinco. Vuelves en el último control.'], ['1 de 3', 'mejoras', 'Eliges una en cada taller. Se pierden al acabar la partida.'], ['0 m', 'no te dejes alcanzar', 'Si te muerde, pierdes un escudo. Sin escudo, una vida.']] as [string, string, string][],
    gatillo: 'Tu forma de volar es el gatillo', gatillos: [['Rebote perfecto', 'onda de choque'], ['Rozar un obstáculo', 'salva de cohetes'], ['Caída larga', 'golpe al suelo'], ['Turbo', 'doble cadencia']] as [string, string][],
    rutas: [['Ruta rápida', 'Un mapa al azar de cada mundo. Unos 10 minutos.'], ['Ruta completa', 'Los 21 mapas, uno detrás de otro. Unos 35 minutos.']] as [string, string][], aparte: 'Modo aparte: no cambia tus tiempos ni tus medallas', nunca: 'Sin estrenar',
    record: (m: number, of: number, d: number) => `Récord: ${m} de ${of} mapas, ${d} derribos`, completa: (t: string) => `Récord: completada en ${t}`, dos: (a: string, b: string) => `Récords: rápida ${a}, completa ${b}`,
    tramo: (n: number, of: number) => `Mapa ${n} de ${of}`, taller: 'Taller', elige: 'Elige una mejora', superado: (n: number) => `${n === 1 ? '1 mapa superado' : `${n} mapas superados`}`, vida: '+1 vida', vidasLlenas: 'Vidas al máximo', siguiente: 'Siguiente', nueva: 'Nueva', nivel: (n: number) => `Nivel ${n}`, otra: 'Otras tres', quedan: (n: number): string => (n === 0 ? 'gastada' : n === 1 ? 'queda 1' : `quedan ${n}`), equipo: 'Llevas puesto', nada: 'Nave de serie',
    piezas: (n: number, of: number) => `Piezas del taller: ${n} de ${of}`, faltan: (n: number): string => (n === 1 ? 'con 1 punto de medalla más' : `con ${n} puntos de medalla más`), todas: 'Todas abiertas', abierta: 'Nueva pieza para La Huida',
    tipos: { arma: 'Arma', casco: 'Casco', motor: 'Motor', rara: 'Rara' },
    warp: 'Warp', m: 'm', mordida: (n: number) => `¡Te ha mordido! ${n > 1 ? `Quedan ${n} escudos` : n === 1 ? 'Queda 1 escudo' : 'Sin escudo'}`, cable: 'Cable de rescate', burbuja: 'Burbuja recuperada', warpListo: (k: string) => `Warp listo: ${k}`, onda: 'Onda de choque', ariete: (n: number): string => (n === 0 ? 'Reventado: era el último ariete' : n === 1 ? 'Reventado: queda 1 ariete' : `Reventado: quedan ${n} arietes`), golpe: 'Golpe al suelo', vidas: (n: number) => (n === 1 ? 'Última vida' : `Quedan ${n} vidas`),
    fin: { gana: 'Has escapado', pierde: 'Te han cazado', deja: 'Huida abandonada', mapas: 'Mapas', derribos: 'Derribos', tiempo: 'Tiempo', mejoras: 'Mejoras', record: 'Nuevo récord', otra: 'Otra huida', menu: 'Volver al menú' }, abandonar: 'Abandonar la huida',
    mods: {
      enjambre: ['Enjambre', (n: number) => `${n} microcohetes cada 4 segundos. Con un roce, salva doble.`], lanza: ['Lanza térmica', (_: number, k: number) => ['', 'Un rayo que funde lo que tengas delante.', 'Funde bastante más deprisa y llega más lejos.', 'Atraviesa a todos los que pille en línea.'][k]!], arco: ['Arco eléctrico', (n: number) => `Un rayo que salta entre ${n} enemigos.`],
      minas: ['Minas', (n: number) => `Las sueltas solo: cada una empuja a la Cosechadora ${n} m.`], drones: ['Escolta', (n: number) => (n === 1 ? 'Un dron te sigue y dispara por su cuenta.' : `${n} drones te siguen y disparan por su cuenta.`)], onda: ['Rebote de choque', (n: number) => `Tus rebotes perfectos barren ${n} m a la redonda.`],
      canon: ['Cañón rotativo', (n: number) => `${n} balas por segundo al de delante, y más cuanto más corres.`], ariete: ['Ariete', (n: number) => `Revientas de frente ${n === 1 ? 'un obstáculo' : `${n} obstáculos`} por mapa en vez de estrellarte.`], repuesto: ['Casco de repuesto', (n: number) => `${n} vidas ahora mismo, aunque pases de cinco.`],
      burbuja: ['Burbuja', (n: number) => `Un escudo más. Recuperas uno cada ${n} segundos.`], cable: ['Cable de rescate', (n: number) => (n === 1 ? 'Te recoge de una caída por mapa.' : `Te recoge de ${n} caídas por mapa.`)],
      warp: ['Salto warp', (n: number, _: number, c: number, t: string) => `${n} m a través de huecos y muros con ${t}. Se carga con ${c} derribos.`], salto: ['Segundo salto', (n: number) => (n === 1 ? 'Un salto más en pleno aire.' : 'Dos saltos más en pleno aire.')], turbina: ['Sobrealimentación', (n: number) => `El turbo gasta un ${n} % menos y empuja más.`], iman: ['Imán de celdas', (n: number) => `Las celdas vienen a ti desde ${n} m más lejos.`],
      deposito: ['Depósito', (n: number) => `El combustible te dura un ${n} % más.`], quillas: ['Quillas', (n: number) => `A más de 85 m/s pierdes un ${n} % menos de agarre.`], muelles: ['Muelles', (n: number) => `El margen del rebote perfecto es un ${n} % más ancho.`],
      furia: ['Furia', () => 'Con el turbo, tus armas disparan al cuádruple, no al doble.'], cadena: ['Reacción en cadena', () => 'Los que revientan dañan a los de al lado el doble de lejos y el doble de fuerte.'],
    } as Record<ModId, [string, (n: number, nivel: number, carga: number, tecla: string) => string]>,
  },
  replay: 'Repetición',
  photo: [['Arrastrar', 'girar'], ['Rueda', 'distancia'], ['W A S D', 'mover'], ['Q E', 'inclinar'], ['Z X', 'zoom'], ['Intro', 'guardar foto'], ['Esc', 'volver']],
  pause: { title: 'Pausa', photo: 'Modo foto', restart: 'Reiniciar', quit: 'Salir al selector' },
  levels: {
    world: (n: number) => `Mundo ${n}`, points: (got: string, max: number) => `${got} / ${max} puntos de medalla`,
    unbuilt: 'En obras', unbuiltBody: 'Este trazado todavía no está construido.', locked: 'Cerrado. Termina el nivel anterior para abrirlo.',
    best: 'Mejor tiempo', none: 'Sin recorrer', tank: 'Depósito', chain: 'Cadena', medal: 'Medalla', assisted: 'Con ayudas',
    para: ['', 'Para el bronce', 'Para la plata', 'Para el oro'] as string[], atajos: 'Atajos', deAtajos: (a: number, b: number) => `${a} de ${b}`, totalAtajos: (got: string, max: number) => `${got} / ${max} atajos`,
  },
  medals: { none: 'Sin medalla', bronze: 'Bronce', silver: 'Plata', gold: 'Oro' },
  result: {
    finish: 'Meta', record: 'Nuevo récord', versus: (d: string) => `${d} s sobre tu mejor`, assisted: 'Con ayudas: sin medalla',
    tank: 'Depósito', tankGoal: 'reserva de 25', chain: 'Cadena', chainGoal: 'cadena de 3', shield: 'Escudo', shieldGoal: 'intacto',
    next: 'Siguiente nivel', again: 'Repetir',
    caza: (d: number): string => (d < 28 ? 'Por los pelos' : d < 60 ? 'Muy cerca' : 'Con aire de sobra'), maquina: (d: number) => `a ${d} m de la máquina`, derribos: 'Derribos', derribosDe: 'saqueadores', atajos: 'Atajos', atajosTodos: 'todos', atajosFaltan: (n: number): string => (n === 1 ? 'te queda 1' : `te quedan ${n}`),
  },
  settings: {
    title: 'Ajustes', tabs: ['Gráficos', 'Comodidad', 'Ayudas', 'Sonido', 'Teclas'] as string[], no: 'No', yes: 'Sí', noMedal: 'sin medalla',
    language: ['Idioma / Language', 'Cambia al momento.'] as [string, string],
    quality: ['Calidad', 'Automática ajusta la calidad a tu equipo. La jugabilidad es la misma en las cuatro.'] as [string, string],
    qualities: ['Auto', 'Baja', 'Media', 'Alta', 'Ultra'] as string[],
    scale: ['Resolución interna', 'Bájala si no llegas a 60 fotogramas por segundo.'] as [string, string],
    showFps: ['Mostrar fps', 'Contador de fotogramas por segundo durante la carrera.'] as [string, string],
    panel: ['Panel', 'Completo: salpicadero de lado a lado. Compacto: aparatos sueltos en el marco y más pista a la vista.'] as [string, string],
    paneles: ['Completo', 'Compacto'] as string[],
    gen: ['Generar fotogramas', 'Calcula uno de cada dos e inventa el intermedio con el movimiento de la imagen. Automático lo usa solo en pantallas de más de 100 Hz.'] as [string, string],
    auto: 'Automático',
    motionBlur: ['Desenfoque de movimiento', 'A cero, imagen nítida a cualquier velocidad.'] as [string, string],
    shake: ['Vibración de cámara', 'Sacudidas al aterrizar, rozar y acelerar.'] as [string, string],
    fov: ['Campo de visión', 'Más amplio da más sensación de velocidad; más estrecho, menos mareo.'] as [string, string],
    bounceRing: ['Anillo de rebote', 'Anillo bajo la nave que se cierra al llegar lo alto del botecito.'] as [string, string],
    ghost: ['Nave fantasma', 'Muestra tu mejor carrera corriendo a tu lado.'] as [string, string],
    colorblind: ['Modo daltónico', 'Refuerza cada superficie con dibujo y relieve, no solo con color.'] as [string, string],
    wideWindow: ['Ventana ampliada', 'El rebote perdona más. Las carreras con ayudas se guardan, pero sin medalla.'] as [string, string],
    slow: ['Velocidad al 85 %', 'Todo el juego va más despacio. Las carreras con ayudas se guardan, pero sin medalla.'] as [string, string],
    raiders: ['Saqueadores', 'Bandas que te atacan y la Cosechadora, que devora la pista detrás de ti y te caza si vas demasiado lento. No quitan escudo ni tiempo.'] as [string, string],
    checkpoints: ['Puntos de control', 'Al estrellarte vuelves al último arco cruzado. Para conseguir medalla hay que llegar sin reaparecer.'] as [string, string],
    volumeHelp: 'Todo el sonido se sintetiza en directo.',
    volumes: { master: 'General', engine: 'Motor', music: 'Música', fx: 'Efectos' },
    keysHelp: 'Pulsa Intro y después la tecla nueva. Esc cancela. El mando funciona sin configurar; el turbo va en el gatillo o botón derecho.',
    waitKey: 'Pulsa una tecla', restore: ['Restaurar teclas', 'Vuelve a las teclas de serie.', 'Restaurar'] as Three,
  },
  howto: {
    bounce: ['El rebote', 'Al caer, la nave da un botecito. <b>Pulsa salto durante el botecito</b>: cuanto más cerca de lo alto, más vuelas. Antes de tocar no sirve. Mantenerlo pulsado encadena saltos normales, sin premio.'] as [string, string],
    diagonal: ['La diagonal', 'El rumbo <b>se decide al despegar</b>; en el aire casi no se corrige. Al tocar suelo vuelve a mandar la flecha. Cada contacto son dos decisiones: salto y dirección.'] as [string, string],
    fuel: ['Acelerador y depósito', 'El depósito <b>se vacía con el tiempo</b>, no con la distancia. Ir a tope llega con más margen, pero alarga los saltos y los cambios de carril. El acelerador se queda donde lo dejas.'] as [string, string],
    turbo: (key: string, v: number) => `<b>Turbo (${key} o gatillo derecho)</b>: mientras lo mantienes subes a ${v} m/s y el depósito se quema muy deprisa.`,
    more: [
      ['s-imp', 'Impulso', 'Flechas de luz a favor. Te lanza: sirve para tomar carrera antes de un salto largo.'], ['s-fre', 'Caucho', 'Bandas rojas en contra. Frena y mata el rebote: úsalo para aterrizar y ordenarte.'],
      ['s-res', 'Resonante', 'Latón con ondas. Aquí el rebote sale más alto.'], ['s-esc', 'Escarcha', 'Hielo. La nave tarda en cambiar de rumbo y en parar.'], ['s-ima', 'Imán', 'Acero a rayas. No hay botecito y el salto se queda corto.'], ['s-bra', 'Brasa', 'Roca fundida. Quema el escudo si te quedas: pasa o sáltala.'],
      ['s-cp', 'Puntos de control', 'Arcos con número. Al cruzarlos se guarda la partida; los ves venir en la brújula de arriba.'], ['s-fon', 'A fondo', 'Si el cartel pide una velocidad, el hueco no se pasa por debajo de ella. En verde, salta.'],
    ] as [string, string, string][],
    tabs: ['Pilotar', 'Escapar'] as string[],
    atajos: ['Atajos', 'Un dron con <b>panel verde</b> anuncia la rampa: súbela y caerás en una ruta más rápida. Si te quedas corto, vuelves a la calzada. <b>Con tres rayas en el panel</b> la rampa no empuja: trae velocidad y salta en el borde.'] as [string, string],
    alturas: ['Suelo más alto', '<b>Flechas amarillas y negras</b>: la pista sigue ahí arriba, salta antes de llegar a la placa. <b>Rojo y blanco</b>: ese muro no se puede saltar, cambia de carril.'] as [string, string],
    huida: ['La Huida', 'Siete mundos seguidos con tres vidas, y una mejora a elegir después de cada mapa. <b>Si la Cosechadora te alcanza, muerde</b>: primero un escudo y después una vida.'] as [string, string],
    mas: [
      ['saq', 'Saqueadores', 'Te rodean y disparan, pero no quitan escudo ni tiempo. Tu nave les responde sola.'], ['jefe', 'Caudillos', 'El tercer mapa de cada mundo tiene el suyo, con barra de vida.'],
      ['coz', 'La Cosechadora', 'Cuanto más lento vas, más cerca la ves en el monitor trasero. <b>Si te quedas por debajo de 250 km/h, te caza.</b>'], ['ata', 'Atajos encontrados', 'El selector de niveles apunta cuántos llevas en cada mapa.'],
    ] as [string, string, string][],
  },
  diagram: {
    pressTop: 'Pulsas en lo alto del botecito: salto grande', pressLand: 'Pulsas nada más tocar: salto normal',
    window: 'ventana', hop: 'botecito', jump: 'SALTO', takeoff: 'saltas', touch: 'tocas',
    hold: 'Flecha mantenida: sigue la diagonal', release: 'La sueltas: sales recto', reverse: 'La contraria: invierte el rumbo',
    track: 'Nivel de 5.400 m', tank: 'depósito', cell: (n: number) => `Cada celda devuelve +${n}`, turbo: 'turbo', dry: 'vacío',
    fastLane: 'ruta rápida', panel: 'Panel verde: ahí hay un atajo', stripesSlow: 'Tres rayas y vas lento: te quedas corto', stripesFast: 'Tres rayas y a fondo: llegas', yellowBlack: 'Amarillo y negro: salta', redWhite: 'Rojo y blanco: rodéalo', slowNear: 'Despacio, se te echa encima', bite: '¡Te muerde!', fastFar: 'A fondo, la dejas atrás',
  },
  hud: { boss: 'CAUDILLO', rear: 'vista trasera', chain: 'cadena', wrecks: (n: number) => `${n} ${n === 1 ? 'derribo' : 'derribos'}`, fin: { muro: 'contra el muro', vacio: 'al vacío', carambola: 'carambola', choque: 'embestida' }, gate: 'PUNTO DE CONTROL', faster: (k: number) => `¡A FONDO! ${k} KM/H`, needTurbo: (k: number) => `¡TURBO! ${k} KM/H`, fastOk: '¡SALTA!', saved: 'Guardado', toGate: (n: number, m: number) => `Control ${n} a ${m} m`, toEnd: (m: number) => `Meta a ${m} m`, attempt: (n: number) => `intento ${n}` },
  death: { choque: 'Choque', caida: 'Caída', vacio: 'Sin combustible', cazado: 'Devorado' },
  holo: { speed: 'km/h', fuel: 'carga', turbo: 'TURBO', shield: 'escudo', grav: 'gravedad', chain: 'rebote', time: 'tiempo', rival: 'fantasma' },
  toast: { perfect: 'Rebote perfecto', cell: (n: number) => `+${n} combustible`, cleanLanding: (n: number) => `Aterrizaje limpio +${n}`, shortcut: (d: number) => (d < 0.1 ? 'Atajo' : `Atajo −${d.toFixed(1).replace('.', ',')} s`), lowFuel: 'Combustible bajo', empty: 'Depósito vacío', hunted: '¡Acelera! Por debajo de 250 te caza' },
  loading: { surfaces: 'Superficies', ship: 'Nave' },
  error: {
    retry: 'Reintentar', webgpuTitle: 'Este navegador no tiene WebGPU', webgpuBody: 'Stellar Zero necesita Chrome o Edge al día, con la aceleración gráfica activada.', startTitle: 'No se pudo arrancar', lostTitle: 'La tarjeta gráfica ha dejado de responder', lostBody: 'Tus marcas están guardadas. Al reintentar se vuelve al menú.',
  },
  tuner: {
    title: 'Ajuste en vivo', reset: 'Restablecer', copy: 'Copiar JSON', copied: 'Copiado', failed: 'No se pudo copiar',
    groups: ['Simulación', 'Salto y rebote', 'Lateral', 'Borde', 'Velocidad', 'Combustible y escudo', 'Choque', 'Otros'] as string[],
  },
};
export type Dict = typeof es;

const en: Dict = {
  locale: 'en-US', decimal: '.', title: 'Stellar Zero',
  pct: n => `${n}%`,
  worlds: ['Cloud Reef', 'Frozen Shipyard', 'The Fallen Mountain', 'Asteroid Belt', 'Star Forge', 'Storm City', 'Horizon'],
  bosses: ['The Coral Queen', 'Icejaw', 'Old Rockfall', 'Moonswallower', 'Mother Slag', 'Don Blackout', 'The Last Creditor'],
  keys: {
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', Escape: 'Esc', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab',
    ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', AltRight: 'R Alt',
  },
  actions: { left: 'Steer left', right: 'Steer right', up: 'Throttle up', down: 'Throttle down', jump: 'Jump', turbo: 'Turbo', warp: 'Warp jump (The Escape)', restart: 'Restart', pause: 'Pause' },
  legend: { choose: 'Select', play: 'Play', back: 'Back', change: 'Change', resume: 'Resume', levels: 'Levels', tab: 'Q E  switch tab' },
  menu: { resume: 'Continue', start: 'Start', levels: 'Levels', settings: 'Settings', howto: 'How to play', back: 'Back' },
  run: {
    title: 'The Escape', lema: 'Seven worlds in a row with the Harvester behind you.', reglas: [['3', 'lives', 'Each map gives you one more, up to five. You come back at the last gate.'], ['1 of 3', 'upgrades', 'Pick one in every workshop. They are gone when the run ends.'], ['0 m', "don't get caught", 'A bite costs a shield. With no shield left, a life.']],
    gatillo: 'The way you fly is the trigger', gatillos: [['Perfect bounce', 'shock wave'], ['Near miss', 'rocket salvo'], ['Long fall', 'ground slam'], ['Turbo', 'double fire rate']],
    rutas: [['Quick route', 'One random map per world. About 10 minutes.'], ['Full route', 'All 21 maps, one after another. About 35 minutes.']], aparte: 'Separate mode: your times and medals stay as they are', nunca: 'Not played yet',
    record: (m, of, d) => `Best: ${m} of ${of} maps, ${d} kills`, completa: (t) => `Best: completed in ${t}`, dos: (a, b) => `Best: quick ${a}, full ${b}`,
    tramo: (n, of) => `Map ${n} of ${of}`, taller: 'Workshop', elige: 'Pick an upgrade', superado: (n) => (n === 1 ? '1 map cleared' : `${n} maps cleared`), vida: '+1 life', vidasLlenas: 'Lives full', siguiente: 'Next', nueva: 'New', nivel: (n) => `Level ${n}`, otra: 'Another three', quedan: (n) => (n === 0 ? 'used' : `${n} left`), equipo: 'Fitted', nada: 'Stock ship',
    piezas: (n, of) => `Workshop parts: ${n} of ${of}`, faltan: (n) => (n === 1 ? 'with 1 more medal point' : `with ${n} more medal points`), todas: 'All open', abierta: 'New part for The Escape',
    tipos: { arma: 'Weapon', casco: 'Hull', motor: 'Engine', rara: 'Rare' },
    warp: 'Warp', m: 'm', mordida: (n) => `It bit you! ${n > 0 ? `${n} ${n === 1 ? 'shield' : 'shields'} left` : 'No shield left'}`, cable: 'Rescue cable', burbuja: 'Bubble restored', warpListo: (k) => `Warp ready: ${k}`, onda: 'Shock wave', ariete: (n) => (n === 0 ? 'Smashed: that was the last ram' : `Smashed: ${n} ${n === 1 ? 'ram' : 'rams'} left`), golpe: 'Ground slam', vidas: (n) => (n === 1 ? 'Last life' : `${n} lives left`),
    fin: { gana: 'You got away', pierde: 'They caught you', deja: 'Run abandoned', mapas: 'Maps', derribos: 'Kills', tiempo: 'Time', mejoras: 'Upgrades', record: 'New best', otra: 'Another escape', menu: 'Back to menu' }, abandonar: 'Abandon the run',
    mods: {
      enjambre: ['Swarm', (n) => `${n} micro-rockets every 4 seconds. A near miss doubles the salvo.`], lanza: ['Heat lance', (_, k) => ['', 'A beam that melts whatever is ahead.', 'Melts much faster and reaches further.', 'Goes through everyone in line.'][k]!], arco: ['Arc lightning', (n) => `A bolt that jumps between ${n} enemies.`],
      minas: ['Mines', (n) => `Dropped for you: each one pushes the Harvester back ${n} m.`], drones: ['Escort', (n) => (n === 1 ? 'A drone follows you and fires on its own.' : `${n} drones follow you and fire on their own.`)], onda: ['Shock bounce', (n) => `Your perfect bounces sweep ${n} m around you.`],
      canon: ['Rotary cannon', (n) => `${n} rounds a second at whoever is ahead. The faster you fly, the faster it fires.`], ariete: ['Battering ram', (n) => `Smash head-on through ${n === 1 ? 'one obstacle' : `${n} obstacles`} per map instead of crashing.`], repuesto: ['Spare hull', (n) => `${n} lives right now, even past the limit of five.`],
      burbuja: ['Bubble', (n) => `One extra shield. You recover one every ${n} seconds.`], cable: ['Rescue cable', (n) => (n === 1 ? 'Catches you from one fall per map.' : `Catches you from ${n} falls per map.`)],
      warp: ['Warp jump', (n, _, c, t) => `${n} m through gaps and walls with ${t}. Charges with ${c} kills.`], salto: ['Second jump', (n) => (n === 1 ? 'One more jump in mid-air.' : 'Two more jumps in mid-air.')], turbina: ['Supercharger', (n) => `Turbo burns ${n}% less and pushes harder.`], iman: ['Cell magnet', (n) => `Cells come to you from ${n} m further away.`],
      deposito: ['Fuel tank', (n) => `Your fuel lasts ${n}% longer.`], quillas: ['Keels', (n) => `Above 85 m/s you lose ${n}% less grip.`], muelles: ['Springs', (n) => `The perfect-bounce window is ${n}% wider.`],
      furia: ['Fury', () => 'On turbo your weapons fire four times as fast, not twice.'], cadena: ['Chain reaction', () => 'Enemies that blow up hit the ones around them twice as far and twice as hard.'],
    },
  },
  replay: 'Replay',
  photo: [['Drag', 'orbit'], ['Wheel', 'distance'], ['W A S D', 'move'], ['Q E', 'tilt'], ['Z X', 'zoom'], ['Enter', 'save photo'], ['Esc', 'back']],
  pause: { title: 'Paused', photo: 'Photo mode', restart: 'Restart', quit: 'Quit to level select' },
  levels: {
    world: n => `World ${n}`, points: (got, max) => `${got} / ${max} medal points`,
    unbuilt: 'Coming soon', unbuiltBody: 'This track isn’t built yet.', locked: 'Locked. Finish the previous level to open it.',
    best: 'Best time', none: 'Not run yet', tank: 'Fuel left', chain: 'Chain', medal: 'Medal', assisted: 'Assisted',
    para: ['', 'To bronze', 'To silver', 'To gold'], atajos: 'Shortcuts', deAtajos: (a, b) => `${a} of ${b}`, totalAtajos: (got, max) => `${got} / ${max} shortcuts`,
  },
  medals: { none: 'No medal', bronze: 'Bronze', silver: 'Silver', gold: 'Gold' },
  result: {
    finish: 'Finish', record: 'New record', versus: d => `${d} s vs. your best`, assisted: 'Assists on: no medal',
    tank: 'Fuel left', tankGoal: '25 to spare', chain: 'Chain', chainGoal: '3 in a row', shield: 'Shield', shieldGoal: 'untouched',
    next: 'Next level', again: 'Retry',
    caza: d => (d < 28 ? 'By a whisker' : d < 60 ? 'Too close' : 'Room to spare'), maquina: d => `${d} m from the machine`, derribos: 'Takedowns', derribosDe: 'raiders', atajos: 'Shortcuts', atajosTodos: 'all of them', atajosFaltan: n => `${n} to find`,
  },
  settings: {
    title: 'Settings', tabs: ['Graphics', 'Comfort', 'Assists', 'Sound', 'Controls'], no: 'Off', yes: 'On', noMedal: 'no medal',
    language: ['Idioma / Language', 'Applies right away.'],
    quality: ['Quality', 'Auto matches your hardware. All four presets play exactly the same.'],
    qualities: ['Auto', 'Low', 'Medium', 'High', 'Ultra'],
    scale: ['Render scale', 'Lower it if you can’t hold 60 frames per second.'],
    showFps: ['Show FPS', 'Frame rate counter while racing.'],
    panel: ['Dashboard', 'Full: a console from side to side. Compact: loose gauges on the frame and more track in view.'],
    paneles: ['Full', 'Compact'],
    gen: ['Frame generation', 'Renders every other frame and builds the one in between from motion. Auto only uses it on displays above 100 Hz.'],
    auto: 'Auto',
    motionBlur: ['Motion blur', 'At zero the image stays sharp at any speed.'],
    shake: ['Camera shake', 'Jolts on landing, scraping and boosting.'],
    fov: ['Field of view', 'Wider feels faster; narrower is easier on the stomach.'],
    bounceRing: ['Bounce ring', 'A ring under the ship that closes as you reach the top of the hop.'],
    ghost: ['Ghost ship', 'Race alongside your best run.'],
    colorblind: ['Colorblind mode', 'Marks every surface with patterns and relief, not just color.'],
    wideWindow: ['Wide bounce window', 'The bounce is more forgiving. Assisted runs are saved, but earn no medal.'],
    slow: ['85% speed', 'The whole game runs slower. Assisted runs are saved, but earn no medal.'],
    raiders: ['Raiders', 'Gangs that attack you, and the Harvester, which eats the track behind you and catches you if you go too slowly. They cost you no shield and no time.'],
    checkpoints: ['Checkpoints', 'Crash and you return to the last gate you crossed. Medals need a run without respawning.'],
    volumeHelp: 'Every sound is synthesized live.',
    volumes: { master: 'Master', engine: 'Engine', music: 'Music', fx: 'Effects' },
    keysHelp: 'Press Enter, then the new key. Esc cancels. Gamepads work out of the box; turbo is on the right trigger or bumper.',
    waitKey: 'Press a key', restore: ['Reset controls', 'Back to the default keys.', 'Reset'],
  },
  howto: {
    bounce: ['The bounce', 'When you land, the ship does a little hop. <b>Press jump during the hop</b>: the closer to the top, the higher you fly. Pressing before touchdown does nothing. Holding the button chains plain jumps, with no bonus.'],
    diagonal: ['The diagonal', 'Your line is <b>locked in at takeoff</b>; you can barely correct it mid-air. On touchdown the arrow takes over again. Every contact is two calls: jump and direction.'],
    fuel: ['Throttle and fuel', 'Fuel <b>drains with time</b>, not distance. Flat out leaves more in the tank, but stretches your jumps and lane changes. The throttle stays where you leave it.'],
    turbo: (key, v) => `<b>Turbo (${key} or right trigger)</b>: hold it to push up to ${v} m/s, burning fuel fast.`,
    more: [
      ['s-imp', 'Boost', 'Light arrows pointing ahead. They launch you: use them for a run-up before a long jump.'], ['s-fre', 'Rubber', 'Red bands pointing back. They slow you and kill the bounce: land here to settle down.'],
      ['s-res', 'Resonant', 'Brass with ripples. Bounces go higher here.'], ['s-esc', 'Frost', 'Ice. The ship is slow to turn and slow to settle.'], ['s-ima', 'Magnet', 'Striped steel. No hop, and jumps come up short.'], ['s-bra', 'Ember', 'Molten rock. It burns your shield if you linger: cross it or jump it.'],
      ['s-cp', 'Checkpoints', 'Numbered arches. Crossing one saves your run; the compass at the top shows them coming.'], ['s-fon', 'Flat out', 'When the sign asks for a speed, you won’t clear the gap any slower. When it turns green, jump.'],
    ],
    tabs: ['Flying', 'Escaping'],
    atajos: ['Shortcuts', 'A drone with a <b>green panel</b> marks the ramp: take it and you land on a faster route. Come up short and you drop back to the road. <b>Three stripes on the panel</b> mean the ramp gives no push: bring speed and jump at the lip.'],
    alturas: ['Higher ground', '<b>Yellow and black arrows</b>: the track goes on up there, so jump before you reach the plate. <b>Red and white</b>: that wall can’t be jumped, so change lanes.'],
    huida: ['The Escape', 'Seven worlds in a row on three lives, with an upgrade to pick after every map. <b>If the Harvester reaches you, it bites</b>: first a shield, then a life.'],
    mas: [
      ['saq', 'Raiders', 'They swarm you and shoot, but cost you no shield and no time. Your ship fires back on its own.'], ['jefe', 'Warlords', 'The third map of every world has its own, with a health bar.'],
      ['coz', 'The Harvester', 'The slower you go, the closer it looms in the rear monitor. <b>Stay below 250 km/h and it catches you.</b>'], ['ata', 'Shortcuts found', 'Level select keeps count of how many you have in each map.'],
    ],
  },
  diagram: {
    pressTop: 'Press at the top of the hop: big jump', pressLand: 'Press right on touchdown: normal jump',
    window: 'window', hop: 'hop', jump: 'JUMP', takeoff: 'take off', touch: 'touchdown',
    hold: 'Arrow held: you keep the diagonal', release: 'Let go: you fly straight', reverse: 'Opposite arrow: you switch back',
    track: '5,400 m level', tank: 'fuel', cell: n => `Each cell gives back +${n}`, turbo: 'turbo', dry: 'empty',
    fastLane: 'fast route', panel: 'Green panel: shortcut ahead', stripesSlow: 'Three stripes, too slow: you fall short', stripesFast: 'Three stripes, flat out: you make it', yellowBlack: 'Yellow and black: jump', redWhite: 'Red and white: go around', slowNear: 'Slow down and it closes in', bite: 'It bites!', fastFar: 'Flat out, you lose it',
  },
  hud: { boss: 'WARLORD', rear: 'rear view', chain: 'chain', wrecks: n => `${n} ${n === 1 ? 'takedown' : 'takedowns'}`, fin: { muro: 'into the wall', vacio: 'over the edge', carambola: 'pile-up', choque: 'rammed' }, gate: 'CHECKPOINT', faster: k => `FLAT OUT! ${k} KM/H`, needTurbo: k => `TURBO! ${k} KM/H`, fastOk: 'JUMP!', saved: 'Saved', toGate: (n, m) => `Gate ${n} in ${m} m`, toEnd: m => `Finish in ${m} m`, attempt: n => `attempt ${n}` },
  death: { choque: 'Crashed', caida: 'Fell', vacio: 'Out of fuel', cazado: 'Devoured' },
  holo: { speed: 'km/h', fuel: 'fuel', turbo: 'TURBO', shield: 'shield', grav: 'gravity', chain: 'rebound', time: 'time', rival: 'ghost' },
  toast: { perfect: 'Perfect bounce', cell: n => `+${n} fuel`, cleanLanding: n => `Clean landing +${n}`, shortcut: d => (d < 0.1 ? 'Shortcut' : `Shortcut −${d.toFixed(1)} s`), lowFuel: 'Low fuel', empty: 'Tank empty', hunted: 'Speed up! Below 250 it catches you' },
  loading: { surfaces: 'Surfaces', ship: 'Ship' },
  error: {
    retry: 'Try again', webgpuTitle: 'This browser has no WebGPU', webgpuBody: 'Stellar Zero needs an up-to-date Chrome or Edge with hardware acceleration turned on.', startTitle: 'Couldn’t start the game', lostTitle: 'The graphics card stopped responding', lostBody: 'Your times are saved. Trying again takes you back to the menu.',
  },
  tuner: {
    title: 'Live tuning', reset: 'Reset', copy: 'Copy JSON', copied: 'Copied', failed: 'Copy failed',
    groups: ['Simulation', 'Jump and bounce', 'Steering', 'Edges', 'Speed', 'Fuel and shield', 'Crash', 'Other'],
  },
};

/** Nombre y pista en inglés por id de nivel. */
export const EN_LEVELS: Record<string, { name: string; hint: string }> = {
  w1l1: { name: 'First Bounce', hint: 'When you land, the ship does a little hop. Press jump at the top of the hop and you’ll fly higher.' },
  w1l2: { name: 'The Diagonal', hint: 'On touchdown the arrow decides: hold it to keep drifting across, let go to head straight.' },
  w1l3: { name: 'Loose Lanes', hint: 'A long fall powers up your next bounce. Use it.' },
  w2l1: { name: 'Black Ice', hint: 'On frost the ship keeps drifting after you let go of the arrow: correct early.' },
  w2l2: { name: 'Cranes', hint: 'Crane loads swing to the beat: go by the side they leave open.' },
  w2l3: { name: 'Beached Hulls', hint: 'No room to jump inside a hull: go in straight and low.' },
  w3l1: { name: 'The Summit', hint: 'Cracked slabs give way when you step on them: don’t linger.' },
  w3l2: { name: 'The Gorge', hint: 'The cave roof is low: keep the hop short and let go of jump early.' },
  w3l3: { name: 'The Glowing Valley', hint: 'Chain drop: every slab falls behind you. Pick your line before you bounce.' },
  w4l1: { name: 'Adrift', hint: 'Low gravity: every jump hangs longer. Tap the brake mid-air if you’re overshooting.' },
  w4l2: { name: 'The Vein', hint: 'Some rocks come flying in. Trust them: they always lock into place in time.' },
  w4l3: { name: 'The Hollow Core', hint: 'The track coils inside the asteroid. Your down never changes: follow the line.' },
  w5l1: { name: 'Presses', hint: 'The presses slam to the beat: listen to the pulse and go through the open side.' },
  w5l2: { name: 'Propellers', hint: 'The blades sweep one side, then the other. Don’t brake: pick a lane.' },
  w5l3: { name: 'Molten Pour', hint: 'The track burns and crumbles. The loop gives you speed: use it.' },
  w6l1: { name: 'Rooftops', hint: 'The wind shoves you mid-air: lean a little into it before you land.' },
  w6l2: { name: 'Broken Highway', hint: 'Bridges collapse behind you. Turbo on the straights, brake before the tunnel.' },
  w6l3: { name: 'The Tower', hint: 'The tower topples and its face becomes the track. Keep falling with it.' },
  w7l1: { name: 'Spiral', hint: 'The track winds around the planet. Don’t watch the horizon: watch the line.' },
  w7l2: { name: 'Tides', hint: 'Everything rises and falls to the beat. Bounce as the platform rises and you’ll go farther.' },
  w7l3: { name: 'Zero', hint: 'Everything you’ve learned, all at once, with no breather. Safe travels.' },
};

const DICTS: Record<Lang, Dict> = { es, en };
/** Idioma de serie, en cualquier navegador. El que se elige en Opciones se guarda con los demás ajustes y manda sobre este. */
export const LANG0: Lang = 'en';
let lang: Lang = LANG0;
/** Diccionario activo (enlace vivo: léelo en el momento de pintar). */
export let L: Dict = DICTS[LANG0];

export const getLang = (): Lang => lang;
export function setLang(l: Lang): void {
  lang = l; L = DICTS[l];
  if (typeof document !== 'undefined') { document.documentElement.lang = l; document.title = L.title; }
}
export const levelName = (id: string, spanish: string) => (lang === 'en' ? EN_LEVELS[id]?.name ?? spanish : spanish);
export const levelHint = (id: string, spanish: string) => (lang === 'en' ? EN_LEVELS[id]?.hint ?? spanish : spanish);
