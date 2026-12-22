/* ===================== LISTA COM MINIATURAS, TELA DO VÍDEO E EDITOR ===================== */

/* o vídeo continua de onde estava quando a tela é redesenhada */
function vKeep(sel) { const v = $(sel); if (v && v.currentSrc) A.ui.vKeep = { sel, src: v.currentSrc, t: v.currentTime, p: !v.paused && !v.ended }; }
function vRestore(v, sel) {
  const k = A.ui.vKeep; if (!k || !v || k.sel !== sel) return false; A.ui.vKeep = null;
  if (v.src !== k.src) return false;
  const go = () => { try { v.currentTime = k.t; } catch {} if (k.p) v.play().catch(() => {}); };
  if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true });
  return true;
}
const fmtS = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(".", ",") + " s";
const pctOf = (t, dur) => Math.max(0, Math.min(100, (t / Math.max(1, dur)) * 100));

/* ---------- miniaturas (um quadro do começo do vídeo, guardado no app) ---------- */
const THUMB = {
  mem: {}, busy: false,
  async make(sid) {
    const cached = await VDB.get("th:" + sid).catch(() => null); if (cached?.blob) return URL.createObjectURL(cached.blob);
    const s = sessOf(sid); if (!s || s.trimmed) return null;
    const b = await sessBlob(sid, 0, Math.min((s.ts?.length || 1) - 1, 3)); if (!b) return null;
    const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(b);
    await new Promise((r) => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 4000); });
    try { v.currentTime = Math.min(0.6, (v.duration || 1) / 2); await new Promise((r) => { v.onseeked = r; setTimeout(r, 2000); }); } catch {}
    if (!v.videoWidth) { URL.revokeObjectURL(v.src); return null; }
    const c = document.createElement("canvas"); c.width = 192; c.height = Math.round((192 * v.videoHeight) / v.videoWidth) || 108;
    c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); URL.revokeObjectURL(v.src);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.7)); if (!blob) return null;
    await VDB.put({ id: "th:" + sid, kind: "th", blob }).catch(() => {});
    return URL.createObjectURL(blob);
  },
  async fill() {
    if (THUMB.busy) return; THUMB.busy = true;
    try {
      for (const el of document.querySelectorAll(".vthumb[data-sid]:not([data-done])")) {
        const sid = el.dataset.sid; el.dataset.done = 1;
        let u = THUMB.mem[sid]; if (!u) { u = await THUMB.make(sid).catch(() => null); if (u) THUMB.mem[sid] = u; }
        if (u) document.querySelectorAll(`.vthumb[data-sid="${sid}"]`).forEach((x) => (x.style.backgroundImage = `url("${u}")`));
      }
    } finally { THUMB.busy = false; }
  },
};

