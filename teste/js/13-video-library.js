/* ------------------------------ VÍDEOS ------------------------------ */
/* ---------- gravação contínua: vídeo completo, cortes e ralis saem dos mesmos pedaços ---------- */
const sessOf = (sid) => S.get("va_sess", []).find((x) => x.id === sid);
async function sessBlob(sid, from = 0, to = Infinity) {
  const s = sessOf(sid); const cs = (await VDB.list("ch:" + sid)).sort((a, b) => a.n - b.n);
  const parts = cs.filter((c) => c.n >= from && c.n <= to).map((c) => c.blob);
  if (from > 0 && cs[0]?.n === 0) parts.unshift(cs[0].blob); // cabeçalho do vídeo
  if (!parts.length || (from > 0 && cs[0]?.n !== 0)) return null;
  return new Blob(parts, { type: s?.mime || cs[0]?.blob.type || "video/mp4" });
}
const extOf = (t) => (String(t).includes("mp4") ? "mp4" : "webm");
const fmtMB = (b) => (b > 1e9 ? (b / 1e9).toFixed(1).replace(".", ",") + " GB" : Math.max(1, Math.round((b || 0) / 1e6)) + " MB");
async function downloadSession(sid) {
  const s = sessOf(sid); if (!s) return;
  if (s.trimmed) { toast("O vídeo completo desta gravação já foi apagado do app", "bad"); return; }
  const b = await sessBlob(sid); if (!b) { toast("Vídeo não encontrado", "bad"); return; }
  const m = getMatch(s.owner);
  const when = new Date(s.t0); const tag = `${when.toISOString().slice(0, 10)}-${String(when.getHours()).padStart(2, "0")}h${String(when.getMinutes()).padStart(2, "0")}`;
  await saveFile(`${slug(s.name || m?.title || "gravacao")}-completo-${tag}.${extOf(b.type)}`, b, b.type);
}
/* Libera espaço de uma gravação cujo vídeo completo foi apagado: mantém só os pedaços dos trechos que ainda existem.
   Sem nenhum trecho, apaga a gravação inteira. A lista do que falta limpar fica salva (va_sweep):
   se a página for fechada ou atualizada no meio, a limpeza continua quando o app abrir de novo. */
