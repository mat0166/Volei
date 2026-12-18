/* ===================== EDITOR DE VÍDEO =====================
   Mesmo jeito dos editores de celular (CapCut, InShot, VN):
   · a tela não rola: prévia em cima, linha do tempo no meio, ferramentas embaixo;
   · a linha do tempo tem a agulha fixa no centro: arrastar a linha = procurar no vídeo;
   · sem parte escolhida, a barra mostra as ferramentas do vídeo todo;
     tocando numa parte, mostra as ferramentas dela, na ordem da edição:
     Aparar → Dividir → Mover → Velocidade → Replay → Som → Duplicar → Excluir;
   · tudo tem Desfazer/Refazer; a gravação original nunca é alterada.
   Limites do motor (MP4J): corta com precisão de ~1 s, sem refazer a imagem;
   câmera lenta e acelerado saem sem som.
   =========================================================== */

Object.assign(IC, {
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  vol: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
  voloff: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  speed: '<path d="M4 18a9 9 0 1116 0"/><path d="M12 13l4-5"/>',
  replay: '<path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8"/><path d="M3 3v5h5"/><path d="M10.5 9l4 3-4 3z"/>',
  trim: '<path d="M7 4v16M17 4v16"/><path d="M7 8l-3 4 3 4M17 8l3 4-3 4"/>',
  sort: '<path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/>',
  left: '<path d="M15 18l-6-6 6-6"/>', right: '<path d="M9 6l6 6-6 6"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  export: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M5 14v5h14v-5"/>',
});

/* ------------------------------ montagem (rascunho) ------------------------------ */
const ED = {
  get() { return (A.ui.ed ||= S.get("va_ed_draft", null)); },
  save() { const e = A.ui.ed; if (e) S.set("va_ed_draft", e); },
  cut(id) { return S.get("va_cuts", []).find((x) => x.id === id); },
  /* partes válidas, na ordem do vídeo */
  live() { const e = ED.get(); if (!e) return []; return e.items.filter((it) => !it.off && ED.cut(it.c)?.sid); },
  /* duração do trecho gravado (s) */
  src(it) { const c = ED.cut(it.c); if (!c) return 0; return c.t1 > c.t0 ? Math.max(0.5, (c.t1 - c.t0) / 1000) : c.sec || 1; },
  /* duração no vídeo final: velocidade + replay em 0,5× */
  secOf(it) { const s = ED.src(it); return s / (it.sp || 1) + (it.rp ? s * 2 : 0); },
  total() { return ED.live().reduce((a, it) => a + ED.secOf(it), 0); },
  plan() {
    const e = ED.get(); const out = [];
    for (const it of ED.live()) {
      const c = ED.cut(it.c); const base = { sid: c.sid, from: c.from, to: c.to, mute: !!it.mu };
      out.push({ ...base, speed: it.sp || 1 }); if (it.rp) out.push({ ...base, speed: 0.5 });
    }
    return { items: out, mute: !!e.mute };
  },
};
/* partes criadas pelo editor (aparar, dividir, vídeo inteiro) não aparecem como trechos e somem quando a montagem acaba */
function edCleanTmp(e) { if (!e?.id) return; const cuts = S.get("va_cuts", []); if (cuts.some((c) => c.tmp && c.ed === e.id)) S.set("va_cuts", cuts.filter((c) => !(c.tmp && c.ed === e.id))); }
const visCuts = () => S.get("va_cuts", []).filter((c) => !c.tmp);
function edStart(ids, name) {
  const cuts = ids.map((id) => ED.cut(id)).filter((c) => c?.sid);
  if (!cuts.length) { toast("Escolha pelo menos um trecho", "bad"); return; }
  const cur = S.get("va_ed_draft", null);
  const make = () => { edCleanTmp(cur); edReset(); A.ui.ed = { id: "e" + Date.now(), name: name || "Melhores momentos", items: cuts.map((c) => ({ c: c.id, sp: 1 })), mute: false }; ED.save(); go("editor"); };
  if (cur?.items?.length && !cur.auto) ask("Começar uma montagem nova?", `A montagem “${cur.name || "sem nome"}” ainda não virou vídeo e será trocada por esta.`, "Começar nova").then((ok) => ok && make());
  else make();
}
ACT.edOpen = () => { if (!ED.get()) return; go("editor"); };
ACT.selEdit = () => {
  const cs = SEL.ids("c").map((id) => ED.cut(id)).filter((c) => c?.sid).sort((a, b) => (a.at || a.t0) - (b.at || b.t0));
  const ss = SEL.ids("s"); const extra = S.get("va_cuts", []).filter((c) => ss.includes(c.sid) && !cs.includes(c)).sort((a, b) => (a.at || a.t0) - (b.at || b.t0));
  const all = [...cs, ...extra]; const st = SEL.st(); st.on = false; st.s = {}; st.c = {};
  edStart(all.map((c) => c.id));
};
ACT.sessEdit = (d) => { const s = sessOf(d.i); edStart(S.get("va_cuts", []).filter((c) => c.sid === d.i).sort((a, b) => (a.at || a.t0) - (b.at || b.t0)).map((c) => c.id), s?.name ? `Melhores momentos · ${s.name}` : "Melhores momentos"); };

/* ------------------------------ desfazer / refazer ------------------------------ */
const EH = {
  st() { return (A.ui.edH ||= { past: [], fut: [] }); },
  snap() { const e = ED.get(); return JSON.stringify({ items: e.items, mute: !!e.mute, name: e.name }); },
  load(j) { const e = ED.get(); const o = JSON.parse(j); e.items = o.items; e.mute = o.mute; e.name = o.name; ED.save(); },
};
/* toda mudança passa por aqui: guarda o antes para poder desfazer */
function edDo(fn, msg) {
  const h = EH.st(); const before = EH.snap();
  if (fn() === false) return;
  h.past.push(before); if (h.past.length > 60) h.past.shift(); h.fut = [];
  ED.save(); EP.rebuild(); edPaint(); if (msg) toast(msg, "", 1600);
}
ACT.edUndo = () => { const h = EH.st(); if (!h.past.length) return; h.fut.push(EH.snap()); EH.load(h.past.pop()); A.ui.edSel = null; A.ui.edTool = null; EP.rebuild(); edPaint(); toast("Desfeito", "", 1200); };
ACT.edRedo = () => { const h = EH.st(); if (!h.fut.length) return; h.past.push(EH.snap()); EH.load(h.fut.pop()); A.ui.edSel = null; A.ui.edTool = null; EP.rebuild(); edPaint(); toast("Refeito", "", 1200); };
function edReset() { A.ui.edH = null; A.ui.edSel = null; A.ui.edTool = null; A.ui.edTrim = null; EP.t = 0; EP.playing = false; EDV.clear(); }

