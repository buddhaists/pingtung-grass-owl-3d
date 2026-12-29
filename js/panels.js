// 儀表板與顯示器：同一份資料同時供介面面板與 3D 場景中的螢幕使用
import { TIMELINE, SOURCES } from './data.js';
import { FONT } from './world/kit.js';
const $ = (s, r = document) => r.querySelector(s), nf = n => Math.round(n).toLocaleString('zh-TW');
export const C = { lose: '#c98500', keep: '#3987e5' };

// USDA 逕流曲線號碼法：B 類土壤；裸露土 CN 86，果園草生覆蓋由差到好 73 → 58
export const CN = [{ n: '裸露（噴除草劑）', v: 86 }, { n: '稀疏草生', v: 73 }, { n: '中等草生', v: 65 }, { n: '良好草生', v: 58 }];
export function runoff(P, cn) { const S = 25400 / cn - 254, Ia = .2 * S; return P <= Ia ? 0 : (P - Ia) ** 2 / (P + .8 * S); }
const src = ks => `<p class="src">資料來源：${ks.map(k => `<a href="${SOURCES[k].u}" target="_blank" rel="noopener">${SOURCES[k].t}</a>`).join('、')}</p>`;

export function renderPay(el, api) {
  el.innerHTML = `<div class="kpis"><div><b>95.75<i>公頃</i></b><span>友善農地面積（截至 2025 年底）</span></div><div><b>20<i>組</i></b><span>記錄到草鴞的棲架相機</span></div><div><b>9<i>位</i></b><span>首批友善草鴞標章農友</span></div><div><b id="shots">${api.shots.length}<i>張</i></b><span>本場景棲架拍攝（模擬）</span></div></div>
  <div class="cols"><section><h4>屏東縣友善農地面積</h4><div class="bars" role="img" aria-label="2025 年 4 月逾 70 公頃，2025 年底 95.75 公頃">
  <div class="bar" data-tip="報導為「逾七十多公頃」，圖以 70 繪製"><span>2025 年 4 月</span><div><i style="width:${70 / 1.1}%"></i></div><em>逾 70 公頃</em></div>
  <div class="bar" data-tip="縣府統計，截至 2025 年底"><span>2025 年底</span><div><i style="width:${95.75 / 1.1}%"></i></div><em>95.75 公頃</em></div></div><p class="note">兩筆數字來自不同時間的報導，統計口徑可能略有差異。</p>
  <h4>給付範圍</h4><p class="chips"><i>原有</i><span>屏東市</span><span>高樹</span><span>里港</span><span>鹽埔</span><span>九如</span></p><p class="chips"><i>2026 新增</i><span>長治</span><span>萬丹</span></p><p class="chips"><i>屏南試辦</i><span>新園</span><span>崁頂</span><span>南州</span><span>潮州</span><span>新埤</span><span>枋寮</span></p></section>
  <section class="calc"><h4>生態薪水試算</h4><label>友善農地面積 <output id="haO"></output><input id="ha" type="range" min="0.1" max="3" step="0.1" value="1"></label>
  <label class="ck"><input type="checkbox" id="pc" checked>配合架設棲架與自動相機（3,000 元）</label><label class="ck"><input type="checkbox" id="rp" checked>拍到猛禽影像（加碼 10,000 元）</label><label class="ck"><input type="checkbox" id="hb">這一季用了除草劑</label>
  <div class="total"><span>每年最高約</span><b id="tot"></b><p id="totN"></p></div></section></div>
  <p class="note">依 2026 年公布的給付項目簡化試算，僅供教學。社區巡守隊另有每月最高 5,000 元。實際資格與金額以主管機關當年度公告為準。</p>${src(['cna0609', 'ltn0609', 'ltn0811', 'ltnMark'])}`;
  const up = () => { const h = +$('#ha', el).value, bad = $('#hb', el).checked; $('#rp', el).disabled = !$('#pc', el).checked; const a = bad ? 0 : h * 20000, b = !bad && $('#pc', el).checked ? 3000 + ($('#rp', el).checked ? 10000 : 0) : 0; $('#haO', el).textContent = h.toFixed(1) + ' 公頃'; $('#tot', el).textContent = nf(a + b) + ' 元'; $('#totN', el).textContent = bad ? '使用除草劑不符合全期友善規範，本次試算為 0 元。' : `農地友善 ${nf(a)} 元＋棲架監測 ${nf(b)} 元`; };
  el.oninput = up; up();
}

