// Facades for well-known towers whose wall is a pattern a stock facade cannot give: stone piers, steel bands, arches, no windows at all.
// Same terms as landmarks.js. Drawn by hand from what these buildings look like, not surveyed.
const STONE = 3, BRICK = 0, ROCK = 2, CAST = 4, METAL = 5;
// piers: vertical ribs of wall with dark strips of glass between them. w is how much of each bay is glass
const piers = (c, bay, w, o) => ({ bay, gf: 7, fh: 3.9, kind: 1, x: [.5 - w / 2, .5 + w / 2], y: [.26, .96], c, mat: STONE, sp: 0x26282a, spm: .4, dep: .3, fr: 0x232527, g: 0x4c565c, refl: .35, ...o });
// bands: ribbon windows, wall and glass in stripes around the building
const bands = (c, y0, o) => ({ base: 7, bay: 1.5, gf: 6, fh: 3.8, x: [0, 1], y: [y0, .92], c, mat: STONE, dep: .12, bar: .03, fr: 0x33363a, g: 0x6f7f88, refl: .5, ...o });
// granite below, more glass with every setback: the four towers of the World Financial Center
const wfc = from => [{ bay: 1.75, gf: 9, fh: 3.95, x: [.2, .8], y: [.26, .84], c: 0xcdbcab, mat: ROCK, dep: .12, fr: 0x8d9296, g: 0x8da5b6, refl: .85 },
  { bay: 1.75, gf: 9, fh: 3.95, x: [.09, .91], y: [.14, .9], c: 0xcdbcab, mat: ROCK, dep: .1, fr: 0x8d9296, g: 0x8da7ba, refl: .95, from }];

export const TOWERS = {
  1022706: { n: '1251 Avenue of the Americas', f: [piers(0xcfc6b5, 2.9, .52)] },
  1022693: { n: '1221 Avenue of the Americas', f: [piers(0x8b5548, 2.9, .5, { mat: ROCK })] },
  1022678: { n: '1211 Avenue of the Americas', f: [piers(0xcdc4b3, 2.9, .52)] },
  1022709: { n: '1271 Avenue of the Americas', f: [piers(0xc8c2b4, 2.8, .66, { sp: 0x8b9092, g: 0x74858e, refl: .6 })] },
  1036460: { n: '345 Park Avenue', f: [piers(0xcfc5b3, 1.6, .54)] },
  1034196: { n: 'W. R. Grace Building', f: [piers(0xe8e2d6, 6.2, .8, { gf: 9 })] },
  1024714: { n: 'One Astor Plaza', f: [piers(0xbdb7ab, 7.4, .84, { sp: 0x3a3e41 })] },
  1081406: { n: 'CBS Building', f: [piers(0x3d3d3f, 3.05, .5, { mat: ROCK, dep: .75, fh: 3.7 })] },
  1037546: { n: 'Daily News Building', f: [piers(0xe6dfcf, 2.75, .52, { mat: BRICK, sp: 0x8c5c49, spm: 0, g: 0x6b757a, refl: 0, n: 1 })] },
  1001021: { n: '28 Liberty', f: [piers(0xc4c8c9, 8.8, .86, { mat: METAL, sp: 0x565b5e, g: 0x6f7d84, refl: .6, gf: 10 })] },
  1083717: { n: '1185 Avenue of the Americas', f: [piers(0x75675a, 3, .56)] },
  1076177: { n: 'CitySpire Center', f: [piers(0xc3a581, 3.2, .56, { mat: CAST, sp: 0x5c666c, g: 0x7a8d98, refl: .7, home: 1 })] },
  1001389: { n: '375 Pearl Street', f: [piers(0xd2cabb, 3.6, .2, { sp: 0x6f6a62 })], fix: { yr: 1975 } },
  1001068: { n: 'One Liberty Plaza', f: [bands(0x26272a, .42, { mat: METAL, dep: .55, g: 0x3a4146 })] },
  1012268: { n: 'Starrett-Lehigh Building', f: [bands(0xa06a52, .40, { mat: BRICK, bay: 1.3, fh: 4.1, dep: .16, fr: 0x5a6a63, bar: .05, refl: .25, g: 0x7e8c90 })] },
  1024926: { n: 'McGraw-Hill Building', f: [bands(0x86a79c, .46, { mat: BRICK, bay: 1.45, fh: 3.75, fr: 0x3f5f58, bar: .06, refl: .1, g: 0x6d7d80 })] },
  1090562: { n: '130 William', f: [{ bay: 2.7, gf: 7, fh: 3.75, x: [.15, .85], y: [.08, .90], rise: .2, arch: 1, c: 0x5d5853, mat: CAST, dep: .5, fr: 0x8a6f4c, g: 0x7a8890, refl: .5, home: 1 }] },
  1091887: { n: '520 Fifth Avenue', f: [{ bay: 3.6, gf: 7, fh: 4.0, x: [.12, .88], y: [.06, .92], n: 2, rise: .16, arch: 1, c: 0xe3d5bc, mat: STONE, dep: .45, fr: 0x6d5a43, g: 0x7f8e96, refl: .5, home: 1 }] },
  1085517: { n: '33 Thomas Street', f: [{ kind: 5, x: [0, 0], c: 0xa38a78, mat: ROCK, bay: 8.4, gf: 12 }], fix: { yr: 1974 } },
  1090777: { n: '53 West 53', f: [{ base: 5, mat: METAL, kind: 2, bay: 1.6, gf: 10, fh: 4.1, x: [.02, .98], y: [.012, .988], dep: .08, bar: .035, c: 0x6b6f72, fr: 0x5f6467, g: 0x7f919c, refl: .8, sf: .06, sp: 0x4c5154, gnd: [.03, .97, .04, .93], home: 1 }] },
  1034520: { n: '660 Fifth Avenue', f: [{ bay: 6.1, gf: 9, fh: 3.9, x: [.045, .955], y: [.07, .95], c: 0xc9cdcf, mat: METAL, dep: .22, fr: 0x8d9396, g: 0x7e929d, refl: .85 }] },
  1000057: { n: '200 Liberty Street', f: wfc(62) }, 1000058: { n: '225 Liberty Street', f: wfc(82) }, 1000059: { n: '200 Vesey Street', f: wfc(104) }, 1000060: { n: '250 Vesey Street', f: wfc(60) }, 1087217: { n: '225 Liberty Street', f: wfc(82) }
};
// Pieces of these towers that came without a building number of their own
export const PIECE = { '1185 Avenue of the Americas': 1083717, '620 8th Avenue': 1087186, '33 Thomas Street': 1085517 };
