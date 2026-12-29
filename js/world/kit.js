// 幾何積木工具：把許多基本形狀合併成單一網格，減少繪製次數
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 可重複鋪排的雜訊貼圖（週期 64 單位），取代昂貴的逐像素運算
const N = 256, raw = new Uint8Array(N * N * 4);
{ const P = 64, R = rng(77), g = Float32Array.from({ length: P * P }, R); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / 4, v = y / 4, i = u | 0, j = v | 0, f = u - i, h = v - j, a = f * f * (3 - 2 * f), b = h * h * (3 - 2 * h), q = (m, n) => g[(m % P) + (n % P) * P], k = (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; raw.fill(k * 255, (y * N + x) * 4, (y * N + x) * 4 + 4); } }
const nt = new THREE.DataTexture(raw, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true;
export const noiseTex = { value: nt };
const NOISE = `uniform sampler2D uNo;
float knoise(vec3 p){return texture2D(uNo,(p.xz+p.y*vec2(1.7,.9))/64.).r;}`;

// 表面帶有細微髒污與明暗變化的共用材質
export function weathered(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, ...opts });
  m.onBeforeCompile = s => { s.uniforms.uNo = noiseTex;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat kn=knoise(vLP*3.1)*.6+knoise(vLP*13.)*.4;diffuseColor.rgb*=.82+.34*kn;');
  };
  m.customProgramCacheKey = () => 'weathered';
  return m;
}
export const MAT = {
  matte: weathered(),
  metal: weathered({ roughness: 0.38, metalness: 0.45 }),
  double: weathered({ side: THREE.DoubleSide }),
  window: new THREE.MeshStandardMaterial({ color: '#7fa3b0', roughness: 0.12, metalness: 0.3, emissive: '#ffb860', emissiveIntensity: 0 }),
  lamp: new THREE.MeshStandardMaterial({ color: '#fff3d8', emissive: '#ffc873', emissiveIntensity: 0.1 }),
  proxy: new THREE.MeshBasicMaterial({ visible: false })
};
const col = new THREE.Color();

export class Kit {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    col.set(color);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), sc));
    this.parts.push(g); return this;
  }
  // y 為底部高度
  box(w, h, d, c, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, rx, ry, rz); }
  cyl(r1, r2, h, c, x = 0, y = 0, z = 0, seg = 12, rx = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), c, x, y + (rx || rz ? 0 : h / 2), z, rx, 0, rz); }
  sph(r, c, x = 0, y = 0, z = 0, s = 1, seg = 12) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)), c, x, y, z, 0, 0, 0, s); }
  // 三角柱屋頂，屋脊沿 x 軸
  gable(w, h, d, c, x = 0, y = 0, z = 0, ry = 0) {
    const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
    return this.add(g, c, x, y, z, 0, ry, 0);
  }
  // 兩點之間的桿件
  rod(a, b, r, c, seg = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(r, r, L, seg); g.translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    return this.add(g, c, ...a);
  }
  geometry() { const g = mergeGeometries(this.parts, false); this.parts = []; return g; }
  mesh(mat = MAT.matte, cast = true) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
}

export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { g, w, h }; return t;
}
// 文字招牌（正面朝 +z）
export function sign(text, w, h, { bg = '#2f5a3e', fg = '#fbf6e6', sub = '', glow = 0.25 } = {}) {
  const W = 1024, H = Math.max(64, Math.round(W * h / w));
  const tex = canvasTex(W, H, g => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.globalAlpha = .5; g.lineWidth = 6; g.strokeRect(14, 14, W - 28, H - 28); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = H * (sub ? .46 : .6); g.font = `900 ${fs}px ${FONT}`; while (g.measureText(text).width > W * .88) { fs *= .94; g.font = `900 ${fs}px ${FONT}`; }
    g.fillText(text, W / 2, sub ? H * .4 : H * .53);
    if (sub) { g.font = `500 ${H * .18}px ${FONT}`; g.fillText(sub, W / 2, H * .77); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: glow }));
  return m;
}