export function renderCamera(el, api) {
  el.innerHTML = `<div class="cammon"><div class="feedbox"><canvas id="feed" width="480" height="320" aria-label="自動相機即時畫面"></canvas></div><div class="camside"><div class="seg" role="group" aria-label="選擇相機"><button data-c="0">CAM-01 九如</button><button data-c="1">CAM-02 長治</button></div><p id="camst"></p><button class="btn" id="nightB">切換到夜間</button><button class="btn ghost" id="snap">手動拍一張</button></div></div><h4>觸發紀錄 <small>（場景即時模擬）</small></h4><div class="shots" id="shotL"></div><p class="note">畫面來自 3D 場景中的虛擬相機。夜間可等候草鴞停上棲架，相機會自動觸發三連拍；白天則可能遇見黑翅鳶。</p>`;
  const seg = () => el.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.c === api.camIdx)); seg();
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { api.camIdx = +b.dataset.c; seg(); });
  $('#nightB', el).onclick = () => { api.toggleNight(); st(); }; $('#snap', el).onclick = () => api.snap(api.camIdx, true);
  const st = () => { const n = api.targetNight() > .4; $('#nightB', el).textContent = n ? '切換到白天' : '切換到夜間'; $('#camst', el).textContent = n ? '夜間紅外線模式：等候熱源觸發' : '日間模式：草鴞休息中，留意黑翅鳶'; }; st();
  const list = () => { const L = $('#shotL', el); if (!L) return; L.innerHTML = api.shots.length ? '' : '<p class="empty">還沒有觸發紀錄。切到夜間，等草鴞停上棲架。</p>'; api.shots.slice(0, 12).forEach(s => { const f = document.createElement('figure'), im = new Image(); im.src = s.url; im.alt = s.label; const c = document.createElement('figcaption'); c.textContent = s.label; f.append(im, c); L.append(f); }); }; api.onShot = list; list();
}