/* ------------------------------ vídeos das partes (cache) ------------------------------ */
const EDV = {
  urls: new Map(),
  async url(c) {
    const k = c.id + ":" + c.from + ":" + c.to;
    if (this.urls.has(k)) return this.urls.get(k);
    const raw = await sessBlob(c.sid, c.from, c.to);
    const b = !raw ? null : c.from === 0 ? raw : await rebaseMp4(raw); // do começo da gravação não precisa reescrever (evita ler o arquivo todo)
    if (!b) return null;
    const u = URL.createObjectURL(b); this.urls.set(k, u); return u;
  },
  clear() { for (const u of this.urls.values()) URL.revokeObjectURL(u); this.urls.clear(); },
};
/* miniaturas das partes (primeiro quadro), só na memória */
const EDTH = {
  mem: {}, busy: false,
  key: (c) => c.sid + ":" + c.from,
  async make(c) {
    const raw = await sessBlob(c.sid, c.from, Math.min(c.to, c.from + 1)); if (!raw) return null;
    const b = c.from === 0 ? raw : await rebaseMp4(raw);
    const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(b);
    await new Promise((r) => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 4000); });
    try { v.currentTime = 0.2; await new Promise((r) => { v.onseeked = r; setTimeout(r, 1500); }); } catch {}
    if (!v.videoWidth) { URL.revokeObjectURL(v.src); return null; }
    const cv = document.createElement("canvas"); cv.height = 90; cv.width = Math.round((90 * v.videoWidth) / v.videoHeight) || 160;
    cv.getContext("2d").drawImage(v, 0, 0, cv.width, cv.height); URL.revokeObjectURL(v.src);
    const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.7));
    return blob ? URL.createObjectURL(blob) : null;
  },
  async fill() {
    if (EDTH.busy) return; EDTH.busy = true;
    try {
      for (const el of document.querySelectorAll(".ve-clip[data-th]")) {
        const k = el.dataset.th; if (k in EDTH.mem) continue;
        const c = ED.cut(el.dataset.cid); if (!c) continue;
        EDTH.mem[k] = await EDTH.make(c).catch(() => null);
        if (EDTH.mem[k]) document.querySelectorAll(`.ve-clip[data-th="${k}"]`).forEach((x) => x.style.setProperty("--th", `url("${EDTH.mem[k]}")`));
      }
    } finally { EDTH.busy = false; }
  },
};

/* ------------------------------ prévia: toca a montagem sem precisar criar o vídeo ------------------------------ */
function edSeq() {
  const segs = []; let t = 0;
  ED.live().forEach((it, i) => {
    const src = ED.src(it); const c = ED.cut(it.c);
    const push = (speed, rp) => { const d = src / speed; segs.push({ i, it, c, a: t, b: t + d, speed, rp, src }); t += d; };
    push(it.sp || 1, false); if (it.rp) push(0.5, true);
  });
  return { segs, total: t };
}
const EP = {
  seq: { segs: [], total: 0 }, t: 0, playing: false, cur: -1, tok: 0,
  rebuild() { EP.seq = edSeq(); EP.t = Math.max(0, Math.min(EP.t, EP.seq.total)); EP.cur = -1; },
  segAt(t) { const s = EP.seq.segs; for (let k = 0; k < s.length; k++) if (t < s[k].b - 1e-6) return k; return s.length - 1; },
  muted(sg) { return !!(ED.get()?.mute || sg.it.mu || sg.speed !== 1); },
  async load(k, local, play) {
    const sg = EP.seq.segs[k]; const v = $("#veV"); if (!sg || !v) return;
    const tok = ++EP.tok; const u = await EDV.url(sg.c);
    if (tok !== EP.tok || !$("#veV")) return;
    if (!u) { toast("Não deu para abrir esta parte do vídeo", "bad"); EP.pause(); return; }
    EP.cur = k;
    if (v.dataset.u !== u) {
      v.dataset.u = u; v.src = u;
      await new Promise((r) => { if (v.readyState >= 1) r(); else { v.addEventListener("loadedmetadata", r, { once: true }); setTimeout(r, 4000); } });
      if (tok !== EP.tok) return;
    }
    v.playbackRate = sg.speed; v.muted = EP.muted(sg);
    try { v.currentTime = Math.max(0, Math.min(local, sg.src - 0.05)); } catch {}
    if (play) v.play().catch(() => {}); else v.pause();
    edBadge();
  },
  seek(t) {
    EP.t = Math.max(0, Math.min(t, EP.seq.total)); if (!EP.seq.segs.length) return;
    const k = EP.segAt(EP.t); const sg = EP.seq.segs[k];
    EP.load(k, (EP.t - sg.a) * sg.speed, EP.playing); edTime();
  },
  play() {
    if (!EP.seq.segs.length || A.ui.edTrim) return;
    if (EP.t >= EP.seq.total - 0.05) EP.t = 0;
    EP.playing = true; edPlayBtn(); EP.seek(EP.t); EP.loop();
  },
  pause() { EP.playing = false; EP.tok++; const v = $("#veV"); if (v && !A.ui.edTrim) v.pause(); edPlayBtn(); },
  loop() {
    if (!EP.playing) return;
    const v = $("#veV"); const sg = EP.seq.segs[EP.cur];
    if (v && sg && !v.seeking && v.dataset.u) {
      const end = Math.min(sg.src, v.duration || sg.src) - 0.04;
      EP.t = sg.a + v.currentTime / sg.speed;
      if (v.ended || v.currentTime >= end) {
        if (EP.cur + 1 < EP.seq.segs.length) { const n = EP.cur + 1; EP.cur = -1; EP.load(n, 0, true); }
        else { EP.t = EP.seq.total; EP.pause(); }
      }
      edScrollTo(EP.t); edTime();
    }
    if (EP.playing) requestAnimationFrame(EP.loop);
  },
};

