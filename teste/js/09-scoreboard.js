/* ===================== PLACAR TELÃO ===================== */
const QS0 = { nameUs: "Nós", nameThem: "Eles", us: 0, them: 0, sets: [], bo: 3, target: 25, decider: 15, rule: "margin", capPlus: 3, fs: "us", serve: "us", swapped: false, autoSwap: true, theme: "bright", hist: [], started: false };
const Q = () => (A.ui.qs ??= Object.assign({}, QS0, S.get("va_qs", {})));
const qsSave = () => { const q = Q(); q.hist = q.hist.slice(-80); S.set("va_qs", q); };
const qWon = (q) => ({ us: q.sets.filter((s) => s[0] > s[1]).length, them: q.sets.filter((s) => s[1] > s[0]).length });
const qTarget = (q) => (q.bo > 1 && q.sets.length === q.bo - 1 ? q.decider : q.target);
const qOver = (q) => { const w = qWon(q); const need = q.bo > 0 ? Math.ceil(q.bo / 2) : Infinity; return w.us >= need || w.them >= need; };
const snap = (q) => JSON.stringify({ us: q.us, them: q.them, sets: q.sets, fs: q.fs, serve: q.serve, swapped: q.swapped });

/* horário de cada ponto do telão (para separar em ralis o vídeo de uma câmera de ação) */
const QLOG = {
  all() { return S.get("va_qlog", []); },
  key(q) { return (q.t0 || 0) + ":" + (q.gn || 0); },
  add(side, us, them, set) {
    const q = Q(); const all = QLOG.all(); const k = QLOG.key(q);
    let g = all.find((x) => x.k === k); if (!g) { g = { k, t0: q.t0 || Date.now(), pts: [] }; all.push(g); }
    g.a = q.nameUs; g.b = q.nameThem; g.pts.push({ t: Date.now(), side, us, them, set });
    S.set("va_qlog", all.slice(-40));
  },
  unmark(side) {
    const q = Q(); const all = QLOG.all(); const g = all.find((x) => x.k === QLOG.key(q)); if (!g) return;
    for (let i = g.pts.length - 1; i >= 0; i--) if (!side || g.pts[i].side === side) { g.pts.splice(i, 1); break; }
    S.set("va_qlog", all);
  },
};
function qAdd(side) {
  const q = Q(); if (qOver(q)) return;
  q.hist.push(snap(q));
  q[side] += 1; q.serve = side;
  CAM.quickPoint(side, q.us, q.them); QLOG.add(side, q.us, q.them, q.sets.length);
  const t = qTarget(q), hi = Math.max(q.us, q.them), diff = Math.abs(q.us - q.them);
  const done = (hi >= t && diff >= 2) || (q.rule === "cap" && hi >= t + q.capPlus);
  FX.play(side === "us" ? "us" : "them");
  if (done) {
    q.sets.push([q.us, q.them]);
    const winName = q.us > q.them ? q.nameUs : q.nameThem;
    const msg = qOver(q) ? `Fim de jogo · ${winName}` : `Set para ${winName}`;
    A.ui.qsFlash = { msg, score: `${Math.max(q.us, q.them)} × ${Math.min(q.us, q.them)}`, t: Date.now() };
    FX.play("set"); FX.say(`${msg}, ${Math.max(q.us, q.them)} a ${Math.min(q.us, q.them)}`);
    if (!qOver(q)) { q.us = 0; q.them = 0; q.fs = q.fs === "us" ? "them" : "us"; q.serve = q.fs; if (q.autoSwap) q.swapped = !q.swapped; }
    setTimeout(() => { A.ui.qsFlash = null; if (A.route === "placar") rerender(); }, 3200);
  }
  qsSave(); rerender();
}
function qMinus(side) {
  const q = Q();
  q.hist.push(snap(q));
  if (q[side] > 0) q[side] -= 1;
  else if (q.us === 0 && q.them === 0 && q.sets.length) { const [a, b] = q.sets.pop(); q.us = a; q.them = b; q[side] = Math.max(0, q[side] - 1); }
  else { q.hist.pop(); return; }
  CAM.unmarkLast(side); QLOG.unmark(side);
  FX.play("undo"); qsSave(); rerender();
}
function qUndo() { const q = Q(); const h = q.hist.pop(); if (!h) return toast("Nada para desfazer"); const tot = (x) => x.us + x.them + x.sets.reduce((a, s) => a + s[0] + s[1], 0); const before = tot(q); Object.assign(q, JSON.parse(h)); if (tot(q) < before) { CAM.unmarkLast(); QLOG.unmark(); } FX.play("undo"); qsSave(); rerender(); }

