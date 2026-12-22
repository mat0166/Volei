/* ===================== EDITOR DE VÍDEO =====================
   Simples, no jeito dos editores de celular (CapCut, InShot):
   · prévia grande em cima: ▶ toca o vídeo montado, trecho após trecho;
   · embaixo, a lista dos trechos: a caixinha marca o que entra no vídeo;
     tocar no trecho mostra ele na prévia e abre as ferramentas dele:
     Aparar → Dividir → Velocidade → Replay → Som → Duplicar → Excluir;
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
  /* todas as partes da lista (marcadas ou não), na ordem */
  all() { const e = ED.get(); if (!e) return []; return e.items.filter((it) => ED.cut(it.c)?.sid); },
  /* partes marcadas: as que entram no vídeo */
  live() { return ED.all().filter((it) => !it.off); },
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
function edCleanTmp(e) {
  if (!e?.id) return; const cuts = S.get("va_cuts", []); const gone = cuts.filter((c) => c.tmp && c.ed === e.id); if (!gone.length) return;
  S.set("va_cuts", cuts.filter((c) => !(c.tmp && c.ed === e.id)));
  for (const sid of new Set(gone.map((c) => c.sid).filter(Boolean))) sweepSession(sid); // gravação com o vídeo completo já apagado: libera os pedaços que só a montagem usava
}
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
/* ralis e trechos marcados na tela do vídeo entram juntos na montagem, em ordem de tempo */
function edCombo(ids, name) {
  const when = (c) => (c.vpos != null ? c.vpos * 1000 : c.at || c.t0);
  const all = [...new Set([...ids, ...SEL.ids("c")])].map((id) => ED.cut(id)).filter((c) => c?.sid).sort((a, b) => when(a) - when(b));
  const st = SEL.st(); st.on = false; st.s = {}; st.c = {};
  edStart(all.map((c) => c.id), name);
}
ACT.selEdit = () => {
  if (A.route === "video" && A.ui.rsel?.set.length) return ACT.rselMake({ i: A.ui.rsel.sid });
  if (A.route === "camera" && A.ui.csel?.set.length) return ACT.cselMake();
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
/* sai do modo aparar sem aplicar (usado por ações que mudam a lista) */
function edTrimLeave() { if (A.ui.edTrim || A.ui.edTool === "trim") ACT.edTrimCancel(); }
ACT.edUndo = () => { const h = EH.st(); if (!h.past.length) return; edTrimLeave(); h.fut.push(EH.snap()); EH.load(h.past.pop()); A.ui.edSel = null; A.ui.edTool = null; EP.rebuild(); edPaint(); toast("Desfeito", "", 1200); };
ACT.edRedo = () => { const h = EH.st(); if (!h.fut.length) return; edTrimLeave(); h.past.push(EH.snap()); EH.load(h.fut.pop()); A.ui.edSel = null; A.ui.edTool = null; EP.rebuild(); edPaint(); toast("Refeito", "", 1200); };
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
    const drop = () => { const u = v.src; v.removeAttribute("src"); v.load(); URL.revokeObjectURL(u); }; // solta o vídeo antes de apagar o endereço
    if (!v.videoWidth) { drop(); return null; }
    const cv = document.createElement("canvas"); cv.height = 90; cv.width = Math.round((90 * v.videoWidth) / v.videoHeight) || 160;
    cv.getContext("2d").drawImage(v, 0, 0, cv.width, cv.height); drop();
    const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.7));
    return blob ? URL.createObjectURL(blob) : null;
  },
  async fill() {
    if (EDTH.busy) return; EDTH.busy = true;
    try {
      for (const el of document.querySelectorAll("#veList [data-th]")) {
        const k = el.dataset.th; if (k in EDTH.mem) continue;
        const c = ED.cut(el.dataset.cid); if (!c) continue;
        EDTH.mem[k] = await EDTH.make(c).catch(() => null);
        if (EDTH.mem[k]) document.querySelectorAll(`#veList [data-th="${k}"]`).forEach((x) => x.style.backgroundImage = `url("${EDTH.mem[k]}")`);
      }
    } finally { EDTH.busy = false; }
  },
};

