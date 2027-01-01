// 主程式：場景啟動、運鏡、互動與介面串接
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STATIONS, PHASES, PEOPLE, OBJECTS, SOURCES } from './data.js';
import { buildTerrain, H, lerp, clamp } from './world/terrain.js';
import { buildEnv } from './world/env.js';
import { buildNature } from './world/nature.js';
import { buildSites } from './world/sites.js';
import { Tour, voice, refreshVoices, speak, hush, primeVoice } from './tour.js';
import { initAudio, setAmbient, setSound, setDuck, sfx } from './audio.js';
import { renderPay, renderCamera, renderSoil, renderTimeline, drawScreens } from './panels.js';
import { renderKnow, renderBelieve, renderAct, store } from './tasks.js';

const $ = s => document.querySelector(s), body = document.body, gsap = window.gsap, mqM = matchMedia('(max-width:820px),(max-height:520px) and (pointer:coarse),(max-height:520px) and (max-width:950px)'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const low = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900 || (navigator.deviceMemory || 8) < 4;
const fail = m => { body.classList.add('fail'); $('#goTour').textContent = '無法開啟 3D 地圖'; $('.hint').textContent = m; };

let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { fail('這個瀏覽器目前無法使用 WebGL。請更新瀏覽器，或在設定中開啟硬體加速後重新整理。'); throw e; }
let dpr = Math.min(devicePixelRatio || 1, low ? 1.5 : 2); renderer.setPixelRatio(dpr); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .3, 1800), ctl = new OrbitControls(camera, renderer.domElement);
Object.assign(ctl, { enableDamping: true, dampingFactor: .07, minDistance: 3.5, maxDistance: 520, maxPolarAngle: 1.5, rotateSpeed: .6, zoomSpeed: .9, panSpeed: .7, screenSpacePanning: false }); ctl.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

gsap.ticker.lagSmoothing(0);
const frame = () => new Promise(r => setTimeout(r, 16));
let env, world, terrain, nature; const S = { night: 0, target: 0, i: 0, flying: false, drift: 0, busy: 0, site: 'overview' }, off = { x: 0, y: 0 };
const api = { shots: [], camIdx: 1, soil: { mm: 120, k: 3 }, tl: 0, targetNight: () => S.target, onShot: null,
  sensor: () => { const t = performance.now() / 1000, n = S.night; return { temp: lerp(29.4, 22.1, n) + Math.sin(t * .11) * .5, hum: lerp(68, 88, n) + Math.sin(t * .07) * 2, wind: 2.1 + Math.sin(t * .23) * .9, soil: 31 + Math.sin(t * .05) * 2 + (world?.rain.on > 0 ? 14 : 0), stemp: lerp(26.5, 23.8, n) }; },
  redraw: () => world && drawScreens(world.screens, api), toggleNight: () => setNight(S.target > .4 ? 0 : 1),
  rain: (mm, bare, grass) => { closeModal(); tour.pause(); if (S.i !== 7) goStation(7); flyTo([-14.4, 1.7, 11], [-15.4, 7.2, 22.5], 2.6); const m = 300; world.resetTanks(); Object.assign(world.rain, { on: 14, mm, bare: bare / m, grass: grass / m }); setAmbient({ rain: true }); setTimeout(() => setAmbient({ rain: false }), 14000); toast(`正在下 ${mm} 毫米的雨：看左邊裸土、右邊草生的收集箱`); api.redraw(); },
  snap: (i, manual) => shoot(i, manual) };