export function renderSoil(el, api) {
  const s = api.soil; el.innerHTML = `<div class="cols"><section class="calc"><h4>下一場雨</h4><label>降雨量 <output id="mmO"></output><input id="mm" type="range" min="20" max="300" step="10" value="${s.mm}"></label><div class="seg wrap" role="group" aria-label="草生程度">${CN.slice(1).map((c, i) => `<button data-k="${i + 1}">${c.n}</button>`).join('')}</div><button class="btn" id="rainB">在果園下這場雨</button><p class="note">關上面板後，看看果園前方兩個收集箱的水位。</p></section>
  <section><h4>雨水去了哪裡？</h4><div class="legend"><span><i style="background:${C.keep}"></i>留在土裡（入滲與截留）</span><span><i style="background:${C.lose}"></i>流走（地表逕流）</span></div><div id="stk"></div><p id="stkT" class="big"></p></section></div>
  <h4>無藥耕作指標</h4><div class="kpis soilk"><div><b id="kp"></b><span>草生比裸土多留住</span></div><div><b id="kt"></b><span>換算每公頃多留的水</span></div><div><b>0<i>次</i></b><span>示範園除草劑使用</span></div><div><b id="sm"></b><span>土壤溼度（模擬感測）</span></div></div>
  <table class="tbl"><caption>本次降雨比較</caption><thead><tr><th>地表</th><th>CN 值</th><th>逕流</th><th>留在土裡</th></tr></thead><tbody id="tb"></tbody></table>
  <p class="note">教學模型：採 USDA 逕流曲線號碼法，假設 B 類土壤、平緩坡地。留在土裡的水，一部分會被作物使用或蒸發，另一部分才繼續下滲補注地下水。並非屏東果園的實測值。</p>${src(['scs', 'pts20'])}`;
  const up = () => { const P = s.mm = +$('#mm', el).value, a = runoff(P, CN[0].v), b = runoff(P, CN[s.k].v), row = (n, r) => `<div class="stack"><p><span>${n}</span><em>留住 ${nf((P - r) / P * 100)}%</em></p><div><i style="flex:${Math.max(.001, P - r)};background:${C.keep}" data-tip="留住 ${nf(P - r)} 毫米"></i><i style="flex:${Math.max(.001, r)};background:${C.lose}" data-tip="流走 ${nf(r)} 毫米"></i></div></div>`;
    $('#mmO', el).textContent = P + ' 毫米'; $('#stk', el).innerHTML = row('裸露土地', a) + row(CN[s.k].n, b); $('#stkT', el).textContent = P >= 200 ? '超大豪雨時差距仍在，但任何土地都有極限。' : P <= 40 ? '小雨時，草生地幾乎一滴不漏。' : '草覆蓋得越好，流走的水與表土就越少。';
    $('#kp', el).innerHTML = nf(a - b) + '<i>毫米</i>'; $('#kt', el).innerHTML = nf((a - b) * 10) + '<i>噸</i>'; $('#sm', el).innerHTML = nf(api.sensor().soil) + '<i>%</i>'; $('#tb', el).innerHTML = [0, s.k].map(i => { const r = runoff(P, CN[i].v); return `<tr><td>${CN[i].n}</td><td>${CN[i].v}</td><td>${nf(r)} 毫米</td><td>${nf(P - r)} 毫米</td></tr>`; }).join(''); el.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.k === s.k)); };
  el.oninput = up; el.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { s.k = +x.dataset.k; up(); }); $('#rainB', el).onclick = () => api.rain(s.mm, runoff(s.mm, CN[0].v), runoff(s.mm, CN[s.k].v)); up();
}

export function renderTimeline(el, api) {
  el.innerHTML = `<div class="legend"><span><i class="d farm"></i>綠農的家</span><span><i class="d owl"></i>草鴞生態給付</span></div><div class="tl" id="tl">${TIMELINE.map((e, i) => `<button data-i="${i}" class="${e.k}"><i></i><b>${e.y}</b><span>${e.t}</span></button>`).join('')}</div><article id="tld" class="tld" aria-live="polite"></article><div class="tlnav"><button class="btn ghost" id="tp">上一件</button><button class="btn" id="tn">下一件</button></div>`;
  const show = i => { api.tl = i = (i + TIMELINE.length) % TIMELINE.length; const e = TIMELINE[i], s = SOURCES[e.s]; $('#tld', el).innerHTML = `<b>${e.y}</b><div><h4>${e.t}</h4><p>${e.d}</p><p class="src">資料來源：<a href="${s.u}" target="_blank" rel="noopener">${s.t}</a></p></div>`; el.querySelectorAll('[data-i]').forEach(b => { const on = +b.dataset.i === i; b.setAttribute('aria-pressed', on); if (on) { const p = $('#tl', el); p.scrollTo({ left: b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); } }); api.redraw(); };
  el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => show(+b.dataset.i)); $('#tp', el).onclick = () => show(api.tl - 1); $('#tn', el).onclick = () => show(api.tl + 1); show(api.tl || 0);
}