/* ---------- lista de gravações ---------- */
const sessDur = (s) => Math.max(0, ((s.t1 || s.ts?.at(-1) || s.t0) - s.t0) / 1000);
const qName = (s) => (s.h ? (Math.max(s.w, s.h) >= 3800 ? "4K" : Math.min(s.w, s.h) >= 1000 ? "Full HD" : "HD") : "");
function vidCards(list) {
  const cuts = visCuts();
  return list.filter((s) => !s.trimmed).sort((a, b) => b.t0 - a.t0).map((s) => {
    const mine = cuts.filter((c) => c.sid === s.id); const nr = (s.rallies || []).length;
    const key = [s.name || "", ...mine.map((c) => c.name || "")].join(" ").toLowerCase();
    const sel = SEL.on(), on = sel && SEL.has("s", s.id); const q = qName(s);
    return `<button class="vcard ${on ? "picked" : ""}" data-a="${sel ? "selSess" : "openVid"}" data-i="${s.id}" data-key="${esc(key)}" data-lp="s">
      <span class="vthumb" data-sid="${s.id}">${ic("play", "vpi")}<span class="du">${mmss(sessDur(s) * 1000)}</span>${sel ? `<span class="ckb ${on ? "on" : ""}">${on ? "✓" : ""}</span>` : ""}</span>
      <span class="vci"><b>${s.name ? esc(s.name) : sessDay(s.t0)}</b><span class="small mute">${s.from ? "de " + esc(s.from) + " · " : ""}${s.name ? sessDay(s.t0) + " · " : ""}${q}${s.fps ? " " + s.fps : ""}${q || s.fps ? " · " : ""}${fmtMB(s.bytes)}</span>
        <span class="vbd">${nr ? `<i>${nr} ${nr === 1 ? "rali" : "ralis"}</i>` : ""}${mine.length ? `<i>${mine.length} ${mine.length === 1 ? "trecho" : "trechos"}</i>` : ""}${!nr && !mine.length ? `<i>sem trechos</i>` : ""}${s.sent ? `<i class="ok">enviado</i>` : s.dl ? `<i class="ok">baixado</i>` : ""}</span></span>
      ${sel ? "" : `<span class="vchev">${ic("back")}</span>`}</button>`;
  }).join("");
}
function camCards() {
  const cuts = visCuts();
  const recs = CAMX.list().filter((r) => cuts.some((c) => c.ext === r.id) || r.k).sort((a, b) => (b.start || b.at) - (a.start || a.at));
  return recs.map((r) => { const n = cuts.filter((c) => c.ext === r.id).length; const g = CAMX.game(r);
    return `<button class="vcard" data-a="camGo" data-i="${esc(r.id)}"><span class="vthumb cam">${ic("video", "vpi")}<span class="du">${mmss(r.dur * 1000)}</span></span>
      <span class="vci"><b>Câmera · ${esc(r.name.replace(/\.mp4$/i, ""))}</b><span class="small mute">${r.start ? sessDay(r.start) + " · " : ""}fica na galeria</span>
      <span class="vbd">${g ? `<i>${g.pts.length} ralis</i>` : ""}${n ? `<i>${n} ${n === 1 ? "trecho" : "trechos"}</i>` : `<i>sem trechos</i>`}</span></span><span class="vchev">${ic("back")}</span></button>`; }).join("");
}
ACT.openVid = (d) => { if (A.ui.vid !== d.i) { A.ui.vsub = null; A.ui.mk = null; A.ui.rsel = null; } A.ui.vid = d.i; if (SEL.on()) { const st = SEL.st(); st.on = false; st.s = {}; st.c = {}; } go("video"); };
ACT.camGo = (d) => { A.ui.camId = d.i; A.ui.mk = null; A.ui.csel = null; if (CAMX.file && CAMX.get(d.i)?.size !== CAMX.file.size) { CAMX.file = null; } go("camera"); };