// ── 運鏡 ──
const fly = { k: 1 }; let ft;
const aspectK = wide => { const a = innerWidth / innerHeight; return a < .8 ? (wide ? 1.85 : 1.42) : a < 1.2 ? 1.2 : 1; };
function flyTo(t, p, dur = 4) {
  const T0 = ctl.target.clone(), P0 = camera.position.clone(), T1 = new THREE.Vector3(...t), P1 = new THREE.Vector3(...p).sub(T1).multiplyScalar(aspectK(p[1] > 100)).add(T1), d = P0.distanceTo(P1); P1.y = Math.max(P1.y, H(P1.x, P1.z) + 1.6);
  const arc = Math.min(46, Math.max(0, T0.distanceTo(T1) * .32 - 3)); if (calm) dur = .01; else dur = clamp(dur * (.55 + d / 190), 1.6, 5.6); ft?.kill(); fly.k = 0; S.flying = true; ctl.enabled = false; S.drift = 0;
  ft = gsap.to(fly, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => { const k = fly.k; ctl.target.lerpVectors(T0, T1, Math.min(1, k * 1.12)); camera.position.lerpVectors(P0, P1, k); camera.position.y += Math.sin(k * Math.PI) * arc; camera.position.y = Math.max(camera.position.y, H(camera.position.x, camera.position.z) + 1.3); }, onComplete: () => { S.flying = false; ctl.enabled = true; } });
}
let nt; const setNight = n => { S.target = n; nt?.kill(); nt = gsap.to(S, { night: n, duration: calm ? .01 : 3.2, ease: 'sine.inOut', onUpdate: () => env.set(S.night) }); $('#bNight').setAttribute('aria-pressed', n > .4); $('#bNight span').textContent = n > .4 ? '切換到白天' : '切換到夜間'; setAmbient({ night: n }); };