/* ------------------------------ escala da linha do tempo ------------------------------ */
const edPPS = () => A.ui.edPps || 12; // pixels por segundo
function edFitZoom() {
  const w = Math.min(innerWidth, 900) * 0.8; const tot = Math.max(1, EP.seq.total);
  A.ui.edPps = Math.max(1.5, Math.min(40, w / tot));
}
ACT.edZoom = (d) => { const p = edPPS() * (+d.n > 0 ? 1.6 : 1 / 1.6); A.ui.edPps = Math.max(0.5, Math.min(80, p)); edPaintTl(); };

/* ------------------------------ tela ------------------------------ */
const edSelIt = () => { const i = A.ui.edSel; const its = ED.live(); return i != null && its[i] ? its[i] : null; };
const edSpeedTxt = (v) => ({ 0.25: "0,25×", 0.5: "0,5×", 1: "1×", 2: "2×" })[v] || v + "×";

VIEWS.editor = {
  html() {
    const e = ED.get();
    if (!e) return `<main class="page"><div class="top"><button class="back" data-a="nav" data-r="videos" aria-label="Voltar">${ic("back")}</button><h2>Editor de vídeo</h2></div><div class="empty">Nenhuma montagem aberta.<br><br><button class="btn" data-a="nav" data-r="videos">Ir para Vídeos</button></div></main>`;
    if (e.items.some((x) => x.off)) e.items = e.items.filter((x) => !x.off); // "parte tirada" da versão antiga = excluída
    EP.rebuild(); if (!A.ui.edPps) edFitZoom();
    return `<main class="ve">
      <header class="ve-top">
        <button class="ve-ib" data-a="edBack" aria-label="Voltar">${ic("back")}</button>
        <button class="ve-title" data-a="edName"><b id="veName">${esc(e.name || "Sem nome")}</b><span class="small mute" id="veSub"></span></button>
        <button class="ve-ib" data-a="edUndo" id="veUndo" aria-label="Desfazer">${ic("undo")}</button>
        <button class="ve-ib" data-a="edRedo" id="veRedo" aria-label="Refazer">${ic("redo")}</button>
        <button class="btn sm pri ve-exp" data-a="edMake" id="veExp">${ic("export")} Exportar</button>
      </header>
      <section class="ve-stage">
        <video id="veV" playsinline preload="auto"></video>
        <span class="ve-badge" id="veBadge"></span>
        <div class="ve-empty" id="veEmpty" hidden></div>
      </section>
      <div class="ve-ctrl">
        <button class="ve-play" data-a="edPlay" id="vePlay" aria-label="Tocar">${ic("play")}</button>
        <span class="num ve-time"><b id="veT">0:00</b> <span class="mute">/ <span id="veTot">0:00</span></span></span>
        <span class="grow"></span>
        <button class="ve-ib sm" data-a="edZoom" data-n="-1" aria-label="Afastar">${ic("minus")}</button>
        <button class="ve-ib sm" data-a="edZoom" data-n="1" aria-label="Aproximar">${ic("plus")}</button>
      </div>
      <section class="ve-tlwrap">
        <div class="ve-scroll" id="veScroll"><div class="ve-track" id="veTrack"></div></div>
        <div class="ve-needle" aria-hidden="true"></div>
      </section>
      <section class="ve-panel" id="vePanel"></section>
      <nav class="ve-tools" id="veTools"></nav>
    </main>`;
  },
  after() {
    const e = ED.get(); if (!e) return;
    const v = $("#veV");
    v.addEventListener("click", () => (EP.playing ? EP.pause() : EP.play()));
    v.addEventListener("error", () => { if (v.dataset.u) toast("Este celular não conseguiu mostrar esta parte", "bad"); });
    const sc = $("#veScroll"); let userT = 0;
    sc.addEventListener("scroll", () => {
      if (A.ui.edProg) return; // rolagem feita pelo próprio app
      if (EP.playing) EP.pause();
      EP.t = Math.max(0, Math.min(EP.seq.total, sc.scrollLeft / edPPS())); edTime();
      clearTimeout(userT); userT = setTimeout(() => { if (!A.ui.edTrim) EP.seek(EP.t); }, 90);
    }, { passive: true });
    sc.addEventListener("wheel", (ev) => { if (ev.ctrlKey) { ev.preventDefault(); ACT.edZoom({ n: ev.deltaY < 0 ? 1 : -1 }); } }, { passive: false });
    edPaint();
    if (EP.seq.segs.length) EP.seek(EP.t);
  },
};

