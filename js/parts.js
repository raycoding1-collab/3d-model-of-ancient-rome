// Small repeated things (columns, statues, trees, towers ...) modelled once, drawn as instances.
import * as THREE from 'three';
import { Geo, M, C, TAU, rng, hash2 } from './util.js';

const mk = f => { const g = new Geo(512); f(g); return g.geometry(); };

const column = lod => mk(g => { // unit height, unit radius
  const s = lod ? 12 : 6, W = C.white;
  g.box(0, 0, 0, 2.7, .02, 2.7, M.MARBLE, W);
  if (lod) g.lathe(0, 0, [[1.3, .02], [1.34, .032], [1.1, .042], [1.2, .052], [1, .06]], s, M.MARBLE, W);
  g.lathe(0, 0, lod ? [[1, .06], [.99, .3], [.94, .6], [.85, .885]] : [[1.1, .02], [.86, .885]], s, M.FLUTE, W);
  g.lathe(0, 0, lod ? [[.85, .885], [.98, .89], [.98, .9], [.9, .9], [1.02, .935], [1.22, .945], [1.05, .95], [1.45, .982]] : [[.86, .885], [1.05, .93], [1.45, .982]], s, M.RELIEF, W);
  g.box(0, .98, 0, 2.7, .02, 2.7, M.MARBLE, W);
});
const figure = (mat, c) => mk(g => { // draped standing figure, 1 unit tall incl. small plinth
  g.box(0, 0, 0, .3, .05, .3, mat, c); g.lathe(0, 0, [[.12, .05], [.125, .18], [.105, .36], [.1, .5], [.085, .56], [.115, .7], [.125, .77], [.1, .81], [.04, .83], [.036, .87]], 9, mat, c);
  g.blob(0, .925, .012, .052, .068, .06, mat, c, 7, 5); g.tube([.115, .775, 0], [.17, .62, .05], .036, .03, 5, mat, c); g.tube([.17, .62, .05], [.1, .56, .14], .03, .022, 5, mat, c); g.tube([-.115, .775, 0], [-.2, .72, .09], .036, .03, 5, mat, c); g.tube([-.2, .72, .09], [-.25, .86, .17], .03, .02, 5, mat, c);
  g.tube([-.1, .76, .06], [.11, .36, .09], .05, .06, 5, mat, c); g.tube([.1, .56, .1], [.12, .12, .08], .045, .06, 5, mat, c); // folds of the toga
});
export function horse(g, m, c, mane, q = 1) { // q = smoothness
  const n = Math.round(8 * q), v = Math.round(6 * q);
  g.blob(0, 1.3, -.42, .31, .34, .46, m, c, n, v); g.blob(0, 1.3, .3, .29, .35, .48, m, c, n, v); g.tube([0, 1.3, -.5], [0, 1.3, .4], .29, .29, n, m, c); // barrel, haunch, chest
  g.blob(0, 1.5, .56, .215, .3, .26, m, c, n, v); g.tube([0, 1.45, .55], [0, 2.0, .98], .215, .125, n, m, c, q > 1 ? -.01 : 0); g.blob(0, 2.02, 1.0, .12, .15, .16, m, c, n, v); g.tube([0, 2.05, 1.02], [0, 1.72, 1.44], .125, .075, n, m, c); g.blob(0, 1.71, 1.45, .075, .08, .09, m, c, n, v);
  for (const s of [-1, 1]) g.tube([s * .06, 2.12, .96], [s * .075, 2.26, .97], .035, .008, 4, m, c); g.tube([0, 1.68, .46], [0, 2.2, .88], .06, .055, 5, m, mane); g.tube([0, 1.45, -.82], [0, .75, -1.12], .08, .03, 6, m, mane);
}
const legs = (g, m, c) => { for (const [x, z, a, b] of [[.16, .48, .5, .1], [-.16, .5, .75, .35], [.17, -.55, -.75, -.95], [-.17, -.5, -.3, -.62]]) { g.tube([x, 1.2, z], [x, .72, z + (a - z) * .7 + (a > 0 ? .14 : -.05)], .13, .07, 6, m, c); g.tube([x, .72, z + (a - z) * .7 + (a > 0 ? .14 : -.05)], [x, .12, z + b * .5], .065, .045, 5, m, c); g.tube([x, .14, z + b * .5], [x, .02, z + b * .5 + .06], .05, .07, 5, m, c); } };
const car = (g, m, c) => { g.lathe(0, -1.7, [[.55, .55], [.6, 1.25], [.52, 1.25]], 10, m, c, { a0: 0, a1: Math.PI }); g.box(0, .5, -1.8, 1.05, .1, .8, m, c); for (const s of [-1, 1]) { g.push(s * .68, .5, -1.8, 0); g.surf(12, 1, (u, v) => { const a = u * TAU, r = v ? .5 : .36; return [0, Math.cos(a) * r, Math.sin(a) * r, s, 0, 0]; }, m, c); g.pop(); } };
const quadG = mk(g => { for (let i = 0; i < 4; i++) { g.push((i - 1.5) * .85, 0, 1.4 + (i % 3 ? .15 : 0)); horse(g, M.BRONZE, C.gold, C.gold); legs(g, M.BRONZE, C.gold); g.pop(); } g.push(0, 0, .2); car(g, M.BRONZE, C.gold); g.pop(); g.push(0, .6, -1.4); g.lathe(0, 0, [[.25, 0], [.2, .9], [.27, 1.3], [.08, 1.5]], 7, M.BRONZE, C.gold); g.blob(0, 1.68, 0, .13, .17, .14, M.BRONZE, C.gold, 6, 4); g.pop(); });

