// Sound bench for the audio system (engine-lab.html).
import { GameAudio, type AudioEvent, type ShipAudio, type Volumes } from './audio.ts';
import { PARTES } from './canciones.ts';
import { MENU, SONGS } from './music.ts';
import type { P, Passer } from './passers.ts';

const audio = GameAudio.create();
const ship: ShipAudio = { speed: 0, load: 0.2, airborne: false, airTime: 0, fuel: 1, boost: 0, tunnel: 0, alive: true, vx: 0 };
const volumes: Volumes = { master: 1, engine: 1, music: 1, fx: 1 };
const $ = (id: string): HTMLElement => document.getElementById(id)!;

const sliders = new Map<string, (v: number) => void>();
function slider(parent: string, name: string, min: number, max: number, value: number, set: (v: number) => void): void {
  const label = document.createElement('label');
  const input = document.createElement('input');
  const out = document.createElement('output');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String((max - min) / 200);
  input.value = String(value);
  out.textContent = String(value);
  input.oninput = () => { out.textContent = Number(input.value).toFixed(2); set(Number(input.value)); };
  label.append(name, input, out);
  $(parent).append(label);
  sliders.set(name, (v) => { input.value = String(v); out.textContent = v.toFixed(2); set(v); });
}

function button(parent: string, name: string, act: () => void): void {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = () => { void audio.resume().then(() => { $('state').textContent = 'Audio activo.'; act(); }); };
  $(parent).append(b);
}

slider('ship', 'Velocidad (m/s)', 0, 135, 0, (v) => { ship.v = v; ship.speed = v <= 80 ? v : 80 + (v - 80) * 0.45; ship.boost = v > 95 ? 1 : 0; });
slider('ship', 'Carga del motor', 0, 1, 0.2, (v) => { ship.load = v; });
slider('ship', 'Combustible', 0, 1, 1, (v) => { ship.fuel = v; });
slider('ship', 'Impulso', 0, 1, 0, (v) => { ship.boost = v; });
slider('ship', 'Túnel', 0, 1, 0, (v) => { ship.tunnel = v; });
slider('ship', 'Giro (vx)', -15, 15, 0, (v) => { ship.vx = v; });
const toggle = (name: string, key: 'airborne' | 'alive'): void => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = ship[key];
  input.onchange = () => { ship[key] = input.checked; ship.airTime = 0; };
  label.append(name, input);
  $('ship').append(label);
};
let machine = 0; slider('ship', 'La máquina detrás', 0, 1, 0, (v) => { machine = v; });
toggle('En el aire', 'airborne');
toggle('Nave viva', 'alive');

// One-press comparisons of the engine's main moods.
let script: ReturnType<typeof setTimeout>[] = [];
const later = (ms: number, f: () => void): void => { script.push(setTimeout(f, ms)); };
function scene(speed: number, load: number): void {
  for (const id of script) clearTimeout(id);
  script = [];
  ship.airborne = false; ship.airTime = 0; ship.alive = true;
  const set = (n: string, v: number): void => sliders.get(n)!(v);
  set('Velocidad (m/s)', speed); set('Carga del motor', load); set('Impulso', 0); set('Giro (vx)', 0); set('Combustible', 1);
}
button('scenes', 'Ralentí', () => scene(0, 0.1));
button('scenes', 'Crucero', () => scene(50, 0.6));
button('scenes', 'Máximo', () => scene(100, 1));
button('scenes', 'Turbo', () => {
  scene(70, 0.8);
  later(600, () => { sliders.get('Impulso')!(1); sliders.get('Velocidad (m/s)')!(95); audio.event({ t: 'boost' }); });
  later(3200, () => { sliders.get('Impulso')!(0); sliders.get('Velocidad (m/s)')!(70); });
});
button('scenes', 'Giro', () => {
  scene(60, 0.7);
  later(500, () => sliders.get('Giro (vx)')!(-15));
  later(2000, () => sliders.get('Giro (vx)')!(15));
  later(3500, () => sliders.get('Giro (vx)')!(0));
});
button('scenes', 'Aterrizaje', () => {
  scene(60, 0.7);
  later(400, () => { ship.airborne = true; audio.event({ t: 'jump', q: 0.2, chain: 0 }); });
  later(1500, () => { ship.airborne = false; audio.event({ t: 'land', v: 18, surf: 'normal' }); });
});

