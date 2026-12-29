/** Aspecto de cada mundo: luz, niebla, clima y materiales de pista. */
export interface WorldLook {
  name: string; hdr: string; skyGain: number; envGain: number; sun: [number, number, number]; sunCol: number; sunI: number;
  fog: number; fogSun: number; fogD: number; fogH: number; fogBase: number;
  deck: string; deckTint: number; side: string; sideTint: number; trim: string; line: number; accent: number;
  weather: 'none' | 'snow' | 'spores' | 'dust' | 'ash' | 'rain' | 'motes'; exposure: number; sat: number; lift: number; wet: number; hdrAz: number; zenith: number; ring: string; inlay: number; grade: [number, number, number];
  /** Objetivo de claridad del ojo y cuánto puede abrirse o cerrarse. */
  key: number; eye: [number, number]; tint: number; shadow: [number, number, number]; light: [number, number, number]; acts: Act[];
}
/** Una hora del día dentro del nivel. `at` va de 0 (salida) a 1 (meta); lo que no se dice, sale del aspecto base. Solo son uniformes. */
export interface Act { at: number; sunCol?: number; sunI?: number; env?: number; fog?: number; fogSun?: number; fogD?: number; sky?: number; tint?: number; zenith?: number; shadow?: [number, number, number]; light?: [number, number, number]; key?: number; sat?: number }
export const WORLDS: WorldLook[] = [
  // el sol va de tres cuartos o de lado donde interesa ver los materiales y que las sombras crucen la pista; a contraluz (z muy negativa) se quedan los ocasos, por las siluetas y el reflejo en el suelo
  { name: 'Arrecife de nubes', hdr: 'w1', hdrAz: 34.2, skyGain: 0.62, envGain: 0.3, sun: [0.9, 0.36, -0.26], sunCol: 0xffb070, sunI: 9.5, zenith: 0x1a56a8, fog: 0x6f8fc4, fogSun: 0xffb27c, fogD: 0.0004, fogH: 0.0035, fogBase: -40, deck: 'metal_painted', deckTint: 0x5a6468, inlay: 0x24d6c8, side: 'coral', sideTint: 0xff8a78, trim: 'brass', line: 0xff6a4a, accent: 0x3ff0d8, ring: 'coral_arch', weather: 'spores', exposure: 1.0, sat: 1.14, lift: -0.012, wet: 0.3, grade: [1.04, 0.99, 1.0], key: 0.2, eye: [0.7, 1.5], tint: 0xffffff, shadow: [0.9, 0.97, 1.12], light: [1.05, 1, 0.94], acts: [] },
  { name: 'Astillero helado', hdr: 'w2', hdrAz: -11, skyGain: 0.36, envGain: 0.27, sun: [-0.93, 0.24, -0.22], sunCol: 0xff9a58, sunI: 11, zenith: 0x123a70, fog: 0x3f6ea6, fogSun: 0xffa468, fogD: 0.0008, fogH: 0.008, fogBase: -30, deck: 'grate', deckTint: 0x66747e, inlay: 0xff7426, side: 'metal_plate', sideTint: 0x8fb4cc, trim: 'ice', line: 0x57cfff, accent: 0xff9a3c, ring: 'hull_rib', weather: 'snow', exposure: 1.0, sat: 1.14, lift: -0.008, wet: 0.35, grade: [0.98, 1, 1.05], key: 0.19, eye: [0.7, 1.5], tint: 0xffffff, shadow: [0.88, 0.98, 1.16], light: [1.07, 1, 0.92], acts: [] },
  { name: 'La Montaña Caída', hdr: 'w3', hdrAz: 38.6, skyGain: 0.6, envGain: 0.34, sun: [0.7, 0.68, 0.12], sunCol: 0xffbe72, sunI: 13, zenith: 0x1f5f7a, fog: 0x3d7f86, fogSun: 0xffc478, fogD: 0.0005, fogH: 0.0035, fogBase: -60, deck: 'sandstone', deckTint: 0x8a7a68, inlay: 0x3ff0a8, side: 'rock', sideTint: 0xb59a7c, trim: 'brass', line: 0xc8f04a, accent: 0x2ff5b0, ring: '', weather: 'dust', exposure: 0.95, sat: 1.16, lift: -0.005, wet: 0, grade: [1.04, 1, 0.94], key: 0.18, eye: [0.7, 1.5], tint: 0xffffff, shadow: [0.9, 1.03, 1.06], light: [1.07, 1.01, 0.9], acts: [] },
  { name: 'Cinturón de asteroides', hdr: 'w4', hdrAz: 0, skyGain: 7.5, envGain: 5.4, sun: [-0.92, 0.3, 0.16], sunCol: 0xffdcb0, sunI: 17, zenith: 0x04060f, fog: 0x10204a, fogSun: 0xa0522c, fogD: 0.00016, fogH: 0, fogBase: 0, deck: 'metal_plate', deckTint: 0x59626e, inlay: 0x2c86ff, side: 'rock', sideTint: 0xa07c66, trim: 'brass', line: 0xffb02e, accent: 0x3fa8ff, ring: 'ring_segment', weather: 'dust', exposure: 1.05, sat: 1.14, lift: 0, wet: 0, grade: [1.02, 1, 1.04], key: 0.13, eye: [0.75, 1.3], tint: 0xffffff, shadow: [0.86, 0.97, 1.2], light: [1.05, 1, 0.94], acts: [] },
  { name: 'Forja estelar', hdr: 'w5', hdrAz: 78.7, skyGain: 0.26, envGain: 0.3, sun: [0.6, 0.2, -0.77], sunCol: 0xff9a5a, sunI: 9, zenith: 0x0a4658, fog: 0x16262e, fogSun: 0xd8501c, fogD: 0.0011, fogH: 0.009, fogBase: -30, deck: 'metal_plate', deckTint: 0x4c5358, inlay: 0xff7a2a, side: 'basalt', sideTint: 0x7a7c84, trim: 'steel', line: 0xff4a1a, accent: 0x25e8ff, ring: 'press_frame', weather: 'ash', exposure: 1.0, sat: 1.12, lift: 0, wet: 0.2, grade: [1, 1, 1.02], key: 0.13, eye: [0.75, 1.35], tint: 0xffffff, shadow: [0.86, 1.04, 1.14], light: [1.07, 1, 0.92], acts: [] },
  { name: 'Ciudad en la tormenta', hdr: 'w6', hdrAz: 31.7, skyGain: 0.1, envGain: 0.22, sun: [-0.86, 0.5, -0.2], sunCol: 0x86b4ff, sunI: 2.3, zenith: 0x07131f, fog: 0x10243a, fogSun: 0xa8327e, fogD: 0.0015, fogH: 0.006, fogBase: -70, deck: 'asphalt', deckTint: 0x767c88, inlay: 0x30d8ff, side: 'concrete', sideTint: 0x707a98, trim: 'steel', line: 0xff2f92, accent: 0x20dcff, ring: 'truss_bridge', weather: 'rain', exposure: 1.25, sat: 1.16, lift: 0.002, wet: 1, grade: [1, 0.98, 1.06], key: 0.12, eye: [0.8, 1.35], tint: 0xffffff, shadow: [0.86, 1.02, 1.16], light: [1.05, 0.99, 0.97], acts: [] },
  { name: 'Horizonte', hdr: 'w7', hdrAz: 37.9, skyGain: 0.21, envGain: 0.23, sun: [0.62, 0.17, -0.76], sunCol: 0xffa066, sunI: 8, zenith: 0x171050, fog: 0x3a2f86, fogSun: 0xff8a58, fogD: 0.0005, fogH: 0.006, fogBase: -40, deck: 'steel', deckTint: 0x565068, inlay: 0x9ffbe0, side: 'basalt', sideTint: 0x7a6cb0, trim: 'brass', line: 0x6ff5cc, accent: 0xff7ac0, ring: 'ring_segment', weather: 'motes', exposure: 0.98, sat: 1.14, lift: -0.012, wet: 0.2, grade: [1.02, 0.98, 1.05], key: 0.13, eye: [0.75, 1.4], tint: 0xffffff, shadow: [0.92, 0.95, 1.16], light: [1.07, 1, 0.93], acts: [] },
];