/* redesenha só as partes que mudam (a prévia não é recriada) */
function edPaint() {
  if (A.route !== "editor" || !$("#veTrack")) return;
  const e = ED.get(); const its = ED.live(); const h = EH.st();
  if (A.ui.edSel != null && !its[A.ui.edSel]) A.ui.edSel = null;
  $("#veName").textContent = e.name || "Sem nome";
  $("#veSub").textContent = `${its.length} ${its.length === 1 ? "parte" : "partes"} · ${mmss(EP.seq.total * 1000)}${e.mute ? " · sem som" : ""}`;
  $("#veUndo").disabled = !h.past.length; $("#veRedo").disabled = !h.fut.length; $("#veExp").disabled = !its.length;
  const em = $("#veEmpty");
  em.hidden = !!its.length;
  if (!its.length) em.innerHTML = `<b>Monte seu vídeo em 4 passos</b><ol><li><b>Adicione</b> os trechos (ralis, jogadas)</li><li><b>Corte</b>: apare começo e fim, divida e tire o que não quer</li><li><b>Organize</b> a ordem e ajuste velocidade, replay e som</li><li><b>Exporte</b> e envie</li></ol><button class="btn pri" data-a="edAdd">${ic("plus")} Adicionar trechos</button>`;
  edPaintTl(); edPaintTools(); edTime(); edPlayBtn(); edBadge();
}
function edPaintTl() {
  const tr = $("#veTrack"); if (!tr) return;
  const e = ED.get(); const pps = edPPS(); const tot = EP.seq.total; const its = ED.live();
  const step = [1, 2, 5, 10, 15, 30, 60, 120, 300].find((s) => s * pps >= 56) || 600;
  let ruler = ""; for (let s = 0; s <= tot + 0.01; s += step) ruler += `<span style="left:${s * pps}px">${mmss(s * 1000)}</span>`;
  const sel = A.ui.edSel;
  const clips = its.map((it, i) => {
    const c = ED.cut(it.c); const src = ED.src(it); const w1 = (src / (it.sp || 1)) * pps; const w2 = it.rp ? src * 2 * pps : 0;
    const k = EDTH.key(c); const th = EDTH.mem[k];
    const tags = [(it.sp || 1) !== 1 ? edSpeedTxt(it.sp) : "", it.mu || e.mute ? "🔇" : ""].filter(Boolean).join(" ");
    return `<button class="ve-clip ${i === sel ? "on" : ""}" style="width:${Math.max(6, w1 + w2)}px;${th ? `--th:url('${th}')` : ""}" data-a="edSel" data-n="${i}" data-cid="${esc(c.id)}" data-th="${esc(k)}">
      <span class="ve-cn" style="width:${w1}px"><i>${i + 1}</i>${tags ? `<em>${tags}</em>` : ""}<span>${esc(c.who || c.name || "")}</span><small>${fmtS(ED.secOf(it))}</small></span>${w2 ? `<span class="ve-rp" style="width:${w2}px">replay 0,5×</span>` : ""}</button>`;
  }).join("");
  tr.style.width = Math.max(1, tot * pps) + "px";
  tr.innerHTML = `<div class="ve-ruler">${ruler}</div><div class="ve-clips">${clips}<button class="ve-add" data-a="edAdd" aria-label="Adicionar trechos">${ic("plus")}</button></div>`;
  edScrollTo(EP.t);
  setTimeout(() => EDTH.fill(), 50);
}
function edScrollTo(t) {
  const sc = $("#veScroll"); if (!sc) return;
  const x = Math.round(t * edPPS()); if (Math.abs(sc.scrollLeft - x) < 1) return;
  A.ui.edProg = true; sc.scrollLeft = x; requestAnimationFrame(() => requestAnimationFrame(() => { A.ui.edProg = false; }));
}
function edTime() { const a = $("#veT"); if (a) a.textContent = mmss(EP.t * 1000); const b = $("#veTot"); if (b) b.textContent = mmss(EP.seq.total * 1000); }
function edPlayBtn() { const b = $("#vePlay"); if (!b) return; b.innerHTML = ic(EP.playing ? "pause" : "play"); b.setAttribute("aria-label", EP.playing ? "Pausar" : "Tocar"); }
function edBadge() {
  const b = $("#veBadge"); if (!b) return;
  if (A.ui.edTrim) { b.textContent = `Aparando a parte ${A.ui.edSel + 1}`; b.hidden = false; return; }
  const sg = EP.seq.segs[EP.cur >= 0 ? EP.cur : EP.segAt(EP.t)];
  if (!sg) { b.hidden = true; return; }
  b.hidden = false; b.textContent = `Parte ${sg.i + 1} de ${ED.live().length}${sg.rp ? " · replay 0,5×" : sg.speed !== 1 ? " · " + edSpeedTxt(sg.speed) : ""}${EP.muted(sg) ? " · sem som" : ""}`;
}

/* barra de ferramentas: do vídeo todo (nada escolhido) ou da parte escolhida */
const tb = (a, icon, label, extra = "", cls = "") => `<button class="ve-tool ${cls}" data-a="${a}" ${extra}>${ic(icon)}<span>${label}</span></button>`;
function edPaintTools() {
  const box = $("#veTools"), pan = $("#vePanel"); if (!box) return;
  const e = ED.get(); const its = ED.live(); const it = edSelIt(); const i = A.ui.edSel; const tool = A.ui.edTool;
  if (!it) {
    box.className = "ve-tools";
    box.innerHTML = tb("edAdd", "plus", "Adicionar") + tb("edSplit", "cut", "Dividir", its.length ? "" : "disabled") + tb("edSort", "sort", "Ordenar", its.length > 1 ? "" : "disabled")
      + tb("edMuteAll", e.mute ? "voloff" : "vol", e.mute ? "Sem som" : "Som", its.length ? "" : "disabled") + tb("edName", "text", "Nome");
    pan.innerHTML = its.length ? `<p class="ve-hint">Arraste a linha do tempo para procurar. Toque numa parte para editar só ela.</p>` : "";
    return;
  }
  box.className = "ve-tools sel";
  box.innerHTML = `<button class="ve-tool back" data-a="edDesel" aria-label="Voltar às ferramentas do vídeo">${ic("left")}<span>Parte ${i + 1}</span></button>`
    + tb("edTrimOpen", "trim", "Aparar", "", tool === "trim" ? "on" : "")
    + tb("edSplit", "cut", "Dividir")
    + tb("edMove", "left", "Mover", `data-n="-1" ${i === 0 ? "disabled" : ""}`)
    + tb("edMove", "right", "Mover", `data-n="1" ${i >= its.length - 1 ? "disabled" : ""}`)
    + tb("edSpeedOpen", "speed", (it.sp || 1) !== 1 ? edSpeedTxt(it.sp) : "Velocidade", "", tool === "speed" || (it.sp || 1) !== 1 ? "on" : "")
    + tb("edRp", "replay", "Replay", "", it.rp ? "on" : "")
    + tb("edMu", it.mu ? "voloff" : "vol", it.mu ? "Sem som" : "Som", e.mute ? "disabled" : "", it.mu ? "on" : "")
    + tb("edDup", "copy", "Duplicar")
    + tb("edRemove", "trash", "Excluir", "", "no");
  const c = ED.cut(it.c);
  if (tool === "speed") {
    pan.innerHTML = `<div class="ve-pbox"><div class="row"><b class="grow">Velocidade da parte ${i + 1}</b><button class="ve-ib sm" data-a="edToolClose" aria-label="Fechar">${ic("check")}</button></div>
      <div class="seg ve-seg">${[0.25, 0.5, 1, 2].map((v) => `<button class="${(it.sp || 1) === v ? "on" : ""}" data-a="edSpeed" data-v="${v}">${edSpeedTxt(v)}</button>`).join("")}</div>
      <p class="ve-hint">Câmera lenta e acelerado saem sem som.${sessOf(c.sid)?.fps < 50 && (it.sp || 1) < 1 ? " A câmera lenta fica mais suave em gravações de 60 qps." : ""}</p></div>`;
  } else if (tool === "trim") {
    pan.innerHTML = `<div class="ve-pbox" id="veTrimBox"><p class="ve-hint">Carregando…</p></div>`;
  } else {
    pan.innerHTML = `<p class="ve-hint">${esc(c.who || c.name || cutWhen(c, true))} · gravado ${fmtS(ED.src(it))}${(it.sp || 1) !== 1 ? " · " + edSpeedTxt(it.sp) : ""}${it.rp ? " · com replay" : ""}</p>`;
  }
}