// ── 導覽 ──
const seen = new Set(store.get('seen', [])), st = $('#sheet'), subBox = $('#sub');
const tour = new Tour({
  station: i => goStation(i, true), state: () => { body.classList.toggle('playing', tour.playing); $('#bPlay').setAttribute('aria-label', tour.playing ? '暫停導覽' : '播放導覽'); setDuck(tour.playing); if (!tour.playing) subBox.hidden = !subBox.textContent.trim(); wake(); },
  sub: t => { $('#subT').textContent = t; subBox.hidden = !t; }, done: () => {}, resume: () => closeTalk(true),
  finale: () => { toast('旅程完成，換你行動了'); setTimeout(() => openModal('task', 'know'), 1600); }
});
let lock; async function wake() { try { if (tour.playing) lock ||= await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { lock = null; } }
function goStation(i, fromTour) {
  if (!fromTour) return tour.go(i, { play: false }); const s = STATIONS[i]; S.i = i; S.site = s.id; body.classList.remove('know', 'believe', 'act'); body.classList.add(s.phase); closeTalk(true); flyTo(s.cam.t, s.cam.p); if (S.target !== s.night) setNight(s.night); setAmbient({ site: s.id }); sfx.fly(); seen.add(i); store.set('seen', [...seen]); if (s.id === 'grassland') setTimeout(sfx.owl, 5200); drawSheet(s, i); if (!mqM.matches) sheetMin(i === 0 || !!S.userMin);
  document.querySelectorAll('#route li').forEach((l, k) => { l.className = (k < i ? 'past ' : '') + (k === i ? 'now ' : '') + (seen.has(k) ? 'seen' : ''); if (k === i) { l.firstChild.setAttribute('aria-current', 'step'); const r = $('#route'); r.scrollTo({ left: l.offsetLeft - r.clientWidth / 2 + 21, behavior: 'smooth' }); } else l.firstChild.removeAttribute('aria-current'); });
}
const PANEL_OF = { grassland: ['camera', '看夜間監測影像'], wetland: ['camera', '看夜間監測影像'], paysalary: ['pay', '打開生態給付儀表板'], patrol: ['pay', '打開生態給付儀表板'], orchard: ['soil', '打開草生保水面板'], ligang: ['soil', '打開草生保水面板'], hub: ['timeline', '打開二十年時間軸'], restaurant: ['timeline', '打開二十年時間軸'] };
function drawSheet(s, i) {
  $('#stN').textContent = i + 1; $('#stS').textContent = `${PHASES[s.phase].name}・${s.sub}`; $('#stT').textContent = s.title; const pp = PEOPLE.filter(p => p.st === s.id), pn = PANEL_OF[s.id];
  $('#sheetB').innerHTML = (i === 0 ? Object.values(PHASES).map(p => `<div class="fact"><b style="color:${p.color}">${p.name}：${p.verb}</b><p>${p.desc}</p></div>`).join('') : '') + s.facts.map(f => `<div class="fact"><b>${f[0]}</b><p>${f[1]}</p></div>`).join('') + `<div class="think"><small>想一想</small>${s.think}</div>` + (pp.length ? `<h3>和現場的人聊聊</h3><div class="ppl">${pp.map(p => `<button data-p="${p.id}">${p.name}<small>${p.role}</small></button>`).join('')}</div>` : '') + (pn ? `<h3>現場儀表</h3><button class="btn" data-m="${pn[0]}">${pn[1]}</button>` : '') + (s.id === 'restaurant' ? '<h3>接下來</h3><button class="btn" data-task>打開學習任務</button>' : '') + `<p class="src">資料來源：${s.src.map(k => `<a href="${SOURCES[k].u}" target="_blank" rel="noopener">${SOURCES[k].t}</a>`).join('、')}</p>`; $('#sheetB').scrollTop = 0;
}
$('#sheetB').onclick = e => { const p = e.target.closest('[data-p]'), m = e.target.closest('[data-m]'); if (p) talkTo(p.dataset.p); if (m) openModal('dash', m.dataset.m); if (e.target.closest('[data-task]')) openModal('task', 'know'); };
const sheetMin = v => { st.classList.toggle('min', v); $('#sheetT').setAttribute('aria-expanded', !v); }; $('#sheetT').onclick = () => { const m = !st.classList.contains('min'); sheetMin(m); if (S.i) S.userMin = m; sfx.click(); };

// ── 對話與物品 ──
const talk = $('#talk');
function closeTalk(quiet) { if (talk.hidden) return; talk.hidden = true; if (world) world.talking = world.focus = null; if (!tour.playing) hush(); if (!quiet) sfx.click(); }
function talkBox(html, name, role) { tour.pause(); $('#subT').textContent = ''; subBox.hidden = true; if (mqM.matches) sheetMin(true); talk.innerHTML = `<header><b>${name}</b><span>${role}</span></header><button class="x" aria-label="關閉"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>${html}`; talk.hidden = false; talk.querySelector('.x').onclick = () => closeTalk(); }
function talkTo(id) {
  const d = PEOPLE.find(p => p.id === id), y = H(...d.pos), asked = new Set(), kid = d.kid, pitch = kid ? 1.45 : ['mei', 'lin', 'hui', 'qing', 'fen', 'juan', 'mom', 'pine', 'chi'].includes(id) ? 1.12 : .86; sfx.open();
  const far = mqM.matches ? 1.35 : 1, a = d.face + .45; flyTo([d.pos[0], y + (kid ? .3 : .65), d.pos[1]], [d.pos[0] + Math.sin(a) * 5 * far, y + 2.2, d.pos[1] + Math.cos(a) * 5 * far], 2.2);
  const show = t => { talkBox(`<p>${t}</p><div class="qs">${d.qa.map((q, k) => `<button data-q="${k}" class="${asked.has(k) ? 'asked' : ''}">${q[0]}</button>`).join('')}</div>`, d.name, d.role); world.talking = world.focus = id; speak(t, { pitch, end: () => { if (world.talking === id) world.talking = null; } }); talk.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const k = +b.dataset.q; asked.add(k); sfx.click(); show(d.qa[k][1]); }); }; show(d.hi);
}
let sensT; function showObject(id) {
  const o = OBJECTS[id]; if (!o) return; sfx.open(); if (!o.text) return openModal('dash', o.panel); if (id === 'owl') sfx.owl(); clearInterval(sensT); world.talking = world.focus = null;
  talkBox((o.sensor ? '<div class="sens" id="sens"></div>' : '') + `<p>${o.text}</p>` + (o.panel ? '<button class="btn" id="op">看監測影像</button>' : '') + (o.sensor ? '<p class="note">讀數為場景模擬值。</p>' : ''), o.name, o.tag); if (o.panel) $('#op').onclick = () => openModal('dash', o.panel); speak(o.text);
  if (o.sensor) { const up = () => { const e = $('#sens'); if (!e) return clearInterval(sensT); const v = api.sensor(), c = o.sensor === 'soil' ? [['土壤溼度', v.soil.toFixed(1) + '%'], ['土壤溫度', v.stemp.toFixed(1) + '°C']] : [['氣溫', v.temp.toFixed(1) + '°C'], ['相對溼度', v.hum.toFixed(0) + '%'], ['風速', v.wind.toFixed(1) + ' m/s']]; e.innerHTML = c.map(x => `<div><span>${x[0]}</span><b>${x[1]}</b></div>`).join(''); }; up(); sensT = setInterval(up, 1000); }
}