/* ---------- peças comuns da tela do vídeo ---------- */
function vTimeline(dur, pts, segs) {
  return `<div class="vtl" id="vTl" data-dur="${dur}">${segs.map((x) => `<span class="vseg" style="left:${pctOf(x.a, dur)}%;width:${Math.max(0.8, pctOf(x.b, dur) - pctOf(x.a, dur))}%"></span>`).join("")}
    ${pts.map((p) => `<span class="vpt ${p.side}" style="left:${pctOf(p.pos, dur)}%"></span>`).join("")}
    ${A.ui.mk?.a != null ? `<span class="vmk" style="left:${pctOf(A.ui.mk.a, dur)}%;width:${A.ui.mk.b != null ? pctOf(A.ui.mk.b, dur) - pctOf(A.ui.mk.a, dur) : 0.6}%"></span>` : ""}<span class="vph" id="vPh"></span></div>
    <p class="small mute vleg">Toque na linha para pular.${pts.length ? ` <i class="lg us"></i>nosso <i class="lg them"></i>deles` : ""}${segs.length ? ` <i class="lg tr"></i>trechos` : ""}</p>`;
}
function vMarkUI(dur) {
  const mk = A.ui.mk;
  if (!mk) return `<div class="vmkrow"><button class="btn" data-a="vMkStart">${ic("flag")} Marcar início</button><button class="btn" disabled>Marcar fim</button></div>`;
  if (mk.b == null) return `<div class="vmkrow"><button class="btn ghost" data-a="vMkCancel">${ic("x")} Cancelar</button><button class="btn go" data-a="vMkEnd">${ic("flag")} Marcar fim</button></div><p class="small vnote">Início em ${mmss(mk.a * 1000)}. Quando o lance acabar, toque em <b>Marcar fim</b>.</p>`;
  const lo = Math.max(0, mk.a - 30), hi = Math.min(dur, mk.b + 30);
  return `<div class="card stack vmkp"><div class="row" style="align-items:center"><b class="grow">Novo trecho · <span id="mkLen">${Math.round(mk.b - mk.a)} s</span></b><button class="btn sm" data-a="vMkPrev">${ic("play")} Ver</button></div>
    <label class="field"><span>Começa em <b id="mkAl">${mmss(mk.a * 1000)}</b></span><input id="mkA" type="range" min="${lo}" max="${hi}" step="0.5" value="${mk.a}"></label>
    <div class="row rgn"><button class="btn sm" data-a="vMkN" data-k="a" data-n="-1">−1 s</button><button class="btn sm" data-a="vMkN" data-k="a" data-n="1">+1 s</button><span class="small mute grow" style="text-align:right">o começo</span></div>
    <label class="field"><span>Termina em <b id="mkBl">${mmss(mk.b * 1000)}</b></span><input id="mkB" type="range" min="${lo}" max="${hi}" step="0.5" value="${mk.b}"></label>
    <div class="row rgn"><button class="btn sm" data-a="vMkN" data-k="b" data-n="-1">−1 s</button><button class="btn sm" data-a="vMkN" data-k="b" data-n="1">+1 s</button><span class="small mute grow" style="text-align:right">o fim</span></div>
    <div class="field"><span>De quem é a jogada?</span><div class="whorow">${rosterAll().map((p) => `<button class="whob ${mk.who === p.name ? "on" : ""}" data-a="vMkWho" data-v="${esc(p.name)}">${jersey(p, mk.who === p.name)}<span>${esc(p.name)}</span></button>`).join("")}<button class="whob" data-a="vMkWhoNew"><span class="jer">${ic("plus")}</span><span>Novo</span></button></div></div>
    <div class="row"><button class="btn ghost" data-a="vMkCancel">Cancelar</button><button class="btn pri grow" data-a="vMkSave">${ic("cut")} Guardar trecho</button></div></div>`;
}
const vPlayer = () => $("#vV") || $("#camV");
ACT.vMkStart = () => { const v = vPlayer(); if (!v) return; A.ui.mk = { a: Math.round(v.currentTime * 2) / 2 }; rerender(); };
ACT.vMkEnd = () => { const v = vPlayer(); const mk = A.ui.mk; if (!v || !mk) return; let b = Math.round(v.currentTime * 2) / 2; if (b < mk.a + 1) b = mk.a + 10; if (v.duration > 0) b = Math.min(b, v.duration); if (b < mk.a + 1) { toast("Volte um pouco o vídeo e marque o início de novo", "bad", 3000); return; } mk.b = b; v.pause(); rerender(); };
ACT.vMkCancel = () => { A.ui.mk = null; rerender(); };
ACT.vMkWho = (d) => { const mk = A.ui.mk; if (!mk) return; mk.who = mk.who === d.v ? null : d.v; rerender(); };
ACT.vMkWhoNew = async () => { const v = await askText("Nome do jogador", "", "Ex.: Matheus"); const n = (v || "").trim().slice(0, 24); if (n) { S.set("va_vplayers", [...new Set([...S.get("va_vplayers", []), n])]); if (A.ui.mk) A.ui.mk.who = n; } rerender(); };
function vMkSync(who) {
  const mk = A.ui.mk; const a = $("#mkA"), b = $("#mkB"); if (!mk || !a || !b) return;
  let x = +a.value, y = +b.value; if (x > y - 1) { if (who === "a") x = Math.max(+a.min, y - 1); else y = Math.min(+b.max, x + 1); a.value = x; b.value = y; }
  mk.a = x; mk.b = y; $("#mkAl").textContent = mmss(x * 1000); $("#mkBl").textContent = mmss(y * 1000); $("#mkLen").textContent = Math.round(y - x) + " s";
  const v = vPlayer(); if (v) { v.pause(); v.currentTime = who === "b" ? y : x; }
  const m = $(".vmk"), tl = $("#vTl"); if (m && tl) { const dur = +tl.dataset.dur; m.style.left = pctOf(x, dur) + "%"; m.style.width = pctOf(y, dur) - pctOf(x, dur) + "%"; }
}
ACT.vMkN = (d) => { const el = $(d.k === "a" ? "#mkA" : "#mkB"); if (!el) return; el.value = Math.max(+el.min, Math.min(+el.max, +el.value + +d.n)); vMkSync(d.k); };
ACT.vMkPrev = () => { const v = vPlayer(); const mk = A.ui.mk; if (!v || !mk) return; v.currentTime = mk.a; v.play().catch(() => {}); const end = mk.b; const h = () => { if (v.currentTime >= end) { v.pause(); v.removeEventListener("timeupdate", h); } }; v.addEventListener("timeupdate", h); };
ACT.vMkSave = async () => {
  const mk = A.ui.mk; if (!mk || mk.b == null) return; const extra = mk.who ? { who: mk.who } : {};
  let c = null;
  if (A.route === "video") { const s = sessOf(A.ui.vid); if (!s) return; const k = chunkRange(s, s.t0 + mk.a * 1000, s.t0 + mk.b * 1000); c = { id: "cut:" + s.owner + ":" + Date.now(), matchId: s.owner, sid: s.id, from: k.from, to: k.to, sec: Math.max(1, Math.round((k.t1 - k.t0) / 1000)), t0: k.t0, t1: k.t1, at: k.t1, ...extra }; S.set("va_cuts", [...S.get("va_cuts", []), c]); toast(`Trecho de ${c.sec} s guardado`, "good"); }
  else c = await camSave(mk.a, mk.b, extra);
  if (c) { A.ui.mk = null; A.ui.vsub = "tr"; rerender(); }
};
/* liga o player à linha do tempo: cursor andando e toque para pular */
function vBind(v, dur) {
  const tl = $("#vTl"), ph = $("#vPh"); if (!v || !tl) return;
  const upd = () => { if (ph) ph.style.left = pctOf(v.currentTime || 0, dur) + "%"; };
  v.addEventListener("timeupdate", upd); upd();
  tl.onclick = (e) => { const r = tl.getBoundingClientRect(); const t = ((e.clientX - r.left) / r.width) * dur; v.currentTime = Math.max(0, Math.min(dur, t)); upd(); };
  const a = $("#mkA"), b = $("#mkB"); if (a) a.oninput = () => vMkSync("a"); if (b) b.oninput = () => vMkSync("b");
}
ACT.vJump = (d) => { const v = vPlayer(); if (!v) return; v.currentTime = Math.max(0, +d.t); v.play().catch(() => {}); v.scrollIntoView({ behavior: "smooth", block: "center" }); };
function rallyGroupsHTML(pts, o) {
  if (!pts.length) return `<p class="small mute">Os ralis aparecem aqui quando alguém marca os pontos no Placar telão enquanto grava.</p>`;
  const groups = []; for (const p of pts) { const k = p.gn + ":" + p.set; let g = groups.find((x) => x.k === k); if (!g) groups.push((g = { k, gn: p.gn, set: p.set, items: [] })); g.items.push(p); }
  const multi = new Set(pts.map((p) => p.gn)).size > 1; const sel = o.sel; const nc = SEL.ids("c").length;
  return `${sel ? `<div class="row rselrow"><button class="btn sm" data-a="${o.allA}" data-v="all" ${o.attr}>Todos</button><button class="btn sm" data-a="${o.allA}" data-v="us" ${o.attr}>Só pontos nossos</button><button class="btn sm ghost" data-a="${o.allA}" data-v="none" ${o.attr}>Limpar</button></div>
      <div class="rselbar"><span class="grow">${sel.length || nc ? `<b>${sel.length}</b> ${sel.length === 1 ? "rali" : "ralis"}${nc ? ` + <b>${nc}</b> ${nc === 1 ? "trecho" : "trechos"}` : ""} ${sel.length + nc === 1 ? "marcado" : "marcados"}` : `<span class="small mute">Marque as caixinhas dos ralis que quer no vídeo</span>`}</span><button class="btn sm pri" data-a="${sel.length ? o.makeA : "selEdit"}" ${o.attr} ${sel.length || nc ? "" : "disabled"}>${ic("film")} Montar vídeo</button></div>` : ""}
    ${groups.map((g) => `<div class="vgrp"><div class="row" style="align-items:center"><b class="grow">${multi ? `Jogo ${g.gn + 1} · ` : ""}Set ${g.set + 1} <span class="small mute">· ${g.items.length} ${g.items.length === 1 ? "rali" : "ralis"}</span></b><button class="btn sm ghost" data-a="vJump" data-t="${g.items[0].start}" aria-label="Ir para o começo">${ic("play")}</button></div>
      <div class="rgrid">${g.items.map((p) => { const on = sel?.includes(p.i); return `<div class="rchipw"><button class="rchip ${p.side} ${on ? "on" : ""}" data-a="${o.tapA}" data-n="${p.i}" ${o.attr}><b>${p.us}×${p.them}</b><span>${p.side === "us" ? "nosso" : "deles"}${p.saved ? " · ✓" : ""}</span></button>${sel ? `<button class="ckb rck ${on ? "on" : ""}" data-a="${o.togA}" data-n="${p.i}" ${o.attr} aria-label="${on ? "Desmarcar" : "Marcar"} rali">${on ? "✓" : ""}</button>` : ""}</div>`; }).join("")}</div></div>`).join("")}`;
}
function trechosHTML(cuts) {
  const st = SEL.st(); if (cuts.length && !st.on) st.on = true; // caixinhas sempre à vista nesta aba
  const n = SEL.ids("c").length;
  return `${cuts.length ? `<div class="row rselrow"><span class="small mute grow">Toque no trecho para ver. Marque a caixinha para montar ou enviar.</span><button class="btn sm" data-a="selAllCuts">Todos</button>${n ? `<button class="btn sm ghost" data-a="vselClear">Limpar</button>` : ""}</div>` : ""}
    ${cuts.length ? `<div class="cutgrid">${cuts.map((c) => cutChip(c, true)).join("")}</div>` : `<p class="small mute">Nenhum trecho ainda. Use <b>Marcar início / Marcar fim</b> enquanto assiste, ou guarde um rali.</p>`}`;
}

