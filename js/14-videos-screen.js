/* ---------- tela Vídeos: abas Gravar · Gravações · Montados · Jogadores ---------- */
function recCard() {
  return `<div class="card stack"><b>Gravar o jogo</b><p class="small mute" style="margin:0">Grava o jogo inteiro. Durante a gravação, toque em 30 s ou 60 s para marcar um trecho.</p>${CAM.isQuick() ? "" : vqMini()}${CAM.isQuick() ? `<div class="row"><button class="btn grow" data-a="qCut" data-s="30">${ic("cut")} Cortar 30 s</button><button class="btn grow" data-a="qCut" data-s="60">${ic("cut")} Cortar 60 s</button></div>` : ""}<button class="btn ${CAM.isQuick() ? "no" : "pri"} wide" data-a="recToggle">${ic("video")} ${CAM.isQuick() ? "Parar gravação" : "Começar gravação"}</button></div>`;
}
/* qualidade numa linha; os detalhes abrem só se a pessoa quiser mudar */
function vqMini() {
  const q = (VQ.find((x) => x[0] === CAM.quality()) || VQ[0]), f = A.settings.vfps === 30 ? 30 : 60;
  return `<details class="vqmini" ${A.ui.vqOpen ? "open" : ""}><summary><span class="grow">${ic("video")} ${q[1]} · ${f} qps</span><span class="btn sm">Mudar</span></summary>${vqSeg()}</details>`;
}
document.addEventListener("toggle", (e) => { if (e.target.classList?.contains("vqmini")) A.ui.vqOpen = e.target.open; }, true);
const allSess = () => S.get("va_sess", []).filter((x) => !x.trimmed);
function gravSection() {
  const clips = S.get("va_qclips", []);
  const qs = allSess();
  const oldBtn = clips.length ? `<div class="card row"><span class="grow small mute">${clips.length} vídeos antigos por ponto (de versões anteriores do app) ocupam espaço.</span><button class="btn sm" data-a="oldQ">Ver</button><button class="btn sm no" data-a="delOldQ">${ic("trash")} Apagar</button></div>${A.ui.oldQ ? `<div class="card stack"><b>Vídeos antigos por ponto</b><video id="vplayerQ2" controls playsinline style="width:100%;max-height:50dvh;background:#000;border-radius:12px;display:none"></video><div class="row" style="flex-wrap:wrap;gap:6px">${clips.map((c) => `<span class="row" style="gap:4px"><button class="btn sm" data-a="playQ" data-i="${esc(c.id)}">${ic("play")} ${esc(c.label || "")}</button><button class="btn sm ghost" data-a="dlQ" data-i="${esc(c.id)}" aria-label="Baixar">${ic("down")}</button></span>`).join("")}</div></div>` : ""}` : "";
  const shown = fullFilterNoQ(qs);
  const anyR = qs.some((x) => x.rallies?.length);
  const preBar = anyR ? `<div class="stack" style="gap:6px"><span class="small mute">O rali começa quantos segundos antes do ponto marcado?</span><div class="seg vqseg">${[15, 25, 35].map((v) => `<button class="${rallyPre() === v ? "on" : ""}" data-a="rallyPre" data-v="${v}">${v} s</button>`).join("")}</div></div>` : "";
  const full = qs.length ? `<div class="stack" style="gap:8px"><div class="row" style="align-items:center"><b class="grow">Vídeos</b><button class="btn sm ${SEL.on() ? "pri" : ""}" data-a="selToggle">${SEL.on() ? "Cancelar" : "Selecionar"}</button></div>${SEL.on() ? `<div class="row" style="flex-wrap:wrap;gap:6px"><button class="btn sm" data-a="selAllSess">Todos</button><button class="btn sm ghost" data-a="vselClear">Limpar</button><span class="small mute grow">Toque nos vídeos para marcar.</span></div>` : ""}${qs.length > 1 || (A.ui.vfull && (A.ui.vfull.per !== "all" || A.ui.vfull.cuts || A.ui.vfull.q)) ? fullBar(shown.length, qs.length) : ""}<div class="vlist">${shown.length ? vidCards(shown) : `<p class="small mute">Nenhum vídeo com esse filtro.</p>`}</div></div>` : "";
  setTimeout(() => { const q = $("#vfq"); if (q && q.value) q.oninput?.(); }, 0);
  const empty = !qs.length && !S.get("va_cuts", []).length && !clips.length && !A.settings.extCam ? `<div class="empty">Nenhuma gravação ainda.<br><br><button class="btn pri" data-a="vtab" data-v="rec">${ic("video")} Gravar um jogo</button></div>${demoCard()}` : "";
  const camBtn = A.settings.extCam ? `<button class="btn wide camopen" data-a="camOpen">${ic("video")} Abrir vídeo da câmera de ação</button>` : "";
  const cams = camCards(); const camList = cams ? `<div class="stack" style="gap:8px"><b>Câmera de ação</b><div class="vlist">${cams}</div></div>` : "";
  return frdCard() + camBtn + empty + full + camList + orphanCuts((c) => !c.ext) + spaceCard() + scoutBlock() + oldBtn;
}
/* ralis das partidas com scout que foram gravadas em versões antigas (o scout não grava mais) */
function scoutBlock() {
  const ids = [...new Set([...S.get("va_sess", []).filter((x) => !String(x.owner).startsWith("q")).map((x) => x.owner), ...S.get("va_segs", []).map((x) => x.matchId)])].filter((id) => id && getMatch(id));
  if (!ids.length) return "";
  const id = ids.includes(A.ui.vidId) ? A.ui.vidId : ids[0]; A.ui.vidId = id;
  const m = getMatch(id); const st = E.replay(m);
  const f = A.ui.vf ||= { set: "", pid: "", sk: "", win: "" };
  const rs = st.rallies.filter((r) => (f.set === "" || r.set === +f.set) && (!f.win || r.win === f.win) && (!f.pid || r.evs.some((e) => e.pid === f.pid)) && (!f.sk || r.evs.some((e) => e.sk === f.sk && (!f.pid || e.pid === f.pid))));
  if (A.ui.clips == null || A.ui.clipsFor !== id) { A.ui.clipsFor = id; A.ui.clips = []; VDB.list(id).then((c) => { A.ui.clips = c; if (c.length && A.route === "videos") rerender(); }).catch(() => {}); }
  const can = (r) => (A.ui.clips || []).some((c) => c.rally === r.i) || !!rallyRange(m, st, r);
  return `<div class="card stack"><b>Ralis das partidas com scout</b><p class="small mute" style="margin:0">Partidas gravadas junto com o scout. Filtre por atleta e fundamento para ver só esses lances.</p>
    ${ids.length > 1 ? `<select data-c="vidMatch">${ids.map((x) => { const mm = getMatch(x); return `<option value="${x}" ${x === id ? "selected" : ""}>${esc(mm.title)} · ${fmtDate(mm.createdAt)}</option>`; }).join("")}</select>` : `<span class="small">${esc(m.title)} · ${fmtDate(m.createdAt)}</span>`}
    <div class="row">
      <select data-c="vf" data-k="set" style="max-width:150px"><option value="">Todos os sets</option>${st.sets.map((s, i) => `<option value="${i}" ${f.set === String(i) ? "selected" : ""}>Set ${i + 1}</option>`).join("")}</select>
      <select data-c="vf" data-k="pid" style="max-width:190px"><option value="">Todos os atletas</option>${m.teams.us.players.map((p) => `<option value="${p.id}" ${f.pid === p.id ? "selected" : ""}>${esc(plabel(p))}</option>`).join("")}</select>
      <select data-c="vf" data-k="sk" style="max-width:170px"><option value="">Todos os fundamentos</option>${E.SKILLS.map((s) => `<option ${f.sk === s ? "selected" : ""}>${s}</option>`).join("")}</select>
      <select data-c="vf" data-k="win" style="max-width:170px"><option value="">Pontos dos dois</option><option value="us" ${f.win === "us" ? "selected" : ""}>Pontos nossos</option><option value="them" ${f.win === "them" ? "selected" : ""}>Pontos deles</option></select>
    </div>
    <video id="vplayer" controls playsinline style="width:100%;max-height:56dvh;background:#000;border-radius:12px;${A.ui.playing ? "" : "display:none"}"></video>
    <div class="row"><b class="grow">${rs.length} ralis</b><button class="btn go sm" data-a="playAll" ${rs.some(can) ? "" : "disabled"}>${ic("play")} Assistir em sequência</button></div>
    <div class="rlist">${rs.map((r) => { const last = r.evs.filter((e) => e.t === "act" || e.t === "pt").slice(-2); return `<div class="rc ${r.win}"><div class="grow"><span class="small mute">Set ${r.set + 1} · rali ${r.i + 1}</span><b class="num"> ${r.after.us}–${r.after.them}</b><p class="small" style="margin:2px 0 0">${esc(last.map((e) => evLabel(e, m)).join(" → ") || "Ponto " + (r.win === "us" ? "nosso" : "deles"))}</p></div>
      ${can(r) ? `<button class="btn sm" data-a="playR" data-i="${r.i}">${ic("play")}</button><button class="btn sm ghost" data-a="dlR" data-i="${r.i}" aria-label="Baixar">${ic("down")}</button>` : ""}</div>`; }).join("")}</div>
    <style>.rlist{display:grid;gap:6px;max-height:60dvh;overflow:auto}.rc{display:flex;gap:8px;align-items:center;padding:10px 12px;border-radius:12px;background:var(--arena);border-left:4px solid var(--edge)}.rc.us{border-left-color:var(--us)}.rc.them{border-left-color:var(--them)}</style></div>`;
}
ACT.oldQ = () => { A.ui.oldQ = !A.ui.oldQ; rerender(); };
ACT.vtab = (d) => { A.ui.vtab = d.v; if (d.v !== "grav" && SEL.on()) { const st = SEL.st(); st.on = false; st.s = {}; st.c = {}; } rerender(); window.scrollTo(0, 0); };
function vtabNow() {
  if (CAM.isQuick()) return "rec";
  if (A.ui.vtab) return A.ui.vtab;
  return allSess().length || S.get("va_cuts", []).length ? "grav" : "rec";
}
VIEWS.videos = {
  html() {
    const tab = vtabNow();
    const nG = allSess().length, nE = S.get("va_edits", []).length + (S.get("va_ed_draft", null)?.items?.length ? 1 : 0), nJ = rosterAll().filter((p) => S.get("va_cuts", []).some((c) => c.who === p.name)).length;
    const tabs = [["rec", "Gravar", CAM.isQuick() ? "●" : ""], ["grav", "Gravações", nG || ""], ["mont", "Montados", nE || ""], ["jog", "Jogadores", nJ || ""]];
    let body = "";
    if (tab === "rec") body = recCard() + camCard() + demoCard() + `<p class="small mute" style="margin:0 4px">Os vídeos gravados aparecem em <b>Gravações</b>. Lá você corta, monta e envia.</p>`;
    else if (tab === "grav") body = gravSection();
    else if (tab === "mont") body = editsCard() || `<div class="empty">Nenhum vídeo montado ainda.<br><br>Em <b>Gravações</b>, abra um vídeo, marque as caixinhas dos ralis ou trechos e toque em <b>Montar vídeo</b>.<br><br><button class="btn" data-a="vtab" data-v="grav">Ir para Gravações</button></div>`;
    else body = jogadasCard(() => true) || `<div class="empty">Ainda não há trechos.<br><br>Grave um jogo, marque trechos e diga de quem é cada jogada.</div>`;
    return `<main class="page">
      <div class="top"><button class="back" data-a="home" aria-label="Voltar">${ic("back")}</button><h2>Vídeos</h2></div>
      <nav class="vtabs" role="tablist">${tabs.map(([k, l, n]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? "on" : ""}" data-a="vtab" data-v="${k}">${l}${n !== "" ? `<i>${n}</i>` : ""}</button>`).join("")}</nav>
      <div class="stack">${body}</div>
    ${SEL.bar()}</main>`;
  },
  after() {
    selLongPress(); spaceFill(); THUMB.fill(); edThumbFill();
    document.querySelectorAll("details.rgrp").forEach((el) => (el.ontoggle = () => ((A.ui.rOpen ||= {})[el.dataset.k] = el.open)));
    const q = $("#vfq");
    if (q) q.oninput = () => { // filtra na hora, sem redesenhar a tela (o teclado continua aberto)
      const v = q.value; (A.ui.vfull ||= { per: "all", cuts: false, q: "" }).q = v; const t = v.trim().toLowerCase(); let n = 0;
      document.querySelectorAll(".vcard[data-key]").forEach((el) => { const ok = !t || el.dataset.key.includes(t); el.style.display = ok ? "" : "none"; if (ok) n++; });
      let msg = $("#vfnone"); if (!n && !msg) { q.insertAdjacentHTML("afterend", `<p id="vfnone" class="small mute">Nenhum vídeo com esse filtro.</p>`); } else if (n && msg) msg.remove();
    };
  },
};
ACT.vidMatch = (d, el) => { A.ui.vidId = el.value; A.ui.clips = null; A.ui.vf = null; rerender(); };
ACT.vf = (d, el) => { A.ui.vf[d.k] = el.value; rerender(); };
async function playQueue(idxs) {
  const m = getMatch(A.ui.vidId); const st = E.replay(m); const v = $("#vplayer"); if (!v) return;
  A.ui.playing = true; v.style.display = "";
  const clips = A.ui.clips || [];
  let k = 0;
  const next = async () => {
    if (k >= idxs.length) { v.onended = null; v.ontimeupdate = null; toast("Fim da sequência"); return; }
    const r = st.rallies.find((x) => x.i === idxs[k++]);
    const c0 = clips.find((x) => x.rally === r.i);
    const rg = c0 ? null : rallyRange(m, st, r);
    const vb = rg ? await rebaseMp4(await sessBlob(rg.sid, rg.from, rg.to)) : null;
    const c = c0 || (vb ? { blob: vb } : null);
    v.ontimeupdate = null; v.onended = null;
    if (c) {
      if (v.dataset.blob) URL.revokeObjectURL(v.dataset.blob);
      const u = URL.createObjectURL(c.blob); v.dataset.blob = u; v.src = u;
      v.onended = next; v.play().catch(() => {});
    } else next();
    v.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  next();
}
ACT.playR = (d) => playQueue([+d.i]);
ACT.playCut = async (d) => {
  const c = S.get("va_cuts", []).find((x) => x.id === d.i); const v = $("#vplayerQ") || $("#vplayer");
  if (!c || !v) return;
  A.ui.playing = true; v.style.display = "";
  if (c.sid) {
    const b = await cutBlob(c); if (!b) { toast("Vídeo do corte não encontrado", "bad"); return; }
    if (v.dataset.blob) URL.revokeObjectURL(v.dataset.blob);
    const u = URL.createObjectURL(b); v.dataset.blob = u; v.src = u; v.onended = null; v.play().catch(() => {});
    v.scrollIntoView({ behavior: "smooth", block: "center" }); return;
  }
  let k = 0;
  const next = async () => {
    if (k >= c.segs.length) { v.onended = null; toast("Fim do corte"); return; }
    const rec = await VDB.get(c.segs[k++]).catch(() => null);
    if (!rec) return next();
    if (v.dataset.blob) URL.revokeObjectURL(v.dataset.blob);
    const u = URL.createObjectURL(rec.blob); v.dataset.blob = u; v.src = u;
    v.onended = next; v.play().catch(() => {});
  };
  v.scrollIntoView({ behavior: "smooth", block: "center" });
  next();
};
/* Exporta o corte como um único arquivo: toca os trechos em sequência e grava a saída do vídeo (tempo real). */
ACT.dlCut = async (d) => {
  const c = S.get("va_cuts", []).find((x) => x.id === d.i); if (!c) return;
  if (c.sid) {
    const b = await cutBlob(c); if (!b) { toast("Vídeo do corte não encontrado", "bad"); return; }
    const m = getMatch(c.matchId); const when = new Date(c.t1 || Date.now()).toTimeString().slice(0, 5).replace(":", "h");
    await saveFile(c.name ? `${slug(c.name)}.${extOf(b.type)}` : `${slug(sessOf(c.sid)?.name || m?.title || "gravacao")}-trecho-${c.sec}s-${when}.${extOf(b.type)}`, b, b.type); markDl("c", c.id); if (A.route === "videos") rerender(); return;
  }
  if (!c.segs?.length) return;
  if (typeof MediaRecorder === "undefined") { toast("Este navegador não exporta cortes", "bad"); return; }
  const type = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported?.(t)) || "video/webm";
  const v = document.createElement("video");
  v.playsInline = true; v.style.cssText = "position:fixed;width:2px;height:2px;opacity:0;pointer-events:none;left:0;top:0";
  document.body.appendChild(v);
  const urls = [];
  const load = async (k) => {
    const r = await VDB.get(c.segs[k]).catch(() => null);
    if (!r) return false;
    const u = URL.createObjectURL(r.blob); urls.push(u); v.src = u;
    await new Promise((res) => { v.onloadeddata = res; v.onerror = res; });
    return true;
  };
  if (!(await load(0))) { v.remove(); toast("Trecho do corte não encontrado", "bad"); return; }
  const stream = v.captureStream?.();
  if (!stream) { v.remove(); toast("Este navegador não exporta cortes", "bad"); return; }
  const parts = [];
  const rec = new MediaRecorder(stream, { mimeType: type });
  rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const stopped = new Promise((res) => (rec.onstop = res));
  rec.start(1000);
  toast(`Exportando corte de ${c.sec} s. Aguarde cerca de ${c.sec} s`, "", c.sec * 1000 + 1500);
  let k = 0;
  const next = async () => {
    k++;
    if (k >= c.segs.length || !(await load(k))) { setTimeout(() => rec.stop(), 300); return; }
    v.onended = next; v.play().catch(() => {});
  };
  v.onended = next;
  v.play().catch(() => {});
  await stopped;
  v.remove(); urls.forEach((u) => URL.revokeObjectURL(u));
  const blob = new Blob(parts, { type: rec.mimeType || type });
  const ext = blob.type.includes("mp4") ? "mp4" : "webm";
  const m = getMatch(c.matchId);
  const when = new Date(c.t0).toTimeString().slice(0, 5).replace(":", "h");
  await saveFile(`${slug(m?.title || "jogo")}-corte-${c.sec}s-${when}.${ext}`, blob, blob.type);
};
ACT.playQ = async (d) => {
  const c = S.get("va_qclips", []).find((x) => x.id === d.i); const v = $("#vplayerQ2");
  if (!c || !v) return;
  const r = await VDB.get(c.id).catch(() => null);
  if (!r) { toast("Vídeo não encontrado", "bad"); return; }
  if (v.dataset.blob) URL.revokeObjectURL(v.dataset.blob);
  const u = URL.createObjectURL(r.blob); v.dataset.blob = u; v.src = u;
  v.style.display = ""; v.play().catch(() => {});
  v.scrollIntoView({ behavior: "smooth", block: "center" });
};
ACT.dlQ = async (d) => {
  const c = S.get("va_qclips", []).find((x) => x.id === d.i); if (!c) return;
  const r = await VDB.get(c.id).catch(() => null); if (!r) { toast("Vídeo não encontrado", "bad"); return; }
  const ext = r.blob.type.includes("mp4") ? "mp4" : "webm";
  await saveFile(`telao-${slug(c.label)}-${new Date(c.t0).toTimeString().slice(0, 5).replace(":", "h")}.${ext}`, r.blob, r.blob.type);
};
ACT.delOldQ = async () => { if (!(await ask("Apagar os vídeos antigos do telão?", "Os vídeos gravados ponto a ponto serão apagados do aparelho. Não dá para recuperar.", "Apagar", true))) return; for (const c of S.get("va_qclips", [])) await VDB.del(c.id).catch(() => {}); S.set("va_qclips", []); toast("Vídeos antigos apagados"); rerender(); };
ACT.delQ = async (d) => { await VDB.del(d.i).catch(() => {}); S.set("va_qclips", S.get("va_qclips", []).filter((x) => x.id !== d.i)); rerender(); };
ACT.delCut = async (d) => { const c0 = S.get("va_cuts", []).find((x) => x.id === d.i); const full = c0?.sid && !sessOf(c0.sid)?.trimmed; if (!(await ask("Apagar este trecho?", full ? "O vídeo completo continua salvo." : "O espaço dele no celular é liberado.", "Apagar", true))) return; S.set("va_cuts", S.get("va_cuts", []).filter((x) => x.id !== d.i)); if (c0?.sid) await sweepSession(c0.sid); toast("Trecho apagado"); rerender(); };
ACT.playAll = () => { const btns = [...document.querySelectorAll("[data-a=playR]")].map((b) => +b.dataset.i); playQueue(btns.reverse().length ? btns.sort((a, b) => a - b) : []); };
ACT.dlR = async (d) => {
  const m = getMatch(A.ui.vidId); const st = E.replay(m); const r = st.rallies.find((x) => x.i === +d.i);
  const c = (A.ui.clips || []).find((x) => x.rally === +d.i);
  let blob = c?.blob; if (!blob && r) { const rg = rallyRange(m, st, r); if (rg) blob = await rebaseMp4(await sessBlob(rg.sid, rg.from, rg.to)); }
  if (!blob) { toast("Vídeo do rali não encontrado", "bad"); return; }
  await saveFile(`${slug(m.title)}-rali-${+d.i + 1}.${extOf(blob.type)}`, blob, blob.type);
};
ACT.dlAll = async () => { for (const b of document.querySelectorAll("[data-a=dlR]")) { await ACT.dlR(b.dataset); await new Promise((r) => setTimeout(r, 600)); } };