// ── 視窗 ──
const modal = $('#modal'), mB = $('#mB'); let mSeq = 0;
const VIEWS = { dash: { t: '儀表板', tabs: { pay: ['生態給付', renderPay], camera: ['夜間監測', renderCamera], soil: ['草生保水', renderSoil], timeline: ['產銷時間軸', renderTimeline] } }, task: { t: '學習任務', tabs: { know: ['認知', e => renderKnow(e, () => openModal('task', 'believe'))], believe: ['信念', e => renderBelieve(e, () => openModal('task', 'act'))], act: ['行動', e => renderAct(e, toast)] } }, help: { t: '操作說明', tabs: { help: ['', renderHelp] } }, sound: { t: '聲音設定', tabs: { sound: ['', renderSound] } } };
function openModal(v, tab) {
  const V = VIEWS[v], ks = Object.keys(V.tabs); tab ||= ks[0]; tour.pause(); closeTalk(true); $('#mT').textContent = V.t; api.onShot = null; mB.oninput = null; mB.onclick = null; if (v === 'task') { body.classList.remove('know', 'believe', 'act'); body.classList.add(tab); }
  $('#mTabs').innerHTML = ks.length > 1 ? ks.map(k => `<button role="tab" data-t="${k}" aria-selected="${k === tab}">${V.tabs[k][0]}</button>`).join('') : ''; $('#mTabs').querySelectorAll('button').forEach(b => b.onclick = () => { sfx.click(); openModal(v, b.dataset.t); });
  const box = document.createElement('div'); mB.replaceChildren(box); V.tabs[tab][1](box, api); mB.scrollTop = 0; mSeq++; S.modal = tab; if (!modal.open) { modal.showModal(); sfx.open(); }
}
function closeModal() { if (modal.open) modal.close(); } modal.addEventListener('close', () => { S.modal = null; api.onShot = null; body.classList.remove('know', 'believe', 'act'); body.classList.add(STATIONS[S.i].phase); }); $('#mX').onclick = closeModal; modal.addEventListener('pointerdown', e => { if (e.target === modal) closeModal(); });
function renderHelp(el) { const t = matchMedia('(pointer:coarse)').matches; el.className = 'help'; el.innerHTML = `<h4>移動視角</h4><dl><dt>${t ? '單指拖曳' : '按住左鍵拖曳'}</dt><dd>旋轉地圖</dd><dt>${t ? '雙指開合' : '滑鼠滾輪'}</dt><dd>放大與縮小</dd><dt>${t ? '雙指拖曳' : '按住右鍵拖曳'}</dt><dd>平移地圖</dd><dt>點人物</dt><dd>開始對話，可以問問題</dd><dt>點物品</dt><dd>查看說明，例如棲架、相機、鳥網、蜂箱、貨車</dd></dl><h4>鍵盤快速鍵</h4><dl><dt>空白鍵</dt><dd>播放或暫停導覽</dd><dt>← →</dt><dd>上一站、下一站</dd><dt>H</dt><dd>回到屏東全景</dd><dt>N</dt><dd>切換日夜</dd></dl><h4>安裝到裝置、離線使用</h4><p>第一次連線載入完成後，沒有網路也能開啟。Android 或電腦版 Chrome、Edge 可以安裝；iPhone 請用 Safari 的「分享」→「加入主畫面」。</p>${deferred ? '<div class="rowb"><button class="btn" id="ins">安裝到這台裝置</button></div>' : ''}<h4>關於內容</h4><p>地形比例、站點位置與人物為教學示意，人物為虛構角色。事實與數字依據下列公開資料；標示「模擬」的讀數由場景即時產生。各篇報導對給付計畫的起始年份說法不一，時間軸中已註明。</p><ul class="srcs">${Object.values(SOURCES).map(s => `<li><a href="${s.u}" target="_blank" rel="noopener">${s.t}</a></li>`).join('')}</ul><h4>授權</h4><p>© 2026–2027 David Kao。整個網站（第三方函式庫除外）採 <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/deed.zh-hant" target="_blank" rel="license noopener">CC BY-NC-ND 4.0 姓名標示─非商業性─禁止改作</a> 授權。可以重製、散布與傳輸，但不得用於商業目的，也不得散布修改後的版本。</p><p>請這樣署名：「飛閱屏東」，David Kao，CC BY-NC-ND 4.0。</p><p class="note">Three.js、Tone.js（MIT）與 GSAP（Standard License）依各自的原授權。</p>`; const b = el.querySelector('#ins'); if (b) b.onclick = async () => { deferred.prompt(); await deferred.userChoice; deferred = null; b.remove(); }; }
function renderSound(el) { el.innerHTML = `<div class="calc"><label class="ck"><input type="checkbox" id="s1" ${snd ? 'checked' : ''}>環境音與音效</label><label class="ck"><input type="checkbox" id="s2" ${voice.on ? 'checked' : ''}>語音朗讀（關閉後仍會顯示字幕）</label><label>導覽語音<select id="s3" style="display:block;width:100%;margin-top:6px;min-height:44px;background:var(--raise);border:1px solid var(--line);border-radius:10px;padding:0 .7em">${voice.list.map(v => `<option ${v === voice.pick ? 'selected' : ''}>${v.name}</option>`).join('') || '<option>系統預設</option>'}</select></label><p class="note">${voice.exact ? '已使用裝置內建的台灣中文語音。' : '這台裝置目前沒有回報台灣中文（zh-TW）語音，可能改用系統預設語音，或只顯示字幕。可以到系統的語音設定下載「中文（台灣）」。'}</p><button class="btn" id="s4">試聽</button></div>`; const g = s => el.querySelector(s); g('#s1').onchange = e => { snd = e.target.checked; setSound(snd); store.set('snd', snd); }; g('#s2').onchange = e => { voice.on = e.target.checked; if (!voice.on) hush(); }; g('#s3').onchange = e => { voice.pick = voice.list.find(v => v.name === e.target.value) || voice.pick; try { localStorage.setItem('ptgo-voice', e.target.value); } catch { /* 略過 */ } }; g('#s4').onclick = () => speak('歡迎來到屏東，我們一起去拜訪草鴞。'); }
let snd = store.get('snd', true), deferred = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 4200); }
document.addEventListener('pointerover', e => { const q = e.target.closest?.('[data-tip]'), tip = $('#tip'); tip.hidden = !q; if (q) { (modal.open ? modal : body).append(tip); tip.textContent = q.dataset.tip; const r = q.getBoundingClientRect(); tip.style.left = clamp(r.left + r.width / 2 - 70, 8, innerWidth - 260) + 'px'; tip.style.top = r.top - 38 + 'px'; } });

