// 語音導覽：逐句朗讀、字幕同步、播放／暫停／跳站
import { STATIONS } from './data.js';

const synth = window.speechSynthesis;
export const voice = { list: [], pick: null, rate: 1, on: true, exact: false };
export function refreshVoices(onChange) {
  const go = () => { const all = synth?.getVoices() || [], n = v => v.lang.replace('_', '-').toLowerCase(), tw = all.filter(v => /^zh-(tw|hant)/.test(n(v))), score = v => (/natural|online|premium|enhanced/i.test(v.name) ? 4 : 0) + (/hsiaochen|曉臻|hsiaoyu|meijia|美佳|google|國語/i.test(v.name) ? 2 : 0);
    voice.list = tw.sort((a, b) => score(b) - score(a)); voice.exact = tw.length > 0; const saved = localStorage.getItem('ptgo-voice'); voice.pick = voice.list.find(v => v.name === saved) || voice.list[0] || null; onChange?.(); };
  go(); synth?.addEventListener?.('voiceschanged', go);
}
let token = 0;
// 沒有中文語音或語音失敗時，仍以估計時間推進字幕
export function speak(text, { pitch = 1, end } = {}) {
  const my = ++token, est = (text.length * 235 + 700) / voice.rate; let done = false, timer; synth?.cancel();
  const fin = () => { if (done || my !== token) return; done = true; clearTimeout(timer); end?.(); };
  if (!synth || !voice.on) { timer = setTimeout(fin, est); return my; }
  const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-TW'; if (voice.pick) u.voice = voice.pick; u.rate = voice.rate; u.pitch = pitch; let started = false; const t0 = performance.now();
  u.onstart = () => { started = true; }; // 有些環境的語音引擎會立刻回報結束，此時改以估計時間停留，讓字幕讀得完
  u.onend = () => { const used = performance.now() - t0; if (used > est * .4) return fin(); clearTimeout(timer); timer = setTimeout(fin, est - used); }; u.onerror = e => { if (my !== token || done || e.error === 'canceled' || e.error === 'interrupted') return; clearTimeout(timer); timer = setTimeout(fin, est); };
  setTimeout(() => { if (my === token) synth.speak(u); }, 60); speak.u = u; // 保留參照，避免被回收而遺失 onend
  timer = setTimeout(() => { if (!started) { synth.cancel(); fin(); } else timer = setTimeout(fin, est * 1.6 + 4000); }, est + 1500); return my;
}
// iOS 需要在點擊當下啟用語音
export const primeVoice = () => { if (synth && voice.on) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'zh-TW'; synth.speak(u); } };
export const hush = () => { token++; synth?.cancel(); };

export class Tour {
  constructor(cb) { this.cb = cb; this.i = 0; this.line = 0; this.playing = false; this.ended = false; }
  get station() { return STATIONS[this.i]; }
  go(i, { play = this.playing, line = 0 } = {}) { hush(); clearTimeout(this.t); this.i = (i + STATIONS.length) % STATIONS.length; this.line = line; this.ended = false; this.playing = play; this.cb.station(this.i); this.cb.state(); if (play) this.t = setTimeout(() => this.say(), 1500); else this.cb.sub('', 0, 0); }
  say() { if (!this.playing) return; const L = this.station.lines; if (this.line >= L.length) return this.finish(); this.cb.sub(L[this.line], this.line, L.length); speak(L[this.line], { end: () => { if (!this.playing) return; this.line++; this.t = setTimeout(() => this.say(), 380); } }); }
  finish() { this.cb.done(this.i); if (this.i < STATIONS.length - 1) this.t = setTimeout(() => this.playing && this.go(this.i + 1, { play: true }), 1300); else { this.playing = false; this.ended = true; this.cb.state(); this.cb.finale(); } }
  play() { if (this.playing) return; if (this.ended) return this.go(0, { play: true }); this.playing = true; if (this.line >= this.station.lines.length) this.line = 0; this.cb.state(); this.cb.resume?.(); this.say(); }
  pause() { if (!this.playing) return; this.playing = false; clearTimeout(this.t); hush(); this.cb.state(); }
  toggle() { this.playing ? this.pause() : this.play(); }
  next() { this.go(this.i + 1); } prev() { this.go(this.i - 1); }
}