const SWEEP = { done: 0, total: 0, f: 0 };
let sweepRun = null;
function sweepSession(sid) {
  const s = sid && sessOf(sid); if (s && !s.trimmed) sid = null; // vídeo completo ainda guardado: nada a limpar
  if (sid) S.set("va_sweep", [...new Set([...S.get("va_sweep", []), sid])]);
  if (!sweepRun && S.get("va_sweep", []).length) sweepRun = sweepLoop().finally(() => { sweepRun = null; if (S.get("va_sweep", []).length) sweepSession(); });
  return sweepRun || Promise.resolve();
}
async function sweepLoop() {
  SWEEP.done = 0; SWEEP.f = 0; SWEEP.total = S.get("va_sweep", []).length;
  try {
    for (;;) {
      const q = S.get("va_sweep", []); if (!q.length) break;
      SWEEP.total = Math.max(SWEEP.total, SWEEP.done + q.length); SWEEP.f = 0; sweepUI();
      const sid = q[0];
      try { await sweepOne(sid); } catch {}
      S.set("va_sweep", S.get("va_sweep", []).filter((x) => x !== sid));
      SWEEP.done++; SWEEP.f = 0; sweepUI();
    }
  } finally { SWEEP.total = 0; sweepUI(); }
}
async function sweepOne(sid) {
  const s = sessOf(sid); if (s && !s.trimmed) return;
  const cuts = S.get("va_cuts", []).filter((x) => x.sid === sid);
  if (!cuts.length) { await VDB.delPrefix("ch:" + sid); await VDB.del("th:" + sid).catch(() => {}); S.set("va_sess", S.get("va_sess", []).filter((x) => x.id !== sid)); return; }
  const keep = new Set([0]);
  for (const c of cuts) for (let n = c.from; n <= c.to; n++) keep.add(n);
  const del = (await VDB.keys("ch:" + sid)).filter((k) => !keep.has(+String(k).slice(String(k).lastIndexOf(":") + 1)));
  for (let i = 0; i < del.length; i += 40) { await VDB.delMany(del.slice(i, i + 40)); SWEEP.f = Math.min(1, (i + 40) / del.length); sweepUI(); }
}
/* barra de progresso da limpeza: atualiza só a barra; no fim redesenha a tela */
function sweepUI() {
  const els = document.querySelectorAll(".sweepbar");
  if (!SWEEP.total) { if (els.length) { toast("Apagado", "good"); rerender(); } return; }
  const pct = Math.round(((SWEEP.done + SWEEP.f) / SWEEP.total) * 100);
  els.forEach((el) => { el.querySelector(".meter i").style.width = Math.max(4, pct) + "%"; el.querySelector(".swp").textContent = pct + "%"; });
}
async function trimSession(sid) {
  S.set("va_sess", S.get("va_sess", []).map((x) => (x.id === sid ? { ...x, trimmed: true } : x)));
  await sweepSession(sid);
}
/* intervalo de pedaços de um rali */
function rallyRange(m, st, r) {
  const prev = st.rallies[st.rallies.indexOf(r) - 1];
  const start = Math.max((prev?.t1 ?? m.createdAt) + 1500, r.t1 - 30000) - (A.settings.pre || 0) * 1000;
  const end = r.t1 + (A.settings.post || 3) * 1000;
  for (const s of S.get("va_sess", []).filter((x) => x.owner === m.id && !x.trimmed)) {
    if (!s.ts?.length || s.t0 > end || s.ts.at(-1) < start) continue;
    let from = s.ts.findIndex((t) => t > start); if (from < 0) continue;
    let to = s.ts.findIndex((t) => t >= end); if (to < 0) to = s.ts.length - 1;
    return { sid: s.id, from, to };
  }
  return null;
}
const cutWhen = (c, short) => { if (c.vpos != null) return short ? mmss(c.vpos * 1000) : `no minuto ${mmss(c.vpos * 1000)} do vídeo da câmera`; const s = c.sid && sessOf(c.sid); return s && c.at ? (short ? mmss(c.at - s.t0) : `no minuto ${mmss(c.at - s.t0)} do vídeo`) : new Date(c.t0).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); };
const mmss = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
/* split = caixinha separada: tocar no trecho abre, tocar na caixinha marca */
function cutChip(c, split) {
  const sel = SEL.on(), on = sel && SEL.has("c", c.id);
  if (split) return `<div class="cutw">${cutChip({ ...c }, false).replace(/data-a="selCut"/, 'data-a="openCut"').replace(/<span class="ckb[^"]*">[^<]*<\/span>/, "")}${sel ? `<button class="ckb cck ${on ? "on" : ""}" data-a="selCut" data-i="${esc(c.id)}" aria-label="${on ? "Desmarcar" : "Marcar"} trecho">${on ? "✓" : ""}</button>` : ""}</div>`;
  return `<button class="cutchip ${on ? "picked" : ""}" data-a="${sel ? "selCut" : "openCut"}" data-i="${esc(c.id)}" data-lp="c">${sel ? `<span class="ckb ${on ? "on" : ""}">${on ? "✓" : ""}</span>` : ""}<span class="cc-t">${ic("play")}${cutWhen(c, true)}</span><span class="cc-d">${c.sec} s${c.sent ? " · enviado" : c.dl ? " · baixado" : ""}</span>${c.name || c.who ? `<span class="cc-n">${esc(c.name || c.who)}${c.name && c.who ? ` · ${esc(c.who)}` : ""}</span>` : ""}</button>`;
}
function sessDay(t) { const d = new Date(t), n = new Date(); const same = d.toDateString() === n.toDateString(); const y = new Date(n - 864e5).toDateString() === d.toDateString(); return (same ? "Hoje" : y ? "Ontem" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })) + " · " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); }
function sessRows(list) {
  const cuts = S.get("va_cuts", []);
  return list.filter((s) => !s.trimmed).sort((a, b) => b.t0 - a.t0).map((s) => {
    const mine = cuts.filter((c) => c.sid === s.id).sort((a, b) => (a.at || a.t0) - (b.at || b.t0));
    const mins = Math.max(1, Math.round(((s.t1 || s.ts?.at(-1) || s.t0) - s.t0) / 60000));
    const q = s.h ? (Math.max(s.w, s.h) >= 3800 ? "4K" : Math.min(s.w, s.h) >= 1000 ? "Full HD" : "HD") : "";
    const key = [s.name || "", ...mine.map((c) => c.name || "")].join(" ").toLowerCase();
    const sel = SEL.on(), on = sel && SEL.has("s", s.id);
    return `<div class="sess ${on ? "picked" : ""}" data-key="${esc(key)}">
      <div class="sess-h" data-lp="s" data-i="${s.id}">${sel ? `<button class="ckb big ${on ? "on" : ""}" data-a="selSess" data-i="${s.id}" aria-label="Selecionar vídeo completo">${on ? "✓" : ""}</button>` : ""}<div class="grow"><b>${s.name ? esc(s.name) : sessDay(s.t0)}${s.sent ? ` <span class="dlbadge">enviado</span>` : s.dl ? ` <span class="dlbadge">baixado</span>` : ""}</b><span class="small mute">${s.from ? "de " + esc(s.from) + " · " : ""}${s.name ? sessDay(s.t0) + " · " : ""}${mins} min${q ? " · " + q : ""}${s.fps ? " · " + s.fps + " qps" : ""} · ${fmtMB(s.bytes)}</span></div>
        ${sel ? "" : `<button class="ibtn ghost" data-a="renSess" data-i="${s.id}" aria-label="Renomear vídeo">${ic("edit")}</button><button class="ibtn" data-a="sendSess" data-i="${s.id}" aria-label="Enviar vídeo completo">${ic("share")}</button><button class="ibtn" data-a="dlSess" data-i="${s.id}" aria-label="Baixar vídeo completo">${ic("down")}</button><button class="ibtn ghost" data-a="trimSess" data-i="${s.id}" aria-label="Apagar vídeo completo">${ic("trash")}</button>`}</div>
      ${sel ? (mine.length ? `<button class="btn sm" style="justify-self:start" data-a="selWhole" data-i="${s.id}">Marcar este vídeo e os trechos</button>` : "") : `<div class="row"><button class="btn sm grow" data-a="playSess" data-i="${s.id}">${ic("play")} Assistir completo</button>${mine.length ? `<button class="btn sm grow" data-a="sessEdit" data-i="${s.id}">${ic("film")} ${mine.length === 1 ? "Montar vídeo" : `Montar com os ${mine.length} trechos`}</button>` : ""}</div>`}
      ${mine.length ? `<div class="sess-c"><span class="small mute">${mine.length} ${mine.length === 1 ? "trecho" : "trechos"}</span><div class="cutgrid">${mine.map(cutChip).join("")}</div></div>` : `<p class="small mute" style="margin:0">Nenhum trecho marcado.</p>`}
      ${rallyBlock(s)}
    </div>`;
  }).join("");
}
/* trechos cujo vídeo completo já foi apagado continuam acessíveis */
function orphanCuts(filter) {
  const live = new Set(S.get("va_sess", []).filter((x) => !x.trimmed).map((x) => x.id));
  const list = visCuts().filter((c) => filter(c) && !(c.sid && live.has(c.sid))).sort((a, b) => b.t0 - a.t0);
  return list.length ? `<div class="card stack"><b>Trechos guardados</b><p class="small mute">O vídeo completo destes trechos já foi apagado do app.</p><div class="row" style="flex-wrap:wrap;gap:6px">${list.map((c) => (c.sid ? `<div class="cutgrid">${cutChip(c)}</div>` : `<span class="row" style="gap:6px"><button class="btn sm" data-a="playCut" data-i="${esc(c.id)}">${ic("play")} ${c.sec} s</button><button class="btn sm" data-a="dlCut" data-i="${esc(c.id)}" aria-label="Baixar">${ic("down")}</button><button class="btn sm ghost" data-a="delCut" data-i="${esc(c.id)}" aria-label="Apagar">${ic("trash")}</button></span>`)).join("")}</div></div>` : "";
}
async function playSessAt(sid, sec, endSec) {
  const s = sessOf(sid); const v = $("#vplayerQ") || $("#vplayer");
  if (!s || !v) return;
  A.ui.playing = true; v.style.display = "";
  const go = () => { v.ontimeupdate = endSec ? () => { if (v.currentTime >= endSec) { v.pause(); v.ontimeupdate = null; } } : null; if (sec > 0 || endSec) v.currentTime = Math.max(0, sec); v.play().catch(() => {}); };
  if (v.dataset.sid === sid && v.readyState >= 1) go(); // mesmo vídeo já carregado: só pula para o ponto
  else {
    const b = await sessBlob(sid); if (!b) { toast("Vídeo não encontrado", "bad"); return; }
    if (v.dataset.blob) URL.revokeObjectURL(v.dataset.blob);
    const u = URL.createObjectURL(b); v.dataset.blob = u; v.dataset.sid = sid; v.src = u; v.onended = null;
    v.onloadedmetadata = go;
  }
  v.scrollIntoView({ behavior: "smooth", block: "center" });
}
/* ---------- ralis marcados pelo placar do telão ---------- */
const rallyPre = () => A.settings.rallyPre || 25;
function rallyWin(s, i) {
  const r = s.rallies[i], p = s.rallies[i - 1];
  const sameGrp = p && p.gn === r.gn && p.set === r.set;
  const start = Math.max(s.t0, r.t - rallyPre() * 1000, sameGrp ? p.t + 3000 : 0);
  return [start, Math.min(r.t + 2000, s.ts?.at(-1) || r.t + 2000)];
}
function rallyBlock(s) {
  const rs = s.rallies || []; if (!rs.length) return "";
  const groups = []; rs.forEach((r, i) => { const k = r.gn + ":" + r.set; let g = groups.find((x) => x.k === k); if (!g) groups.push((g = { k, gn: r.gn, set: r.set, items: [] })); g.items.push(i); });
  const multiGame = new Set(rs.map((r) => r.gn)).size > 1;
  const nameOf = (side) => (side === "us" ? "Nós" : "Eles");
  const saved = new Set(S.get("va_cuts", []).map((c) => c.rallyOf).filter(Boolean));
  const sel = A.ui.rsel?.sid === s.id ? A.ui.rsel.set : null;
  const head = `<div class="row" style="align-items:center"><span class="small mute grow">Ralis marcados pelo placar</span><button class="btn sm ${sel ? "pri" : ""}" data-a="rselToggle" data-i="${s.id}">${sel ? "Cancelar" : "Selecionar ralis"}</button></div>
    ${sel ? `<div class="row" style="flex-wrap:wrap;gap:6px"><button class="btn sm" data-a="rselAll" data-i="${s.id}" data-v="all">Todos</button><button class="btn sm" data-a="rselAll" data-i="${s.id}" data-v="us">Só pontos nossos</button><button class="btn sm ghost" data-a="rselAll" data-i="${s.id}" data-v="none">Limpar</button></div>
      <div class="rselbar"><span class="grow"><b>${sel.length}</b> ${sel.length === 1 ? "rali" : "ralis"}</span><button class="btn sm pri" data-a="rselMake" data-i="${s.id}" ${sel.length ? "" : "disabled"}>${ic("film")} Montar vídeo</button></div>` : ""}`;
  return `<div class="rgroups">${head}${groups.map((g) => `<details class="rgrp" data-k="${s.id}:${g.k}" ${sel || A.ui.rOpen?.[s.id + ":" + g.k] ? "open" : ""}><summary>${multiGame ? `Jogo ${g.gn + 1} · ` : ""}Set ${g.set + 1} · ${g.items.length} ${g.items.length === 1 ? "rali" : "ralis"}</summary>
    <div class="rgrid">${g.items.map((i) => { const r = rs[i]; const on = sel?.includes(i); return `<button class="rchip ${r.side} ${on ? "on" : ""}" data-a="${sel ? "rselTog" : "playRally"}" data-i="${s.id}" data-n="${i}">${sel ? `<span class="ckb ${on ? "on" : ""}">${on ? "✓" : ""}</span>` : ""}<b>${r.us}×${r.them}</b><span>ponto ${nameOf(r.side)}${saved.has(s.id + ":" + i) ? " · ✓" : ""}</span></button>`; }).join("")}</div></details>`).join("")}</div>`;
}
ACT.rselToggle = (d) => { A.ui.rsel = A.ui.rsel?.sid === d.i ? null : { sid: d.i, set: [] }; rerender(); };
ACT.rselTog = (d) => { const r = A.ui.rsel; if (!r) return; const i = +d.n; r.set = r.set.includes(i) ? r.set.filter((x) => x !== i) : [...r.set, i]; rerender(); };
ACT.rselAll = (d) => { const r = A.ui.rsel; const s = sessOf(d.i); if (!r || !s) return; r.set = d.v === "none" ? [] : s.rallies.map((x, i) => (d.v === "us" && x.side !== "us" ? -1 : i)).filter((i) => i >= 0); rerender(); };
/* trecho de um rali (reaproveita se já foi guardado) */
function rallyCutFor(s, i) {
  const ex = S.get("va_cuts", []).find((c) => c.rallyOf === s.id + ":" + i); if (ex) return ex;
  const r = s.rallies[i]; const [a, b] = rallyWin(s, i); const k = chunkRange(s, a, b);
  const c = { id: "cut:" + s.owner + ":" + Date.now() + ":" + i, matchId: s.owner, sid: s.id, from: k.from, to: k.to, sec: Math.max(1, Math.round((k.t1 - k.t0) / 1000)), t0: k.t0, t1: k.t1, at: r.t, name: `Rali ${r.us}×${r.them} · set ${r.set + 1}`, rallyOf: s.id + ":" + i };
  S.set("va_cuts", [...S.get("va_cuts", []), c]); return c;
}
ACT.rselMake = (d) => {
  const r = A.ui.rsel; const s = sessOf(d.i); if (!r || !s || !r.set.length) return;
  const ids = r.set.slice().sort((a, b) => a - b).map((i) => rallyCutFor(s, i).id);
  A.ui.rsel = null; edCombo(ids, `Ralis · ${s.name || sessDay(s.t0)}`);
};
/* ---------- rali: abre com começo e fim ajustáveis, depois guarda como trecho ou baixa ---------- */
function rangeSheet(o) {
  A.ui.rg = o; const f1 = (x) => x.toFixed(1).replace(".", ",");
  sheet(`<h3 style="margin:0">${esc(o.title)}</h3>${o.sub ? `<p class="small mute" style="margin:2px 0 0">${o.sub}</p>` : ""}
    <video id="rgV" playsinline controls style="width:100%;max-height:40dvh;background:#000;border-radius:12px;margin-top:8px"></video>
    <label class="field"><span>Começa em <b id="rgAl"></b></span><input id="rgA" type="range" min="0" max="${o.total.toFixed(1)}" step="0.5" value="${o.a.toFixed(1)}"></label>
    <div class="row rgn"><button class="btn sm" data-a="rgN" data-k="a" data-n="-1">−1 s</button><button class="btn sm" data-a="rgN" data-k="a" data-n="1">+1 s</button><span class="small mute grow" style="text-align:right">o começo</span></div>
    <label class="field"><span>Termina em <b id="rgBl"></b></span><input id="rgB" type="range" min="0" max="${o.total.toFixed(1)}" step="0.5" value="${o.b.toFixed(1)}"></label>
    <div class="row rgn"><button class="btn sm" data-a="rgN" data-k="b" data-n="-1">−1 s</button><button class="btn sm" data-a="rgN" data-k="b" data-n="1">+1 s</button><span class="small mute grow" style="text-align:right">o fim</span></div>
    <p class="small mute" style="margin:2px 0 0">Tamanho: <b id="rgLen"></b>. Arraste ou use os botões; o vídeo mostra o ponto escolhido.</p>
    <div class="row"><button class="btn grow" data-a="rgPrev">${ic("play")} Ver</button><button class="btn pri grow" data-a="rgSave">${ic("cut")} ${o.saveLabel || "Guardar como trecho"}</button></div>
    <button class="btn wide" data-a="rgDl">${ic("down")} Baixar</button>`);
  const v = $("#rgV"), A_ = $("#rgA"), B_ = $("#rgB");
  v.src = o.src; const base = o.base || 0;
  const upd = (who, quiet) => {
    let a = +A_.value, bb = +B_.value;
    if (a > bb - 1) { if (who === "a") a = Math.max(0, bb - 1); else bb = Math.min(o.total, a + 1); A_.value = a; B_.value = bb; }
    $("#rgAl").textContent = f1(a) + " s"; $("#rgBl").textContent = f1(bb) + " s"; $("#rgLen").textContent = Math.round(bb - a) + " s";
    if (quiet) return; v.ontimeupdate = null; v.pause(); v.currentTime = base + (who === "b" ? bb : a);
  };
  A.ui.rgUpd = upd; upd("a", true);
  A_.oninput = () => upd("a"); B_.oninput = () => upd("b");
  v.onloadedmetadata = () => { v.currentTime = base + +A_.value; v.play().catch(() => {}); v.ontimeupdate = () => { if (v.currentTime >= base + +B_.value) { v.pause(); v.ontimeupdate = null; } }; };
}
ACT.rgN = (d) => { const el = $(d.k === "a" ? "#rgA" : "#rgB"); if (!el) return; el.value = Math.max(0, Math.min(+el.max, +el.value + +d.n)); A.ui.rgUpd?.(d.k); };
ACT.rgPrev = () => {
  const v = $("#rgV"); const o = A.ui.rg; if (!v || !o) return; const base = o.base || 0; const a = base + +$("#rgA").value, b = base + +$("#rgB").value;
  v.ontimeupdate = null; v.pause();
  const go = () => { v.ontimeupdate = () => { if (v.currentTime >= b) { v.pause(); v.ontimeupdate = null; } }; v.play().catch(() => {}); };
  if (Math.abs(v.currentTime - a) < 0.05) go(); else { v.onseeked = () => { v.onseeked = null; go(); }; v.currentTime = a; }
};
const rgClose = () => { const o = A.ui.rg; if (o?.own) URL.revokeObjectURL(o.src); A.ui.rg = null; closeSheet(); };
ACT.rgSave = async () => { const o = A.ui.rg; if (!o) return; const a = +$("#rgA").value, b = +$("#rgB").value; rgClose(); await o.save(a, b); };
ACT.rgDl = async () => { const o = A.ui.rg; if (!o) return; const a = +$("#rgA").value, b = +$("#rgB").value; rgClose(); await o.dl(a, b); };
/* intervalo de pedaços mais próximo de [absA, absB] numa gravação */
function chunkRange(s, absA, absB, lo = 0, hi = s.ts.length - 1) {
  const startOf = (n) => (n > 0 ? s.ts[n - 1] : s.t0);
  let from = lo; for (let n = lo; n <= hi; n++) if (Math.abs(startOf(n) - absA) < Math.abs(startOf(from) - absA)) from = n;
  let to = from; for (let n = from; n <= hi; n++) if (Math.abs(s.ts[n] - absB) < Math.abs(s.ts[to] - absB)) to = n;
  return { from, to, t0: startOf(from), t1: s.ts[to] };
}
ACT.playRally = async (d) => {
  const s = sessOf(d.i); const i = +d.n; const r = s?.rallies?.[i]; if (!r || !s.ts?.length) return;
  const ex = d.cid && S.get("va_cuts", []).find((c) => c.id === d.cid);
  const [a, b] = ex ? [ex.t0, ex.t1] : rallyWin(s, i);
  const A0 = Math.max(s.t0, r.t - 60000), B0 = Math.min(s.ts.at(-1), r.t + 15000);
  let from = s.ts.findIndex((t) => t > A0); if (from < 0) from = 0;
  let to = s.ts.findIndex((t) => t >= B0); if (to < 0) to = s.ts.length - 1;
  const blob = await rebaseMp4(await sessBlob(s.id, from, to)); if (!blob) { toast("Vídeo do rali não encontrado", "bad"); return; }
  const startAbs = from > 0 ? s.ts[from - 1] : s.t0; const total = Math.max(1, (s.ts[to] - startAbs) / 1000);
  const name = `Rali ${r.us}×${r.them} · set ${r.set + 1}`;
  const pick = (x, y) => chunkRange(s, startAbs + x * 1000, startAbs + y * 1000, from, to);
  rangeSheet({
    title: name, sub: `Ponto ${r.side === "us" ? "nosso" : "deles"}. Ajuste o começo e o fim do lance.`, src: URL.createObjectURL(blob), own: true, total, saveLabel: d.cid ? "Salvar ajuste" : null,
    a: Math.max(0, (a - startAbs) / 1000), b: Math.min(total, (b - startAbs) / 1000),
    save: async (x, y) => {
      const k = pick(x, y); const upd = { from: k.from, to: k.to, sec: Math.max(1, Math.round((k.t1 - k.t0) / 1000)), t0: k.t0, t1: k.t1 };
      if (d.cid) { S.set("va_cuts", S.get("va_cuts", []).map((c) => (c.id === d.cid ? { ...c, ...upd } : c))); toast(`Rali ajustado para ${upd.sec} s`, "good"); rerender(); return; }
      const c = { id: "cut:" + s.owner + ":" + Date.now(), matchId: s.owner, sid: s.id, ...upd, at: r.t, name, rallyOf: s.id + ":" + i };
      S.set("va_cuts", [...S.get("va_cuts", []), c]); toast(`Rali guardado como trecho (${c.sec} s)`, "good"); rerender();
    },
    dl: async (x, y) => {
      const k = pick(x, y); const bl = await rebaseMp4(await sessBlob(s.id, k.from, k.to)); if (!bl) return;
      await saveFile(`${slug(s.name || "jogo")}-rali-${r.us}x${r.them}-set${r.set + 1}.${extOf(bl.type)}`, bl, bl.type);
    },
  });
};
ACT.rallyPre = (d) => { A.settings.rallyPre = +d.v; saveSettings(); rerender(); };
ACT.playSess = (d) => playSessAt(d.i, 0);
ACT.playMark = (d) => { const s = sessOf(d.i); const k = s?.marks?.[+d.n]; if (k) playSessAt(d.i, Math.max(0, (k.t - s.t0) / 1000 - k.sec)); };
/* ---------- ajustar o tamanho de um corte ---------- */
ACT.openCut = async (d) => {
  const c = S.get("va_cuts", []).find((x) => x.id === d.i); const s = c && sessOf(c.sid); if (!c || !s) return;
  const b = await cutBlob(c); if (!b) { toast("Vídeo do trecho não encontrado", "bad"); return; }
  const startAbs = c.from > 0 ? s.ts[c.from - 1] : s.t0;
  let total = Math.max(1, (s.ts[c.to] - startAbs) / 1000);
  const f1 = (x) => x.toFixed(1).replace(".", ",");
  sheet(`<div class="row" style="align-items:center"><h3 class="grow" style="margin:0">${c.name ? esc(c.name) : "Trecho " + cutWhen(c)}</h3><button class="btn sm ghost" data-a="renCut" data-i="${esc(c.id)}">${ic("edit")} Renomear</button></div>${c.name ? `<p class="small mute" style="margin:2px 0 0">Trecho ${cutWhen(c)}</p>` : ""}
    <video id="trimV" playsinline controls style="width:100%;max-height:42dvh;background:#000;border-radius:12px"></video>
    <label class="field"><span>Começa em <b id="tAl">0,0 s</b></span><input id="tA" type="range" min="0" max="${total.toFixed(1)}" step="0.5" value="0"></label>
    <label class="field"><span>Termina em <b id="tBl">${f1(total)} s</b></span><input id="tB" type="range" min="0" max="${total.toFixed(1)}" step="0.5" value="${total.toFixed(1)}"></label>
    <p class="small mute">Tamanho escolhido: <b id="tLen">${Math.round(total)} s</b>. Precisão de cerca de 1 segundo.</p>
    <div class="row"><button class="btn grow" data-a="trimPrev">${ic("play")} Ver parte escolhida</button><button class="btn grow" data-a="trimSave">Salvar tamanho</button></div>
    <div id="whoBox">${whoRow(c)}</div>
    <div class="row"><button class="btn pri grow" data-a="sendCut" data-i="${esc(c.id)}">${ic("share")} Enviar</button><button class="btn grow" data-a="trimDl">${ic("down")} Baixar</button><button class="btn ghost" data-a="trimDel" aria-label="Apagar trecho">${ic("trash")}</button></div>`);
  const v = $("#trimV"), A_ = $("#tA"), B_ = $("#tB");
  const u = URL.createObjectURL(b); v.src = u;
  A.ui.trim = { id: c.id, url: u, startAbs, dirty: false };
  v.onloadedmetadata = () => {
    if (isFinite(v.duration) && v.duration > 0 && Math.abs(v.duration - total) > 0.6) { total = v.duration; A_.max = B_.max = total.toFixed(1); B_.value = total.toFixed(1); upd("b", true); }
    v.play().catch(() => {});
  };
  const upd = (who, quiet) => {
    let a = +A_.value, bb = +B_.value;
    if (a > bb - 1) { if (who === "a") a = Math.max(0, bb - 1); else bb = Math.min(total, a + 1); A_.value = a; B_.value = bb; }
    $("#tAl").textContent = f1(a) + " s"; $("#tBl").textContent = f1(bb) + " s"; $("#tLen").textContent = Math.round(bb - a) + " s";
    if (quiet) return;
    A.ui.trim.dirty = true; v.ontimeupdate = null; v.pause(); v.currentTime = who === "b" ? bb : a;
  };
  A_.oninput = () => upd("a"); B_.oninput = () => upd("b");
};
ACT.trimCut = ACT.openCut;
ACT.trimPrev = () => {
  const v = $("#trimV"); if (!v) return; const a = +$("#tA").value, b = +$("#tB").value;
  v.ontimeupdate = null; v.pause();
  const go = () => { v.ontimeupdate = () => { if (v.currentTime >= b) { v.pause(); v.ontimeupdate = null; } }; v.play().catch(() => {}); };
  if (Math.abs(v.currentTime - a) < 0.05) go(); else { v.onseeked = () => { v.onseeked = null; go(); }; v.currentTime = a; }
};
ACT.trimDel = async () => { const id = A.ui.trim?.id; trimClose(); if (id) await ACT.delCut({ i: id }); };
function trimApply() {
  const t = A.ui.trim; const cuts = S.get("va_cuts", []); const c = cuts.find((x) => x.id === t?.id); const s = c && sessOf(c.sid); if (!c || !s) return null;
  const a = +$("#tA").value, b = +$("#tB").value;
  const absA = t.startAbs + a * 1000, absB = t.startAbs + b * 1000;
  const startOf = (n) => (n > 0 ? s.ts[n - 1] : s.t0);
  let from = c.from, to = c.to;
  for (let n = c.from; n <= c.to; n++) if (Math.abs(startOf(n) - absA) < Math.abs(startOf(from) - absA)) from = n; // pedaço mais próximo de cada ponta
  to = from; for (let n = from; n <= c.to; n++) if (Math.abs(s.ts[n] - absB) < Math.abs(s.ts[to] - absB)) to = n;
  const st = from > 0 ? s.ts[from - 1] : s.t0;
  Object.assign(c, { from, to, sec: Math.max(1, Math.round((s.ts[to] - st) / 1000)), t0: st, t1: s.ts[to] });
  S.set("va_cuts", cuts);
  sweepSession(c.sid);
  return c;
}
const trimClose = () => { if (A.ui.trim?.url) URL.revokeObjectURL(A.ui.trim.url); A.ui.trim = null; closeSheet(); rerender(); };
ACT.trimSave = () => { const c = trimApply(); trimClose(); if (c) toast(`Corte ajustado para ${c.sec} s`, "good"); };
ACT.trimDl = async () => { const t = A.ui.trim; const c = t?.dirty ? trimApply() : S.get("va_cuts", []).find((x) => x.id === t?.id); trimClose(); if (c) await ACT.dlCut({ i: c.id }); };
ACT.renSess = async (d) => {
  const s = sessOf(d.i); if (!s) return;
  const v = await askText("Nome do vídeo", s.name || "", "Ex.: Treino terça, Final do campeonato"); if (v == null) return;
  S.set("va_sess", S.get("va_sess", []).map((x) => (x.id === d.i ? { ...x, name: v.slice(0, 40) || undefined } : x))); toast(v ? "Nome salvo" : "Nome removido"); rerender();
};
ACT.renCut = async (d) => {
  const c = S.get("va_cuts", []).find((x) => x.id === d.i); if (!c) return;
  closeSheet(); if (A.ui.trim?.url) URL.revokeObjectURL(A.ui.trim.url); A.ui.trim = null;
  const v = await askText("Nome do trecho", c.name || "", "Ex.: Ataque do Matheus, Ace do camisa 7"); if (v == null) { ACT.openCut({ i: c.id }); return; }
  S.set("va_cuts", S.get("va_cuts", []).map((x) => (x.id === d.i ? { ...x, name: v.slice(0, 40) || undefined } : x))); toast(v ? "Nome salvo" : "Nome removido"); rerender(); ACT.openCut({ i: c.id });
};
ACT.vfFull = (d) => { const f = (A.ui.vfull ||= { per: "all", cuts: false, q: "" }); if (d.k === "cuts") f.cuts = !f.cuts; else f.per = d.v; rerender(); };
function fullFilter(list) {
  const f = A.ui.vfull || { per: "all", cuts: false, q: "" }; const now = new Date(); const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const cuts = S.get("va_cuts", []); const q = (f.q || "").trim().toLowerCase();
  return list.filter((s) => (f.per === "all" || (f.per === "today" ? s.t0 >= day0 : s.t0 >= now - 7 * 864e5)) && (!f.cuts || cuts.some((c) => c.sid === s.id)) && (!q || (s.name || "").toLowerCase().includes(q) || cuts.some((c) => c.sid === s.id && (c.name || "").toLowerCase().includes(q))));
}
function fullFilterNoQ(list) { const f = A.ui.vfull; if (!f?.q) return fullFilter(list); const q = f.q; f.q = ""; try { return fullFilter(list); } finally { f.q = q; }
}
function fullBar(n, total) {
  const f = A.ui.vfull || { per: "all", cuts: false, q: "" };
  return `<div class="vfbar"><div class="seg vqseg">${[["all", "Todos"], ["today", "Hoje"], ["week", "7 dias"]].map(([v, l]) => `<button class="${f.per === v ? "on" : ""}" data-a="vfFull" data-k="per" data-v="${v}">${l}</button>`).join("")}<button class="${f.cuts ? "on" : ""}" data-a="vfFull" data-k="cuts">Com trechos</button></div>
    <input id="vfq" class="vfq" type="search" placeholder="Buscar pelo nome do vídeo ou trecho" value="${esc(f.q || "")}">${n !== total ? `<span class="small mute">${n} de ${total} vídeos</span>` : ""}</div>`;
}
ACT.dlSess = async (d) => { toast("Preparando o vídeo completo…", "", 2500); await downloadSession(d.i); markDl("s", d.i); rerender(); };
ACT.trimSess = async (d) => { if (!(await ask("Apagar o vídeo completo do app?", "Faça isso depois de baixar. Os cortes continuam salvos.", "Apagar", true))) return; await trimSession(d.i); toast("Espaço liberado. Os cortes continuam salvos."); rerender(); };
/* Faz um trecho de MP4 fragmentado começar em 0:00: reescreve o tempo de início (tfdt) de cada fragmento,
   descontando o mesmo intervalo em segundos do vídeo e do som para manter os dois sincronizados. */