// ── 相機監測影像 ──
const FW = 480, FH = 320, rt = new THREE.WebGLRenderTarget(FW, FH), px = new Uint8Array(FW * FH * 4), fc = document.createElement('canvas'); fc.width = FW; fc.height = FH; const fg = fc.getContext('2d', { willReadFrequently: true }), img = fg.createImageData(FW, FH); rt.texture.colorSpace = THREE.SRGBColorSpace;
const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
function feed(i) {
  const t = world.traps[i], n = S.night > .4; const sh = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; t.body.visible = false; renderer.setRenderTarget(rt); renderer.render(scene, t.cam); renderer.readRenderTargetPixels(rt, 0, 0, FW, FH, px); renderer.setRenderTarget(null); t.body.visible = true; renderer.shadowMap.needsUpdate = sh;
  const D = img.data, g = x => x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055; if (!feed.lut) feed.lut = Uint8ClampedArray.from({ length: 256 }, (_, k) => g(k / 255) * 255); const L = feed.lut;
  for (let y = 0; y < FH; y++) { let a = (FH - 1 - y) * FW * 4, b = y * FW * 4; for (let x = 0; x < FW; x++, a += 4, b += 4) { if (n) { const v = L[Math.min(255, (px[a] * .4 + px[a + 1] * .4 + px[a + 2] * .3) * 2.6) | 0] * (.86 + Math.random() * .16) + t.flash * 40; D[b] = v * .9; D[b + 1] = v; D[b + 2] = v * .93; } else { D[b] = L[px[a]]; D[b + 1] = L[px[a + 1]]; D[b + 2] = L[px[a + 2]]; } D[b + 3] = 255; } }
  fg.putImageData(img, 0, 0); fg.fillStyle = '#000a'; fg.fillRect(0, FH - 30, FW, 30); fg.fillStyle = '#fff'; fg.font = '600 16px sans-serif'; fg.textBaseline = 'middle'; fg.textAlign = 'left'; fg.fillText(`CAM-0${i + 1} ${i ? '長治' : '九如'}　${n ? '紅外線' : '日間'}　${stamp()}　模擬影像`, 12, FH - 14); if (performance.now() % 1200 < 700) { fg.fillStyle = '#ff4a38'; fg.beginPath(); fg.arc(FW - 20, 20, 6, 0, 7); fg.fill(); }
}
function shoot(i, manual) { feed(i); const c = document.createElement('canvas'); c.width = 240; c.height = 160; c.getContext('2d').drawImage(fc, 0, 0, 240, 160); const f = world.raptors.find(r => r.trap === i && r.state === 'perch' && r.activeAt(S.night)); api.shots.unshift({ url: c.toDataURL('image/jpeg', .75), label: `CAM-0${i + 1} ${stamp()} ${f ? (f.home && f.roost ? '草鴞' : '黑翅鳶') : manual ? '手動拍攝' : '猛禽'}` }); if (api.shots.length > 40) api.shots.pop(); api.onShot?.(); const s = $('#shots'); if (s) s.innerHTML = api.shots.length + '<i>張</i>'; const near = world.traps[i].top.distanceTo(camera.position) < 45; if (near || manual || S.modal === 'camera') sfx.shutter(); api.redraw(); }