/* ------------------------------ ações gerais ------------------------------ */
ACT.edPlay = () => (EP.playing ? EP.pause() : EP.play());
ACT.edSel = (d) => {
  if (A.ui.edTrim) return;
  const i = +d.n; const sg = EP.seq.segs.find((s) => s.i === i && !s.rp);
  A.ui.edSel = A.ui.edSel === i ? null : i; A.ui.edTool = null;
  // leva a agulha para a parte, se estiver fora dela
  if (A.ui.edSel != null && sg) { const last = [...EP.seq.segs].reverse().find((s) => s.i === i); if (EP.t < sg.a || EP.t >= last.b) { EP.pause(); EP.t = sg.a + 0.01; EP.seek(EP.t); } }
  edPaint();
};
ACT.edDesel = () => { if (A.ui.edTrim) ACT.edTrimCancel(); A.ui.edSel = null; A.ui.edTool = null; edPaint(); };
ACT.edToolClose = () => { A.ui.edTool = null; edPaint(); };
ACT.edName = async () => { const e = ED.get(); const v = await askText("Nome do vídeo", e.name || "", "Aparece no arquivo exportado"); if (v == null) return; edDo(() => { e.name = v.trim().slice(0, 48) || "Melhores momentos"; }); };
ACT.edMuteAll = () => { const e = ED.get(); edDo(() => { e.mute = !e.mute; }, e.mute ? "Som do vídeo ligado" : "Vídeo todo sem som"); EP.seek(EP.t); };
ACT.edBack = () => {
  EP.pause(); A.ui.edTrim = null; A.ui.edTool = null;
  const e = ED.get(); if (e?.whole && sessOf(e.whole)) { A.ui.vid = e.whole; go("video"); } else { A.ui.vtab = "mont"; go("videos"); }
};

/* ------------------------------ ações da parte ------------------------------ */
/* posição de um item da lista de partes válidas dentro de e.items */
const edIdx = (it) => ED.get().items.indexOf(it);
ACT.edMove = (d) => {
  const e = ED.get(); const its = ED.live(); const i = A.ui.edSel, j = i + +d.n; if (i == null || j < 0 || j >= its.length) return;
  edDo(() => { const a = edIdx(its[i]), b = edIdx(its[j]); [e.items[a], e.items[b]] = [e.items[b], e.items[a]]; A.ui.edSel = j; });
  const sg = EP.seq.segs.find((s) => s.i === j); if (sg) EP.seek(sg.a + 0.01);
};
ACT.edSpeedOpen = () => { A.ui.edTool = A.ui.edTool === "speed" ? null : "speed"; edPaint(); };
ACT.edSpeed = (d) => { const it = edSelIt(); if (!it) return; edDo(() => { it.sp = +d.v; }); EP.seek(EP.seq.segs.find((s) => s.i === A.ui.edSel)?.a ?? EP.t); };
ACT.edRp = () => { const it = edSelIt(); if (!it) return; edDo(() => { it.rp = !it.rp; }, it.rp ? "Sem replay" : "Replay em 0,5× logo depois da parte"); };
ACT.edMu = () => { const it = edSelIt(); if (!it) return; edDo(() => { it.mu = !it.mu; }, it.mu ? "Som da parte ligado" : "Parte sem som"); EP.seek(EP.t); };
ACT.edDup = () => { const e = ED.get(); const it = edSelIt(); if (!it) return; edDo(() => { e.items.splice(edIdx(it) + 1, 0, JSON.parse(JSON.stringify(it))); A.ui.edSel += 1; }, "Parte duplicada"); };
ACT.edRemove = () => { const e = ED.get(); const it = edSelIt(); if (!it) return; edDo(() => { e.items.splice(edIdx(it), 1); A.ui.edSel = null; A.ui.edTool = null; }, "Parte excluída · o trecho original continua salvo"); EP.seek(EP.t); };

/* Dividir: corta a parte que está embaixo da agulha, no ponto da agulha */
ACT.edSplit = () => {
  const e = ED.get(); if (!EP.seq.segs.length) return;
  let k = EP.segAt(EP.t); let sg = EP.seq.segs[k];
  if (A.ui.edSel != null && sg.i !== A.ui.edSel) { toast("Coloque a agulha em cima da parte escolhida", "bad"); return; }
  const it = sg.it; const c = sg.c; const s = sessOf(c.sid); if (!s) return;
  const abs = c.t0 + (EP.t - sg.a) * sg.speed * 1000;
  const startOf = (n) => (n > 0 ? s.ts[n - 1] : s.t0);
  let cut = -1; for (let n = c.from + 1; n <= c.to; n++) if (cut < 0 || Math.abs(startOf(n) - abs) < Math.abs(startOf(cut) - abs)) cut = n;
  if (cut < 0 || abs <= startOf(c.from) + 400 || abs >= s.ts[c.to] - 400) { toast("Muito perto da ponta da parte: mova a agulha um pouco", "bad", 3000); return; }
  const mk = (from, to, sfx) => ({ ...c, id: "cut:tmp:" + Date.now() + sfx, from, to, t0: startOf(from), t1: s.ts[to], sec: Math.max(1, Math.round((s.ts[to] - startOf(from)) / 1000)), tmp: true, ed: e.id, rallyOf: undefined, ...(c.vpos != null ? { vpos: c.vpos + (startOf(from) - c.t0) / 1000 } : {}) });
  const c1 = mk(c.from, cut - 1, "a"), c2 = mk(cut, c.to, "b");
  S.set("va_cuts", [...S.get("va_cuts", []), c1, c2]);
  edDo(() => { const idx = edIdx(it); e.items.splice(idx, 1, { ...it, c: c1.id, rp: false }, { ...it, c: c2.id }); A.ui.edSel = ED.live().indexOf(e.items[idx + 1]); A.ui.edTool = null; }, `Dividido em ${c1.sec} s + ${c2.sec} s`);
};