// Enemigos de mentira que cruzan de verdad: posición respecto a la nave, en metros.
const foes: (Passer & { v: P; ttl: number })[] = [];
const foe = (k: string, x: number, y: number, z: number, vx: number, vz: number, ttl: number): void => { foes.push({ on: true, k, p: { x, y, z }, v: { x: vx, y: 0, z: vz }, ttl }); };
const boom = (k: number, d: number, pan = 0): AudioEvent => ({ t: 'boom', pan, dist: d / Math.sqrt(k), k });
let chain = 0;
const events: [string, () => AudioEvent][] = [
  ['Salto flojo', () => ({ t: 'jump', q: 0.2, chain: (chain = 0) })],
  ['Rebote perfecto (cadena)', () => ({ t: 'jump', q: 0.95, chain: chain++ })],
  ...['normal', 'impulso', 'escarcha', 'iman', 'resonante', 'brasa', 'cristal'].map((surf): [string, () => AudioEvent] => [`Aterrizaje ${surf}`, () => ({ t: 'land', v: 14, surf })]),
  ['Caída desde muy alto', () => ({ t: 'land', v: 34, surf: 'normal' })], ['Rampa', () => ({ t: 'launch', v: 14 })], ['Barrera del sonido', () => ({ t: 'barrier' })], ['Embestida', () => ({ t: 'ram', pan: 0.4, dist: 4 })],
  ['Explosión cerca', () => boom(1, 9, 0.3)], ['Explosión enorme', () => boom(4, 12)], ['Explosión lejana', () => boom(2, 140, -0.5)], ['Traca', () => { for (let i = 1; i < 16; i++) setTimeout(() => audio.event(boom(i === 7 ? 4 : 0.6 + (i % 3) * 0.4, 12 + ((i * 7) % 25), Math.sin(i * 2))), i * 130); return boom(1, 20); }],
  ['Roce', () => ({ t: 'graze' })], ['Por poco', () => ({ t: 'near' })], ['Célula', () => ({ t: 'cell' })],
  ['Choque', () => ({ t: 'crash' })], ['Caída', () => ({ t: 'fall' })], ['Sonido de turbo', () => ({ t: 'boost' })],
  ['Rotura', () => ({ t: 'shatter' })], ['Derrumbe', () => ({ t: 'collapse', pan: -0.4, dist: 20 })],
  ['Prensa', () => ({ t: 'machine', kind: 'press', pan: 0.3, dist: 10 })], ['Cuchilla', () => ({ t: 'machine', kind: 'blade', pan: -0.3, dist: 10 })],
  ['Grúa', () => ({ t: 'machine', kind: 'crane', pan: 0, dist: 10 })], ['Trueno', () => ({ t: 'thunder', dist: 200 })],
  ['Meta', () => ({ t: 'finish' })], ['Poco combustible', () => ({ t: 'lowfuel' })], ['Depósito vacío', () => ({ t: 'empty' })], ['Turbo sin salir', () => ({ t: 'tos' })],
  ['Inclinación', () => ({ t: 'tilt' })], ['Menú: mover', () => ({ t: 'ui', k: 'move' })], ['Menú: aceptar', () => ({ t: 'ui', k: 'ok' })], ['Menú: volver', () => ({ t: 'ui', k: 'back' })],
];
for (const [name, go] of [['Avispa de frente', () => foe('wasp', 4, 2.6, -180, 0, 107, 3)], ['Tres avispas', () => { for (let i = 0; i < 3; i++) foe('wasp', (i - 1) * 7 + 2, 3, -190 - i * 17, 0, 107, 3.5); }], ['Mastín te adelanta', () => foe('hound', -4.2, 0.3, 70, 0, -28, 6)], ['Camión te adelanta', () => foe('truck', 4.6, 0.4, 60, 0, -18, 7)], ['Buitre cruza', () => foe('vulture', -80, 8, -14, 34, 0, 5)]] as const) button('events', name, go);
for (const [name, make] of events) button('events', name, () => audio.event(make()));

