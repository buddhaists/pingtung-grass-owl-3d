// 屏東地形：x 軸由北（-）到南（+），z 軸由東側山脈（-）到西側海峽（+）
import * as THREE from 'three';
import { rng, noiseTex } from './kit.js';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
function curve(pts) { return x => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return lerp(a[1], b[1], smooth(a[0], b[0], x) * .5 + .5 * (x - a[0]) / (b[0] - a[0])); } return pts[pts.length - 1][1]; }; }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1, y * 2.1) * .27 + noise(x * 4.3, y * 4.3) * .15 + noise(x * 9, y * 9) * .08;
const ridge = (x, y) => { let s = 0, a = .55, f = 1; for (let i = 0; i < 4; i++) { s += a * (1 - Math.abs(noise(x * f + i * 7, y * f) * 2 - 1)); a *= .48; f *= 2.1; } return s; };

const coast = curve([[-66, 190], [-52, 92], [-40, 76], [-20, 62], [0, 52], [25, 42], [45, 32], [65, 23], [85, 18], [105, 18], [122, 24], [140, 22], [156, 10], [168, -8]]);
const east = curve([[30, -260], [48, -130], [70, -82], [100, -60], [130, -48], [155, -36], [168, -14]]);
const foot = curve([[-170, -34], [-120, -38], [-60, -32], [0, -20], [35, -3], [60, 3], [85, 3], [105, -3], [125, -10], [145, -14], [168, -22]]);
const peak = curve([[-230, 36], [-170, 40], [-90, 54], [-20, 50], [30, 36], [70, 22], [100, 14], [125, 9], [150, 7], [168, 3]]);

export const RIVER = [[-270, 44], [-210, 56], [-175, 53], [-140, 59], [-110, 55], [-84, 62], [-62, 74], [-46, 98], [-40, 130]];
const STREAMS = [[[14, -34], [10, -12], [14, 14], [8, 36], [4, 64]], [[122, -40], [121, -24], [118, -10], [115, 4], [113, 34]]];
export const ROAD = [[-151, 19], [-134, 26], [-112, 28], [-92, 18], [-66, 13.5], [-46, 19], [-14, 19.5], [22, 23], [46, 21.5], [64, 18.5], [85, 11.5], [104, 10], [119, 13.5], [132, 16.4]];
const LANES = [[[-94, 19], [-90, 4], [-93, -8]], [[-14, 19.5], [-14, 13]]];
export const PADS = [[-116, 9, 11, 1.4], [-94, -19, 10, 1.5], [-42, 33, 9, 1.5], [132, 3, 12, 1.6], [-14, 1, 13, 1.5], [-148, 5, 12, 1.5], [60, 9, 8.5, 1.6], [-58, 0, 12, 1.5], [-76, 27, 9.5, 1.5]];

function dSeg(px, pz, a, b) { const vx = b[0] - a[0], vz = b[1] - a[1], t = clamp(((px - a[0]) * vx + (pz - a[1]) * vz) / (vx * vx + vz * vz)); return Math.hypot(px - a[0] - vx * t, pz - a[1] - vz * t); }
export function dPoly(x, z, p) { let d = 1e9; for (let i = 1; i < p.length; i++) d = Math.min(d, dSeg(x, z, p[i - 1], p[i])); return d; }
const smoothPts = (p, n) => new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], 0, q[1])), false, 'centripetal').getSpacedPoints(n).map(v => [v.x, v.z]);
const RV = smoothPts(RIVER, 40), RD = smoothPts(ROAD, 60);
export const dRiver = (x, z) => dPoly(x, z, RV) + (noise(x * .12, z * .12) - .5) * 3;
export const dRoad = (x, z) => { let d = dPoly(x, z, RD); for (const l of LANES) d = Math.min(d, dPoly(x, z, l)); return d; };
export const landDist = (x, z) => Math.min(coast(x) - z, z - east(x), 170 - x);

