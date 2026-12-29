// 人物、草鴞、黑翅鳶與其他動物
import * as THREE from 'three';
import { Kit, MAT } from './kit.js';
import { H, smooth, lerp } from './terrain.js';

const G = (...c) => { const g = new THREE.Group(); g.add(...c); return g; };
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };

export function makePerson(look = {}, kid = false) {
  const L = { shirt: '#6a8caf', pants: '#444', skin: '#d9a47c', ...look }, dark = '#2a211c';
  const b = new Kit().add(new THREE.CapsuleGeometry(.2, .34, 6, 14), L.shirt, 0, 1.12, 0, 0, 0, 0, [1.08, 1, .74]).sph(.2, L.pants, 0, .84, 0, [1.02, .72, .78]);
  if (L.vest) b.add(new THREE.CylinderGeometry(.235, .245, .46, 14, 1, true, .35, 5.58), L.vest, 0, 1.13, 0, 0, 0, 0, [1.03, 1, .8]).box(.44, .035, .375, '#e9ecd8', 0, 1.05, 0);
  if (L.apron) b.box(.32, .56, .03, L.apron, 0, .74, .165).box(.36, .04, .32, L.apron, 0, .98, 0);
  if (L.towel) b.add(new THREE.TorusGeometry(.13, .035, 6, 14), '#f3f0e6', 0, 1.42, 0, 1.45, 0, 0);
  b.cyl(.065, .075, .14, L.skin, 0, 1.38, 0, 10);
  const h = new Kit().sph(.158, L.skin, 0, .13, 0, [.92, 1.08, .96], 18).sph(.02, dark, -.055, .15, .142, 1, 8).sph(.02, dark, .055, .15, .142, 1, 8).sph(.024, L.skin, 0, .115, .152, 1, 8).box(.06, .012, .012, '#a45344', 0, .052, .142).sph(.032, L.skin, -.148, .13, 0, 1, 8).sph(.032, L.skin, .148, .13, 0, 1, 8);
  h.box(.045, .012, .01, dark, -.055, .19, .142).box(.045, .012, .01, dark, .055, .19, .142);
  if (L.hat !== 'veil') h.add(new THREE.SphereGeometry(.17, 16, 10, 0, 6.28, 0, 1.55), dark, 0, .15, -.018, -.28, 0, 0);
  if (L.hair === 'long') h.sph(.14, dark, 0, .02, -.085, [1.05, 1.35, .6]);
  if (L.hat === 'cone') h.add(new THREE.ConeGeometry(.34, .2, 22, 1), '#d9bd7e', 0, .33, 0).add(new THREE.TorusGeometry(.335, .012, 5, 24), '#b18f4e', 0, .232, 0, Math.PI / 2, 0, 0);
  if (L.hat === 'cap') h.add(new THREE.SphereGeometry(.18, 16, 8, 0, 6.28, 0, 1.4), L.hatC, 0, .17, 0).box(.2, .018, .16, L.hatC, 0, .185, .2);
  if (L.hat === 'sun') h.cyl(.3, .32, .02, L.hatC, 0, .215, 0, 22).cyl(.14, .17, .14, L.hatC, 0, .23, 0, 16);
  if (L.hat === 'chef') h.cyl(.17, .15, .12, '#fff', 0, .22, 0, 16).sph(.19, '#fff', 0, .39, 0, [1, .55, 1]);
  if (L.hat === 'veil') h.cyl(.32, .33, .02, '#e7dcb8', 0, .24, 0, 20).cyl(.15, .18, .13, '#e7dcb8', 0, .25, 0, 14);
  const head = at(G(h.mesh()), 0, 1.45, 0);
  if (L.hat === 'veil') { const v = new THREE.Mesh(new THREE.CylinderGeometry(.27, .22, .32, 18, 1, true), new THREE.MeshStandardMaterial({ color: '#222', transparent: true, opacity: .28, side: THREE.DoubleSide })); head.add(at(v, 0, .09, 0)); }
  const arm = s => { const a = at(G(new Kit().add(new THREE.CapsuleGeometry(.056, .22, 4, 8), L.shirt, 0, -.14, 0).add(new THREE.CapsuleGeometry(.044, .22, 4, 8), L.skin, 0, -.37, .02, -.12, 0, 0).sph(.052, L.skin, 0, -.52, .04, 1, 8).mesh()), s * .255, 1.32, 0); a.rotation.z = s * .12; return a; };
  const leg = s => at(G(new Kit().add(new THREE.CapsuleGeometry(.078, .56, 4, 10), L.pants, 0, -.38, 0).box(.13, .1, .26, '#3a2f28', 0, -.82, .04).mesh()), s * .105, .83, 0);
  const aL = arm(1), aR = arm(-1), lL = leg(1), lR = leg(-1);
  const t = new Kit(); const T = L.tool;
  if (T === 'hoe') t.cyl(.018, .018, 1.5, '#8a6a42', 0, -.95, .06, 6).box(.2, .03, .14, '#6f7478', 0, .5, .14);
  if (T === 'clip') t.box(.24, .32, .02, '#8a6540', .1, -.62, .1, 0, -.6).box(.2, .27, .01, '#f7f4ea', .1, -.6, .115, 0, -.6);
  if (T === 'torch') t.cyl(.03, .045, .2, '#2e3236', 0, -.54, .14, 8, 1.4);
  if (T === 'binocular') t.cyl(.04, .05, .16, '#25282b', -.04, -.54, .1, 8, 1.5).cyl(.04, .05, .16, '#25282b', .06, -.54, .1, 8, 1.5);
  if (T === 'laptop') t.box(.4, .02, .28, '#b9c0c4', .16, -.56, .2).box(.4, .26, .02, '#b9c0c4', .16, -.55, .33, 0, .25);
  if (T === 'bucket') t.cyl(.13, .1, .22, '#4c7ea8', 0, -.82, .05, 12).add(new THREE.TorusGeometry(.12, .008, 4, 14, 3.14), '#888', 0, -.6, .05);
  if (T === 'crate') t.box(.46, .04, .32, '#b98f55', .2, -.6, .26).box(.46, .18, .03, '#c79c61', .2, -.6, .42).box(.46, .18, .03, '#c79c61', .2, -.6, .1).box(.03, .18, .32, '#c79c61', -.02, -.6, .26).box(.03, .18, .32, '#c79c61', .42, -.6, .26).sph(.09, '#eaa13a', .1, -.46, .2, 1, 8).sph(.09, '#e2683a', .28, -.46, .3, 1, 8).sph(.09, '#8fb84b', .18, -.44, .34, 1, 8);
  if (T === 'frame') t.box(.42, .26, .03, '#a9803f', .1, -.76, .12).box(.36, .2, .04, '#e4b34a', .1, -.73, .12);
  if (T === 'mower') t.rod([0, -.5, 0], [.1, -1.28, .85], .02, '#d0662c').cyl(.16, .16, .03, '#42474a', .1, -1.3, .9, 14).box(.16, .14, .22, '#d0662c', 0, -.5, -.18);
  if (T === 'bag') t.box(.32, .34, .14, '#dcd2b4', 0, -.95, .04).add(new THREE.TorusGeometry(.09, .01, 4, 12), '#b7a878', 0, -.58, .04).cyl(.05, .03, .22, '#5f9441', .05, -.64, .04, 6);
  if (T === 'plate') t.cyl(.17, .1, .03, '#fff', .02, -.5, .2, 18).sph(.09, '#7fae48', 0, -.46, .2, [1, .5, 1], 8).sph(.05, '#d8492e', .08, -.45, .22, 1, 8);
  if (t.parts.length) { aR.add(t.mesh()); }
  const hold = { hoe: -.5, clip: -.9, torch: -.7, binocular: -1.1, laptop: -.95, crate: -.95, frame: -.7, mower: -.25, plate: -1.1 }[T] || 0; aR.rotation.x = hold;
  if (T === 'crate' || T === 'laptop' || T === 'clip') aL.rotation.x = hold;
  const g = G(b.mesh(), head, aL, aR, lL, lR); if (kid) g.scale.setScalar(.7);
  return { g, head, aL, aR, lL, lR, hold, ph: Math.random() * 6, talk: 0, walk: 0,
    update(dt, t) {
      const w = this.walk, s = Math.sin(t * 7 + this.ph); g.children[0].scale.y = 1 + Math.sin(t * 1.8 + this.ph) * .008;
      lL.rotation.x = s * .55 * w; lR.rotation.x = -s * .55 * w;
      const k = this.talk; aL.rotation.x = lerp(hold && aL.rotation.x < -.3 ? hold : -s * .45 * w, -.9 + Math.sin(t * 4.2) * .35, k); aL.rotation.z = .12 + k * .3;
      head.rotation.y = Math.sin(t * .5 + this.ph) * .3 * (1 - k); head.rotation.x = k * Math.sin(t * 5) * .05;
    } };
}