/* ---------- tela de um vídeo (gravação do app ou recebido) ---------- */
VIEWS.video = {
  html() {
    vKeep("#vV");
    const s = sessOf(A.ui.vid);
    if (!s || s.trimmed) { setTimeout(() => { A.ui.vtab = "grav"; go("videos"); }, 0); return `<main class="page"></main>`; }
    const dur = sessDur(s); const cuts = visCuts().filter((c) => c.sid === s.id).sort((a, b) => a.t0 - b.t0);
    const saved = new Set(cuts.map((c) => c.rallyOf).filter(Boolean));
    const pts = (s.rallies || []).map((r, i) => ({ i, pos: (r.t - s.t0) / 1000, start: Math.max(0, (rallyWin(s, i)[0] - s.t0) / 1000), side: r.side, us: r.us, them: r.them, set: r.set, gn: r.gn || 0, saved: saved.has(s.id + ":" + i) }));
    const segs = cuts.map((c) => ({ a: (c.t0 - s.t0) / 1000, b: (c.t1 - s.t0) / 1000 }));
    const sub = A.ui.vsub || (pts.length ? "ra" : "tr");
    if (A.ui.rsel?.sid !== s.id) A.ui.rsel = { sid: s.id, set: [] };
    const sel = A.ui.rsel.set;
    return `<main class="page vpage">
      <div class="top"><button class="back" data-a="vBack" aria-label="Voltar">${ic("back")}</button><button class="vtitle" data-a="renSess" data-i="${s.id}"><b>${s.name ? esc(s.name) : sessDay(s.t0)} ${ic("edit", "tin")}</b><span class="small mute">${s.from ? "de " + esc(s.from) + " · " : ""}${s.name ? sessDay(s.t0) + " · " : ""}${mmss(dur * 1000)}</span></button><button class="back" data-a="vMenu" aria-label="Mais opções">${ic("menu")}</button></div>
      <div class="stack" style="gap:10px">
        <div class="vstage"><video id="vV" playsinline controls preload="metadata"></video>${A.ui.mk?.a != null && A.ui.mk.b == null ? `<span class="vrec">● Marcando · início ${mmss(A.ui.mk.a * 1000)}</span>` : ""}</div>
        ${vTimeline(dur, pts, segs)}
        ${vMarkUI(dur)}
        <div class="row"><button class="btn pri grow" data-a="vEditWhole" data-i="${s.id}">${ic("cut")} Editar o vídeo</button><button class="btn" data-a="sendSess" data-i="${s.id}">${ic("share")} Enviar</button></div>
        <div class="vsubs"><button class="${sub === "ra" ? "on" : ""}" data-a="vSub" data-v="ra">Ralis · ${pts.length}</button><button class="${sub === "tr" ? "on" : ""}" data-a="vSub" data-v="tr">Trechos · ${cuts.length}</button></div>
        <div class="stack" style="gap:10px">${sub === "ra" ? rallyGroupsHTML(pts, { sel, attr: `data-i="${s.id}"`, allA: "rselAll", makeA: "rselMake", togA: "rselTog", tapA: "playRally" }) : trechosHTML(cuts)}</div>
        ${sub === "ra" && pts.length ? `<div class="stack" style="gap:6px"><span class="small mute">Tamanho padrão do rali: começa quantos segundos antes do ponto?</span><div class="seg vqseg">${[15, 25, 35].map((v) => `<button class="${rallyPre() === v ? "on" : ""}" data-a="rallyPre" data-v="${v}">${v} s</button>`).join("")}</div></div>` : ""}
      </div>${SEL.bar()}</main>`;
  },
  async after() {
    const s = sessOf(A.ui.vid); const v = $("#vV"); if (!s || !v) return;
    selLongPress();
    if (A.ui.vUrlFor !== s.id || !A.ui.vUrl) { const b = await sessBlob(s.id); if (!b || !$("#vV")) return; if (A.ui.vUrl) URL.revokeObjectURL(A.ui.vUrl); A.ui.vUrl = URL.createObjectURL(b); A.ui.vUrlFor = s.id; }
    const v2 = $("#vV"); if (!v2) return; v2.src = A.ui.vUrl;
    if (!vRestore(v2, "#vV") && A.ui.vSeek != null) { const t = A.ui.vSeek; A.ui.vSeek = null; v2.addEventListener("loadedmetadata", () => { v2.currentTime = t; }, { once: true }); }
    vBind(v2, sessDur(s));
  },
};
ACT.vBack = () => { A.ui.mk = null; A.ui.rsel = null; if (SEL.on()) { const st = SEL.st(); st.on = false; st.s = {}; st.c = {}; } A.ui.vtab = "grav"; go("videos"); };
ACT.vSub = (d) => { A.ui.vsub = d.v; rerender(); }; // trocar de aba não desmarca nada: ralis e trechos podem ficar marcados juntos
ACT.vMenu = () => {
  const s = sessOf(A.ui.vid); if (!s) return; const has = visCuts().some((c) => c.sid === s.id);
  sheet(`<h3>${s.name ? esc(s.name) : sessDay(s.t0)}</h3><div class="vmenu">
    <button data-a="vMenuGo" data-v="ren">${ic("edit")} Renomear</button>
    <button data-a="vMenuGo" data-v="send">${ic("cloud")} Salvar no Drive ou enviar para um amigo</button>
    <button data-a="vMenuGo" data-v="dl">${ic("down")} Baixar no celular</button>
    ${has ? `<button data-a="vMenuGo" data-v="seq">${ic("play")} Assistir os trechos em sequência</button><button data-a="vMenuGo" data-v="mont">${ic("film")} Montar com todos os trechos</button>` : ""}
    <button class="no" data-a="vMenuGo" data-v="del">${ic("trash")} Apagar vídeo completo${has ? " (os trechos ficam)" : ""}</button></div>`);
};
ACT.vMenuGo = async (d) => {
  const id = A.ui.vid; closeSheet();
  if (d.v === "ren") ACT.renSess({ i: id });
  if (d.v === "send") ACT.sendSess({ i: id });
  if (d.v === "dl") ACT.dlSess({ i: id });
  if (d.v === "mont") ACT.sessEdit({ i: id });
  if (d.v === "seq") { const list = visCuts().filter((c) => c.sid === id).sort((a, b) => a.t0 - b.t0); const s = sessOf(id); const v = $("#vV"); if (!v || !list.length) return; let k = 0; const next = () => { if (k >= list.length) { v.removeEventListener("timeupdate", h); return; } const c = list[k++]; v.currentTime = (c.t0 - s.t0) / 1000; v.play().catch(() => {}); A.ui.seqEnd = (c.t1 - s.t0) / 1000; }; const h = () => { if (v.currentTime >= A.ui.seqEnd) next(); }; if (v._seqH) v.removeEventListener("timeupdate", v._seqH); v._seqH = h; v.addEventListener("timeupdate", h); next(); }
  if (d.v === "del") { if (!(await ask("Apagar o vídeo completo do app?", "Faça isso depois de baixar ou enviar. Os trechos continuam salvos.", "Apagar", true))) return; await trimSession(id); toast("Vídeo completo apagado. Os trechos continuam."); ACT.vBack(); }
};
/* Editar o vídeo inteiro: o editor abre com o vídeo todo como uma parte só */
ACT.vEditWhole = (d) => {
  const s = sessOf(d.i); if (!s?.ts?.length) return;
  const draftId = "e" + Date.now();
  const c = { id: "cut:tmp:" + Date.now(), matchId: s.owner, sid: s.id, from: 0, to: s.ts.length - 1, sec: Math.max(1, Math.round(sessDur(s))), t0: s.t0, t1: s.ts.at(-1), at: s.t0, tmp: true, ed: draftId, name: "Vídeo inteiro" };
  const go2 = () => { edCleanTmp(S.get("va_ed_draft", null)); edReset(); S.set("va_cuts", [...S.get("va_cuts", []), c]); A.ui.ed = { id: draftId, name: s.name ? `${s.name} (editado)` : "Vídeo editado", items: [{ c: c.id, sp: 1 }], sel: 0, mute: false, whole: s.id }; ED.save(); A.ui.edAll = false; go("editor"); };
  const cur = S.get("va_ed_draft", null);
  if (cur?.items?.length) ask("Começar uma edição nova?", `A montagem “${cur.name || "sem nome"}” ainda não virou vídeo e será trocada por esta.`, "Começar nova").then((ok) => ok && go2()); else go2();
};

