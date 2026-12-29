// 植被：白茅草、果樹、森林、檳榔樹、作物、周邊市街
import * as THREE from 'three';
import { Kit, MAT, rng, weathered } from './kit.js';
import { STATIONS } from '../data.js';
import { dPoly, H, freeSpot, dRiver, dRoad, landDist, inCity, fieldMask, PADS, noise, clamp } from './terrain.js';

const wind = { value: 0 };
export function windy(mat, amp = 1, key = 'w') {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => { prev && prev.call(mat, s, r); s.uniforms.uW = wind;
    if (key === 'grass') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uW;').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
    vec3 ip=instanceMatrix[3].xyz;
    #else
    vec3 ip=vec3(0.);
    #endif
    float wh=max(position.y,0.);float wa=(sin(uW*1.5+ip.x*.32+ip.z*.21)+.45*sin(uW*3.7+ip.x*1.3+ip.z))*${amp.toFixed(3)}*wh*wh;transformed.x+=wa;transformed.z+=wa*.35;`); };
  mat.customProgramCacheKey = () => key + amp; return mat;
}
const lods = [];
// 大量植栽切成區塊，讓鏡頭外的區塊不必繪製；lod 為依距離減量的係數
export function instance(scene, geo, mat, list, opt = {}) {
  if (list.length < 260) return chunk(scene, geo, mat, list, opt);
  const cells = new Map(); for (const p of list) { const k = Math.floor(p.x / 26) + ',' + Math.floor(p.z / 26); (cells.get(k) || cells.set(k, []).get(k)).push(p); }
  for (const l of cells.values()) { const m = chunk(scene, geo, mat, l, opt); if (opt.lod) lods.push({ m, n: l.length, c: m.boundingSphere.center, k: opt.lod }); }
}
function chunk(scene, geo, mat, list, { cast = true, receive = true, tint = 0 } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((p, i) => { o.position.set(p.x, p.y ?? H(p.x, p.z), p.z); o.rotation.set(0, p.r ?? 0, 0); const s = p.s ?? 1; o.scale.set(s, s * (p.sy ?? 1), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tint) { const k = 1 - tint / 2 + noise(p.x * 1.7, p.z * 1.3) * tint; m.setColorAt(i, c.setRGB(k * (p.w ?? 1), k, k * .97)); } });
  m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); scene.add(m); return m;
}
// 單叢白茅：細長葉片加上銀白花穗
function tuft(seed, blades, plumes, hgt = 1.25) {
  const R = rng(seed), pos = [], c = [], nor = [], C = s => new THREE.Color(s), root = C('#4d5a2a'), mid = C('#8d9a4e'), tip = C('#aca366'), silver = C('#c9c1a8');
  const quad = (a, b, d, e, c1, c2) => { for (const [p, k] of [[a, c1], [b, c1], [d, c2], [b, c1], [e, c2], [d, c2]]) { pos.push(...p); c.push(k.r, k.g, k.b); nor.push(0, 1, .25); } };
  for (let i = 0; i < blades; i++) {
    const a = R() * 6.28, r = R() * .24, h = hgt * (.55 + R() * .55), l = .18 + R() * .42, w = .022 + R() * .016, x = Math.cos(a) * r, z = Math.sin(a) * r, dx = Math.cos(a), dz = Math.sin(a), sx = -dz * w, sz = dx * w;
    const m = [x + dx * l * .3, h * .6, z + dz * l * .3], t = [x + dx * l, h, z + dz * l];
    quad([x - sx, 0, z - sz], [x + sx, 0, z + sz], [m[0] - sx, m[1], m[2] - sz], [m[0] + sx, m[1], m[2] + sz], root, mid);
    pos.push(m[0] - sx, m[1], m[2] - sz, m[0] + sx, m[1], m[2] + sz, ...t); for (const k of [mid, mid, tip]) c.push(k.r, k.g, k.b); nor.push(0, 1, .25, 0, 1, .25, 0, 1, .25);
  }
  for (let i = 0; i < plumes; i++) {
    const a = R() * 6.28, r = R() * .2, h = hgt * (1.05 + R() * .35), x = Math.cos(a) * r, z = Math.sin(a) * r, lx = Math.cos(a) * .16, lz = Math.sin(a) * .16;
    quad([x - .008, 0, z], [x + .008, 0, z], [x + lx - .008, h, z + lz], [x + lx + .008, h, z + lz], mid, tip);
    for (const q of [a, a + 1.57]) { const ex = Math.cos(q) * .026, ez = Math.sin(q) * .026, mx = x + lx * 1.25, mz = z + lz * 1.25; quad([mx - ex, h + .13, mz - ez], [mx + ex, h + .13, mz + ez], [x + lx * 1.9, h + .4, z + lz * 1.9], [mx + ex, h + .13, mz + ez], silver, silver); quad([x + lx, h - .06, z + lz], [mx + ex, h + .13, mz + ez], [mx - ex, h + .13, mz - ez], [mx + ex, h + .13, mz + ez], tip, silver); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
const lumpy = (r, det, seed, sy = 1) => { const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .84 + .36 * noise(x * 2.3 / r + seed, y * 2.1 / r + z * 1.9 / r + seed); p.setXYZ(i, x * k, y * k * sy, z * k); } g.computeVertexNormals(); const q = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); w.fromBufferAttribute(q, i).multiplyScalar(.38).addScaledVector(v, .62).normalize(); q.setXYZ(i, w.x, w.y, w.z); } return g; };
export function treeGeo(kind) {
  const k = new Kit(), R = rng(kind.length * 77 + kind.charCodeAt(0));
  if (kind === 'palm') { k.cyl(.07, .11, 4.6, '#8b8470', 0, 0, 0, 7).cyl(.1, .09, .55, '#7b9a4e', 0, 4.5, 0, 7);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + .3, g = new THREE.PlaneGeometry(.34, 2, 1, 4); g.translate(0, .95, 0); const p = g.attributes.position; for (let j = 0; j < p.count; j++) { const y = p.getY(j); p.setZ(j, -Math.abs(p.getX(j)) * .6 + y * y * .3); p.setX(j, p.getX(j) * (1 - Math.abs(y - .8) * .45)); } g.computeVertexNormals(); k.add(g, i % 2 ? '#4f7d34' : '#5f8f3c', 0, 5, 0, .55 + (i % 3) * .3, a, 0); } return k.geometry(); }
  if (kind === 'forest') { k.cyl(.12, .2, 1.2, '#5b4a36', 0, 0, 0, 5); for (const [x, y, z, r, c] of [[0, 1.9, 0, 1.15, '#2f5426'], [.6, 1.5, .3, .8, '#3a622b'], [-.5, 1.6, -.3, .85, '#274a22']]) k.add(lumpy(r, r > 1 ? 1 : 0, x), c, x, y, z); return k.geometry(); }
  const bush = kind === 'bush'; if (bush) kind = 'camphor'; const S = { mango: ['#315a26', '#3f6d2c', '#f0a234', 14, .13], avocado: ['#35652c', '#4b7d35', '#2b4a1d', 12, .11], lemon: ['#4b7c30', '#5c8d3a', '#f3dc4c', 14, .09], camphor: ['#3f6b2e', '#548038', null, 0, 0] }[kind], big = kind === 'camphor' ? 1.9 : 1;
  k.cyl(.09 * big, .16 * big, 1.1 * big, '#6a5641', 0, 0, 0, 8); for (let i = 0; i < 3; i++) { const a = i * 2.1; k.rod([0, .7 * big, 0], [Math.cos(a) * .6 * big, 1.5 * big, Math.sin(a) * .6 * big], .05 * big, '#6a5641'); }
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? .55 * big : 0; k.add(lumpy((.62 + R() * .2) * big, bush ? 1 : 2, i * 3.1, .85), i % 2 ? S[0] : S[1], Math.cos(a) * r, (1.65 + R() * .45) * big, Math.sin(a) * r); }
  for (let i = 0; i < S[3]; i++) { const a = i * 2.399, y = 1.2 + R() * .8, r = 1.02 + R() * .12; k.sph(S[4], S[2], Math.cos(a) * r, y, Math.sin(a) * r, [1, 1.35, 1], 7); }
  return k.geometry();
}
export function cropGeo(kind) {
  const k = new Kit();
  const leaf = (a, l, w, tilt, c, y = 0) => { const g = new THREE.ConeGeometry(w, l, 3); g.scale(1, 1, .25); g.translate(0, l / 2, 0); k.add(g, c, 0, y, 0, tilt, a, 0); };
  if (kind === 'pine') { for (let i = 0; i < 14; i++) leaf(i * 2.4, .62 - i * .012, .055, 1.15 - i * .05, i % 2 ? '#6d8a55' : '#8a9a5a'); k.sph(.11, '#c98d35', 0, .42, 0, [1, 1.4, 1], 8); for (let i = 0; i < 5; i++) leaf(i * 1.26, .2, .03, .4, '#7f9b56', .54); }
  if (kind === 'cabbage') { k.add(lumpy(.17, 1, 3), '#a9c56f', 0, .14, 0); for (let i = 0; i < 6; i++) k.sph(.15, i % 2 ? '#5d8b3b' : '#6e9c46', Math.cos(i * 1.05) * .17, .08, Math.sin(i * 1.05) * .17, [1, .35, 1], 6); }
  if (kind === 'tomato') { k.cyl(.02, .02, 1.25, '#b79a63', 0, 0, 0, 4); for (let i = 0; i < 5; i++) k.add(lumpy(.2, 1, i), i % 2 ? '#3f6f2b' : '#4d8233', Math.sin(i * 2) * .07, .25 + i * .2, Math.cos(i * 2) * .07); for (let i = 0; i < 6; i++) k.sph(.06, i % 3 ? '#d8402b' : '#e8a03a', Math.cos(i * 2.2) * .2, .25 + i * .13, Math.sin(i * 2.2) * .2, 1, 6); }
  if (kind === 'corn') { k.cyl(.025, .035, 1.5, '#6f9440', 0, 0, 0, 5); for (let i = 0; i < 7; i++) leaf(i * 2.6, .75, .05, 1 - i * .06, i % 2 ? '#5f8f35' : '#78a544', .25 + i * .17); k.sph(.06, '#e4c04e', .07, .8, 0, [1, 2.2, 1], 6); }
  if (kind === 'onion') { k.sph(.08, '#e8dcc4', 0, .04, 0, 1, 7); for (let i = 0; i < 6; i++) leaf(i * 1.05, .5, .02, .35, '#5e8f58', .07); }
  if (kind === 'rice') { for (let i = 0; i < 8; i++) leaf(i * .8, .5 + (i % 3) * .08, .022, .28, i % 2 ? '#7da23c' : '#94b04a'); }
  if (kind === 'weed') { for (let i = 0; i < 9; i++) leaf(i * 2.4, .22 + (i % 4) * .05, .028, .55, i % 3 ? '#6f9a3d' : '#8bb04d'); k.sph(.035, '#fbf7ea', .08, .24, .02, 1, 5).sph(.03, '#f0cf4b', -.07, .2, .06, 1, 5); }
  return k.geometry();
}
export const rows = (cx, cz, nx, nz, dx, dz, y, jit = .06, seed = 5) => { const R = rng(seed), a = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) a.push({ x: cx + (i - (nx - 1) / 2) * dx + (R() - .5) * jit, z: cz + (j - (nz - 1) / 2) * dz + (R() - .5) * jit, y, r: R() * 6.28, s: .85 + R() * .3 }); return a; };

const VIEW = STATIONS.slice(1).map(s => [[s.cam.p[0], s.cam.p[2]], [s.cam.t[0], s.cam.t[2]]]);
// 鏡頭與主體之間不種樹
const nearStage = (x, z) => VIEW.some(v => dPoly(x, z, v) < 5.5) || Math.hypot(x + 150, z - 41) < 15 || Math.hypot(x + 118, z - 44) < 16;
export function buildNature(scene, low) {
  const R = rng(11), D = low ? .42 : 1, gm = windy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 }), .075, 'grass');
  // 白茅草地
  const zones = [[-118, 43.5, 26, 7, 6200], [-151, 42, 20, 7, 3000], [-84, 49.5, 22, 3.6, 1000], [-190, 40, 26, 8, 900], [-118, 68, 60, 5, 1600], [-119, -1.6, 8.5, 3.4, 620], [-126.5, 5, 1.8, 4, 130], [-101, -23, 5, 4.5, 380]];
  const clear = [[-118, 45.6, 1.7], [-119, 47.5, 1.5], [-122.5, 46.3, 2.1], [-119.5, 52, 2.2], [-150, 41, 6.6], [-153, 45, 2.4], [-126, 50.5, 2.4], [-122.4, 48.8, 1.8], [-116, 3.4, 3.4], [-113, 42.5, 1.1], [-122.2, 49, 2.2], [-121.8, 52, 2.4], [-151.6, 48, 2.3], [-150.2, 51, 2.4]], A = [[], [], []];
  for (const [x, z, rx, rz, n] of zones) for (let i = 0; i < n * D; i++) { const a = R() * 6.28, q = Math.sqrt(R()), px = x + Math.cos(a) * rx * q, pz = z + Math.sin(a) * rz * q, y = H(px, pz); if (y < .32 || dRoad(px, pz) < 2.4 || clear.some(c => Math.hypot(px - c[0], pz - c[1]) < c[2])) continue; A[i % 3].push({ x: px, z: pz, y: y - .04, r: R() * 6.28, s: .85 + R() * .6 + noise(px * .2, pz * .2) * .35, w: .92 + R() * .16 }); }
  A.forEach((l, i) => instance(scene, tuft(i + 1, low ? 9 : 13, 3), gm, l, { cast: false, tint: .4, lod: { near: 45, far: 150, min: .3 } }));

  // 山林
  const F = [], P = [], B = [];
  for (let i = 0; i < 30000 && F.length < 4600 * (low ? .5 : 1); i++) { const x = -225 + R() * 395, z = -95 + R() * 112, y = H(x, z); if (y > 3.2 && y < 46 && freeSpot(x, z, 4) && landDist(x, z) > 3 && noise(x * .08, z * .08) > .3) F.push({ x, z, y: y - .15, s: .55 + R() * .75, r: R() * 6.28, w: .9 + R() * .25 }); }
  instance(scene, treeGeo('forest'), weathered(), F, { tint: .5, cast: !low, lod: { near: 120, far: 330, min: .55 } });
  // 平原檳榔、椰子與防風林
  for (let i = 0; i < 9000 && P.length < 430 * D + 90; i++) { const x = -175 + R() * 300, z = -36 + R() * 74; if (landDist(x, z) > 4 && H(x, z) < 3 && H(x, z) > 1.1 && dRiver(x, z) > 18 && freeSpot(x, z, 2) && !inCity(x, z) && !nearStage(x, z) && noise(x * .1 + 4, z * .13) > .6) P.push({ x, z, s: .55 + R() * .35, r: R() * 6.28 }); }
  instance(scene, treeGeo('palm'), windy(weathered({ side: THREE.DoubleSide }), .004, 'palm'), P, { tint: .3 });
  for (let i = 0; i < 6000 && B.length < 260; i++) { const x = -175 + R() * 330, z = -36 + R() * 80; if (landDist(x, z) > 3 && H(x, z) < 4 && H(x, z) > 1 && dRiver(x, z) > 15 && freeSpot(x, z, 1.5) && !inCity(x, z) && !nearStage(x, z) && noise(x * .13 + 14, z * .13) > .55) B.push({ x, z, s: .4 + R() * .5, r: R() * 6.28 }); }
  instance(scene, treeGeo('bush'), weathered(), B, { tint: .4 });

  // 屏東市與沿線聚落（透天厝）
  const hs = [[], [], [], []], cityR = rng(8);
  const put = (x, z, s = 1) => hs[(cityR() * 4) | 0].push({ x, z, y: H(x, z) - .1, s, sy: .7 + cityR() * .9, r: cityR() < .5 ? 0 : Math.PI / 2 });
  for (let i = -8; i <= 8; i++) for (let j = -6; j <= 6; j++) { const x = -82 + i * 1.9 + (i % 4 === 0 ? .5 : 0), z = 4 + j * 1.75; if (inCity(x, z) && dRoad(x, z) > 2.6 && cityR() > .13) put(x, z); }
  for (const [x, z, n, r] of [[-130, 21, 9, 5], [-138, -14, 8, 5], [-30, 27, 9, 5], [22, 29, 10, 6], [36, 25, 8, 5], [94, 14, 6, 4], [142, 14, 8, 5], [-64, -22, 9, 6], [-20, 34, 8, 6], [2, 6, 7, 5]]) for (let i = 0; i < n; i++) { const a = cityR() * 6.28, q = Math.sqrt(cityR()) * r, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q * .7; if (landDist(px, pz) > 4 && freeSpot(px, pz, 2) && H(px, pz) > 1 && H(px, pz) < 4) put(px, pz, .9); }
  const wall = ['#d8cfbd', '#c9b8a2', '#b9c2c1', '#d2b9a0'], roof = ['#8d4b3a', '#5f7f8a', '#7b7f78', '#a0573f'];
  hs.forEach((l, i) => { const k = new Kit().box(1.35, 2, 1.35, wall[i], 0, 0, 0).box(1.45, .08, 1.45, '#9b9486', 0, .98, 0).box(1.42, .1, 1.42, '#aca697', 0, 2, 0); i % 2 ? k.box(.6, .45, .6, '#c8c4b8', -.25, 2.1, -.2).cyl(.16, .16, .35, '#bfc6c9', .35, 2.1, .2, 8) : k.gable(1.5, .5, 1.5, roof[i], 0, 2.05, 0);
    k.box(.8, .62, .04, '#54483d', 0, .02, .68).box(1.5, .06, .4, roof[(i + 1) % 4], 0, .78, .82);
    instance(scene, k.geometry(), MAT.matte, l, { tint: .25 }); const w = new Kit().box(.32, .34, .03, '#fff', -.36, 1.3, .68).box(.32, .34, .03, '#fff', .34, 1.3, .68).box(.03, .34, .32, '#fff', .68, 1.3, 0); instance(scene, w.geometry(), MAT.window, l, { cast: false }); });

  let tk = 0; return { update: (t, cam) => { wind.value = t; if (tk++ % 6) return; for (const { m, n, c, k } of lods) { const f = clamp((k.far - cam.distanceTo(c)) / (k.far - k.near), k.min, 1); m.count = Math.ceil(n * f); m.visible = f > 0; } } };
}