let simStart = 0, desde = 0;
let playing = false;
const now = (): number => (performance.now() - simStart) / 1000;
const pon = (i: number, bar: number): void => { const { bpm } = SONGS[i]!; desde = (bar * 240) / bpm; audio.setWorld(i, bpm); simStart = performance.now() - desde * 1000; audio.startMusic(desde); playing = true; };
SONGS.slice(0, MENU).forEach((song, i) => { button('worlds', `${i}. ${song.name} (${song.bpm})`, () => pon(i, 0)); for (const [q, bar] of (PARTES[song.name] ?? []).slice(1, -1)) button('worlds', `… ${q}`, () => pon(i, bar)); });
// La capa del jefe, sobre lo que esté sonando: entra, pierde un sexto por botón y muere.
let vida = 0; button('worlds', 'Jefe: entra', () => { vida = 6; audio.jefe(1); }); button('worlds', 'Jefe: un sexto menos', () => { if (vida > 0) audio.jefe(--vida / 6); }); button('worlds', 'Jefe: se va', () => { vida = 0; audio.jefe(null); });
// Las reglas de la Selva y la Luna, y lo que cambia el oído entero.
for (const [n, k] of [['floja', 0.1], ['buena', 0.75], ['perfecta', 1]] as const) button('events', `Rama: salida ${n}`, () => { audio.rama('pisa', 0.3 + 0.7 * k); setTimeout(() => audio.rama('suelta', k), 1200); });
slider('ship', 'Cráter: altura', 0, 1, 0, (v) => audio.crater(v, 0.8)); slider('ship', 'Bajo el agua', 0, 1, 0, (v) => audio.sumerge(v)); slider('ship', 'Vacío', 0, 1, 0, (v) => audio.vacio(v)); slider('ship', 'Nieve honda', 0, 1, 0, (v) => audio.nieve(v)); slider('ship', 'Surco', 0, 1, 0, (v) => audio.surco(v)); slider('ship', 'Hielo', 0, 1, 0, (v) => audio.hielo(v)); button('events', 'Grieta que canta', () => audio.grieta(1)); button('events', 'Grieta lejos', () => audio.grieta(0.1, -0.7)); button('events', 'Placa que se rompe', () => audio.rompeHielo(0.3, 0.4)); button('events', 'Rompen el hielo por debajo', () => audio.rompeHielo(1)); button('worlds', 'Vacío: el del mundo', () => audio.vacio(null));
button('scenes', 'Diez segundos bajo el agua', () => { scene(70, 0.8); audio.sumerge(1); later(10000, () => audio.sumerge(0)); }); button('scenes', 'Vuelo largo', () => { scene(80, 0.8); ship.airborne = true; later(3000, () => { ship.airborne = false; audio.event({ t: 'land', v: 16, surf: 'normal' }); }); });
button('worlds', 'Música del menú', () => { audio.menuMusic(); playing = false; });
button('worlds', 'Parar música', () => { audio.stopMusic(); playing = false; });
let paused = false;
button('worlds', 'Pausa / seguir', () => { paused = !paused; audio.setPaused(paused); });
slider('mix', 'Intensidad', 0, 1, 0.5, (v) => audio.setIntensity(v));
for (const key of ['master', 'engine', 'music', 'fx'] as const) {
  const name = { master: 'Volumen general', engine: 'Motor', music: 'Música', fx: 'Efectos' }[key];
  slider('mix', name, 0, 1, 1, (v) => { volumes[key] = v; audio.setVolumes(volumes); });
}
$('start').onclick = () => { void audio.resume().then(() => { $('state').textContent = 'Audio activo.'; }); };

audio.onBeat = (b) => { $('state').textContent = `Audio activo. Pulso ${b}.`; };
setInterval(() => { if (playing && !paused) audio.syncMusic(now()); }, 1000);

// Level meter: taps the master output through the private graph (bench only).
let analyser: AnalyserNode | null = null;
let last = performance.now();
const samples = new Float32Array(2048);
function frame(t: number): void {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  ship.airTime = ship.airborne ? ship.airTime + dt : 0;
  audio.setShip(ship, dt); audio.roar(machine); for (const f of foes) { f.p.x += f.v.x * dt; f.p.z += f.v.z * dt; if ((f.ttl -= dt) < 0) f.on = false; } audio.traffic(foes, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, dt); for (let i = foes.length - 1; i >= 0; i--) if (!foes[i]!.on) foes.splice(i, 1);
  const inner = audio as unknown as { graph: { ctx: AudioContext; master: AudioNode } | null };
  if (!analyser && inner.graph) {
    analyser = inner.graph.ctx.createAnalyser();
    analyser.fftSize = 2048;
    inner.graph.master.connect(analyser);
  }
  if (analyser) {
    analyser.getFloatTimeDomainData(samples);
    let sum = 0, peak = 0;
    for (const v of samples) { sum += v * v; peak = Math.max(peak, Math.abs(v)); }
    const db = 10 * Math.log10(sum / samples.length + 1e-12);
    $('bar').style.width = `${Math.max(0, Math.min(100, (db + 60) / 60 * 100))}%`;
    $('level').textContent = `Nivel: ${db.toFixed(1)} dBFS, pico ${peak.toFixed(2)} (antes de la compresión)`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
(window as unknown as { audio: GameAudio }).audio = audio;