// 猛禽：owl = 草鴞、kite = 黑翅鳶；前方為 +z
export function makeRaptor(kind = 'owl') {
  const owl = kind === 'owl', P = owl ? { back: '#5d432b', back2: '#8a6438', gold: '#c1935a', belly: '#efdcc0', tail: '#c9a878' } : { back: '#8d99a5', back2: '#a7b1ba', gold: '#2f3236', belly: '#f6f6f3', tail: '#e9ebec' };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const b = new Kit().sph(.26, P.belly, 0, -.02, .02, [.92, .9, 1.65], 18).sph(.255, P.back, 0, .055, -.03, [.95, .8, 1.7], 18);
  for (let i = 0; i < 26; i++) { const a = (i * 2.4) % 2.6 - 1.3, z = -.38 + (i / 26) * .7, r = .245 * Math.sqrt(Math.max(.1, 1 - (z / .46) ** 2)); b.sph(.026, i % 2 ? P.gold : P.back2, Math.sin(a) * r, .06 + Math.cos(a) * r * .84, z, [1, .5, 1.6], 6); }
  if (owl) for (let i = 0; i < 16; i++) { const a = (i * 2.1) % 2 - 1, z = -.2 + i * .035; b.sph(.012, '#6b4a2c', Math.sin(a) * .2, -.225 + (1 - Math.cos(a)) * .16, z * .8 + .05, 1.15, 5); }
  for (let i = -2; i <= 2; i++) b.sph(.05, i % 2 ? P.tail : P.back2, i * .055, .02, -.56, [1, .25, 3.4], 7);
  body.add(b.mesh());
  // 頭
  const h = new Kit(); h.sph(.2, P.back, 0, 0, -.03, [1.02, 1, .9], 18);
  if (owl) {
    const s = new THREE.Shape(); s.moveTo(0, -.2); s.bezierCurveTo(-.12, -.17, -.21, -.03, -.19, .08); s.bezierCurveTo(-.17, .19, -.05, .19, 0, .1); s.bezierCurveTo(.05, .19, .17, .19, .19, .08); s.bezierCurveTo(.21, -.03, .12, -.17, 0, -.2);
    const e = z => ({ depth: z, bevelEnabled: true, bevelSize: .012, bevelThickness: .02, bevelSegments: 2, curveSegments: 14 });
    h.add(new THREE.ExtrudeGeometry(s, e(.02)), '#7a5330', 0, .0, .1, 0, 0, 0, 1.1).add(new THREE.ExtrudeGeometry(s, e(.03)), '#f3e6d3', 0, 0, .118);
    h.sph(.029, '#120d0b', -.075, .03, .172, 1, 10).sph(.029, '#120d0b', .075, .03, .172, 1, 10).sph(.05, '#b98a63', -.07, .018, .15, [1, 1.1, .4], 10).sph(.05, '#b98a63', .07, .018, .15, [1, 1.1, .4], 10);
    h.sph(.024, '#ecd6c4', 0, -.05, .175, [.7, 2.1, .9], 8).add(new THREE.ConeGeometry(.02, .07, 6), '#d9b9a4', 0, -.115, .185, 2.7, 0, 0);
  } else h.sph(.17, P.belly, 0, -.02, .04, [1, .95, .95], 14).sph(.032, '#d2301f', -.085, .03, .155, 1, 10).sph(.032, '#d2301f', .085, .03, .155, 1, 10).sph(.05, '#26282b', -.085, .045, .13, [1, .7, 1], 8).sph(.05, '#26282b', .085, .045, .13, [1, .7, 1], 8).add(new THREE.ConeGeometry(.03, .09, 6), '#2a2a2a', 0, -.04, .21, 2, 0, 0);
  const head = new THREE.Group(); head.add(h.mesh()); head.position.set(0, .1, .43); body.add(head);
  // 翅膀：內外兩節
  const wing = s => {
    const inner = new Kit(), outer = new Kit();
    inner.sph(.2, P.back, s * .28, .012, .08, [1.7, .16, .62], 12).sph(.2, P.belly, s * .28, -.015, .07, [1.65, .12, .6], 12);
    for (let i = 0; i < 7; i++) inner.sph(.075, i % 2 ? P.back2 : P.back, s * (.08 + i * .085), 0, -.15, [.72, .13, 3.2], 7).sph(.05, P.gold, s * (.08 + i * .085), .012, -.09, [.6, .13, 1.4], 6);
    outer.sph(.16, P.back, s * .22, .01, .07, [1.8, .16, .55], 12).sph(.16, owl ? P.belly : P.gold, s * .22, -.014, .06, [1.75, .12, .52], 12);
    for (let i = 0; i < 9; i++) { const a = i / 8, x = s * (.04 + a * .55), q = new THREE.SphereGeometry(.07, 7, 5); q.scale(.62, .12, 3.6 - Math.abs(a - .5)); q.translate(0, 0, -.2); outer.add(q, owl ? (i % 2 ? P.back2 : P.tail) : (i > 3 ? P.gold : P.back), x, 0, .03, 0, -s * a * 1.15, 0); if (owl) { const u = new THREE.SphereGeometry(.05, 6, 4); u.scale(.75, .14, .5); u.translate(0, .006, -.32); outer.add(u, '#4a3420', x, 0, .03, 0, -s * a * 1.15, 0); } }
    const A = new THREE.Group(), B = new THREE.Group(); A.add(inner.mesh()); B.add(outer.mesh()); B.position.x = s * .6; A.add(B); A.position.set(s * .17, .08, .1); body.add(A); return [A, B];
  };
  const [wl, wl2] = wing(1), [wr, wr2] = wing(-1);
  const f = new Kit(); for (const s of [1, -1]) { f.sph(.17, P.back, s * .2, .04, -.08, [.42, .85, 2.5], 12); for (let i = 0; i < 5; i++) f.sph(.05, i % 2 ? P.back2 : P.gold, s * .262, .1 - i * .035, .1 - i * .13, [.3, .6, 1.8], 6); }
  const folded = f.mesh(); body.add(folded);
  const lg = new Kit(); for (const s of [1, -1]) { lg.cyl(.03, .045, owl ? .36 : .2, owl ? '#ead7bd' : '#e3b93d', s * .09, owl ? -.34 : -.2, 0, 7); for (let i = -1; i <= 1; i++) lg.sph(.02, owl ? '#7a6a5a' : '#e3b93d', s * .09 + i * .03, owl ? -.35 : -.21, .04, [1, .8, 2.6], 6); }
  const legs = new THREE.Group(); legs.add(lg.mesh()); legs.position.set(0, -.12, -.06); body.add(legs);
  root.scale.setScalar(owl ? 1.15 : .95);
  // up: 0 飛行姿 → 1 直立停棲；flap: 拍翅相位與幅度
  const pose = (up, phase, amp, t) => {
    body.rotation.x = -up * 1.12; head.rotation.x = up * 1.12; head.position.set(0, .1 + up * .02, .43 - up * .02); body.position.y = up * (owl ? .46 : .34);
    legs.rotation.x = up * 1.12 + (1 - up) * 1.35; const v = up < .82; for (const w of [wl, wr]) w.visible = v; folded.visible = !v;
    const a = Math.sin(phase) * amp; wl.rotation.z = .1 + a; wr.rotation.z = -.1 - a; const a2 = Math.sin(phase - .9) * amp * .8 - .06; wl2.rotation.z = a2; wr2.rotation.z = -a2;
    if (up > .9) { const q = Math.floor(t * .45), k = smooth(0, .25, t * .45 - q), r = n => (Math.sin(n * 78.2) * 1.15); head.rotation.y = lerp(r(q - 1), r(q), k); } else head.rotation.y *= .9;
  };
  return { root, pose, head };
}

