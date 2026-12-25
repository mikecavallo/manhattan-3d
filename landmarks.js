// Landmark facades. Keyed by the city's building number (BIN). Every other building gets a typical facade for its type;
// these get their own bay widths, floor heights, window shapes, materials and night lighting.
// `f` lists facade types. A type with `from` takes over above that height (metres); `pick` chooses a type per wall.
// Geometry that boxes cannot describe (crowns, domes, porticos, statues) lives in monuments.js under the same number.

import { TOWERS, PIECE } from './towers.js';
const STONE = 3, OLD = 1, BRICK = 0, ROCK = 2, CAST = 4, METAL = 5;
// kind: 0 separate windows, 1 windows and spandrels in one tall recess, 2 triangles, 3 ripples, 4 ceramic rods, 5 ribs, 9 no windows
// trim: 0 plain, 1 sills, 2 stone courses, 3 both, 4 double-hung sashes
const D = { bay: 3, gf: 5, fh: 0, kind: 0, x: [.25, .75], y: [.2, .82], c: 0xc9bda6, mat: STONE, sp: 0x8d8a86, spm: 0, g: 0x6f7a80, refl: 0, n: 1, nv: 1, nh: 1, dep: .28, fr: 0x3a3a3a, fin: 0, rise: 0, arch: 0, trim: 0, base: 9, glow: 0, glowAt: 0, gnd: [.1, .9, .08, .84], sf: 0, bar: 0, home: 0, from: 0 };
const glass = o => ({ base: 5, mat: METAL, x: [.02, .98], y: [.012, .988], refl: 1, dep: .08, bar: .035, c: 0x9aa4aa, fr: 0x8f979b, g: 0x8fa6b5, gnd: [.03, .97, .04, .93], ...o });