export function H(x, z) {
  const d = landDist(x, z) + (noise(x * .15, z * .15) - .5) * 3;
  let y = lerp(-5, 1.5 + (fbm(x * .05, z * .05) - .5) * .5, smooth(-7, 3, d));
  const m = foot(x) - z;
  if (m > 0) { const r = ridge(x * .022 + 3, z * .026); y += smooth(0, 46, m) * peak(x) * (.3 + r * .85) * smooth(0, 26, d) + smooth(0, 10, m) * fbm(x * .1, z * .1) * 4; }
  // 石門：兩座對峙的山峰
  for (const [px, pz, h, r] of [[108, -23, 13, 11], [134, -27, 15, 12]]) { const q = Math.hypot(x - px, z - pz) / r; if (q < 1.6) y += h * Math.exp(-q * q * 2.4) * (.8 + ridge(x * .12, z * .12) * .4); }
  const rd = dPoly(x, z, RD); if (rd < 8 && d > 0) y = lerp(1.5, y, smooth(2, 7.5, rd));
  for (const [px, pz, r, h] of PADS) { const q = Math.hypot(x - px, z - pz); if (q < r + 6) y = lerp(h, y, smooth(r, r + 6, q)); }
  const rv = dRiver(x, z); if (rv < 20) { y = Math.min(y, lerp(.85, y, smooth(11, 19, rv))); y = Math.min(y, lerp(-1.4 + noise(x * .2, z * .3) * 1.9, y, smooth(3.4, 7, rv))); }
  for (const s of STREAMS) { const q = dPoly(x, z, s) + (noise(x * .3, z * .3) - .5); if (q < 5) y = Math.min(y, lerp(-.9, y, smooth(.9, 4, q))); }
  return y;
}
// 田區遮罩：0 為非農田
export function fieldMask(x, z) {
  let f = smooth(5, 11, landDist(x, z)) * smooth(2, -4, foot(x) - z) * smooth(17, 20, dRiver(x, z)) * smooth(1.6, 2.4, dRoad(x, z));
  for (const [px, pz, r] of PADS) f *= smooth(r, r + 2, Math.hypot(x - px, z - pz));
  for (const s of STREAMS) f *= smooth(3, 5, dPoly(x, z, s));
  if (inCity(x, z)) f = 0;
  return f;
}
export const inCity = (x, z) => ((x + 82) / 13) ** 2 + ((z - 4) / 9.5) ** 2 < 1;
export const freeSpot = (x, z, pad = 1) => dRoad(x, z) > 2.2 && !PADS.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + pad);