// 沿封閉航線巡飛，經過棲架時停棲
export class Flight {
  constructor(kind, perch, face, scale, activeAt, roost, onLand) {
    const [x, y, z] = perch, s = scale; this.r = makeRaptor(kind); this.home = new THREE.Vector3(x, y, z); this.face = face; this.activeAt = activeAt; this.onLand = onLand; this.roost = roost;
    const pts = [[0, 0, 0], [2, .9, 3.2], [7, .6, 7], [13, -1.4, 5], [15, -2, -3], [8, -1.7, -8], [0, -.4, -10], [-8, -1.9, -7], [-13, -1.6, 0], [-9, .8, 6], [-3.5, .2, 4]].map(p => { const px = x + p[0] * s, pz = z + p[2] * s; return new THREE.Vector3(px, Math.max(y + p[1], H(px, pz) + 2.1), pz); });
    pts[0].set(x, y, z); this.c = new THREE.CatmullRomCurve3(pts, true, 'centripetal'); this.L = this.c.getLength(); this.u = 0; this.wait = 6; this.state = 'perch'; this.ph = 0; this.q0 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), face);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.up = 1; this.k = 0; this.gl = 0; this.r.root.position.copy(this.home);
  }
  update(dt, t, night) {
    const on = this.activeAt(night), R = this.r.root;
    if (this.state === 'perch') {
      R.position.copy(this.home); R.quaternion.slerp(this.q0, Math.min(1, dt * 5)); this.r.pose(this.up = Math.min(1, this.up + dt * 2.2), 0, 0, t);
      if (!on) { this.state = 'hide'; this.k = 0; } else if ((this.wait -= dt) < 0) { this.state = 'fly'; this.u = 0; }
    } else if (this.state === 'fly') {
      const near = Math.min(this.u, 1 - this.u) * this.L, sp = lerp(1.6, 7.2, smooth(0, 9, near)); this.u += dt * sp / this.L;
      if (this.u >= 1) { this.state = 'perch'; this.wait = 8 + Math.random() * 4; this.onLand?.(); return; }
      this.c.getPointAt(this.u, R.position); this.c.getTangentAt(this.u, this.v);
      this.m.lookAt(this.v, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.q.setFromRotationMatrix(this.m); R.quaternion.slerp(this.q, Math.min(1, dt * 4));
      const g = smooth(.1, .5, Math.sin(this.u * this.L * .22)); this.gl += (g - this.gl) * dt * 2; const amp = lerp(.75, .5 * (1 - this.gl * .92), smooth(1, 7, near)); this.ph += dt * lerp(15, 9, smooth(0, 6, near));
      this.r.pose(this.up = (1 - smooth(0, 2.4, near)) * .75, this.ph, amp, t);
    } else { // 休息時間：滑降到草叢
      this.k = Math.max(0, Math.min(1, this.k + (on ? -dt : dt) / 2.6)); const e = smooth(0, 1, this.k);
      if (this.roost) { R.position.lerpVectors(this.home, this.roost, e); R.visible = true; } else { R.position.copy(this.home).add(this.v.set(-26 * e, 9 * e, -16 * e)); R.visible = this.k < .98; }
      const mid = this.k > .02 && this.k < .98; this.ph += dt * 10; this.r.pose(mid ? .3 : 1, this.ph, mid ? .6 : 0, t); if (this.k <= 0 && on) { this.state = 'perch'; this.wait = 5; this.onLand?.(); }
    }
  }
}