const crown = 0xfff1d6;
export const LM = {
  1015862: { n: 'Empire State Building', f: [{ bay: 5.75, gf: 7.2, fh: 3.72, kind: 1, x: [.17, .83], y: [.30, .92], n: 2, c: 0xcdc1aa, sp: 0x76716c, spm: 1, fin: .10, fr: 0xb9babb, dep: .30, trim: 2, glow: 0xffffff, glowAt: 268, gnd: [.12, .88, .06, .86] }] },
  1036156: { n: 'Chrysler Building', f: [{ bay: 3.05, gf: 6.5, fh: 3.66, kind: 1, x: [.24, .76], y: [.26, .84], n: 2, c: 0xd3cfc6, mat: BRICK, sp: 0x77746f, fr: 0x55585a, dep: .22, trim: 1 }, { from: 92, bay: 2.55, gf: 92, fh: 3.62, kind: 1, x: [.20, .80], y: [.24, .82], n: 2, c: 0xd8d5cd, mat: BRICK, sp: 0x9b9893, fr: 0x55585a, dep: .22 }] },
  1016278: { n: 'Flatiron Building', f: [{ bay: 4.3, gf: 5.4, fh: 4.6, x: [.14, .86], y: [.12, .80], n: 2, c: 0xd3c4a8, dep: .5, trim: 3, fr: 0x4d4438, gnd: [.1, .9, .06, .86] }, { from: 18.6, bay: 2.75, gf: 18.6, fh: 3.63, x: [.27, .73], y: [.2, .80], c: 0xd9ccb2, dep: .36, trim: 5, fr: 0x5a4a38, base: 2 }, { from: 69.5, bay: 4.3, gf: 69.5, fh: 11.4, x: [.2, .8], y: [.07, .86], n: 2, nh: 3, rise: .16, arch: 1, c: 0xd3c4a8, dep: .7, trim: 1, fr: 0x4d4438 }] },
  1088469: { n: 'One World Trade Center', f: [glass({ glow: 0xd0d6e0, glowAt: 425, bay: 1.52, gf: 20, fh: 4.0, g: 0x93b0c4, c: 0x9fb2be, sf: .06, sp: 0x6f8594 })], slope: 0 },
  1087167: { n: 'Woolworth Building', f: [{ bay: 5.1, gf: 7.5, fh: 3.95, kind: 1, x: [.13, .87], y: [.26, .86], n: 3, c: 0xe0d8c4, sp: 0xb7ab90, dep: .42, rise: .05, arch: 2, trim: 1, fr: 0xcfc4a8, fin: .13, glow: crown, glowAt: 150, gnd: [.1, .9, .05, .88] }], steep: [2, 0x7fa08c], slope: [2, 0x7fa08c] },
  1076262: { n: '30 Rockefeller Plaza', f: [{ bay: 2.72, gf: 7, fh: 3.62, kind: 1, x: [.25, .75], y: [.30, .90], c: 0xcabfa9, sp: 0x94908a, spm: .6, dep: .26, fr: 0x5f5d59, trim: 2, glow: crown, glowAt: 205 }] },
  1035381: { n: 'Grand Central Terminal', f: [{ glow: 0x9c8768, glowAt: 3, bay: 9.4, gf: 7.2, fh: 20, x: [.27, .73], y: [.06, .92], nv: 5, nh: 9, rise: .11, arch: 1, c: 0xd6ccb8, dep: .9, trim: 2, fr: 0x46423a, g: 0x55636a, home: 1 }, { kind: 9, from: 27.3, c: 0xd6ccb8, trim: 2 }], slope: [2, 0x8fae9c], steep: [2, 0x8fae9c] },
  1034194: { n: 'New York Public Library', f: [{ glow: 0x9c8768, glowAt: 1, bay: 5.6, gf: 6.4, fh: 9.4, x: [.24, .76], y: [.1, .84], nv: 2, nh: 4, rise: .1, arch: 1, c: 0xd0c8b7, dep: .7, trim: 3, fr: 0x4a463e, gnd: [.3, .7, .3, .8] }], slope: [2, 0x93a79b] },
  1081150: { n: "St. Patrick's Cathedral", f: [{ glow: 0xa8987c, glowAt: 3, bay: 7.1, gf: 1.6, fh: 17.2, x: [.27, .73], y: [.16, .84], n: 3, nh: 5, rise: .22, arch: 2, c: 0xcbc5b7, dep: .9, trim: 3, g: 0x2b3448, fr: 0xb9b4a7, home: 1, bar: .1, gnd: [0, 0, 0, 0] }], slope: [8, 0x55585c], steep: [0, 0xcbc5b7] },
  1083810: { n: 'Metropolitan Museum of Art', f: [{ glow: 0xa08b6b, glowAt: 1, bay: 6.2, gf: 6, fh: 9.5, x: [.3, .7], y: [.12, .74], nv: 2, nh: 3, c: 0xd9d0bd, dep: .5, trim: 3, fr: 0x4b473f, gnd: [.3, .7, .25, .8] }, { bay: 2.4, gf: .5, fh: 4.2, base: 5, x: [.03, .97], y: [.03, .97], g: 0x7d8c8e, refl: .7, c: 0x8b9294, fr: 0x5a5f60, mat: METAL }], pick: (nx, ny, x) => nx < -.8 && x < -50 ? 1 : 0, slope: [13, 0x8b989a] },
  1083846: { n: 'American Museum of Natural History', f: [{ bay: 4.6, gf: 6.5, fh: 7.2, x: [.26, .74], y: [.14, .84], nv: 2, nh: 3, rise: .14, arch: 1, c: 0xa88a7c, mat: ROCK, dep: .6, trim: 1, fr: 0x3a2c26, gnd: [.28, .72, .2, .8] }] },
  1090575: { n: 'American Museum of Natural History', f: [{ bay: 4.6, gf: 6.5, fh: 7.2, x: [.26, .74], y: [.14, .84], nv: 2, nh: 3, rise: .14, arch: 1, c: 0xa88a7c, mat: ROCK, dep: .6, trim: 1, fr: 0x3a2c26, gnd: [.28, .72, .2, .8] }] },
  1083875: { n: 'United Nations Secretariat', f: [glass({ bay: 1.22, gf: 5, fh: 3.66, g: 0x6d958c, refl: .62, sf: .32, sp: 0x3f6d64, fin: .035, fr: 0xb4bbb8, c: 0x7c9c95 }), { kind: 9, c: 0xd2cec4, trim: 2 }], pick: (nx) => Math.abs(nx) > .7 ? 0 : 1 },
  1083872: { n: 'United Nations General Assembly', f: [{ kind: 9, c: 0xd9d4c8, trim: 2 }, glass({ bay: 1.6, fh: 5.5, g: 0x9fb0ac, refl: .5, c: 0xd9d4c8, fr: 0xcfcabf, fin: .12 })], pick: (nx, ny) => ny > .8 ? 1 : 0, slope: [11, 0xc9c8c2] },
  1036465: { n: 'Seagram Building', f: [glass({ bay: 1.41, gf: 7.3, fh: 3.95, g: 0x52381f, refl: .30, sf: .27, sp: 0x35261a, c: 0x3a2a1c, fr: 0x4d3722, fin: .055, gnd: [.02, .98, .02, .97] })] },
  1035732: { n: 'Lever House', f: [glass({ bay: 1.42, gf: 5, fh: 3.6, g: 0x6fa39f, refl: .55, sf: .46, sp: 0x2f6e69, c: 0x5f8f8b, fr: 0xc2c9c8, fin: .028 })] },
  1085630: { n: 'MetLife Building', f: [{ bay: 1.75, gf: 8, fh: 3.75, x: [.20, .80], y: [.24, .84], c: 0xc2b7a5, mat: CAST, dep: .42, fr: 0x4a4743, trim: 0 }], fix: { h: 246 } },
  1036474: { n: 'Citigroup Center', f: [{ base: 7, bay: 1.52, gf: 4, fh: 3.86, x: [.0, 1], y: [.36, .86], c: 0xc9ccce, mat: METAL, dep: .10, bar: .03, fr: 0x9da2a5, g: 0x9ab0bd }], steep: [1, 0xc4c9cc], slope: [1, 0xc4c9cc] },
  1088817: { n: '432 Park Avenue', f: [{ kind: 6, bay: 4.75, gf: 9, fh: 4.72, x: [.17, .83], y: [.17, .83], c: 0xe2e0da, mat: CAST, dep: .75, bar: .05, fr: 0x2f3133, g: 0x7e95a3, refl: .5, base: 6, home: 1 }] },
  1035787: { n: '432 Park Avenue', f: [{ bay: 4.75, gf: 5, fh: 4.72, x: [.14, .86], y: [.12, .88], c: 0xe2e0da, mat: CAST, dep: .6, g: 0x7e95a3, base: 6 }] },
  1023728: { n: '111 West 57th Street (Steinway Tower)', f: [glass({ bay: 1.5, gf: 6, fh: 4.3, g: 0x8397a2, refl: .8, sf: .08, sp: 0x55504a, fr: 0x7b5f3c, fin: .05, c: 0x8f8574, home: 1 }), { bay: 1.72, gf: 6, fh: 4.3, kind: 1, x: [.32, .68], y: [.05, .95], c: 0xdcd5c6, sp: 0x7a5a36, spm: 1, dep: .45, fr: 0x7b5f3c, fin: .07, home: 1 }], pick: (nx) => Math.abs(nx) > .7 ? 1 : 0 },
  1090180: { n: 'Central Park Tower', f: [glass({ bay: 1.75, gf: 8, fh: 4.35, g: 0x8ea3ae, refl: .92, sf: .10, sp: 0x6c7a82, fr: 0xc4c8ca, fin: .05, c: 0xaab2b6, home: 1 })] },
  1090184: { n: '220 Central Park South', f: [{ bay: 3.3, gf: 6, fh: 3.8, x: [.2, .8], y: [.14, .86], n: 2, c: 0xd8cfbd, dep: .4, trim: 3, fr: 0x3b3a38, home: 1 }] },
  1090825: { n: 'One Vanderbilt', f: [glass({ bay: 1.52, gf: 14, fh: 4.4, g: 0x9db3bf, refl: .95, sf: .17, sp: 0xc9c8c0, fr: 0xc6cac9, c: 0xb2bcc0 })] },
  1025451: { n: 'Hearst Tower', f: [{ bay: 4.1, gf: 6, fh: 5.2, x: [.18, .82], y: [.12, .86], n: 2, c: 0xd2c5ab, dep: .6, trim: 3, fr: 0x4c463c }, glass({ kind: 2, from: 23, gf: 23.2, bay: 1.52, fh: 3.96, g: 0x7f97a5, refl: .85, sf: .06, sp: 0x67767e, fr: 0x7d868b, c: 0x8d999f })], slope: [13, 0x8a9ca6], steep: [13, 0x8a9ca6] },
  1000002: { n: 'Statue of Liberty', fix: { h: 93, yr: 1886 }, f: [{ glow: 0xbfb79e, glowAt: 14, kind: 9, c: 0xb5aa98, trim: 2 }] },
  1083862: { n: 'Radio City Music Hall', f: [{ bay: 5.4, gf: 9, fh: 3.7, kind: 1, x: [.3, .7], y: [.25, .85], c: 0xc9bda6, sp: 0xa89d8a, dep: .3, trim: 2, fr: 0x55524c, gnd: [.04, .96, .05, .52] }] },
  1083861: { n: '1270 Avenue of the Americas', f: [{ bay: 2.72, gf: 6, fh: 3.62, kind: 1, x: [.25, .75], y: [.30, .90], c: 0xcabfa9, sp: 0x94908a, spm: .6, dep: .26, trim: 2 }] },
  1082908: { n: 'Madison Square Garden', f: [{ kind: 5, x: [0, 0], c: 0xb8ab95, mat: CAST, gnd: [.04, .96, .05, .85], bay: 6, gf: 7 }] },
  1081022: { n: 'Metropolitan Opera House', f: [{ glow: 0x9a835f, glowAt: 1, kind: 9, c: 0xd6cebd, trim: 2 }] },
  1028637: { n: 'The Dakota', f: [{ bay: 4.4, gf: 5.2, fh: 4.5, x: [.2, .8], y: [.16, .84], n: 2, c: 0xb09c7c, mat: BRICK, dep: .42, trim: 5, fr: 0x5b3f2c, home: 1 }], slope: [8, 0x5c6a66], steep: [8, 0x5c6a66] },
  1028714: { n: 'The San Remo', f: [{ bay: 3.5, gf: 6.5, fh: 3.55, x: [.22, .78], y: [.22, .80], n: 2, c: 0xd6c5a4, mat: BRICK, dep: .25, trim: 5, fr: 0x3c3a36, home: 1, glow: crown, glowAt: 96 }] },
  1026318: { n: 'Deutsche Bank Center (Time Warner Center)', f: [glass({ bay: 1.5, gf: 18, fh: 4.0, g: 0x6d828f, refl: .8, sf: .22, sp: 0x44525b, fr: 0x7c878d, fin: .04, c: 0x6f7f88 })] },
  1087485: { n: '8 Spruce Street', f: [{ kind: 3, bay: 3.05, gf: 5, fh: 3.35, x: [.22, .78], y: [.22, .86], n: 2, c: 0xc9ccce, mat: METAL, dep: .16, bar: .05, fr: 0x5c6063, home: 1 }] },
  1088646: { n: '56 Leonard Street', f: [glass({ bay: 1.7, gf: 5, fh: 3.95, g: 0x8ba1ac, refl: .75, sf: .05, sp: 0x8b8d8c, fr: 0x9aa0a2, c: 0xb9bab6, home: 1 })], fix: { h: 250, fl: 57 } },
  1089709: { n: 'VIA 57 West', f: [{ bay: 3.1, gf: 5, fh: 3.4, x: [.1, .9], y: [.3, .9], c: 0xd2d4d4, mat: METAL, dep: .2, fr: 0x515558, home: 1, n: 2 }], slope: [15, 0xc6c9ca], steep: [15, 0xc6c9ca], fix: { h: 142 } },
  1001394: { n: 'Manhattan Municipal Building', f: [{ bay: 3.6, gf: 14, fh: 4.0, x: [.24, .76], y: [.18, .82], n: 2, c: 0xd3cab8, dep: .4, trim: 3, fr: 0x4b4741, glow: crown, glowAt: 118 }] },
  1078981: { n: 'New York Stock Exchange', f: [{ glow: 0x8e8f9c, glowAt: 4, bay: 4.2, gf: 6, fh: 4.4, x: [.24, .76], y: [.16, .84], n: 2, c: 0xdcd5c6, dep: .5, trim: 3 }] },
  1001020: { n: 'Federal Hall', f: [{ glow: 0xa08b6b, glowAt: 1, bay: 5.2, gf: 2.8, fh: 7.2, x: [.32, .68], y: [.12, .72], nv: 2, nh: 4, c: 0xcfc9bc, dep: .5, trim: 3, gnd: [0, 0, 0, 0] }] },
  1001028: { n: 'Trinity Church', f: [{ glow: 0x8c7a62, glowAt: 4, bay: 6.4, gf: 1.4, fh: 10.5, x: [.28, .72], y: [.12, .84], n: 3, nh: 3, rise: .25, arch: 2, c: 0x97806e, dep: .8, trim: 3, g: 0x2a2f3a, fr: 0x59402f, bar: .1, home: 1, gnd: [0, 0, 0, 0] }], steep: [14, 0x927b6a], slope: [8, 0x4c4a48] },
  1035769: { n: '550 Madison Avenue', f: [{ bay: 3.05, gf: 22, fh: 4.0, kind: 1, x: [.26, .74], y: [.26, .90], c: 0xc7ab98, sp: 0x9b8374, dep: .5, trim: 2, fr: 0x4c4038 }] },
  1038549: { n: '885 Third Avenue (Lipstick Building)', f: [{ base: 7, bay: 1.6, gf: 9, fh: 3.72, x: [0, 1], y: [.42, .92], c: 0x86594f, mat: STONE, dep: .12, bar: .03, fr: 0xa8a9a8, g: 0x59686f }] },
  1035253: { n: 'The Plaza', f: [{ bay: 3.5, gf: 7, fh: 3.75, x: [.27, .73], y: [.2, .84], c: 0xe5e0d3, mat: BRICK, dep: .4, trim: 7, fr: 0x5b574e, home: 1 }], slope: [2, 0x86a394], steep: [2, 0x86a394] },
  1082706: { n: 'Cathedral of St. John the Divine', f: [{ bay: 7.4, gf: 2, fh: 22, x: [.3, .7], y: [.14, .82], n: 2, nh: 6, rise: .18, arch: 2, c: 0xb9b0a0, dep: 1, trim: 3, g: 0x2b3345, fr: 0x8f8777, bar: .12, home: 1, gnd: [0, 0, 0, 0] }], slope: [8, 0x6a6c69], steep: [0, 0xb9b0a0] },
  1057391: { n: "Grant's Tomb", f: [{ glow: 0xa08b6b, glowAt: 1, kind: 9, c: 0xd2cdc2, trim: 2 }] },
  1088961: { n: '30 Hudson Yards', f: [glass({ bay: 1.52, gf: 12, fh: 4.3, g: 0x86a0b1, refl: .95, sf: .14, sp: 0x5d7280, fr: 0x91a0a8, c: 0x90a2ac })] },
  1090274: { n: '50 Hudson Yards', f: [{ bay: 9.1, gf: 12, fh: 4.4, x: [.06, .94], y: [.10, .92], n: 6, c: 0xd9dad6, mat: STONE, dep: .5, bar: .03, fr: 0x55606a, g: 0x8096a3, refl: .7, base: 6 }] },
  1087268: { n: 'Bank of America Tower', f: [glass({ bay: 1.52, gf: 10, fh: 4.4, g: 0x9ab3bd, refl: .95, sf: .10, sp: 0x71858d, fr: 0xb8c2c4, c: 0xa3b4ba })] },
  1001018: { n: '40 Wall Street', f: [{ bay: 3.1, gf: 7, fh: 3.6, kind: 1, x: [.26, .74], y: [.24, .84], c: 0xcabb9f, mat: BRICK, sp: 0xa99a80, dep: .22, trim: 1, fr: 0x4c463c, glow: crown, glowAt: 190 }], slope: [2, 0x83ab98], steep: [2, 0x83ab98] },
  1001007: { n: '70 Pine Street', f: [{ bay: 3.0, gf: 7, fh: 3.6, kind: 1, x: [.26, .74], y: [.24, .84], c: 0xcdb898, mat: BRICK, sp: 0xb19a7a, dep: .22, trim: 1, fr: 0x4c463c, glow: crown, glowAt: 205, home: 1 }] },
  1087186: { n: 'The New York Times Building', f: [glass({ kind: 4, bay: 1.52, gf: 9, fh: 4.2, g: 0x93a2a6, refl: .35, sf: 0, fr: 0x9a9f9f, c: 0xb4b6b3 })] },
  1000816: { n: '20 Broad Street', f: [{ bay: 3.2, gf: 6, fh: 3.7, x: [.24, .76], y: [.22, .82], n: 2, c: 0xcfc6b4, dep: .3, trim: 1, home: 1 }] },
  1089309: { n: 'World Trade Center Transportation Hub (Oculus)', f: [{ glow: 0xd8dde0, glowAt: 0.5, kind: 9, c: 0xe0e1df }] },
  1046946: { n: 'Guggenheim Museum', f: [{ glow: 0x8f8a7c, glowAt: 1, kind: 9, c: 0xdad5c8, mat: CAST }, { bay: 2.35, gf: 4, fh: 4, x: [.14, .86], y: [.14, .86], c: 0xd9d2c1, dep: .3, n: 1 }], pick: (nx, ny, x, y, z) => z > 36 ? 1 : 0 },
  1081023: { n: 'David Geffen Hall', f: [glass({ bay: 2.2, gf: 5, fh: 5.6, g: 0x9aa5a4, refl: .4, c: 0xb9b3a4, sf: .1, sp: 0xc9c2b2, fr: 0x6e6858 })] },
  1028831: { n: 'David H. Koch Theater', f: [{ kind: 9, c: 0xd2cbbb, trim: 2 }, glass({ bay: 2.2, gf: 5, fh: 5.6, g: 0x9aa5a4, refl: .4, c: 0xb9b3a4, sf: .1, sp: 0xc9c2b2, fr: 0x6e6858 })], pick: (nx, ny) => ny > .8 ? 1 : 0 },
  1036082: { n: 'General Motors Building', f: [{ bay: 3.05, gf: 7, fh: 4.1, kind: 1, x: [.30, .92], y: [.22, .98], n: 1, c: 0xf0efeb, sp: 0x17191b, spm: .5, dep: .1, fr: 0x1a1c1e, g: 0x4a5358 }] },
  1091010: { n: '270 Park Avenue', f: [glass({ bay: 1.52, gf: 22, fh: 6.4, g: 0x8d8a80, refl: .75, sf: .1, sp: 0x5a4632, fr: 0x7a5f42, fin: .07, c: 0x7d6a54 })], fix: { h: 423 } },
  '-1': { n: 'Apple Fifth Avenue', f: [glass({ bay: 3.3, gf: 3.3, fh: 3.3 })] },
  1090391: { n: 'Vessel', f: [{ kind: 9, c: 0x9a5a38 }], open: 1 },
  1088400: { n: 'Washington Square Arch', f: [{ glow: 0xb59c78, glowAt: 1, kind: 9, c: 0xcfc8b7 }], open: 1 }
};
for (const k in TOWERS) LM[k] = LM[k] || { ...TOWERS[k], plain: 1 };
export const lmOf = r => LM[r[0] || (r[1] === 'Apple Fifth Avenue' ? -1 : PIECE[r[2]] || 0)];
// The city sometimes records a tower's podium as its height; the 3D survey knows better.
export const fixUp = b => { for (const r of b) { if (r[19] > r[7] * 1.7 && r[19] - r[7] > 300) r[7] = r[19]; const l = lmOf(r); if (l && l.fix) { if (l.fix.h) { r[7] = l.fix.h * 10; r[19] = Math.max(r[19], r[7]); } if (l.fix.fl) r[5] = l.fix.fl; if (l.fix.yr) r[4] = l.fix.yr; } } };