async function rebaseMp4(blob) {
  if (!blob || !String(blob.type).includes("mp4")) return blob;
  const buf = await blob.arrayBuffer(); const dv = new DataView(buf); const u8 = new Uint8Array(buf);
  const typ = (o) => String.fromCharCode(u8[o + 4], u8[o + 5], u8[o + 6], u8[o + 7]);
  const each = (from, to, fn) => { let o = from; while (o + 8 <= to) { let size = dv.getUint32(o), hdr = 8; if (size === 1) { size = Number(dv.getBigUint64(o + 8)); hdr = 16; } if (size === 0) size = to - o; if (size < 8) break; fn(o, size, hdr, typ(o)); o += size; } };
  const scale = {}; const tfdts = []; // [offset, version, trackId]
  each(0, buf.byteLength, (o, sz, h, t) => {
    if (t === "moov") each(o + h, o + sz, (o2, sz2, h2, t2) => {
      if (t2 !== "trak") return; let id = null, ts = null;
      each(o2 + h2, o2 + sz2, (o3, sz3, h3, t3) => {
        if (t3 === "tkhd") id = dv.getUint32(o3 + h3 + (u8[o3 + h3] === 1 ? 20 : 12));
        if (t3 === "mdia") each(o3 + h3, o3 + sz3, (o4, sz4, h4, t4) => { if (t4 === "mdhd") ts = dv.getUint32(o4 + h4 + (u8[o4 + h4] === 1 ? 20 : 12)); });
      });
      if (id != null && ts) scale[id] = ts;
    });
    if (t === "moof") each(o + h, o + sz, (o2, sz2, h2, t2) => {
      if (t2 !== "traf") return; let id = null, at = null;
      each(o2 + h2, o2 + sz2, (o3, sz3, h3, t3) => { if (t3 === "tfhd") id = dv.getUint32(o3 + h3 + 4); if (t3 === "tfdt") at = o3 + h3; });
      if (id != null && at != null) tfdts.push([at, u8[at], id]);
    });
  });
  if (!tfdts.length) return blob;
  const read = ([at, v]) => (v === 1 ? Number(dv.getBigUint64(at + 4)) : dv.getUint32(at + 4));
  const first = {}; for (const t of tfdts) if (first[t[2]] == null) first[t[2]] = read(t);
  const offSec = Math.min(...Object.entries(first).map(([id, v]) => v / (scale[id] || 1)));
  if (!(offSec > 0)) return blob;
  for (const t of tfdts) {
    const sub = Math.round(offSec * (scale[t[2]] || 1)); const nv = Math.max(0, read(t) - sub);
    if (t[1] === 1) dv.setBigUint64(t[0] + 4, BigInt(nv)); else dv.setUint32(t[0] + 4, nv);
  }
  return new Blob([buf], { type: blob.type });
}
async function cutBlob(c) {
  if (c.sid) return rebaseMp4(await sessBlob(c.sid, c.from, c.to));
  return null;
}
/* ---------- seleção de vários vídeos: baixar, apagar (com desfazer) e liberar espaço ---------- */
const SEL = {
  st() { return (A.ui.sel ||= { on: false, s: {}, c: {} }); },
  on() { return !!A.ui.sel?.on; },
  has(k, id) { return !!SEL.st()[k][id]; },
  tog(k, id) { const o = SEL.st()[k]; if (o[id]) delete o[id]; else o[id] = 1; },
  ids(k) { return Object.keys(SEL.st()[k]); },
  n() { return SEL.ids("s").length + SEL.ids("c").length; },
  /* estimativa do espaço que volta: pedaços que ninguém mais usa */
  frees() {
    const sel = SEL.st(), cuts = S.get("va_cuts", []); let total = 0;
    const bySess = {};
    for (const c of cuts) if (c.sid) (bySess[c.sid] ||= []).push(c);
    for (const sx of S.get("va_sess", [])) {
      const mine = bySess[sx.id] || []; const n = sx.ts?.length || 0; if (!n || !sx.bytes) continue;
      const per = sx.bytes / n;
      const fullGone = sel.s[sx.id] || sx.trimmed;
      if (!fullGone) continue;
      const keep = new Set(); for (const c of mine) if (!sel.c[c.id]) for (let k = c.from; k <= c.to; k++) keep.add(k);
      const was = sx.trimmed ? new Set(mine.flatMap((c) => Array.from({ length: c.to - c.from + 1 }, (_, i) => c.from + i))) : null;
      const before = sx.trimmed ? was.size : n;
      total += Math.max(0, before - keep.size) * per;
    }
    return total;
  },
  bar() {
    if (SWEEP.total) { const pct = Math.round(((SWEEP.done + SWEEP.f) / SWEEP.total) * 100); return `<div class="selbar sweepbar"><span class="grow">${ic("trash")} Apagando… <b class="swp">${pct}%</b></span><div class="meter"><i style="width:${Math.max(4, pct)}%"></i></div></div>`; }
    if (!SEL.on() || !SEL.n()) return "";
    const f = SEL.frees();
    return `<div class="selbar"><span class="grow"><b>${SEL.n()}</b> ${SEL.n() === 1 ? "selecionado" : "selecionados"}${f > 0 ? ` · libera cerca de <b>${fmtMB(f)}</b>` : ""}</span><div class="selbtns">${SEL.ids("c").length ? `<button class="btn sm" data-a="selEdit">${ic("film")} Montar</button>` : ""}<button class="btn sm" data-a="selSend">${ic("share")} Enviar</button><button class="btn sm" data-a="selDl">${ic("down")} Baixar</button><button class="btn sm no" data-a="selDel">${ic("trash")} Apagar</button></div></div>`;
  },
};
ACT.selToggle = () => { const st = SEL.st(); st.on = !st.on; st.s = {}; st.c = {}; rerender(); };
ACT.selCut = (d) => { SEL.tog("c", d.i); rerender(); };
ACT.selSess = (d) => { SEL.tog("s", d.i); rerender(); };
ACT.selWhole = (d) => { const st = SEL.st(); st.s[d.i] = 1; S.get("va_cuts", []).filter((c) => c.sid === d.i).forEach((c) => (st.c[c.id] = 1)); rerender(); };
ACT.vselClear = () => { const st = SEL.st(); st.s = {}; st.c = {}; rerender(); };
ACT.selAllCuts = () => { const st = SEL.st(); document.querySelectorAll(".cutchip[data-i]").forEach((el) => (st.c[el.dataset.i] = 1)); rerender(); };
ACT.selAllSess = () => { const st = SEL.st(); document.querySelectorAll(".sess-h[data-i], .vcard[data-a=selSess]").forEach((el) => (st.s[el.dataset.i] = 1)); rerender(); };
async function dlCutQuiet(c) {
  const b = await cutBlob(c); if (!b) return false;
  const m = getMatch(c.matchId); const when = new Date(c.t1 || Date.now()).toTimeString().slice(0, 5).replace(":", "h");
  await saveFile(c.name ? `${slug(c.name)}.${extOf(b.type)}` : `${slug(sessOf(c.sid)?.name || m?.title || "gravacao")}-trecho-${c.sec}s-${when}.${extOf(b.type)}`, b, b.type);
  return true;
}
const markDl = (k, id) => { if (k === "s") S.set("va_sess", S.get("va_sess", []).map((x) => (x.id === id ? { ...x, dl: Date.now() } : x))); else S.set("va_cuts", S.get("va_cuts", []).map((x) => (x.id === id ? { ...x, dl: Date.now() } : x))); };
ACT.selDl = async () => {
  const ss = SEL.ids("s").filter((id) => !sessOf(id)?.trimmed), cs = SEL.ids("c").map((id) => S.get("va_cuts", []).find((x) => x.id === id)).filter((c) => c?.sid);
  const total = ss.length + cs.length; if (!total) { toast("Nada para baixar"); return; }
  let k = 0;
  for (const id of ss) { toast(`Baixando ${++k} de ${total}…`, "", 2500); await downloadSession(id); markDl("s", id); await new Promise((r) => setTimeout(r, 700)); }
  for (const c of cs) { toast(`Baixando ${++k} de ${total}…`, "", 2500); if (await dlCutQuiet(c)) markDl("c", c.id); await new Promise((r) => setTimeout(r, 700)); }
  toast(`${total} ${total === 1 ? "arquivo baixado" : "arquivos baixados"} para Downloads`, "good", 2500);
  const st = SEL.st(); st.on = false; st.s = {}; st.c = {}; rerender();
};
/* apagar: some do app na hora (já fica salvo assim, mesmo se a página for atualizada);
   os arquivos do celular são limpos em seguida, com barra de progresso */