const leafy = (g, L, c, lod, sd) => L.forEach(([x, y, z, a, b, d], i) => { // lumpy canopy
  const nu = lod ? 8 : 5, nv = lod ? 5 : 4; g.surf(nu, nv, (u, v) => { const t = -(u % 1) * TAU, p = (v - .5) * Math.PI, k = 1 + (hash2(Math.round((u % 1) * nu) + i * 31 + sd, Math.round(v * nv) * 7) - .5) * .42 * Math.sin(v * Math.PI), cx = Math.cos(p) * Math.cos(t), cy = Math.sin(p), cz = Math.cos(p) * Math.sin(t); const n = Math.hypot(cx / a, cy / b, cz / d); return [x + cx * a * k, y + cy * b * k, z + cz * d * k, cx / a / n, cy / b / n, cz / d / n]; }, M.LEAF, c); });
const pine = lod => mk(g => { g.push(0, 0, 0, 0, .04); g.cyl(0, -1, 0, .45, .26, 11.5, lod ? 6 : 4, M.WOOD, '#7d5a41', false); g.pop(); leafy(g, lod ? [[0, 11.4, .4, 5.2, 1.7, 4.8], [2.4, 12.2, -1, 3.2, 1.5, 3.1], [-2.3, 12.3, 1.3, 3.1, 1.4, 3.3], [.3, 13.0, 0, 3, 1.3, 2.8]] : [[0, 11.8, .4, 5.6, 2.1, 5.2]], '#46602f', lod, 3); });
const cypress = lod => mk(g => { g.cyl(0, -1, 0, .25, .2, 2.5, 5, M.WOOD, '#6e503a', false); leafy(g, [[0, 5.2, 0, 1.35, 4.3, 1.35], ...(lod ? [[.1, 8.6, 0, .85, 3.4, .85]] : [])], '#33482a', lod, 11); });
const broad = lod => mk(g => { g.cyl(0, -1, 0, .35, .24, 4.5, 5, M.WOOD, '#6e503a', false); leafy(g, lod ? [[0, 5.2, 0, 2.7, 2.2, 2.6], [1.3, 6.3, .5, 1.9, 1.6, 1.8], [-1.2, 6.1, -.6, 1.8, 1.6, 2]] : [[0, 5.5, 0, 3, 2.5, 2.9]], '#5a6f35', lod, 23); });