const FIELD_GLSL = `
varying vec3 vWP;varying float vF;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform sampler2D uNo;float n2(vec2 x){return texture2D(uNo,x/64.).r;}
vec3 fieldCol(vec2 p,out float bump){
  float big=n2(p*.02);float a=.16+floor(big*3.)*.22;p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
  vec2 sz=vec2(9.5,5.6);p.x+=floor(p.y/sz.y)*3.7;vec2 c=floor(p/sz),f=fract(p/sz);float r=h21(c+3.);
  vec3 g=r<.26?vec3(.235,.40,.09):r<.44?vec3(.40,.50,.12):r<.58?vec3(.13,.27,.07):r<.70?vec3(.33,.22,.12):r<.80?vec3(.52,.46,.16):r<.88?vec3(.17,.32,.24):vec3(.19,.36,.10);
  float fw=fwidth(p.y);float row=sin((h21(c)>.5?p.y:p.x)*9.);g*=1.+.2*row*smoothstep(.35,.05,fw);
  vec2 e=min(f,1.-f)*sz;float ed=smoothstep(.12,.3,min(e.x,e.y));bump=ed;
  return mix(vec3(.30,.27,.15),g,ed);}
`;
export function buildTerrain(scene, low) {
  const X0 = -265, X1 = 245, Z0 = -165, Z1 = 150, sx = low ? 280 : 380, sz = low ? 170 : 235;
  const g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, sx, sz); g.rotateX(-Math.PI / 2); g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), f = new Float32Array(n);
  for (let i = 0; i < n; i++) p.setY(i, H(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const N = g.attributes.normal, C = s => new THREE.Color(s);
  const sand = C('#cdb98d'), gravel = C('#a39c89'), wet = C('#5d7a72'), grass = C('#6f8240'), reed = C('#8f9156'), forest = C('#2c4a26'), forest2 = C('#47682f'), high = C('#4d6350'), rock = C('#756f60'), town = C('#8d8b80'), o = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rv = dRiver(x, z), d = landDist(x, z), q = noise(x * .09, z * .09), m = foot(x) - z;
    o.copy(grass).lerp(reed, q * .5);
    if (rv < 19) o.lerp(reed, .8);
    if (rv < 9) o.lerp(gravel, smooth(9, 6, rv));
    if (m > -2) { const t = smooth(-2, 8, m); const q2 = noise(x * .05 + 9, z * .06); o.lerp(q2 > .5 ? forest2 : forest, t).lerp(forest2, q * .3 * t).lerp(high, smooth(26, 50, y) * .8); if (N.getY(i) < .62) o.lerp(rock, smooth(.62, .4, N.getY(i)) * .7); }
    if (d < 6) o.lerp(sand, smooth(5.5, 2, d));
    if (y < .1) o.lerp(wet, smooth(.1, -1.6, y));
    if (inCity(x, z)) o.lerp(town, .7);
    o.toArray(c, i * 3); f[i] = fieldMask(x, z);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aF', new THREE.BufferAttribute(f, 1));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97 });
  mat.onBeforeCompile = s => { s.uniforms.uNo = noiseTex;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aF;varying vec3 vWP;varying float vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=position;vF=aF;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FIELD_GLSL).replace('#include <color_fragment>', `#include <color_fragment>
      float bp;vec3 fc=fieldCol(vWP.xz,bp);diffuseColor.rgb=mix(diffuseColor.rgb,fc,smoothstep(.35,.6,vF));
      float dn=n2(vWP.xz*.6)*.35+n2(vWP.xz*2.7)*.35+n2(vWP.xz*11.)*.3;diffuseColor.rgb*=.66+.68*dn;`);
  };
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; scene.add(mesh);

  // 海面與河面
  const wg = new THREE.PlaneGeometry(1500, 1300, 1, 1); wg.rotateX(-Math.PI / 2);
  const wm = new THREE.MeshStandardMaterial({ color: '#1f6f7e', roughness: .16, metalness: .12, transparent: true, opacity: .9 });
  const uT = { value: 0 };
  wm.onBeforeCompile = s => {
    s.uniforms.uT = uT; s.uniforms.uNo = noiseTex;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP;uniform float uT;uniform sampler2D uNo;
      float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float vn(vec2 x){return texture2D(uNo,x/64.).r;}
      float wv(vec2 p){return vn(p*.5+uT*vec2(.35,.2))*.5+vn(p*1.3-uT*vec2(.3,.45))*.3+vn(p*3.1+uT*.6)*.2;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float sea=smoothstep(40.,90.,vWP.z+vWP.x*.45);diffuseColor.rgb=mix(vec3(.19,.36,.33),diffuseColor.rgb,sea);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float ds=smoothstep(260.,20.,length(cameraPosition-vWP));float e=.18;vec2 q=vWP.xz;float a=wv(q);
      vec3 wn=normalize(vec3((a-wv(q+vec2(e,0.)))*(.35+ds*1.5),1.,(a-wv(q+vec2(0.,e)))*(.35+ds*1.5)));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`);
  };
  const water = new THREE.Mesh(wg, wm); water.position.set(0, .12, 0); water.receiveShadow = true; scene.add(water);

  // 道路
  const mk = (pts, w, n, colr) => {
    const cv = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(q[0], 0, q[1])), false, 'centripetal'), ps = cv.getSpacedPoints(n), pos = [], idx = [], uv = [];
    ps.forEach((a, i) => { const t = cv.getTangentAt(i / n), nx = -t.z, nz = t.x, y = Math.max(H(a.x, a.z), 1.45) + .13; pos.push(a.x + nx * w, y, a.z + nz * w, a.x - nx * w, y, a.z - nz * w); uv.push(0, i, 1, i); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); rg.setIndex(idx); rg.computeVertexNormals();
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const k = c.getContext('2d'); k.fillStyle = colr; k.fillRect(0, 0, 64, 64); k.fillStyle = '#e8e2cc'; if (w > 1) { k.fillRect(5, 0, 2, 64); k.fillRect(57, 0, 2, 64); k.fillStyle = '#e0b545'; k.fillRect(31, 0, 2, 34); }
    const tx = new THREE.CanvasTexture(c); tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const rm = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: tx, roughness: .95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); rm.receiveShadow = true; scene.add(rm); return cv;
  };
  const roadCurve = mk(ROAD, 1.35, 260, '#5b5d5e'); LANES.forEach(l => mk(l, .8, 24, '#8a8677'));
  return { update: t => { uT.value = t; }, roadCurve, mesh, water };
}
export { rng };