/* Ordenar: lista simples para trocar a ordem com folga */
ACT.edSort = () => {
  const its = ED.live();
  sheet(`<h3>Ordem das partes</h3><p class="small mute" style="margin:2px 0 10px">Use as setas. Tudo pode ser desfeito.</p><div class="ve-sort" id="veSort">${edSortRows(its)}</div><button class="btn pri wide" style="margin-top:12px" data-a="close">Pronto</button>`);
};
function edSortRows(its) {
  return its.map((it, i) => { const c = ED.cut(it.c); const k = EDTH.key(c); const th = EDTH.mem[k];
    return `<div class="ve-srow"><span class="ve-sth" style="${th ? `background-image:url('${th}')` : ""}">${i + 1}</span><span class="grow"><b>${esc(c.who || c.name || cutWhen(c, true))}</b><span class="small mute">${fmtS(ED.secOf(it))}</span></span>
      <button class="ve-ib sm" data-a="edSortMv" data-n="${i}" data-d="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir">${ic("left")}</button><button class="ve-ib sm" data-a="edSortMv" data-n="${i}" data-d="1" ${i === its.length - 1 ? "disabled" : ""} aria-label="Descer">${ic("right")}</button></div>`; }).join("");
}
ACT.edSortMv = (d) => {
  const e = ED.get(); const its = ED.live(); const i = +d.n, j = i + +d.d; if (j < 0 || j >= its.length) return;
  edDo(() => { const a = edIdx(its[i]), b = edIdx(its[j]); [e.items[a], e.items[b]] = [e.items[b], e.items[a]]; A.ui.edSel = null; });
  const box = $("#veSort"); if (box) box.innerHTML = edSortRows(ED.live());
};

/* Adicionar: os trechos escolhidos entram depois da parte da agulha */
ACT.edAdd = () => {
  const e = ED.get(); const inEd = new Set(e.items.map((x) => x.c));
  const cuts = visCuts().filter((c) => c.sid);
  const bySess = []; for (const c of cuts.sort((a, b) => (b.at || b.t0) - (a.at || a.t0))) { let g = bySess.find((x) => x.sid === c.sid); if (!g) bySess.push((g = { sid: c.sid, list: [] })); g.list.push(c); }
  A.ui.edPick = {};
  const where = ED.live().length ? "depois da parte onde está a agulha" : "no vídeo";
  sheet(`<h3>Adicionar trechos</h3><p class="small mute" style="margin:2px 0 10px">Os marcados entram ${where}, na ordem em que foram gravados. Pode usar o mesmo trecho mais de uma vez.</p>
    <div class="stack" style="gap:12px;max-height:56dvh;overflow:auto">${bySess.map((g) => { const s = sessOf(g.sid); return `<div class="stack" style="gap:6px"><span class="small mute">${esc(s?.name || (s ? sessDay(s.t0) : "Trechos guardados"))}</span><div class="cutgrid">${g.list.map((c) => `<button class="cutchip" data-a="edPickT" data-i="${esc(c.id)}"><span class="ckb"></span><span class="cc-t">${ic("play")}${cutWhen(c, true)}</span><span class="cc-d">${c.sec} s${inEd.has(c.id) ? " · já usado" : ""}</span>${c.name || c.who ? `<span class="cc-n">${esc(c.name || c.who)}</span>` : ""}</button>`).join("")}</div></div>`; }).join("") || `<p class="mute">Nenhum trecho salvo ainda. Grave um jogo ou guarde trechos em Vídeos.</p>`}</div>
    <button class="btn pri wide" style="margin-top:12px" data-a="edPickOk">Adicionar</button>`);
};
ACT.edPickT = (d, el) => { const p = A.ui.edPick; if (p[d.i]) delete p[d.i]; else p[d.i] = 1; el.classList.toggle("picked", !!p[d.i]); el.querySelector(".ckb").textContent = p[d.i] ? "✓" : ""; };
ACT.edPickOk = () => {
  const e = ED.get(); const ids = Object.keys(A.ui.edPick || {}).map(ED.cut).filter(Boolean).sort((a, b) => (a.at || a.t0) - (b.at || b.t0));
  closeSheet(); if (!ids.length) return;
  const its = ED.live(); const at = its.length ? (A.ui.edSel != null ? A.ui.edSel : EP.seq.segs[EP.segAt(EP.t)]?.i ?? its.length - 1) : -1;
  edDo(() => {
    const pos = at < 0 ? e.items.length : edIdx(its[at]) + 1;
    e.items.splice(pos, 0, ...ids.map((c) => ({ c: c.id, sp: 1 })));
    A.ui.edSel = null;
  }, `${ids.length} ${ids.length === 1 ? "trecho adicionado" : "trechos adicionados"}`);
  if (!its.length) { edFitZoom(); edPaintTl(); EP.seek(0); }
};