// ── 點選 ──
const ray = new THREE.Raycaster(), mv = new THREE.Vector2(); let down = null; const cv = renderer.domElement;
const pick = e => { mv.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(mv, camera); ray.far = 90; const h = ray.intersectObjects(world.proxies, false); if (!h.length) return null; const p = h.find(x => x.object.userData.type === 'person' && x.distance < h[0].distance + 2.5) || h[0]; return p.object.userData; };
cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY, performance.now()]; S.busy = performance.now(); }); cv.addEventListener('pointerup', e => { if (!down || !world) return; const m = Math.hypot(e.clientX - down[0], e.clientY - down[1]); if (m < 8 && performance.now() - down[2] < 600) { const u = pick(e); if (u) u.type === 'person' ? talkTo(u.id) : showObject(u.id); else closeTalk(); } down = null; }); cv.addEventListener('wheel', () => { S.busy = performance.now(); }, { passive: true });
let hv = 0; cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons || !world || performance.now() - hv < 70) return; hv = performance.now(); cv.classList.toggle('hot', !!pick(e)); });

// ── 介面按鈕 ──
STATIONS.forEach((s, i) => { const c = PHASES[s.phase].color, l = document.createElement('li'); l.style.setProperty('--c', c); if (seen.has(i)) l.className = 'seen'; l.innerHTML = `<button aria-label="第 ${i + 1} 站 ${s.title}"><i>${i + 1}</i><span>${s.pin}</span></button>`; l.firstChild.onclick = () => tour.go(i); $('#route').append(l); if (i) { const b = document.createElement('button'); b.style.setProperty('--c', c); b.innerHTML = `<i>${i + 1}</i>${s.pin}`; b.setAttribute('aria-label', '前往' + s.pin); b.onclick = () => tour.go(i); $('#pins').append(b); s.el = b; s.v = new THREE.Vector3(s.at[0], 9, s.at[2]); } });
$('#bPlay').onclick = () => tour.toggle(); $('#bNext').onclick = () => tour.next(); $('#bPrev').onclick = () => tour.prev(); const home = () => { tour.pause(); tour.go(0, { play: false }); }; $('#bHome').onclick = home; $('#bNight').onclick = () => { api.toggleNight(); sfx.click(); }; $('#bDash').onclick = () => openModal('dash', PANEL_OF[S.site]?.[0]); $('#bTask').onclick = () => openModal('task'); $('#bSound').onclick = () => openModal('sound'); $('#bHelp').onclick = () => openModal('help');
const RATES = [1, 1.2, 1.4, .8]; $('#bRate').onclick = () => { voice.rate = RATES[(RATES.indexOf(voice.rate) + 1) % 4]; $('#bRate').textContent = voice.rate.toFixed(1) + '×'; if (tour.playing) { tour.pause(); tour.play(); } };
addEventListener('keydown', e => { if (modal.open || body.classList.contains('intro') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key; if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); tour.toggle(); } else if (k === 'ArrowRight') tour.next(); else if (k === 'ArrowLeft') tour.prev(); else if (k === 'h' || k === 'H') home(); else if (k === 'n' || k === 'N') api.toggleNight(); else if (k === 'Escape') closeTalk(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && tour.playing) { tour.pause(); S.auto = true; } }); addEventListener('pagehide', hush);