// ── 3D 場景中的螢幕 ──
const base = (g, W, H, title) => { g.fillStyle = '#0f2027'; g.fillRect(0, 0, W, H); g.fillStyle = '#17323a'; g.fillRect(0, 0, W, 92); g.fillStyle = '#eef4ee'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `800 46px ${FONT}`; g.fillText(title, 36, 48); };
const each = (S, k, fn) => (S[k] || []).forEach(t => { const { g, w, h } = t.userData; fn(g, w, h); t.needsUpdate = true; });
export function drawScreens(S, api) {
  each(S, 'pay', (g, W, H) => { base(g, W, H, '草鴞生態服務給付'); [['95.75', '公頃友善農地'], ['20', '組相機拍到草鴞'], [String(api.shots.length), '次現場觸發（模擬）']].forEach(([n, l], i) => { const x = 36 + i * 326; g.fillStyle = '#1b3a42'; g.fillRect(x, 122, 306, 210); g.fillStyle = '#f2b451'; g.font = `900 92px ${FONT}`; g.fillText(n, x + 22, 200); g.fillStyle = '#d5e2dc'; g.font = `500 30px ${FONT}`; g.fillText(l, x + 22, 288); }); g.fillStyle = '#eef4ee'; g.font = `600 36px ${FONT}`; ['農地友善　每公頃最高 20,000 元', '棲架監測　3,000 元，拍到猛禽再加 10,000 元', '社區巡護　每月最高 5,000 元'].forEach((t, i) => g.fillText(t, 36, 392 + i * 72)); g.fillStyle = '#9db7b2'; g.font = `400 24px ${FONT}`; g.fillText('依 2025–2026 年公開報導', 36, H - 26); });
  each(S, 'soil', (g, W, H) => { base(g, W, H, '草生栽培保水指標'); const P = api.soil.mm; [[CN[0].n, runoff(P, CN[0].v)], [CN[api.soil.k].n, runoff(P, CN[api.soil.k].v)]].forEach(([n, r], i) => { const y = 150 + i * 160, w = W - 72; g.fillStyle = '#eef4ee'; g.font = `700 38px ${FONT}`; g.fillText(`${n}　留住 ${nf((P - r) / P * 100)}%`, 36, y); g.fillStyle = C.keep; g.fillRect(36, y + 34, w * (P - r) / P - 3, 60); g.fillStyle = C.lose; g.fillRect(36 + w * (P - r) / P + 3, y + 34, Math.max(0, w * r / P - 3), 60); }); g.font = `600 32px ${FONT}`; g.fillStyle = C.keep; g.fillRect(36, 480, 30, 30); g.fillStyle = C.lose; g.fillRect(330, 480, 30, 30); g.fillStyle = '#d5e2dc'; g.fillText('留在土裡', 80, 497); g.fillText('流走', 374, 497); g.fillText(`情境降雨 ${P} 毫米（教學模型）`, 36, 570); });
  each(S, 'time', (g, W, H) => { base(g, W, H, '綠農的家　二十年產銷歷程'); const n = TIMELINE.length, i = api.tl || 0, e = TIMELINE[i]; g.strokeStyle = '#4a6b70'; g.lineWidth = 6; g.beginPath(); g.moveTo(50, 160); g.lineTo(W - 50, 160); g.stroke(); TIMELINE.forEach((q, k) => { const x = 50 + k * (W - 100) / (n - 1); g.fillStyle = q.k === 'owl' ? '#74c7d8' : q.k === 'farm' ? '#a2d06a' : '#f2b451'; g.beginPath(); g.arc(x, 160, k === i ? 22 : 12, 0, 7); g.fill(); }); g.fillStyle = '#f2b451'; g.font = `900 110px ${FONT}`; g.fillText(e.y, 36, 280); g.fillStyle = '#eef4ee'; g.font = `800 54px ${FONT}`; g.fillText(e.t, 330, 280); g.font = `400 34px ${FONT}`; g.fillStyle = '#d5e2dc'; let l = '', y = 380; for (const ch of e.d) { if (g.measureText(l + ch).width > W - 80) { g.fillText(l, 36, y); y += 52; l = ''; if (y > H - 40) break; } l += ch; } g.fillText(l, 36, y); });
}