/* ------------------------------ prévia: toca a montagem sem precisar criar o vídeo ------------------------------ */
function edSeq() {
  const segs = []; let t = 0;
  const all = ED.all();
  ED.live().forEach((it, li) => {
    const src = ED.src(it); const c = ED.cut(it.c); const i = all.indexOf(it);
    const push = (speed, rp) => { const d = src / speed; segs.push({ i, li, it, c, a: t, b: t + d, speed, rp, src }); t += d; };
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

/* ------------------------------ tela ------------------------------ */
const edSelIt = () => { const i = A.ui.edSel; const its = ED.all(); return i != null && its[i] ? its[i] : null; };
const edSpeedTxt = (v) => ({ 0.25: "0,25×", 0.5: "0,5×", 1: "1×", 2: "2×" })[v] || v + "×";

VIEWS.editor = {
  html() {
    const e = ED.get();
    if (!e) return `<main class="page"><div class="top"><button class="back" data-a="nav" data-r="videos" aria-label="Voltar">${ic("back")}</button><h2>Editor de vídeo</h2></div><div class="empty">Nenhuma montagem aberta.<br><br><button class="btn" data-a="nav" data-r="videos">Ir para Vídeos</button></div></main>`;
    EP.rebuild();
    return `<main class="ve">
      <header class="ve-top">
        <button class="ve-ib" data-a="edBack" aria-label="Voltar">${ic("back")}</button>
        <button class="ve-title" data-a="edName"><b id="veName">${esc(e.name || "Sem nome")}</b><span class="small mute" id="veSub"></span></button>
        <button class="ve-ib" data-a="edUndo" id="veUndo" aria-label="Desfazer">${ic("undo")}</button>
        <button class="btn sm pri ve-exp" data-a="edMake" id="veExp">${ic("export")} Exportar</button>
      </header>
      <section class="ve-stage">
        <video id="veV" playsinline preload="auto"></video>
        <span class="ve-badge" id="veBadge"></span>
        <div class="ve-empty" id="veEmpty" hidden></div>
      </section>
      <div class="ve-ctrl">
        <button class="ve-play" data-a="edPlay" id="vePlay" aria-label="Ver prévia">${ic("play")}</button>
        <div class="ve-prog"><input type="range" id="veProg" min="0" max="1" step="0.05" value="0" aria-label="Posição na prévia"><div class="ve-ticks" id="veTicks"></div></div>
        <span class="num ve-time"><b id="veT">0:00</b><span class="mute">/<span id="veTot">0:00</span></span></span>
      </div>
      <section class="ve-list" id="veList"></section>
      <section class="ve-panel" id="vePanel"></section>
      <nav class="ve-bar" id="veBar"></nav>
    </main>`;
  },
  after() {
    const e = ED.get(); if (!e) return;
    const v = $("#veV");
    v.addEventListener("click", () => ACT.edPlay());
    v.addEventListener("play", edPlayBtn); v.addEventListener("pause", edPlayBtn);
    v.addEventListener("error", () => { if (v.dataset.u) toast("Este celular não conseguiu mostrar esta parte", "bad"); });
    const pr = $("#veProg"); let tm = 0;
    pr.addEventListener("input", () => { if (A.ui.edTrim) return; EP.pause(); EP.t = +pr.value; edTime(); clearTimeout(tm); tm = setTimeout(() => EP.seek(EP.t), 80); });
    edPaint();
    if (EP.seq.segs.length) EP.seek(EP.t);
  },
};

/* redesenha só as partes que mudam (a prévia não é recriada) */
function edPaint() {
  if (A.route !== "editor" || !$("#veList")) return;
  const e = ED.get(); const all = ED.all(); const its = ED.live(); const h = EH.st();
  if (A.ui.edSel != null && !all[A.ui.edSel]) A.ui.edSel = null;
  // sempre tem um trecho escolhido, para as ferramentas (Aparar, Dividir…) já aparecerem
  if (A.ui.edSel == null && all.length) { const sg = EP.seq.segs[EP.cur >= 0 ? EP.cur : EP.segAt(EP.t)]; A.ui.edSel = sg && all[sg.i] ? sg.i : 0; }
  $("#veName").textContent = e.name || "Sem nome";
  $("#veSub").textContent = `${its.length} de ${all.length} ${all.length === 1 ? "trecho" : "trechos"} · ${mmss(EP.seq.total * 1000)}${e.mute ? " · sem som" : ""}`;
  $("#veUndo").disabled = !h.past.length; $("#veExp").disabled = !its.length;
  const em = $("#veEmpty");
  em.hidden = !!its.length;
  if (!its.length) em.innerHTML = all.length
    ? `<b>Nenhum trecho marcado</b><span class="small mute">Marque a caixinha dos trechos que vão entrar no vídeo.</span>`
    : `<b>Escolha os trechos do vídeo</b><span class="small mute">Depois é só tocar em ▶ para ver a prévia e em Exportar.</span><button class="btn pri" data-a="edAdd">${ic("plus")} Adicionar trechos</button>`;
  $("main.ve").classList.toggle("tool", !!A.ui.edTool);
  edPaintTl(); edPaintTools(); edTime(); edPlayBtn(); edBadge();
}
/* lista dos trechos: caixinha = entra no vídeo; tocar = ver e editar */
function edPaintTl() {
  const box = $("#veList"); if (!box) return;
  const e = ED.get(); const all = ED.all(); const sel = A.ui.edSel; const nOn = all.filter((it) => !it.off).length;
  const head = all.length ? `<div class="ve-lhead"><b class="grow">Trechos do vídeo</b><button class="btn sm ghost" data-a="edAllOn">${nOn < all.length ? "Marcar todos" : "Desmarcar todos"}</button></div>` : "";
  const rows = all.map((it, i) => {
    const c = ED.cut(it.c); const k = EDTH.key(c); const th = EDTH.mem[k]; const on = !it.off;
    const tags = [(it.sp || 1) !== 1 ? edSpeedTxt(it.sp) : "", it.rp ? "replay" : "", it.mu || e.mute ? "sem som" : ""].filter(Boolean);
    const tools = i === sel ? `<div class="ve-rtools">
        ${tb("edTrimOpen", "trim", "Aparar", on ? "" : "disabled", A.ui.edTool === "trim" ? "on" : "")}
        ${tb("edSplit", "cut", "Dividir", on ? "" : "disabled")}
        ${tb("edSpeedOpen", "speed", (it.sp || 1) !== 1 ? edSpeedTxt(it.sp) : "Velocidade", "", A.ui.edTool === "speed" || (it.sp || 1) !== 1 ? "on" : "")}
        ${tb("edRp", "replay", "Replay", "", it.rp ? "on" : "")}
        ${tb("edMu", it.mu ? "voloff" : "vol", it.mu ? "Sem som" : "Som", e.mute ? "disabled" : "", it.mu ? "on" : "")}
        ${tb("edDup", "copy", "Duplicar")}
        ${tb("edRemove", "trash", "Excluir", "", "no")}
      </div>` : "";
    return `<div class="ve-row ${i === sel ? "on" : ""} ${on ? "" : "off"}" data-i="${i}">
      <div class="ve-rmain">
        <button class="ve-ck ${on ? "on" : ""}" data-a="edOff" data-n="${i}" aria-label="${on ? "Tirar do vídeo" : "Pôr no vídeo"}">${on ? ic("check") : ""}</button>
        <button class="ve-rbody" data-a="edSel" data-n="${i}">
          <span class="ve-th" data-th="${esc(k)}" data-cid="${esc(c.id)}" style="${th ? `background-image:url('${th}')` : ""}"><i>${i + 1}</i></span>
          <span class="ve-rtx"><b>${esc(c.who || c.name || cutWhen(c, true))}</b><span class="small mute">${fmtS(ED.secOf(it))}${on ? "" : " · fora do vídeo"}</span>${tags.length ? `<span class="ve-tags">${tags.map((t) => `<em>${t}</em>`).join("")}</span>` : ""}</span>
        </button>
        <span class="ve-mv"><button class="ve-ib sm" data-a="edMove" data-n="-1" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Subir">${ic("left")}</button><button class="ve-ib sm" data-a="edMove" data-n="1" data-i="${i}" ${i === all.length - 1 ? "disabled" : ""} aria-label="Descer">${ic("right")}</button></span>
      </div>${tools}
    </div>`;
  }).join("");
  box.innerHTML = head + rows;
  // marquinhas das partes na barra da prévia
  const tk = $("#veTicks"); if (tk) { const tot = EP.seq.total || 1; tk.innerHTML = EP.seq.segs.filter((x) => !x.rp && x.a > 0).map((x) => `<i style="left:${(x.a / tot) * 100}%"></i>`).join(""); }
  const pr = $("#veProg"); if (pr) { pr.max = Math.max(0.1, EP.seq.total).toFixed(2); pr.disabled = !EP.seq.segs.length; }
  edScrollTo(EP.t);
  setTimeout(() => EDTH.fill(), 50);
}
/* acompanha a prévia: barra de posição e trecho que está tocando */
function edScrollTo(t) {
  const pr = $("#veProg"); if (pr && document.activeElement !== pr) pr.value = t;
  const sg = EP.seq.segs[EP.cur >= 0 ? EP.cur : EP.segAt(t)]; const i = sg ? sg.i : -1;
  const list = $("#veList"); if (!list) return;
  const cur = list.querySelector(".ve-row.playing");
  if (cur && +cur.dataset.i === i) return;
  cur?.classList.remove("playing");
  const el = list.querySelector(`.ve-row[data-i="${i}"]`); if (!el) return;
  el.classList.add("playing");
  // tocando, as ferramentas acompanham o trecho que está na prévia
  if (EP.playing && !A.ui.edTool && !A.ui.edTrim && A.ui.edSel !== i) { A.ui.edSel = i; edPaintTl(); $("#veList .ve-row.on")?.scrollIntoView({ block: "nearest" }); }
}
function edTime() { const a = $("#veT"); if (a) a.textContent = mmss(EP.t * 1000); const b = $("#veTot"); if (b) b.textContent = mmss(EP.seq.total * 1000); }
function edPlayBtn() {
  const v = $("#veV"); const on = A.ui.edTrim ? !!(v && !v.paused && !v.ended) : EP.playing;
  const b = $("#vePlay"); if (b) { b.innerHTML = ic(on ? "pause" : "play"); b.setAttribute("aria-label", on ? "Pausar" : "Ver prévia"); }
  const t = $("#veTPlay"); if (t) t.innerHTML = on && A.ui.edTrim ? `${ic("pause")} Pausar` : `${ic("play")} Ver`;
}
function edBadge() {
  const b = $("#veBadge"); if (!b) return;
  if (A.ui.edTrim) { b.textContent = `Aparando o trecho ${A.ui.edSel + 1}`; b.hidden = false; return; }
  const sg = EP.seq.segs[EP.cur >= 0 ? EP.cur : EP.segAt(EP.t)];
  if (!sg) { b.hidden = true; return; }
  b.hidden = false; b.textContent = `Prévia · trecho ${sg.i + 1}${sg.rp ? " · replay 0,5×" : sg.speed !== 1 ? " · " + edSpeedTxt(sg.speed) : ""}${EP.muted(sg) ? " · sem som" : ""}`;
}

/* barra de baixo e painel da ferramenta aberta */
const tb = (a, icon, label, extra = "", cls = "") => `<button class="ve-tool ${cls}" data-a="${a}" ${extra}>${ic(icon)}<span>${label}</span></button>`;
function edPaintTools() {
  const bar = $("#veBar"), pan = $("#vePanel"); if (!bar) return;
  const e = ED.get(); const its = ED.live(); const it = edSelIt(); const i = A.ui.edSel; const tool = A.ui.edTool;
  bar.innerHTML = `<button class="btn grow" data-a="edAdd">${ic("plus")} Adicionar trechos</button>`
    + `<button class="ve-ib" data-a="edMuteAll" ${its.length ? "" : "disabled"} aria-label="${e.mute ? "Ligar o som do vídeo" : "Tirar o som do vídeo"}">${ic(e.mute ? "voloff" : "vol")}</button>`;
  if (!it || !tool) { pan.innerHTML = ""; return; }
  const c = ED.cut(it.c);
  if (tool === "speed") {
    pan.innerHTML = `<div class="ve-pbox"><div class="row"><b class="grow">Velocidade do trecho ${i + 1}</b><button class="ve-ib sm" data-a="edToolClose" aria-label="Fechar">${ic("check")}</button></div>
      <div class="seg ve-seg">${[0.25, 0.5, 1, 2].map((v) => `<button class="${(it.sp || 1) === v ? "on" : ""}" data-a="edSpeed" data-v="${v}">${edSpeedTxt(v)}</button>`).join("")}</div>
      <p class="ve-hint">Câmera lenta e acelerado saem sem som.${sessOf(c.sid)?.fps < 50 && (it.sp || 1) < 1 ? " A câmera lenta fica mais suave em gravações de 60 qps." : ""}</p></div>`;
  } else if (tool === "trim") {
    pan.innerHTML = `<div class="ve-pbox" id="veTrimBox"><p class="ve-hint">Carregando…</p></div>`;
  }
}

/* ------------------------------ ações gerais ------------------------------ */
/* ▶ amarelo: toca/pausa a prévia; aparando, toca/pausa o trecho que vai ficar */
ACT.edPlay = () => (A.ui.edTrim ? edTrimToggle() : EP.playing ? EP.pause() : EP.play());
ACT.edSel = (d) => {
  if (A.ui.edTrim) return;
  const i = +d.n; const it = ED.all()[i]; if (!it) return;
  A.ui.edSel = i; A.ui.edTool = null;
  // mostra o trecho escolhido na prévia
  const sg = EP.seq.segs.find((x) => x.it === it && !x.rp);
  if (sg) { EP.pause(); EP.seek(sg.a + 0.01); }
  edPaint();
  if (A.ui.edSel != null) requestAnimationFrame(() => $("#veList .ve-row.on")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
};
/* marcar/desmarcar: o trecho desmarcado fica na lista, mas não entra no vídeo */
ACT.edOff = (d) => {
  if (A.ui.edTrim) return;
  const it = ED.all()[+d.n]; if (!it) return; EP.pause();
  edDo(() => { it.off = !it.off; if (it.off && A.ui.edSel === +d.n) A.ui.edTool = null; }, it.off ? "Trecho de volta no vídeo" : "Trecho fora do vídeo · continua na lista");
  EP.seek(Math.min(EP.t, EP.seq.total));
};
ACT.edAllOn = () => {
  if (A.ui.edTrim) return;
  const all = ED.all(); const on = all.some((it) => it.off); EP.pause();
  edDo(() => { all.forEach((it) => { it.off = !on; }); A.ui.edTool = null; }, on ? "Todos os trechos no vídeo" : "Nenhum trecho marcado");
  EP.seek(0);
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
  if (A.ui.edTrim) return;
  const e = ED.get(); const its = ED.all(); const i = d.i != null ? +d.i : A.ui.edSel, j = i + +d.n; if (i == null || j < 0 || j >= its.length) return;
  edDo(() => { const a = edIdx(its[i]), b = edIdx(its[j]); [e.items[a], e.items[b]] = [e.items[b], e.items[a]]; A.ui.edSel = j; });
  const sg = EP.seq.segs.find((s) => s.i === j); if (sg) EP.seek(sg.a + 0.01);
  requestAnimationFrame(() => $("#veList .ve-row.on")?.scrollIntoView({ block: "nearest" }));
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
  if (A.ui.edSel != null && sg.i !== A.ui.edSel) { toast(edSelIt()?.off ? "Marque o trecho para poder dividir" : "Toque no trecho e pare o vídeo onde quer dividir", "bad", 3000); return; }
  const it = sg.it; const c = sg.c; const s = sessOf(c.sid); if (!s) return;
  const abs = c.t0 + (EP.t - sg.a) * sg.speed * 1000;
  const startOf = (n) => (n > 0 ? s.ts[n - 1] : s.t0);
  let cut = -1; for (let n = c.from + 1; n <= c.to; n++) if (cut < 0 || Math.abs(startOf(n) - abs) < Math.abs(startOf(cut) - abs)) cut = n;
  if (cut < 0 || abs <= startOf(c.from) + 400 || abs >= s.ts[c.to] - 400) { toast("Pare o vídeo mais para o meio do trecho e toque de novo", "bad", 3000); return; }
  const mk = (from, to, sfx) => ({ ...c, id: "cut:tmp:" + Date.now() + sfx, from, to, t0: startOf(from), t1: s.ts[to], sec: Math.max(1, Math.round((s.ts[to] - startOf(from)) / 1000)), tmp: true, ed: e.id, rallyOf: undefined, ...(c.vpos != null ? { vpos: c.vpos + (startOf(from) - c.t0) / 1000 } : {}) });
  const c1 = mk(c.from, cut - 1, "a"), c2 = mk(cut, c.to, "b");
  S.set("va_cuts", [...S.get("va_cuts", []), c1, c2]);
  edDo(() => { const idx = edIdx(it); e.items.splice(idx, 1, { ...it, c: c1.id, rp: false }, { ...it, c: c2.id }); A.ui.edSel = ED.all().indexOf(e.items[idx + 1]); A.ui.edTool = null; }, `Dividido em ${c1.sec} s + ${c2.sec} s`);
};

/* Adicionar: os trechos escolhidos entram no fim da lista */
ACT.edAdd = () => {
  edTrimLeave(); // aparando? sai do aparar (sem aplicar) para a lista e as ferramentas voltarem
  const e = ED.get(); const inEd = new Set(e.items.map((x) => x.c));
  const cuts = visCuts().filter((c) => c.sid);
  const bySess = []; for (const c of cuts.sort((a, b) => (b.at || b.t0) - (a.at || a.t0))) { let g = bySess.find((x) => x.sid === c.sid); if (!g) bySess.push((g = { sid: c.sid, list: [] })); g.list.push(c); }
  A.ui.edPick = {};
  const where = ED.all().length ? "no fim da lista" : "no vídeo";
  sheet(`<h3>Adicionar trechos</h3><p class="small mute" style="margin:2px 0 10px">Os marcados entram ${where}, na ordem em que foram gravados. Pode usar o mesmo trecho mais de uma vez.</p>
    <div class="stack" style="gap:12px;max-height:56dvh;overflow:auto">${bySess.map((g) => { const s = sessOf(g.sid); return `<div class="stack" style="gap:6px"><span class="small mute">${esc(s?.name || (s ? sessDay(s.t0) : "Trechos guardados"))}</span><div class="cutgrid">${g.list.map((c) => `<button class="cutchip" data-a="edPickT" data-i="${esc(c.id)}"><span class="ckb"></span><span class="cc-t">${ic("play")}${cutWhen(c, true)}</span><span class="cc-d">${c.sec} s${inEd.has(c.id) ? " · já usado" : ""}</span>${c.name || c.who ? `<span class="cc-n">${esc(c.name || c.who)}</span>` : ""}</button>`).join("")}</div></div>`; }).join("") || `<p class="mute">Nenhum trecho salvo ainda. Grave um jogo ou guarde trechos em Vídeos.</p>`}</div>
    <button class="btn pri wide" style="margin-top:12px" data-a="edPickOk">Adicionar</button>`);
};
ACT.edPickT = (d, el) => { const p = A.ui.edPick; if (p[d.i]) delete p[d.i]; else p[d.i] = 1; el.classList.toggle("picked", !!p[d.i]); el.querySelector(".ckb").textContent = p[d.i] ? "✓" : ""; };
ACT.edPickOk = () => {
  const e = ED.get(); const ids = Object.keys(A.ui.edPick || {}).map(ED.cut).filter(Boolean).sort((a, b) => (a.at || a.t0) - (b.at || b.t0));
  closeSheet(); if (!ids.length) return;
  const its = ED.all(); const at = its.length - 1; // sempre no fim (um trecho está sempre escolhido agora)
  edDo(() => {
    const pos = at < 0 ? e.items.length : edIdx(its[at]) + 1;
    const add = ids.map((c) => ({ c: c.id, sp: 1 }));
    e.items.splice(pos, 0, ...add);
    A.ui.edSel = ED.all().indexOf(add[0]); A.ui.edTool = null; // o primeiro adicionado já fica escolhido, com as ferramentas
  }, `${ids.length} ${ids.length === 1 ? "trecho adicionado" : "trechos adicionados"}`);
  // a prévia vai para o trecho adicionado, que já está escolhido
  const sg = EP.seq.segs.find((x) => x.i === A.ui.edSel && !x.rp); EP.pause(); EP.seek(sg ? sg.a + 0.01 : 0);
  requestAnimationFrame(() => $("#veList .ve-row.on")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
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
  box.innerHTML = `<div class="row"><b class="grow">Aparar o trecho ${A.ui.edSel + 1}</b><span class="small mute">arraste as pontas · fica <b id="veTLen">${fmtS(T.b - T.a)}</b></span></div>
    <div class="ve-trim" id="veTrim">
      <div class="ve-tsel" id="veTSel" style="left:${pc(T.a)}%;width:${pc(T.b - T.a)}%"></div>
      <div class="ve-tph" id="veTPh" style="left:${pc(T.a)}%"></div>
      <input type="range" id="veTA" min="0" max="${ctx.total.toFixed(1)}" step="0.1" value="${T.a.toFixed(1)}" aria-label="Começo">
      <input type="range" id="veTB" min="0" max="${ctx.total.toFixed(1)}" step="0.1" value="${T.b.toFixed(1)}" aria-label="Fim">
    </div>
    <div class="ve-trow"><span class="ve-tk"><small>Começo</small><b id="veTAl">${fmtS(T.a)}</b></span><button class="btn sm" data-a="edTN" data-k="a" data-n="-1">−1 s</button><button class="btn sm" data-a="edTN" data-k="a" data-n="1">+1 s</button>
      <span class="grow"></span><button class="btn sm" data-a="edTN" data-k="b" data-n="-1">−1 s</button><button class="btn sm" data-a="edTN" data-k="b" data-n="1">+1 s</button><span class="ve-tk r"><small>Fim</small><b id="veTBl">${fmtS(T.b)}</b></span></div>
    ${ctx.short ? `<p class="ve-hint">O vídeo completo desta gravação já foi apagado: dá só para diminuir.</p>` : ""}
    <div class="ve-trow"><button class="btn sm" data-a="edTPlay" id="veTPlay">${ic("play")} Ver</button><span class="grow"></span><button class="btn sm ghost" data-a="edTrimCancel">Cancelar</button><button class="btn sm pri" data-a="edTrimOk">${ic("check")} Aplicar</button></div>`;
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
/* toca de onde parou (ou do começo, se estiver fora do trecho) e pausa se já estiver tocando */
function edTrimToggle(fromStart) {
  const T = A.ui.edTrim; const v = $("#veV"); if (!T || !v) return;
  if (!v.paused && !v.ended) { v.pause(); return; }
  const x = v.currentTime - T.ctx.base;
  if (fromStart || x < T.a - 0.05 || x >= T.b - 0.15) try { v.currentTime = T.ctx.base + T.a; } catch {}
  v.play().catch(() => {});
}
ACT.edTPlay = () => edTrimToggle(true);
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
    await VDB.put({ id: "ed:" + id, kind: "ed", blob: r.blob }); await VDB.del("th:e:" + id).catch(() => {}); if (typeof EDTHUMB !== "undefined" && EDTHUMB.mem[id]) { URL.revokeObjectURL(EDTHUMB.mem[id]); delete EDTHUMB.mem[id]; }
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
  if (A.ui.edTrim && k !== " " && k !== "escape") return; // aparando: só tocar/pausar e Esc (sair) valem
  if (k === " ") { ev.preventDefault(); ACT.edPlay(); }
  else if (k === "s" && !ev.ctrlKey) ACT.edSplit();
  else if ((k === "delete" || k === "backspace") && edSelIt()) ACT.edRemove();
  else if (k === "z" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); ev.shiftKey ? ACT.edRedo() : ACT.edUndo(); }
  else if (k === "y" && ev.ctrlKey) ACT.edRedo();
  else if (k === "arrowleft") { EP.pause(); EP.seek(EP.t - 1); }
  else if (k === "arrowright") { EP.pause(); EP.seek(EP.t + 1); }
  else if (k === "escape") ACT.edDesel();
});
