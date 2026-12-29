// Tone.js 田間環境音與互動音效（全部即時合成，不需音檔）
let ready = false; // 節點全部建好之前，其他函式不可碰觸音訊
let T, bus, amb, nodes = {}, state = { on: true, night: 0, site: 'overview', dist: 200 }, timers = [];

const loadTone = () => new Promise((ok, no) => { if (window.Tone) return ok(); const s = document.createElement('script'); s.src = './vendor/Tone.js'; s.onload = ok; s.onerror = no; document.head.append(s); });

export async function initAudio() {
  if (T) return; try { await loadTone(); T = window.Tone; await T.start(); } catch { T = null; return; }
  bus = new T.Gain(.8).toDestination(); const rev = new T.Reverb({ decay: 3.2, wet: .35 }).connect(bus); amb = new T.Gain(1).connect(bus);
  const loop = (type, filt, freq, q = 1) => { const n = new T.Noise(type), f = new T.Filter(freq, filt), g = new T.Gain(0); f.Q.value = q; n.chain(f, g, amb); n.start(); return { n, f, g }; };
  nodes.wind = loop('pink', 'lowpass', 480); new T.LFO(.07, 260, 760).connect(nodes.wind.f.frequency).start();
  nodes.water = loop('brown', 'bandpass', 620, .6); nodes.sea = loop('pink', 'lowpass', 900); const sg = new T.Gain(.5); nodes.sea.g.disconnect(); nodes.sea.g.chain(sg, amb); new T.LFO(.11, .12, 1).connect(sg.gain).start();
  nodes.rain = loop('white', 'highpass', 1400, .4); nodes.fire = loop('brown', 'highpass', 900, .5);
  // 蟋蟀
  const cg = new T.Gain(0).connect(amb), am = new T.Gain(0).connect(cg), gate = new T.Gain(0).connect(am); new T.LFO({ frequency: 17, min: 0, max: 1, type: 'square' }).connect(gate.gain).start(); new T.LFO({ frequency: .9, min: -.6, max: 1, type: 'sine' }).connect(am.gain).start(); for (const f of [4150, 4420]) new T.Oscillator(f, 'sine').connect(gate).start(); nodes.cricket = { g: cg };
  // 蜜蜂
  const bg = new T.Gain(0).connect(amb), bf = new T.Filter(700, 'lowpass').connect(bg); for (const f of [208, 215, 231]) { const o = new T.Oscillator(f, 'sawtooth').connect(bf).start(); new T.LFO(.4 + f % 3 * .2, -40, 40).connect(o.detune).start(); } nodes.bee = { g: bg };
  nodes.bird = new T.Synth({ oscillator: { type: 'sine' }, envelope: { attack: .01, decay: .08, sustain: .2, release: .08 }, volume: -25 }).connect(rev);
  nodes.frog = new T.FMSynth({ harmonicity: .5, modulationIndex: 9, envelope: { attack: .01, decay: .1, sustain: .1, release: .05 }, volume: -28 }).connect(rev);
  const sf = new T.Filter(2600, 'bandpass').connect(rev); sf.Q.value = 5; nodes.screech = new T.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: .12, decay: .7, sustain: .1, release: .2 }, volume: -13 }).connect(sf); nodes.sf = sf;
  nodes.shut = new T.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: .001, decay: .035, sustain: 0 }, volume: -20 }).connect(bus);
  nodes.ui = new T.PolySynth(T.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: .004, decay: .16, sustain: 0, release: .2 }, volume: -17 }).connect(rev);
  nodes.pad = new T.PolySynth(T.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 2.6, decay: 1, sustain: .5, release: 4 }, volume: -31 }).connect(rev);
  const every = (fn, a, b) => { const go = () => { if (state.on && !document.hidden) try { fn(); } catch { /* 音訊排程衝突時略過 */ } timers.push(setTimeout(go, (a + Math.random() * (b - a)) * 1000)); timers.length > 60 && timers.splice(0, 30); }; go(); };
  every(() => { if (state.night > .5) return; const b = 2100 + Math.random() * 1700, n = 1 + Math.random() * 4 | 0, t = T.now() + .05; for (let i = 0; i < n; i++) { nodes.bird.triggerAttackRelease(b * (1 + (i % 2) * .16), .07, t + i * .15); nodes.bird.frequency.linearRampToValueAtTime(b * 1.25, t + i * .15 + .06); } }, 1.4, 5);
  every(() => { if (state.night < .5) return; const t = T.now() + .05; for (let i = 0; i < 3; i++) nodes.frog.triggerAttackRelease(82 + Math.random() * 16, .09, t + i * .2); }, 2.5, 7);
  const CH = [['C3', 'G3', 'D4', 'E4'], ['A2', 'E3', 'B3', 'C4'], ['F2', 'C3', 'G3', 'A3'], ['G2', 'D3', 'A3', 'B3']]; let c = 0; every(() => nodes.pad.triggerAttackRelease(CH[c++ % 4], 6), 9, 11);
  ready = true; bus.gain.value = state.on ? .8 : 0; setAmbient({});
}
export function setAmbient(o) {
  Object.assign(state, o); if (!ready) return; const n = state.night, s = state.site, near = Math.max(0, 1 - state.dist / 110), r = (x, v) => x.g.gain.rampTo(v, 1.2);
  r(nodes.wind, .05 + (1 - near) * .05); r(nodes.water, ({ grassland: .12, wetland: .06, restaurant: .06, rainbowfarm: .05, threats: .06 }[s] || 0) * near); r(nodes.sea, s === 'mango' ? .12 : s === 'overview' ? .07 : 0);
  r(nodes.cricket, (n > .5 ? .014 : 0)); r(nodes.bee, s === 'orchard' && n < .5 ? .022 * near : 0); r(nodes.fire, s === 'threats' ? .05 * near : 0); r(nodes.rain, state.rain ? .07 : 0);
}
export const setDuck = d => { if (ready && state.on) amb.gain.rampTo(d ? .45 : 1, .5); };
export function setSound(on) { state.on = on; if (ready) bus.gain.rampTo(on ? .8 : 0, .2); }
const safe = fn => { if (ready && state.on) try { fn(T.now() + .02); } catch { /* 略過 */ } };
export const sfx = {
  click: () => safe(t => nodes.ui.triggerAttackRelease('E5', .06, t)),
  open: () => safe(t => { nodes.ui.triggerAttackRelease('C5', .07, t); nodes.ui.triggerAttackRelease('G5', .09, t + .07); }),
  fly: () => safe(t => { ['G4', 'A4', 'D5'].forEach((k, i) => nodes.ui.triggerAttackRelease(k, .1, t + i * .09)); }),
  good: () => safe(t => ['C5', 'E5', 'G5', 'C6'].forEach((k, i) => nodes.ui.triggerAttackRelease(k, .14, t + i * .09))),
  bad: () => safe(t => { nodes.ui.triggerAttackRelease('E4', .12, t); nodes.ui.triggerAttackRelease('D4', .16, t + .13); }),
  shutter: () => safe(t => { nodes.shut.triggerAttackRelease(.03, t); nodes.shut.triggerAttackRelease(.03, t + .08); }),
  owl: () => safe(t => { nodes.sf.frequency.setValueAtTime(3200, t); nodes.sf.frequency.linearRampToValueAtTime(1900, t + .9); nodes.screech.triggerAttackRelease(.8, t); })
};