// ── 主迴圈 ──
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } addEventListener('resize', resize);
const v3 = new THREE.Vector3(), clock = new THREE.Clock(); let time = 0, feedT = 0, scr = 0, slow = 0, frames = 0;
function pins(dist) { const a = clamp((dist - 62) / 30); $('#pins').style.opacity = a; $('#pins').style.visibility = a < .05 ? 'hidden' : ''; if (a < .05) return; const w = innerWidth, h = innerHeight, put = []; STATIONS.forEach(s => { if (!s.el) return; v3.copy(s.v).project(camera); let x = (v3.x + 1) / 2 * w, y = (1 - v3.y) / 2 * h; const vis = v3.z < 1 && x > -20 && x < w + 20 && y > 0; if (vis) { s.w ||= s.el.offsetWidth; for (let g = 0; g < 6; g++) { const c = put.find(p => Math.abs(p[1] - y) < 34 && x < p[0] + p[2] + 4 && x + s.w > p[0] - 4); if (!c) break; y = c[1] - 36; } put.push([x, y, s.w]); } s.el.style.transform = `translate(${x - 17}px,${y - 48}px)`; s.el.style.display = vis ? '' : 'none'; }); }
function tick() {
  const dt = Math.min(clock.getDelta(), .06); step(dt); }