export function makeQuad(kind) {
  const D = { dog: { b: '#a9793f', b2: '#c89c62', l: .5, s: .72 }, dog2: { b: '#38322d', b2: '#8c6a45', l: .5, s: .68 }, pig: { b: '#2f2b2c', b2: '#443d3e', l: .22, s: 1 } }[kind], pig = kind === 'pig', k = new Kit(), y = D.l + (pig ? .3 : .16);
  if (pig) k.add(new THREE.CapsuleGeometry(.3, .55, 6, 14), D.b, 0, y, 0, Math.PI / 2).sph(.24, D.b, 0, y + .06, .55, [.9, .95, 1.1]).cyl(.1, .11, .16, '#7b6463', 0, y + .02, .8, 12, Math.PI / 2).sph(.09, D.b2, -.15, y + .26, .5, [1, .5, 1.2]).sph(.09, D.b2, .15, y + .26, .5, [1, .5, 1.2]);
  else k.add(new THREE.CapsuleGeometry(.17, .5, 6, 12), D.b, 0, y, 0, Math.PI / 2).sph(.16, D.b2, 0, y - .04, .22, [1, 1, 1.2]).sph(.15, D.b, 0, y + .27, .46, [.95, 1, 1.05]).sph(.08, D.b2, 0, y + .22, .62, [.85, .75, 1.5]).sph(.028, '#111', 0, y + .25, .74).add(new THREE.ConeGeometry(.055, .15, 6), D.b, -.09, y + .43, .42).add(new THREE.ConeGeometry(.055, .15, 6), D.b, .09, y + .43, .42).rod([0, y + .08, -.38], [0, y + .42, -.62], .035, D.b2);
  const g = G(k.mesh()), L = []; for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const l = at(G(new Kit().cyl(pig ? .07 : .045, pig ? .06 : .035, D.l + .08, D.b, 0, -D.l, 0, 8).mesh()), x * (pig ? .17 : .1), D.l, z * (pig ? .28 : .26)); g.add(l); L.push(l); }
  g.scale.setScalar(D.s * 1.15); return { g, step(p, a) { L.forEach((l, i) => l.rotation.x = Math.sin(p + (i % 3 ? 3.14 : 0)) * a); } };
}
export function makeHen(c = '#b5682f', duck = false) { const k = new Kit().sph(.16, c, 0, .26, 0, [.85, .9, 1.25]).sph(.085, c, 0, duck ? .5 : .44, .17, 1).add(new THREE.ConeGeometry(.03, .09, 5), '#e6a631', 0, duck ? .5 : .44, .28, 1.57).cyl(.015, .015, .14, '#d9a13a', -.05, 0, 0, 5).cyl(.015, .015, .14, '#d9a13a', .05, 0, 0, 5).sph(.09, c, 0, .36, -.2, [.35, 1.1, .9]); if (duck) k.cyl(.045, .06, .2, c, 0, .32, .13, 7); else k.box(.02, .07, .09, '#cf3127', 0, .51, .17); return k.mesh(); }