VIEWS.placar = {
  html() {
    const q = Q();
    if (!q.started) return qsSetup();
    const w = qWon(q), t = qTarget(q), over = qOver(q);
    const order = q.swapped ? ["them", "us"] : ["us", "them"];
    const half = (side) => `<section class="qh ${side}" data-side="${side}" aria-label="Placar ${esc(side === "us" ? q.nameUs : q.nameThem)}: toque para somar, arraste para baixo para tirar">
      <div class="qn">${esc(side === "us" ? q.nameUs : q.nameThem)}${q.serve === side && !over ? `<span class="qsv">${ic("ball")}</span>` : ""}</div>
      <div class="qvw"><div class="qv num">${q[side]}</div></div>
      <div class="qsets">${Array.from({ length: q.bo > 0 ? Math.ceil(q.bo / 2) : Math.max(w[side], 1) }, (_, i) => `<i class="${i < w[side] ? "on" : ""}"></i>`).join("")}</div>
    </section>`;
    const flash = A.ui.qsFlash;
    return `<main class="qs ${q.theme}">
      ${half(order[0])}
      <div class="qc">
        <b class="num qcs">${w[order[0]]}<span>×</span>${w[order[1]]}</b>
        <span class="qci">${over ? "Fim de jogo" : `Set ${q.sets.length + 1} · ${t}`}</span>
        ${q.t0 ? `<span class="qci qclock" data-qclock>${ic("clock")} <b>${qDur(q, over)}</b></span>` : ""}
        ${CAM.isQuick() ? `<span class="qci rec">● Gravando</span>` : ""}
        ${q.sets.length ? `<span class="qci small">${q.sets.map((s) => (q.swapped ? `${s[1]}–${s[0]}` : `${s[0]}–${s[1]}`)).join("  ")}</span>` : ""}
        <div class="qbtns">
          <button data-a="qUndo" aria-label="Desfazer">${ic("undo")}</button>
          <button data-a="qSwap" aria-label="Trocar lados">${ic("swap")}</button>
          <button data-a="qCut" data-s="30" aria-label="Cortar 30 segundos">30s</button>
          <button data-a="qCut" data-s="60" aria-label="Cortar 60 segundos">60s</button>
          <button data-a="qRec" class="${CAM.isQuick() ? "on" : ""}" aria-label="Gravar">${ic("video")}</button>
          <button data-a="qReset" aria-label="Zerar placar">${ic("trash")}</button>
          <button data-a="qCfg" aria-label="Ajustes">${ic("gear")}</button>
          <button data-a="qExit" aria-label="Sair">${ic("x")}</button>
        </div>
      </div>
      ${half(order[1])}
      ${flash ? `<div class="qflash"><b>${esc(flash.msg)}</b><span class="num">${esc(flash.score)}</span></div>` : ""}
    </main><style>${QS_CSS}</style>`;
  },
  after() {
    const q = Q(); if (!q.started) return;
    SCREEN.keepOn();
    document.querySelectorAll(".qh").forEach((el) => {
      let y0 = null, x0 = null, t0 = 0;
      el.addEventListener("pointerdown", (e) => { y0 = e.clientY; x0 = e.clientX; t0 = Date.now(); el.classList.add("press"); });
      const end = (e) => {
        el.classList.remove("press");
        if (y0 == null) return;
        const dy = e.clientY - y0, dx = Math.abs(e.clientX - x0);
        y0 = null;
        if (dy > 60 && dx < 120) qAdd(el.dataset.side);
        else if (dy < -60 && dx < 120) qMinus(el.dataset.side);
        else if (Math.abs(dy) < 25 && dx < 25 && Date.now() - t0 < 900) qAdd(el.dataset.side);
      };
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", () => { y0 = null; el.classList.remove("press"); });
    });
    if (MIC.isOn()) MIC.retarget(qVoice, (t) => heard(t));
    qFit();
    if (!window.__qfit) { window.__qfit = true; addEventListener("resize", () => A.route === "placar" && qFit()); screen.orientation?.addEventListener?.("change", () => setTimeout(() => A.route === "placar" && qFit(), 250)); }
  },
};
/** Ajusta os números ao espaço real de cada lado, em qualquer aparelho e orientação. */
function qFit() {
  const boxes = [...document.querySelectorAll(".qvw")]; let best = Infinity;
  for (const box of boxes) {
    const v = box.firstElementChild; if (!v) continue;
    const W = box.clientWidth * 0.94, H = box.clientHeight * 0.98; if (!W || !H) continue;
    const txt = v.textContent; if (txt.length < 2) v.textContent = "00";
    let lo = 10, hi = 2000;
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; v.style.fontSize = mid + "px"; const r = v.getBoundingClientRect(); if (r.width <= W && r.height <= H) lo = mid; else hi = mid; }
    v.textContent = txt; best = Math.min(best, lo);
  }
  if (best < Infinity) boxes.forEach((b) => b.firstElementChild && (b.firstElementChild.style.fontSize = Math.floor(best) + "px"));
}
const QS_CSS = `
body[data-route=placar]{overflow:hidden;background:#000}
.qs{position:fixed;inset:0;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden}
.qh{display:grid;grid-template-rows:auto minmax(0,1fr) auto;justify-items:center;min-height:0;min-width:0;overflow:hidden;padding:max(8px,env(safe-area-inset-top)) 10px max(8px,env(safe-area-inset-bottom));cursor:pointer;transition:filter .1s}
.qh.press{filter:brightness(1.12)}
.qs.bright .qh.us{background:#1BE08C;color:#03140C}.qs.bright .qh.them{background:#FF4A3D;color:#1A0302}
.qs.dark .qh.us{background:#04130C;color:#2CF29F}.qs.dark .qh.them{background:#180403;color:#FF5A4E}
.qn{font-family:var(--num);font-weight:800;font-size:clamp(20px,6vh,48px);line-height:1.1;display:flex;align-items:center;gap:10px;max-width:100%;text-align:center}
.qsv .ico{width:1em;height:1em;stroke-width:2.5}
.qvw{width:100%;height:100%;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden}
.qv{font-weight:800;line-height:.82;font-size:40vh;letter-spacing:-.04em;white-space:nowrap;-webkit-text-stroke:max(2px,.016em) #fff;paint-order:stroke fill}
.qsets{display:flex;gap:8px;padding-top:4px}.qsets i{width:clamp(10px,2.6vh,20px);aspect-ratio:1;border-radius:50%;border:3px solid currentColor;opacity:.55}.qsets i.on{background:currentColor;opacity:1}
.qc{background:#0A1733;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:8px;min-width:0;overflow:auto}
.qcs{font-size:clamp(26px,8vh,52px);font-weight:800;line-height:1}.qcs span{opacity:.5;margin:0 5px;font-size:.6em}
.qci{color:var(--mute);font-weight:700;text-align:center;font-size:13px;white-space:nowrap}.qclock{display:inline-flex;align-items:center;gap:4px;color:var(--ball)}.qclock .ico{width:14px;height:14px}.qclock b{font-variant-numeric:tabular-nums}.qci.rec{color:#FF6B5E}
.qbtns{display:grid;grid-template-columns:repeat(2,44px);gap:6px}
.qbtns button{width:44px;height:44px;border-radius:12px;background:#16305F;display:grid;place-items:center;color:#fff;font-size:13px;font-weight:800}
.qbtns button.on{background:var(--us);color:#04281A}
.qflash{position:fixed;inset:0;display:grid;place-content:center;justify-items:center;background:rgba(10,23,51,.88);color:#fff;pointer-events:none;animation:fade .25s}
.qflash b{font-family:var(--num);font-size:clamp(30px,9vh,80px)}.qflash span{font-size:clamp(56px,20vh,180px);font-weight:800;color:var(--ball)}
@media (orientation:portrait){
  .qs{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto minmax(0,1fr)}
  .qc{flex-direction:row;flex-wrap:wrap;gap:6px 12px;padding:6px}
  .qbtns{grid-template-columns:repeat(8,38px);gap:5px}.qbtns button{width:38px;height:38px;border-radius:10px}
}
@media (orientation:portrait) and (max-width:380px){.qbtns{grid-template-columns:repeat(4,38px)}}`;
function qsSetup() {
  const q = Q();
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(q[k]) === String(v) ? "on" : ""}" data-a="qSet" data-k="${k}" data-v="${v}">${l}</button>`).join("")}</div>`;
  const inProgress = q.us + q.them + q.sets.length > 0;
  return `<main class="page">
    <div class="top"><button class="back" data-a="home" aria-label="Voltar">${ic("back")}</button><h2>Placar telão</h2></div>
    <div class="stack">
      <div class="grid2">
        <label class="field"><span>Time da esquerda (verde)</span><input type="text" value="${esc(q.nameUs)}" data-c="qName" data-k="nameUs"></label>
        <label class="field"><span>Time da direita (vermelho)</span><input type="text" value="${esc(q.nameThem)}" data-c="qName" data-k="nameThem"></label>
      </div>
      <div class="field"><span>Formato</span>${seg("bo", [[3, "Melhor de 3"], [5, "Melhor de 5"], [1, "Set único"], [0, "Sets livres"]])}</div>
      <div class="grid2">
        <div class="field"><span>Pontos por set</span><div class="row">${seg("target", [[15, "15"], [21, "21"], [25, "25"]])}<input type="number" min="1" max="99" value="${q.target}" data-c="qNum" data-k="target" style="width:84px" aria-label="Meta"></div></div>
        ${q.bo > 1 ? `<div class="field"><span>Set de desempate</span><div class="row">${seg("decider", [[15, "15"], [25, "25"]])}<input type="number" min="1" max="99" value="${q.decider}" data-c="qNum" data-k="decider" style="width:84px" aria-label="Meta do desempate"></div></div>` : ""}
      </div>
      <div class="field"><span>Fim do set</span>${seg("rule", [["margin", "Diferença de 2"], ["cap", `Teto: meta + ${q.capPlus}`]])}</div>
      <div class="field"><span>Primeiro saque</span>${seg("fs", [["us", q.nameUs], ["them", q.nameThem]])}</div>
      <div class="field"><span>Cores</span>${seg("theme", [["bright", "Fortes (ginásio claro)"], ["dark", "Escuras (noite/telão)"]])}</div>
      <label class="sw"><span>Trocar os lados na tela a cada set</span><input type="checkbox" ${q.autoSwap ? "checked" : ""} data-c="qChk" data-k="autoSwap"></label>
      <p class="small mute">No jogo: toque na metade do time para somar. Arraste para baixo para tirar um ponto. O celular fica com a tela acesa.</p>
      <div class="row">
        ${inProgress ? `<button class="btn grow" data-a="qReset">${ic("rotate")} Zerar partida</button>` : ""}
        <button class="btn pri grow" style="min-height:60px;font-size:18px" data-a="qStart">${ic("full")} ${inProgress ? "Voltar ao placar" : "Abrir placar"}</button>
      </div>
    </div></main>`;
}
ACT.qSet = (d) => { const q = Q(); q[d.k] = isNaN(+d.v) ? d.v : +d.v; if (d.k === "fs" && !q.us && !q.them && !q.sets.length) q.serve = d.v; qsSave(); rerender(); };
ACT.qNum = (d, el) => { const q = Q(); q[d.k] = Math.max(1, Math.min(99, +el.value || 1)); qsSave(); rerender(); };
ACT.qName = (d, el) => { const q = Q(); q[d.k] = el.value.trim() || (d.k === "nameUs" ? "Nós" : "Eles"); qsSave(); };
ACT.qChk = (d, el) => { Q()[d.k] = el.checked; qsSave(); };
ACT.qStart = () => { const q = Q(); FX.unlock(); q.started = true; if (!q.us && !q.them && !q.sets.length) { q.serve = q.fs; q.t0 = Date.now(); q.tEnd = null; } else if (!q.t0) q.t0 = Date.now(); qsSave(); SCREEN.full(true); rerender(); };
ACT.qReset = async () => { if (!(await ask("Zerar o placar?", "Pontos e sets voltam a zero.", "Zerar", true))) return; const q = Q(); Object.assign(q, { us: 0, them: 0, sets: [], hist: [], swapped: false, serve: q.fs, t0: Date.now(), tEnd: null, gn: (q.gn || 0) + 1 }); qsSave(); rerender(); };
ACT.qUndo = () => qUndo();
ACT.qCut = (d) => CAM.cutLast(+d.s || 60);
function heard(t, final) { document.querySelectorAll("[data-heard]").forEach((el) => { if (t) el.textContent = (final ? "Ouvi: " : "Ouvindo: ") + t; }); }
/* liga a voz depois da câmera: em vários Android quem abre o microfone por último fica com ele */
async function voiceAfterCam(fn) {
  if (MIC.isOn()) MIC.stop();
  await new Promise((r) => setTimeout(r, 600));
  await MIC.start(fn, (t) => heard(t));
}
function recVoice(alts) {
  heard(alts[0], true);
  const r = V.interpretBest(alts, { players: [] });
  const c = r.cmds?.[0] || r.cmd;
  if (!c || r.kind === "none") return;
}
async function recStart() {
  FX.unlock();
  if (CAM.on()) { toast("Pare a gravação do jogo antes", "bad"); return; }
  if (!CAM.supported()) { toast("Gravação disponível no app instalado", "bad"); return; }
  await CAM.startQuick();
  rerender();
}
ACT.recToggle = async () => { if (CAM.isQuick()) { const id = CAM.curId?.(); CAM.stop(); A.ui.vtab = "grav"; rerender(); if (A.route === "videos" && id) setTimeout(() => { if (sessOf(id)) { A.ui.vid = id; A.ui.vsub = null; A.ui.mk = null; A.ui.vUrlFor = null; go("video"); } }, 900); return; } await recStart(); };
/* cronômetro da partida no telão: começa numa partida nova, para no fim de jogo, zera ao zerar o placar */
function qDur(q, over) {
  if (over && !q.tEnd) { q.tEnd = Date.now(); qsSave(); } else if (!over && q.tEnd) { q.tEnd = null; qsSave(); }
  const s = Math.max(0, Math.floor(((q.tEnd || Date.now()) - q.t0) / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`;
}
setInterval(() => { if (A.route !== "placar") return; const q = Q(); if (!q.started || !q.t0 || q.tEnd) return; document.querySelectorAll("[data-qclock] b").forEach((b) => (b.textContent = qDur(q, false))); }, 1000);
ACT.qSwap = () => { const q = Q(); q.swapped = !q.swapped; qsSave(); rerender(); };
ACT.qCfg = () => { Q().started = false; qsSave(); SCREEN.exitFull(); rerender(); };
ACT.qExit = () => { const q = Q(); q.started = false; qsSave(); MIC.stop(); if (CAM.isQuick()) CAM.stop(); SCREEN.exitFull(); SCREEN.release(); go("inicio"); };
ACT.qMic = async () => { FX.unlock(); if (MIC.isOn()) { MIC.stop(); rerender(); return; } if (await MIC.start(qVoice, () => {})) toast("Diga “ponto nosso”, “ponto deles” ou “desfazer”", "good", 3500); rerender(); };
function qVoice(alts) {
  if (A.route !== "placar") return;
  heard(alts[0], true);
  const r = V.interpretBest(alts, { players: [] });
  const c = r.cmds?.[0] || r.cmd;
  if (!c || r.kind === "none") { FX.play("fail"); return; }
  if (c.type === "point") qAdd(c.to);
  else if (c.type === "undo") qUndo();
  else if (c.type === "query") { const q = Q(); const w = qWon(q); FX.say(`${q.nameUs} ${q.us}, ${q.nameThem} ${q.them}. Sets ${w.us} a ${w.them}`, true); }
  else FX.play("fail");
}

ACT.qRec = async () => { FX.unlock(); if (CAM.isQuick()) { CAM.stop(); toast("Gravação parada. Veja em Vídeos → Gravações."); rerender(); return; } if (!CAM.supported()) { toast("Gravação disponível no app instalado", "bad"); return; } if (CAM.on()) { toast("Pare a gravação do jogo antes de gravar o telão", "bad"); return; } await CAM.startQuick(); rerender(); };