ACT.selDel = async () => {
  const s = SEL.ids("s"), c = SEL.ids("c"); const n = s.length + c.length; if (!n) return;
  if (!(await ask(`Apagar ${n === 1 ? "o item marcado" : `os ${n} itens marcados`}?`, "Não dá para desfazer.", "Apagar", true))) return;
  const cuts = S.get("va_cuts", []);
  const sids = new Set([...s, ...cuts.filter((x) => c.includes(x.id) && x.sid).map((x) => x.sid)]);
  S.set("va_cuts", cuts.filter((x) => !c.includes(x.id)));
  S.set("va_sess", S.get("va_sess", []).map((x) => (s.includes(x.id) ? { ...x, trimmed: true } : x)));
  S.set("va_sweep", [...new Set([...S.get("va_sweep", []), ...sids])]);
  const st = SEL.st(); st.on = false; st.s = {}; st.c = {};
  sweepSession(); rerender();
};
/* medidor de espaço e sugestões de limpeza */
function spaceCard() {
  const sess = S.get("va_sess", []).filter((x) => !x.trimmed);
  if (!sess.length && !S.get("va_cuts", []).length && !S.get("va_edits", []).length) return "";
  const cuts = S.get("va_cuts", []);
  const grp = (list) => ({ n: list.length, b: list.reduce((a, x) => a + (x.bytes || 0), 0), ids: list.map((x) => x.id) });
  const g1 = grp(sess.filter((x) => x.dl)), g2 = grp(sess.filter((x) => Date.now() - x.t0 > 7 * 864e5)), g3 = grp(sess.filter((x) => !cuts.some((c) => c.sid === x.id)));
  const sug = [["dl", "Já baixados para o celular", g1, "vídeo completo"], ["old", "Mais de 7 dias", g2, "vídeo completo"], ["nocut", "Gravações sem nenhum trecho", g3, "vídeo"]].filter(([, , g]) => g.n);
  const open = A.ui.spaceOpen;
  return `<div class="card stack"><div class="row" style="align-items:center"><b class="grow">Espaço no celular</b>${sess.length ? `<button class="btn sm" data-a="spaceTog">${open ? "Fechar" : "Limpar espaço"}</button>` : ""}</div>
    <div class="meter" id="spMeter"><i style="width:0%"></i></div><div class="small mute" id="spText">Calculando…</div>
    ${open ? (sug.length ? `<p class="small mute" style="margin:0">Sugestões para liberar espaço. “Marcar” só seleciona; você revisa antes de apagar.</p>${sug.map(([k, t, g, w]) => `<div class="sugrow"><div class="grow"><b>${t}</b><span class="small mute">${g.n} ${w}${g.n > 1 ? "s" : ""} · ${fmtMB(g.b)}</span></div><button class="btn sm" data-a="spaceMark" data-k="${k}">Marcar</button></div>`).join("")}` : `<p class="small mute" style="margin:0">Nenhuma sugestão agora. Vídeos baixados, antigos ou sem trechos aparecem aqui.</p>`) : ""}</div>`;
}
ACT.spaceTog = () => { A.ui.spaceOpen = !A.ui.spaceOpen; rerender(); };
ACT.spaceMark = (d) => {
  const cuts = S.get("va_cuts", []); const sess = S.get("va_sess", []).filter((x) => !x.trimmed);
  const pick = d.k === "dl" ? sess.filter((x) => x.dl) : d.k === "old" ? sess.filter((x) => Date.now() - x.t0 > 7 * 864e5) : sess.filter((x) => !cuts.some((c) => c.sid === x.id));
  const st = SEL.st(); st.on = true; pick.forEach((x) => (st.s[x.id] = 1)); A.ui.spaceOpen = false; rerender();
};
async function spaceFill() {
  const t = $("#spText"), m = $("#spMeter i"); if (!t) return;
  let app = 0; try { for (const c of await VDB.list("ch")) app += c.blob?.size || 0; for (const c of await VDB.list("ed")) app += c.blob?.size || 0; } catch {}
  let free = null; try { const e = await navigator.storage?.estimate?.(); if (e?.quota) free = Math.max(0, e.quota - e.usage); } catch {}
  if (!$("#spText")) return;
  $("#spText").innerHTML = `Vídeos do app <b>${fmtMB(app)}</b>${free != null ? ` · Livre para o app <b>${fmtMB(free)}</b>` : ""}`;
  if (free != null && m) m.style.width = Math.max(2, Math.min(100, (app / (app + free)) * 100)) + "%";
}
/* segurar um trecho ou vídeo entra no modo seleção */
function selLongPress() {
  document.querySelectorAll("[data-lp]").forEach((el) => {
    let tm = null;
    const cancel = () => { clearTimeout(tm); tm = null; };
    el.addEventListener("pointerdown", () => { if (SEL.on()) return; tm = setTimeout(() => { tm = null; const st = SEL.st(); st.on = true; SEL.tog(el.dataset.lp, el.dataset.i); A.ui.lpEat = Date.now(); if (navigator.vibrate) navigator.vibrate(30); rerender(); }, 550); });
    ["pointerup", "pointerleave", "pointercancel", "pointermove"].forEach((ev) => el.addEventListener(ev, (e) => { if (ev === "pointermove" && Math.abs(e.movementX) + Math.abs(e.movementY) < 4) return; cancel(); }));
  });
}