/* ------------------------------ Aparar (começo e fim da parte) ------------------------------ */
/* janela de ajuste: o lance com folga de 30 s antes e depois (ou só o próprio trecho, se o resto já foi apagado) */
async function edCtxFor(c) {
  const key = c.id + ":" + c.from + ":" + c.to + ":" + (c.vpos ?? "");
  if (A.ui.edCtx?.key === key) return A.ui.edCtx;
  if (A.ui.edCtx?.own) URL.revokeObjectURL(A.ui.edCtx.url);
  const s = sessOf(c.sid); if (!s) return null; let ctx;
  if (c.ext && c.vpos != null && CAMX.file && A.ui.camId === c.ext && CAMX.get(c.ext)?.size === CAMX.file.size) {
    const rec = CAMX.get(c.ext); const lo = Math.max(0, c.vpos - 30), hi = Math.min(rec.dur, c.vpos + c.sec + 30);
    ctx = { key, cam: true, url: CAMX.url, base: lo, total: hi - lo, a: c.vpos - lo, b: c.vpos + c.sec - lo };
  } else {
    let from = c.from, to = c.to;
    if (!s.trimmed) { const A0 = Math.max(s.t0, c.t0 - 30000), B0 = Math.min(s.ts.at(-1), c.t1 + 30000); let f = s.ts.findIndex((t) => t > A0); if (f < 0) f = 0; let t2 = s.ts.findIndex((t) => t >= B0); if (t2 < 0) t2 = s.ts.length - 1; from = Math.min(f, c.from); to = Math.max(t2, c.to); }
    const raw = await sessBlob(s.id, from, to); const blob = raw && (from === 0 ? raw : await rebaseMp4(raw)); if (!blob) return null;
    const startAbs = from > 0 ? s.ts[from - 1] : s.t0;
    ctx = { key, s, from, to, startAbs, url: URL.createObjectURL(blob), own: true, base: 0, total: Math.max(1, (s.ts[to] - startAbs) / 1000), a: (c.t0 - startAbs) / 1000, b: (c.t1 - startAbs) / 1000, short: !!s.trimmed };
  }
  A.ui.edCtx = ctx; return ctx;
}
ACT.edTrimOpen = async () => {
  if (A.ui.edTool === "trim") { ACT.edTrimCancel(); return; }
  const it = edSelIt(); if (!it) return; const c = ED.cut(it.c);
  EP.pause(); A.ui.edTool = "trim"; edPaint();
  const ctx = await edCtxFor(c);
  if (!ctx || A.ui.edTool !== "trim" || edSelIt() !== it) { if (!ctx) { toast("Não deu para abrir esta parte", "bad"); A.ui.edTool = null; edPaint(); } return; }
  A.ui.edTrim = { a: ctx.a, b: ctx.b, ctx, it };
  const v = $("#veV"); EP.cur = -1; EP.tok++; v.dataset.u = ctx.url; v.src = ctx.url; v.muted = false; v.playbackRate = 1;
  const go2 = () => { v.currentTime = ctx.base + ctx.a; }; if (v.readyState >= 1) go2(); else v.addEventListener("loadedmetadata", go2, { once: true });
  edBadge(); edTrimUI();
};
function edTrimUI() {
  const T = A.ui.edTrim; const box = $("#veTrimBox"); if (!T || !box) return; const { ctx } = T;
  const pc = (x) => (x / ctx.total) * 100;
  box.innerHTML = `<div class="row"><b class="grow">Aparar a parte ${A.ui.edSel + 1}</b><span class="small mute">arraste as pontas · fica <b id="veTLen">${fmtS(T.b - T.a)}</b></span></div>
    <div class="ve-trim" id="veTrim">
      <div class="ve-tsel" id="veTSel" style="left:${pc(T.a)}%;width:${pc(T.b - T.a)}%"></div>
      <div class="ve-tph" id="veTPh" style="left:${pc(T.a)}%"></div>
      <input type="range" id="veTA" min="0" max="${ctx.total.toFixed(1)}" step="0.1" value="${T.a.toFixed(1)}" aria-label="Começo">
      <input type="range" id="veTB" min="0" max="${ctx.total.toFixed(1)}" step="0.1" value="${T.b.toFixed(1)}" aria-label="Fim">
    </div>
    <div class="ve-trow"><span class="ve-tk"><small>Começo</small><b id="veTAl">${fmtS(T.a)}</b></span><button class="btn sm" data-a="edTN" data-k="a" data-n="-1">−1 s</button><button class="btn sm" data-a="edTN" data-k="a" data-n="1">+1 s</button>
      <span class="grow"></span><button class="btn sm" data-a="edTN" data-k="b" data-n="-1">−1 s</button><button class="btn sm" data-a="edTN" data-k="b" data-n="1">+1 s</button><span class="ve-tk r"><small>Fim</small><b id="veTBl">${fmtS(T.b)}</b></span></div>
    ${ctx.short ? `<p class="ve-hint">O vídeo completo desta gravação já foi apagado: dá só para diminuir.</p>` : ""}
    <div class="ve-trow"><button class="btn sm" data-a="edTPlay">${ic("play")} Ver</button><span class="grow"></span><button class="btn sm ghost" data-a="edTrimCancel">Cancelar</button><button class="btn sm pri" data-a="edTrimOk">${ic("check")} Aplicar</button></div>`;
  const A_ = $("#veTA"), B_ = $("#veTB");
  A_.oninput = () => edTrimSync("a"); B_.oninput = () => edTrimSync("b");
  const v = $("#veV"); v.ontimeupdate = () => { const T2 = A.ui.edTrim; const ph = $("#veTPh"); if (!T2 || !ph) { v.ontimeupdate = null; return; } const x = v.currentTime - T2.ctx.base; ph.style.left = pc(Math.max(0, Math.min(T2.ctx.total, x))) + "%"; if (!v.paused && x >= T2.b) v.pause(); };
}
function edTrimSync(who) {
  const T = A.ui.edTrim; if (!T) return; const A_ = $("#veTA"), B_ = $("#veTB"); const tot = T.ctx.total;
  let a = +A_.value, b = +B_.value; const min = 1;
  if (b - a < min) { if (who === "a") a = Math.max(0, b - min); else b = Math.min(tot, a + min); }
  if (T.ctx.short) { a = Math.max(a, 0); b = Math.min(b, tot); }
  A_.value = a; B_.value = b; T.a = a; T.b = b;
  const pc = (x) => (x / tot) * 100;
  const sel = $("#veTSel"); sel.style.left = pc(a) + "%"; sel.style.width = pc(b - a) + "%";
  $("#veTAl").textContent = fmtS(a); $("#veTBl").textContent = fmtS(b); $("#veTLen").textContent = fmtS(b - a);
  const v = $("#veV"); v.pause(); try { v.currentTime = T.ctx.base + (who === "b" ? b : a); } catch {}
}
ACT.edTN = (d) => { const el = $(d.k === "a" ? "#veTA" : "#veTB"); if (!el) return; el.value = Math.max(0, Math.min(+el.max, +el.value + +d.n)); edTrimSync(d.k); };
ACT.edTPlay = () => { const T = A.ui.edTrim; const v = $("#veV"); if (!T || !v) return; v.currentTime = T.ctx.base + T.a; v.play().catch(() => {}); };
ACT.edTrimCancel = () => { const v = $("#veV"); if (v) v.ontimeupdate = null; A.ui.edTrim = null; A.ui.edTool = null; EP.cur = -1; if (v) v.dataset.u = ""; edPaint(); EP.seek(EP.t); };
ACT.edTrimOk = async () => {
  const T = A.ui.edTrim; const e = ED.get(); if (!T) return; const it = T.it; const c = ED.cut(it.c); const { ctx } = T; if (!c) return;
  let nc;
  if (ctx.cam) { // vídeo da câmera de ação: recorta de novo do arquivo original
    nc = await camSave(ctx.base + T.a, ctx.base + T.b, { rally: c.rally, name: c.name, ...(c.who ? { who: c.who } : {}), tmp: true, ed: e.id });
    if (!nc) return;
  } else {
    const k = chunkRange(ctx.s, ctx.startAbs + T.a * 1000, ctx.startAbs + T.b * 1000, ctx.from, ctx.to);
    if (k.from === c.from && k.to === c.to) { toast("Nada mudou (o corte anda de 1 em 1 s)", "", 2000); ACT.edTrimCancel(); return; }
    nc = { ...c, id: "cut:tmp:" + Date.now(), from: k.from, to: k.to, t0: k.t0, t1: k.t1, sec: Math.max(1, Math.round((k.t1 - k.t0) / 1000)), tmp: true, ed: e.id, rallyOf: undefined, ...(c.vpos != null ? { vpos: c.vpos + (k.t0 - c.t0) / 1000 } : {}) };
    S.set("va_cuts", [...S.get("va_cuts", []), nc]);
  }
  const v = $("#veV"); if (v) { v.ontimeupdate = null; v.dataset.u = ""; }
  A.ui.edTrim = null; A.ui.edTool = null; EP.cur = -1;
  edDo(() => { it.c = nc.id; }, `Parte aparada: ${nc.sec} s`);
  const sg = EP.seq.segs.find((s) => s.it === it); EP.seek(sg ? sg.a + 0.01 : EP.t);
};