const tower = mk(g => { g.box(0, -5, 0, 7.6, 17, 7.6, M.BRICK, C.brick, { tm: M.PAVE }); g.box(0, 8.2, 0, 8, .45, 8, M.ASHLAR, C.trav); for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) { g.box(i * 2.9, 12, s * 3.4, 1.5, 1.4, .8, M.BRICK, C.brick); g.box(s * 3.4, 12, i * 2.9, .8, 1.4, 1.5, M.BRICK, C.brick); g.box(i * 2.2, 5, s * 3.82, .5, 1.6, .1, M.DARK, C.dark); g.box(i * 2.2, 9.3, s * 3.82, .8, 1.7, .1, M.DARK, C.dark); } });
const wallseg = mk(g => { g.box(0, -5, 0, 1, 13, 3.6, M.BRICK, C.brick, { tm: M.PAVE }); g.box(0, 6.4, 0, 1, .4, 4, M.ASHLAR, C.trav); for (let i = 0; i < 7; i++) g.box(-.5 + (i + .5) / 7, 8, 1.5, .075, 1.2, .6, M.BRICK, C.brick); });
const awning = mk(g => { g.quad([-.5, 0, 1], [.5, 0, 1], [.5, .45, 0], [-.5, .45, 0], M.CLOTH, C.white); g.quad([-.5, -.16, 1], [.5, -.16, 1], [.5, 0, 1], [-.5, 0, 1], M.CLOTH, C.white); for (const s of [-1, 1]) g.box(s * .47, -1.5, .96, .02, 1.5, .05, M.WOOD, C.wood); });
const brazier = mk(g => { g.lathe(0, 0, [[.4, 0], [.12, .2], [.1, 1.3], [.45, 1.6], [.5, 1.75], [.4, 1.75]], 7, M.BRONZE, '#7b5a34'); g.lathe(0, 0, [[.4, 1.72], [.26, 2.1], [.02, 2.7]], 6, M.GLOW, '#ff9a3c'); });
const boat = mk(g => { const w = C.wood; g.surf(8, 6, (u, v) => { const t = v * 2 - 1, W = (1 - t * t * t * t) * 1.9 + .05, a = (u - .5) * Math.PI; return [Math.sin(a) * W, 1.2 + Math.abs(t) ** 3 * 1.7 - Math.cos(a) * 1.7, t * 7.5, Math.sin(a), -Math.cos(a), t * .4]; }, M.WOOD, w); g.box(0, .8, 0, 3, .1, 11, M.WOOD, '#8a6544'); g.box(0, .9, -4, 2.4, 1.6, 2.6, M.WOOD, C.ochre); for (let i = 0; i < 5; i++) g.cyl((i % 2 - .5) * 1.1, .9, i * 1.1 - 1, .4, .3, .9, 6, M.PAINT, C.tile); g.cyl(0, 0, 1, .12, .08, 9, 5, M.WOOD, w); g.quad([-2.6, 3, 1.3], [2.6, 3, 1.3], [3, 8.3, .9], [-3, 8.3, .9], M.CLOTH, C.cloth); });
const mast = mk(g => { g.cyl(0, 0, 0, .16, .1, 1, 5, M.WOOD, C.wood); });
const tomb = mk(g => { g.box(0, -2, 0, 6, 2.6, 6, M.ASHLAR, C.trav); g.box(0, .6, 0, 5, 4, 5, M.MARBLE, C.marble); g.box(0, 4.6, 0, 5.8, .6, 5.8, M.MARBLE, C.white); g.push(0, 5.2, 0); g.lathe(0, 0, [[2.4, 0], [2.4, 2], [.1, 4]], 10, M.TILE, C.tile); g.pop(); });

export const PARTS = { // name: [near, far, cell size, switch distance, casts shadow]
  column: [column(1), column(0), 320, 170], statue: [figure(M.MARBLE, C.white), null, 700], statueG: [figure(M.BRONZE, C.gold), null, 700], quadrigaG: [quadG, null, 2000],
  pine: [pine(1), pine(0), 800, 150], cypress: [cypress(1), cypress(0), 800, 130], tree: [broad(1), broad(0), 800, 130],
  tower: [tower, null, 1800], wallseg: [wallseg, null, 1800], awning: [awning, null, 1000], brazier: [brazier, null, 1200], boat: [boat, null, 3000], mast: [mast, null, 700], tomb: [tomb, null, 2000],
};
export const TINTED = new Set(['column', 'statue', 'awning', 'mast']);

export function buildInstances(inst, mats, group) {
  const lods = []; let nTri = 0;
  for (const b of inst.b.values()) {
    const p = PARTS[b.type]; if (!p) continue; const n = b.m.length / 16, im = new THREE.InstancedBufferAttribute(new Float32Array(b.m), 16), ic = TINTED.has(b.type) ? new THREE.InstancedBufferAttribute(new Float32Array(b.c), 3) : null;
    const make = g => { const m = new THREE.InstancedMesh(g, ic ? mats.tint : mats.inst, 0); m.count = n; m.instanceMatrix = im; if (ic) m.instanceColor = ic; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.computeBoundingSphere(); group.add(m); return m; };
    const a = make(p[0]); nTri += n * p[0].index.count / 3; if (p[1]) lods.push({ near: a, far: make(p[1]), d: p[3], s: a.boundingSphere });
  }
  return { lods, nTri };
}