type Hour = Partial<WorldLook> & { acts: Act[] };
/** Tres horas por mundo, una por nivel: sol, aire y guion de color propios. */
const HOURS: Hour[][] = [
  [ // arrecife: mañana de coral y turquesa · mediodía tras la tormenta · ocaso carmesí que acaba en noche viva
    { acts: [{ at: 0 }, { at: 0.35, fog: 0x4f9ac8, sunI: 11, sky: 0.7 }, { at: 0.6, fogD: 0.0009, fog: 0x8a86b8, fogSun: 0xff9a80, sunI: 6 }, { at: 0.82, fogSun: 0xffa050, sunCol: 0xff9a50, sunI: 12, zenith: 0x1a3f98 }, { at: 1, sunI: 13 }] },
    { sun: [-0.78, 0.6, 0.12], sunCol: 0xfff0d8, zenith: 0x0d4aa0, fog: 0x3f8fc0, fogSun: 0xd8f0ff, sunI: 10.5, acts: [{ at: 0, sky: 0.36, sunI: 4, fog: 0x4a6a88, fogD: 0.0009 }, { at: 0.3 }, { at: 0.65, fog: 0x2fa0b8 }, { at: 1, sunCol: 0xffd8a0, fogSun: 0xffd0a0 }] },
    { sun: [0.62, 0.13, -0.77], sunCol: 0xff7a48, zenith: 0x1a1a6a, fog: 0x5a5298, fogSun: 0xff7050, acts: [{ at: 0 }, { at: 0.4, sunCol: 0xff5a3a, fogSun: 0xff5038 }, { at: 0.7, sunI: 5, sky: 0.26, fog: 0x2a3a80, fogSun: 0xd84a78, zenith: 0x0c1048, key: 0.13 }, { at: 1, sunI: 3.4, sky: 0.15, fog: 0x14305e, fogSun: 0x9a4aa8, zenith: 0x060a30, key: 0.1 }] },
  ],
  [ // astillero: sol raso de invierno · ventisca de acero · noche polar con soldaduras
    { acts: [{ at: 0 }, { at: 0.4, fogD: 0.0013, fog: 0x587ca4, sunI: 7 }, { at: 0.7, sunCol: 0xff7a3a, fogSun: 0xff8448, sunI: 13 }, { at: 1 }] },
    { sun: [0.85, 0.32, -0.42], sunCol: 0xffc890, sunI: 10, fog: 0x3a72b8, fogSun: 0xffd0a0, fogD: 0.0011, zenith: 0x12407c, acts: [{ at: 0 }, { at: 0.45, fogD: 0.0017, sunI: 7, fog: 0x2f62a4, fogSun: 0xb8d8ff, sunCol: 0xe4ecff }, { at: 0.75, fogD: 0.0008, sunI: 13, sunCol: 0xffa860, fogSun: 0xffa868 }, { at: 1, sunI: 12 }] },
    { sun: [-0.6, 0.42, -0.68], sunCol: 0x9ac4ff, sunI: 5, fog: 0x16304e, fogSun: 0x5a90d0, skyGain: 0.12, zenith: 0x04102a, key: 0.11, acts: [{ at: 0 }, { at: 0.5, fog: 0x1a4a58, fogSun: 0x58d0c0, zenith: 0x043028 }, { at: 0.85, sunCol: 0xffa060, fogSun: 0xff8050, sky: 0.22, sunI: 7 }, { at: 1, sunI: 9 }] },
  ],
  [ // montaña: sol bajo a cuchillo sobre sombra azul · selva inundada a contraluz · hora azul con brasas
    { sun: [-0.913, 0.31, 0.262], sunCol: 0xffbe78, sunI: 16, skyGain: 0.5, zenith: 0x1a4a98, fog: 0x7d9fd0, fogSun: 0xffbe7a, fogD: 0.0006, fogH: 0.004, line: 0xffb42e, accent: 0x8fd4ff, inlay: 0xffb648, deckTint: 0x86807a, shadow: [0.84, 0.97, 1.2], light: [1.09, 1.01, 0.88], acts: [{ at: 0 }, { at: 0.42, fog: 0x8aa6cc }, { at: 0.7, sunCol: 0xffb060, fogSun: 0xffb068 }, { at: 1, sunCol: 0xffa04c, fogSun: 0xffa05c, fog: 0x7c86c0, sunI: 17 }] },
    { sun: [-0.76, 0.3, -0.575], sunCol: 0xffe0a0, sunI: 14, skyGain: 0.42, zenith: 0x0d5a5c, fog: 0x74a893, fogSun: 0xfff0b4, fogD: 0.0008, fogH: 0.009, line: 0xf4e27a, accent: 0x34f0a4, inlay: 0xe8dc80, deckTint: 0x70786c, shadow: [0.92, 1.03, 1.02], light: [1.04, 1.03, 0.9], acts: [{ at: 0, fog: 0x5c9084 }, { at: 0.4 }, { at: 0.75, fog: 0x7ab2a4, sunI: 16 }, { at: 1, fogSun: 0xffe08a, sunCol: 0xffd080 }] },
    { sun: [0.72, 0.42, -0.55], sunCol: 0x8fb0ff, sunI: 4.2, skyGain: 0.13, envGain: 0.2, zenith: 0x16244e, fog: 0x3c4f78, fogSun: 0xff8448, fogD: 0.0008, fogH: 0.006, line: 0xff8a2a, accent: 0x5aa2ff, inlay: 0xff9038, deckTint: 0x707488, key: 0.12, shadow: [0.92, 0.97, 1.1], light: [1.1, 1, 0.9], acts: [{ at: 0 }, { at: 0.5, fog: 0x2e4268 }, { at: 1, fog: 0x3c4674, fogSun: 0xff7a40 }] },
  ],
  [ // cinturón: sol blanco y rasante · cara azul · eclipse de brasa
    { acts: [{ at: 0 }, { at: 0.5, fog: 0x3a2a60, fogD: 0.0003 }, { at: 1, sunCol: 0xffc080 }] },
    { sun: [0.86, 0.42, 0.1], sunCol: 0xbcd8ff, fog: 0x0e3a5c, fogSun: 0x3a90d8, acts: [{ at: 0 }, { at: 0.45, sunCol: 0xffd0a0, fogD: 0.0004, fog: 0x2a2050, fogSun: 0xc06038 }, { at: 1 }] },
    { sun: [-0.5, 0.16, -0.85], sunCol: 0xff9a58, fog: 0x2a1428, fogSun: 0xff6a30, fogD: 0.0003, acts: [{ at: 0 }, { at: 0.4, sunI: 6, sky: 4 }, { at: 0.7, sunI: 20, sunCol: 0xffb070 }, { at: 1, sunI: 22 }] },
  ],
  [ // forja: acero y ascua · humo verde de cobre · estrella al desnudo
    { acts: [{ at: 0 }, { at: 0.4, fog: 0x241a20, fogSun: 0xff5a18, sunI: 6 }, { at: 0.7, fog: 0x103a44, sunI: 11 }, { at: 1, fogSun: 0xff7028, sunI: 13 }] },
    { sun: [-0.66, 0.34, -0.67], sunCol: 0xffc48a, fog: 0x143830, fogSun: 0xb8a030, zenith: 0x0c4a3c, acts: [{ at: 0 }, { at: 0.5, fog: 0x0c2c3a, fogD: 0.0007, fogSun: 0xff7428, sunCol: 0xffa468 }, { at: 1, fog: 0x103444, fogSun: 0xffa050 }], fogH: 0.0055 },
    { sun: [0.45, 0.26, -0.86], sunCol: 0xffd0a0, sunI: 14, fog: 0x1c1430, fogSun: 0xff6a3a, zenith: 0x180c48, acts: [{ at: 0, sunI: 8 }, { at: 0.5, fogD: 0.0008, fog: 0x141c44, fogSun: 0xff5a1c }, { at: 0.8, sunI: 18 }, { at: 1, sunI: 20 }], fogH: 0.0055 },
  ],
  [ // ciudad: noche de cian y magenta · lluvia de ámbar · madrugada verde con el cielo roto
    { acts: [{ at: 0 }, { at: 0.35, fog: 0x0c2e3c, fogSun: 0x2a9ab8 }, { at: 0.7, fog: 0x24163e, fogSun: 0xd83a8a }, { at: 1 }] },
    { sun: [0.84, 0.45, -0.3], sunCol: 0xffb070, sunI: 2.2, fog: 0x1c1e2a, fogSun: 0xd87828, zenith: 0x0a0c14, acts: [{ at: 0 }, { at: 0.5, fog: 0x0e2838, fogSun: 0xff9040, fogD: 0.0021 }, { at: 1, fog: 0x2a1626, fogSun: 0xff6038 }] },
    { sun: [-0.85, 0.34, -0.35], sunCol: 0x9affd8, sunI: 3.6, fog: 0x0c2a2a, fogSun: 0x48c8a0, zenith: 0x041a18, acts: [{ at: 0 }, { at: 0.45, fog: 0x141c3c, fogSun: 0x9a48d8 }, { at: 0.8, fogSun: 0xff9a68, sunCol: 0xffb890, sunI: 6, sky: 0.2 }, { at: 1, sunI: 8, sky: 0.26, fog: 0x2c3454 }] },
  ],
  [ // horizonte: ocaso del disco · marea violeta · el borde
    { acts: [{ at: 0 }, { at: 0.4, fog: 0x2a4a90, sunI: 9 }, { at: 0.75, fog: 0x4a2470, fogSun: 0xff6a48, sunI: 6 }, { at: 1, sunI: 11 }] },
    { sun: [-0.92, 0.3, -0.1], sunCol: 0xffc8a8, fog: 0x1c4a78, fogSun: 0xff9ac0, zenith: 0x0a2058, acts: [{ at: 0 }, { at: 0.5, fog: 0x30307c, fogD: 0.001 }, { at: 1, fogSun: 0xffa070 }] },
    { sun: [0.5, 0.12, -0.86], sunCol: 0xff8048, fog: 0x1c1448, fogSun: 0xff6030, zenith: 0x06041c, skyGain: 0.14, key: 0.11, acts: [{ at: 0 }, { at: 0.5, sunI: 5, fog: 0x100c30 }, { at: 0.8, sunI: 12 }, { at: 1, sunI: 15 }] },
  ],
];
export const lookOf = (world: number, k: number): WorldLook => ({ ...WORLDS[world]!, ...HOURS[world]![k % 3]! });