/* ------------------------------ exportar ------------------------------ */
async function edBuild(onStep) {
  const p = ED.plan(); if (!p.items.length) throw new Error("empty");
  return MP4J.join(p.items, { mute: p.mute, onStep });
}
const edErr = (err) => toast(err?.message === "mix" ? "Essas partes vêm de gravações com qualidade diferente (ex.: Full HD e HD). Monte um vídeo para cada qualidade." : err?.message === "head" || err?.message === "fmt" ? "Este vídeo não pode ser montado (formato não suportado)." : "Não foi possível montar o vídeo.", "bad", 5000);
ACT.edMake = async () => {
  const e = ED.get(); const n = ED.live().length; if (!n) return; EP.pause();
  sheet(`<div class="edmk"><h3>Exportando o vídeo</h3><div class="edring" id="edRing" style="--p:0"><div><b id="edPct">0%</b><span class="small mute">${n} ${n === 1 ? "parte" : "partes"} · ${mmss(ED.total() * 1000)}</span></div></div><p class="small mute">Na qualidade original da gravação. Mantenha o app aberto até terminar.</p></div>`, { sticky: true });
  const step = (k, tot) => { const p = Math.round((k / Math.max(1, tot)) * 100); const r = $("#edRing"); if (r) r.style.setProperty("--p", p); const t = $("#edPct"); if (t) t.textContent = p + "%"; };
  try {
    const r = await edBuild(step);
    const id = e.id || "e" + Date.now();
    await VDB.put({ id: "ed:" + id, kind: "ed", blob: r.blob });
    const meta = { id, name: (e.name || "Melhores momentos").trim() || "Melhores momentos", at: Date.now(), sec: Math.round(r.sec), bytes: r.blob.size, n };
    S.set("va_edits", [...edits().filter((x) => x.id !== id), meta]);
    edCleanTmp(e); S.del("va_ed_draft"); A.ui.ed = null; edReset();
    closeSheet(); A.ui.vtab = "mont"; go("videos");
    sendSheet([{ blob: r.blob, name: slug(meta.name) + ".mp4" }], { title: "Vídeo pronto", src: [["e", id]], done: (how) => markSent("e", id, how) });
  } catch (err) { closeSheet(); edErr(err); }
};

/* atalhos de teclado (computador): espaço toca, S divide, Delete exclui, Ctrl+Z desfaz */
addEventListener("keydown", (ev) => {
  if (A.route !== "editor" || ev.target.closest?.("input,textarea") || $("#scrim")) return;
  const k = ev.key.toLowerCase();
  if (k === " ") { ev.preventDefault(); ACT.edPlay(); }
  else if (k === "s" && !ev.ctrlKey) ACT.edSplit();
  else if ((k === "delete" || k === "backspace") && edSelIt()) ACT.edRemove();
  else if (k === "z" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); ev.shiftKey ? ACT.edRedo() : ACT.edUndo(); }
  else if (k === "y" && ev.ctrlKey) ACT.edRedo();
  else if (k === "arrowleft") { EP.pause(); EP.seek(EP.t - 1); edScrollTo(EP.t); }
  else if (k === "arrowright") { EP.pause(); EP.seek(EP.t + 1); edScrollTo(EP.t); }
  else if (k === "escape") ACT.edDesel();
});