function step(dt) {
  time += dt; const now = performance.now(), P = camera.position; world.camPos = P;
  if (!S.flying) { if (tour.playing && !calm && now - S.busy > 3500 && down === null) { S.drift += dt; const a = Math.cos(S.drift * .13) * .026 * dt, x = P.x - ctl.target.x, z = P.z - ctl.target.z; P.x = ctl.target.x + x * Math.cos(a) - z * Math.sin(a); P.z = ctl.target.z + x * Math.sin(a) + z * Math.cos(a); } ctl.target.x = clamp(ctl.target.x, -190, 185); ctl.target.z = clamp(ctl.target.z, -70, 95); ctl.update(); const g = H(P.x, P.z) + 1.1; if (P.y < g) P.y = Math.max(g, .9); }
  camera.lookAt(ctl.target); const dist = P.distanceTo(ctl.target);
  // 內容面板打開時，讓主體留在可見區域中央
  const open = !st.classList.contains('min') && !body.classList.contains('intro'), mob = mqM.matches, land = mob && !talk.hidden && innerHeight <= 520 && innerWidth > innerHeight, tx = body.classList.contains('intro') ? (mob ? 0 : -innerWidth * .12) : open && !mob ? 175 : land ? -innerWidth * .24 : 0, ty = land ? 0 : mob ? (body.classList.contains('intro') ? innerHeight * .16 : open ? innerHeight * .2 : 40) : 24; const e = Math.min(1, dt * 4); off.x += (tx - off.x) * e; off.y += (ty - off.y) * e; camera.setViewOffset(innerWidth, innerHeight, off.x, off.y, innerWidth, innerHeight);
  env.update(time, ctl.target, dist); terrain.update(time); nature.update(time, P); world.update(dt, time); if ((scr += dt) > .5) { scr = 0; setAmbient({ dist }); }
  const camOpen = S.modal === 'camera'; if ((feedT += dt) > (camOpen ? .1 : .5) && (camOpen || world.screens.cam.some(() => P.distanceTo(v3.set(-111, 3, 6)) < 40))) { feedT = 0; feed(api.camIdx); for (const t of world.screens.cam) { const { g, w, h } = t.userData; g.drawImage(fc, 0, 0, w, h); t.needsUpdate = true; } const c = $('#feed'); if (c) c.getContext('2d').drawImage(fc, 0, 0); }
  if (!body.classList.contains('intro')) pins(dist); renderer.render(scene, camera);
  // 效能不足時自動降低解析度
  if (dt > .034) slow++; if (++frames >= 90) { if (slow > 50 && dpr > .8) { dpr = Math.max(.8, dpr * .82); renderer.setPixelRatio(dpr); resize(); } frames = slow = 0; }
}

// ── 啟動 ──
(async () => {
  try {
    const btn = $('#goTour'); await frame(); env = buildEnv(scene, renderer, low); btn.textContent = '正在堆起大武山…'; await frame(); terrain = buildTerrain(scene, low); btn.textContent = '正在種白茅與果樹…'; await frame(); nature = buildNature(scene, low); btn.textContent = '正在邀請大家就位…'; await frame(); world = buildSites(scene, terrain, env, low); world.hooks.shot = i => shoot(i); env.set(0);
    camera.position.set(-70, 62, 150); ctl.target.set(-60, 0, 10); resize(); api.redraw(); refreshVoices(); drawSheet(STATIONS[0], 0); body.classList.add('know'); if (mqM.matches) sheetMin(true); renderer.setAnimationLoop(tick);
    btn.textContent = '開始語音導覽'; btn.disabled = $('#goFree').disabled = false;
    const enter = play => { primeVoice(); body.classList.remove('intro'); initAudio().then(() => { setSound(snd); setAmbient({ night: S.target }); }); if (play) { tour.go(0, { play: true }); } else { goStation(0); toast('點地圖上的編號，或直接點人物和物品'); } }; btn.onclick = () => enter(true); $('#goFree').onclick = () => enter(false);
    window.__app = { S, tour, api, world, camera, ctl, step, scene, renderer, goStation, talkTo, showObject, openModal, setNight, fly };
  } catch (e) { console.error(e); fail('載入時發生問題，請重新整理頁面。若仍無法開啟，請改用最新版 Chrome、Edge 或 Safari。'); }
})();
if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
