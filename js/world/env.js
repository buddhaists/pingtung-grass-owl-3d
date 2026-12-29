// 天空、日夜光源、霧
import * as THREE from 'three';
import { lerp, smooth } from './terrain.js';
import { MAT } from './kit.js';

const K = { // 白天、黃昏、夜晚
  top:  ['#3d86c6', '#3a4a7c', '#0d1c40'], hor: ['#cfe3ea', '#f0a56b', '#38557f'], fog: ['#c3dae2', '#c9917a', '#263d60'],
  sun:  ['#fff1d6', '#ff9d5c', '#a9c4ff'], sky: ['#cfe6f5', '#d59f92', '#86a3dc'], gnd: ['#8b8455', '#6b5440', '#3c4a5c']
};
const cols = Object.fromEntries(Object.entries(K).map(([k, v]) => [k, v.map(c => new THREE.Color(c))]));
const mix3 = (out, a, n) => n < .5 ? out.lerpColors(a[0], a[1], n * 2) : out.lerpColors(a[1], a[2], n * 2 - 1);

export function buildEnv(scene, renderer, low) {
  const U = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() }, n: { value: 0 }, t: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,sun,sc;uniform float n,t;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float v(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 q=normalize(d);float y=max(q.y,0.);vec3 c=mix(hor,top,pow(y,.48));
      float s=max(dot(q,sun),0.);float disc=smoothstep(.9994-.0006*n,.9997,s);
      c+=sc*(pow(s,9.)*.22*(1.-n*.7)+pow(s,180.)*.4)+sc*disc*(1.5-.4*n);
      if(q.y>.02){vec2 p=q.xz/(q.y+.12)*1.5+t*.006;float cl=v(p)*.5+v(p*2.2)*.28+v(p*5.)*.15+v(p*11.)*.07;cl=smoothstep(.5,.82,cl)*smoothstep(.02,.25,q.y);c=mix(c,mix(hor*1.12,top*1.7,n*.7),cl*(.75-.45*n));
      vec2 g=vec2(atan(q.z,q.x)*90.,q.y*150.);vec2 id=floor(g);float st=step(.988,h(id))*smoothstep(.35,.0,length(fract(g)-.5));c+=st*n*n*(1.-cl)*(.5+.5*sin(t*2.+h(id)*40.))*.9;}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);
  scene.fog = new THREE.Fog('#c3dae2', 170, 520);
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1), sun = new THREE.DirectionalLight('#fff', 3);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.shadow.camera.near = 10; sun.shadow.camera.far = 420;
  scene.add(hemi, sun, sun.target);

  // 由天空產生環境反射
  const envS = new THREE.Scene(); envS.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){float y=normalize(d).y;gl_FragColor=vec4(y>0.?mix(vec3(.75,.85,.9),vec3(.2,.42,.7),pow(y,.5)):vec3(.24,.24,.15),1.);}' })));
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(envS, .02).texture; pm.dispose();

  const env = { night: 0, sunDir: new THREE.Vector3(), sun, lampMats: [] };
  env.set = n => {
    env.night = n; mix3(U.top.value, cols.top, n); mix3(U.hor.value, cols.hor, n); mix3(U.sc.value, cols.sun, n); mix3(scene.fog.color, cols.fog, n); U.n.value = smooth(.45, 1, n);
    // 白天太陽 → 西側低角度夕陽 → 月光
    const a = n < .55 ? lerp(.95, .16, n / .55) : lerp(.16, .8, (n - .55) / .45), az = n < .55 ? lerp(-.75, .1, n / .55) : lerp(.1, 1.0, (n - .55) / .45);
    env.sunDir.set(Math.sin(az) * Math.cos(a), Math.sin(a), Math.cos(az) * Math.cos(a)); U.sun.value.copy(env.sunDir);
    mix3(sun.color, cols.sun, n); sun.intensity = n < .5 ? lerp(3.1, 2.0, n * 2) : lerp(2.0, 1.55, n * 2 - 1);
    mix3(hemi.color, cols.sky, n); mix3(hemi.groundColor, cols.gnd, n); hemi.intensity = lerp(1.0, 1.25, n);
    scene.environmentIntensity = lerp(.5, .2, smooth(.2, .9, n)); scene.fog.near = lerp(270, 190, n); scene.fog.far = lerp(820, 620, n);
    renderer.toneMappingExposure = lerp(.98, 1.08, n);
    const L = smooth(.35, .7, n); MAT.window.emissiveIntensity = L * 1.5; MAT.lamp.emissiveIntensity = .05 + L * 3; env.lights = L;
  };
  let fr = 0; renderer.shadowMap.autoUpdate = false;
  env.update = (t, focus, dist) => {
    if (fr++ % (low ? 3 : 2) && Math.abs(dist - env.ld) < 2) return U.t.value = t; env.ld = dist; renderer.shadowMap.needsUpdate = true;
    U.t.value = t; dome.position.set(focus.x, 0, focus.z);
    const r = Math.max(22, Math.min(170, dist * .95)), c = sun.shadow.camera;
    if (Math.abs(c.right - r) > r * .06) { c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); }
    const st = r / 40, fx = Math.round(focus.x / st) * st, fz = Math.round(focus.z / st) * st;
    sun.target.position.set(fx, 0, fz); sun.position.set(fx, 0, fz).addScaledVector(env.sunDir, 210);
  };
  return env;
}