const lin = h => [16, 8, 0].map(s => { const v = (h >> s & 255) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
// 12 texels (3 rows of 4) per facade type, read by facade() in facade.js
function pack(f, next) {
  const d = { ...D, ...f };
  return [d.bay, d.gf, d.fh, d.kind, d.x[0], d.x[1], d.y[0], d.y[1], ...lin(d.c), d.mat, ...lin(d.sp), d.spm,
    ...lin(d.g), d.refl, d.n, d.nv, d.nh, d.dep, ...lin(d.fr), d.fin, d.rise, d.arch, d.trim, d.base,
    ...lin(d.glow), d.glowAt, ...d.gnd, d.sf, 0, d.bar, d.home, next, 0, 0, 0];
}
// Everything the building shader needs to know about a tile: one row per building, then the landmark facades.
export function dataRows(b) {
  const o = [], x = []; let row = b.length;
  b.forEach((r, i) => {
    const l = lmOf(r); o.push(...lin(r[10]), r[9], r[8] / 10, Math.max(r[19], r[7]) / 10, r[12] / 100, ((r[0] || i * 7919) * .61803) % 1, ...lin(l && l.rc || r[11]), r[7] / 10, l ? row : 0, 0, 0, 0);
    if (l) { l.f.forEach((f, j) => x.push(...pack(f, l.f[j + 1] && l.f[j + 1].from || 0))); row += l.f.length * 3; }
  });
  return { data: new Float32Array([...o, ...x]), w: 4, h: row };
}