/* ---------- tela do vídeo da câmera de ação (mesmo jeito) ---------- */
VIEWS.camera = {
  html() {
    vKeep("#camV");
    const rec = CAMX.get(A.ui.camId);
    const back = `<div class="top"><button class="back" data-a="camBack" aria-label="Voltar">${ic("back")}</button><div class="vtitle"><b>${rec ? "Câmera · " + esc(rec.name.replace(/\.mp4$/i, "")) : "Vídeo da câmera"}</b>${rec ? `<span class="small mute">${rec.start ? sessDay(rec.start) + " · " : ""}${mmss(rec.dur * 1000)} · ${rec.h >= 2000 ? "4K" : rec.h >= 1400 ? "2.7K" : rec.h >= 1000 ? "1080p" : rec.h + "p"} · ${rec.fps} qps · ${rec.codec}</span>` : ""}</div><button class="back" data-a="camOpen" aria-label="Abrir outro vídeo">${ic("video")}</button></div>`;
    if (!rec) return `<main class="page">${back}<div class="empty">Escolha o vídeo da câmera na galeria.<br><br><button class="btn pri" data-a="camOpen">${ic("video")} Abrir vídeo da câmera</button></div></main>`;
    const hasFile = CAMX.file && CAMX.file.size === rec.size && CAMX.X;
    const g = CAMX.game(rec); const dur = rec.dur;
    const cuts = visCuts().filter((c) => c.ext === rec.id).sort((a, b) => a.vpos - b.vpos);
    const saved = new Set(cuts.map((c) => c.rally));
    const pts = g && rec.conf ? g.pts.map((p, i) => ({ i, pos: CAMX.pos(rec, p.t), start: camWin(rec, g, i)[0], side: p.side, us: p.us, them: p.them, set: p.set, gn: 0, saved: saved.has(i) })).filter((p, i) => { const w = camWin(rec, g, i); return w[1] > w[0]; }) : [];
    const segs = cuts.map((c) => ({ a: c.vpos, b: c.vpos + c.sec }));
    const sub = A.ui.vsub || (pts.length ? "ra" : "tr");
    if (A.ui.csel?.id !== rec.id) A.ui.csel = { id: rec.id, set: [] };
    const csel = A.ui.csel.set;
    let sync = "";
    const games = QLOG.all().filter((x) => x.pts.length).slice(-8).reverse();
    if (hasFile && !g) sync = `<div class="card stack"><b>Separar em ralis</b><p class="small mute" style="margin:0">${games.length ? "Não achei um placar do telão no mesmo horário deste vídeo. Se algum destes for o jogo, escolha:" : "Para separar os ralis sozinho, alguém marca os pontos no Placar telão enquanto a câmera grava."}</p>
        ${games.map((x) => `<button class="sugrow" data-a="camPickGame" data-k="${esc(x.k)}"><div class="grow"><b>${esc(x.a || "Nós")} × ${esc(x.b || "Eles")}</b><span class="small mute">${new Date(x.pts[0].t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} · ${x.pts.length} pontos</span></div><span class="btn sm">Usar</span></button>`).join("")}</div>`;
    else if (hasFile && !rec.conf) sync = `<div class="card stack camsync"><b>Conferir o horário (só uma vez)</b><p class="small mute" style="margin:0">Placar encontrado: <b>${esc(g.a || "Nós")} × ${esc(g.b || "Eles")}</b>, ${g.pts.length} pontos. O vídeo está parado onde o app acha que o <b>1º ponto</b> (${g.pts[0].us}×${g.pts[0].them}) acabou. Ajuste até a bola cair e confirme.</p>
        <div class="row camnudge">${[-5, -1, 1, 5].map((n) => `<button class="btn sm" data-a="camNudge" data-n="${n}">${n > 0 ? "+" : "−"}${Math.abs(n)} s</button>`).join("")}<button class="btn sm" data-a="camSyncPlay">${ic("play")} Ver de novo</button></div>
        <div class="row"><button class="btn pri grow" data-a="camSyncOk">${ic("check")} O ponto acabou aqui</button><button class="btn ghost" data-a="camUnlink">Não é este jogo</button></div></div>`;
    return `<main class="page vpage">${back}
      <div class="stack" style="gap:10px">
        ${hasFile ? `<div class="vstage"><video id="camV" playsinline controls preload="metadata"></video>${A.ui.mk?.a != null && A.ui.mk.b == null ? `<span class="vrec">● Marcando · início ${mmss(A.ui.mk.a * 1000)}</span>` : ""}</div>
          <p id="camErr" class="small" style="display:none;color:var(--them);margin:0">Este celular não conseguiu mostrar o vídeo${rec.codec === "H.265" ? " (formato H.265)" : ""}. Você ainda pode guardar os ralis, só sem ver a imagem aqui.</p>
          ${vTimeline(dur, pts, segs)}${sync}${rec.conf || !g ? vMarkUI(dur) : ""}`
        : `<div class="card stack"><b>O vídeo inteiro fica na galeria</b><p class="small mute" style="margin:0">Para ver o jogo, os ralis e marcar trechos novos, abra o arquivo de novo. Os trechos já guardados estão aqui embaixo.</p><button class="btn pri" data-a="camReopen" data-i="${esc(rec.id)}">${ic("video")} Abrir ${esc(rec.name)}</button></div>`}
        ${hasFile && g && rec.conf ? `<div class="row"><span class="small mute grow">Placar: ${esc(g.a || "Nós")} × ${esc(g.b || "Eles")}</span><button class="btn sm ghost" data-a="camResync">Reajustar horário</button></div>` : ""}
        <div class="vsubs"><button class="${sub === "ra" ? "on" : ""}" data-a="vSub" data-v="ra">Ralis · ${pts.length}</button><button class="${sub === "tr" ? "on" : ""}" data-a="vSub" data-v="tr">Trechos · ${cuts.length}</button></div>
        <div class="stack" style="gap:10px">${sub === "ra" ? (hasFile ? rallyGroupsHTML(pts, { sel: csel, attr: "", allA: "cselAll", makeA: "cselMake", togA: "cselTog", tapA: "camRally" }) : `<p class="small mute">Abra o vídeo para ver os ralis.</p>`) : trechosHTML(cuts)}</div>
        ${sub === "ra" && pts.length ? `<div class="stack" style="gap:6px"><span class="small mute">Tamanho padrão do rali: começa quantos segundos antes do ponto?</span><div class="seg vqseg">${[15, 25, 35].map((v) => `<button class="${camRallyPre() === v ? "on" : ""}" data-a="rallyPre" data-v="${v}">${v} s</button>`).join("")}</div></div>` : ""}
      </div>${SEL.bar()}</main>`;
  },
  after() {
    selLongPress();
    const v = $("#camV"); const rec = CAMX.get(A.ui.camId); if (!v || !rec || !CAMX.url) return;
    v.src = CAMX.url;
    v.onerror = () => { const e = $("#camErr"); if (e) e.style.display = ""; };
    v.addEventListener("loadedmetadata", () => { if (!v.videoWidth) { const e = $("#camErr"); if (e) e.style.display = ""; } }, { once: true });
    if (!vRestore(v, "#camV")) {
      const g = CAMX.game(rec); if (g && !rec.conf && A.ui.camSeek == null) A.ui.camSeek = CAMX.pos(rec, g.pts[0].t);
      if (A.ui.camSeek != null) { const t = A.ui.camSeek; A.ui.camSeek = null; const go2 = () => { v.currentTime = Math.max(0, t); }; if (v.readyState >= 1) go2(); else v.addEventListener("loadedmetadata", go2, { once: true }); }
    }
    vBind(v, rec.dur);
  },
};
