/* ===================== ENVIAR PARA UM AMIGO =====================
   Sem servidor: usa o Drive de quem envia. O vídeo sobe para a pasta Vôlei Análise e é compartilhado só com o
   e-mail do amigo. No app dele aparece em "Para aceitar". Ao aceitar, o vídeo vai para dentro do app dele e o
   arquivo é apagado do Drive de quem enviou. Recusar deixa o vídeo com quem enviou. */
const FRD = {
  list() { return S.get("va_friends", []); },
  me() { return S.get("va_me", null); },
  sent() { return S.get("va_sent", []); },
  setSent(list) { S.set("va_sent", list.slice(-60)); },
  b64e(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); },
  b64d(s) { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))))); },
  /* link de convite: leva o ID do cliente (não é senha) e quem convidou */
  inviteLink() { const me = FRD.me() || {}; return DRV.redirect() + "#convite=" + FRD.b64e({ c: DRV.cid(), n: me.name || "", e: me.email || "" }); },
  catchInvite() {
    const m = location.hash.match(/^#convite=([\w-]+)/); if (!m) return false;
    try {
      const o = FRD.b64d(m[1]);
      if (o.c && /\.apps\.googleusercontent\.com$/.test(o.c)) S.set("va_gcid", o.c);
      if (o.e && /@/.test(o.e) && !FRD.list().some((f) => f.email === o.e)) S.set("va_friends", [...FRD.list(), { name: (o.n || o.e.split("@")[0]).slice(0, 30), email: o.e }]);
      A.ui.invite = o;
    } catch {}
    A.route = "videos"; A.ui.vtab = "grav";
    try { history.replaceState(null, "", location.pathname + "#videos"); } catch {}
    return true;
  },
  welcome() {
    const o = A.ui.invite || {};
    sheet(`<h3>Convite de ${esc(o.n || "um amigo")}</h3><p class="mute" style="margin:4px 0 0">Com isso, os vídeos que ${esc(o.n || "ele")} mandar pelo app aparecem aqui para você aceitar.</p>
      <p class="small mute">Entre com a sua conta Google uma vez. O app só enxerga os vídeos enviados por este app, nada mais do seu Drive.</p>
      <button class="btn pri wide" data-a="frdInbox">${ic("cloud")} Entrar e ver vídeos para aceitar</button>`);
  },
  async whoami() {
    if (FRD.me()?.email) return FRD.me();
    const r = await DRV.api("https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)");
    if (!r.ok) throw new Error("about");
    const u = (await r.json()).user || {}; const me = { name: u.displayName || "", email: u.emailAddress || "" }; S.set("va_me", me); return me;
  },
  /* precisa do Drive ligado e do login; depois do login o app volta e continua daqui */
  need(resume) {
    if (IN_FRAME) { toast("Funciona no app instalado no celular", "bad"); return false; }
    if (!DRV.cid()) { drvSetup(resume); return false; }
    if (!DRV.tok()) {
      A.ui.gSrc = resume;
      sheet(`<h3>Entrar com o Google</h3><p class="mute" style="margin:4px 0 0">Para enviar e receber vídeos de amigos, o app usa o seu Google Drive. Escolha a sua conta e permita; o app volta sozinho.</p>
        <p class="small mute">Se aparecer “O Google não verificou este app”, toque em <b>Continuar</b>.</p>
        <button class="btn pri wide" style="margin-top:10px" data-a="drvLogin">${ic("cloud")} Entrar com o Google</button>`);
      return false;
    }
    return true;
  },
  resume(s) { if (s.act === "send") frdSend(s.src, s.to); else if (s.act === "inbox") ACT.frdInbox(); else if (s.act === "invite") ACT.frdInvite(); },
  q(x) { return encodeURIComponent(x); },
  async listFiles(q) {
    const r = await DRV.api(`https://www.googleapis.com/drive/v3/files?q=${FRD.q(q)}&fields=${FRD.q("files(id,name,size,appProperties,owners(displayName,emailAddress),createdTime)")}&pageSize=100`);
    if (!r.ok) throw new Error("list" + r.status); return (await r.json()).files || [];
  },
  async setStatus(id, status) { const r = await DRV.api(`https://www.googleapis.com/drive/v3/files/${id}?fields=id`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ appProperties: { status, st: String(Date.now()) } }) }); if (!r.ok) throw new Error("status" + r.status); },
};

/* ---------- escolher o amigo ---------- */
ACT.frdGo = () => { const s = A.ui.share; if (!s?.src) return; A.ui.frdSrc = s.src; closeSheet(); frdPick(); };
function frdPick() {
  const fs = FRD.list();
  sheet(`<h3>Enviar para um amigo</h3><p class="small mute" style="margin:2px 0 10px">Ele recebe no app dele e escolhe se aceita. Quando aceitar, você pode apagar daqui.</p>
    <div class="stack" style="gap:8px">${fs.map((f, i) => `<button class="sugrow frdrow" data-a="frdTo" data-n="${i}"><span class="jer">${esc(initials(f.name || f.email))}</span><div class="grow"><b>${esc(f.name || f.email)}</b><span class="small mute">${esc(f.email)}</span></div><span class="btn sm pri">Enviar</span></button>`).join("") || `<p class="mute" style="margin:0">Nenhum amigo cadastrado ainda.</p>`}</div>
    <button class="btn wide" style="margin-top:10px" data-a="frdAdd">${ic("plus")} Adicionar amigo</button>`);
}
ACT.frdTo = (d) => { const f = FRD.list()[+d.n]; if (!f) return; closeSheet(); frdSend(A.ui.frdSrc, f.email); };
ACT.frdAdd = () => {
  sheet(`<h3>Adicionar amigo</h3>
    <label class="field"><span>Nome</span><input type="text" id="frN" maxlength="30" placeholder="Matheus"></label>
    <label class="field" style="margin-top:8px"><span>E-mail do Google dele</span><input type="text" id="frE" inputmode="email" autocomplete="off" placeholder="nome@gmail.com"></label>
    <p class="small mute">Ele também precisa: (1) estar como <b>usuário de teste</b> no seu projeto do Google (o mesmo passo em que você colocou o seu e-mail) e (2) abrir o convite que você manda depois.</p>
    <button class="btn pri wide" data-a="frdAddOk">Salvar</button>`);
};
ACT.frdAddOk = () => {
  const n = ($("#frN")?.value || "").trim(), e = ($("#frE")?.value || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { toast("Confira o e-mail", "bad"); return; }
  S.set("va_friends", [...FRD.list().filter((f) => f.email !== e), { name: (n || e.split("@")[0]).slice(0, 30), email: e }]);
  toast("Amigo salvo", "good");
  if (A.ui.frdSrc) frdPick(); else ACT.frdPanel();
};
ACT.frdDel = (d) => { S.set("va_friends", FRD.list().filter((f) => f.email !== d.e)); ACT.frdPanel(); };
ACT.frdInvite = async () => {
  if (!FRD.need({ act: "invite" })) return;
  try { await FRD.whoami(); } catch {}
  const link = FRD.inviteLink(); const me = FRD.me();
  const text = `${me?.name || "Eu"} te convidou para receber vídeos de vôlei pelo app Vôlei Análise. Abra no Chrome do celular: ${link}`;
  A.ui.invText = text;
  sheet(`<h3>Convidar amigo</h3><p class="mute" style="margin:4px 0 10px">Mande este convite para ele. Abrindo no celular dele, o app já fica pronto para receber os seus vídeos.</p>
    <div class="invbox small">${esc(link)}</div>
    <button class="btn pri wide" style="margin-top:10px" data-a="frdInvSend">${ic("share")} Mandar convite</button>
    <p class="small mute" style="margin:8px 0 0">O link leva só o ID do app (não é senha) e o seu nome e e-mail.</p>`);
};
ACT.frdInvSend = async () => { const t = A.ui.invText; if (!t) return; try { if (navigator.share) { await navigator.share({ text: t }); return; } } catch (e) { if (e?.name === "AbortError") return; } try { await navigator.clipboard.writeText(t); toast("Convite copiado", "good"); } catch { toast("Copie o link acima", "bad"); } };

/* ---------- enviar ---------- */
async function frdSend(src, to) {
  if (!FRD.need({ act: "send", src, to })) return;
  const friend = FRD.list().find((f) => f.email === to) || { name: to, email: to };
  let stop = false; A.ui.gStop = () => (stop = true);
  sheet(`<div class="edmk"><h3>Enviando para ${esc(friend.name)}</h3><div class="edring" id="gRing" style="--p:0"><div><b id="gPct">0%</b><span class="small mute" id="gSub">preparando</span></div></div><p class="small mute">Mantenha o app aberto até terminar.</p><button class="btn ghost" data-a="drvCancel">Cancelar</button></div>`, { sticky: true });
  SCREEN.keepOn();
  const upd = (p, sub) => { const r = $("#gRing"); if (r) r.style.setProperty("--p", Math.round(p * 100)); const t = $("#gPct"); if (t) t.textContent = Math.round(p * 100) + "%"; const s2 = $("#gSub"); if (s2 && sub) s2.textContent = sub; };
  try {
    const me = await FRD.whoami();
    const files = (await drvFiles(src)).filter((f) => f.k !== "img"); if (!files.length) throw new Error("none");
    const tot = files.reduce((a, f) => a + f.blob.size, 0); let base = 0; const sent = FRD.sent();
    for (const f of files) {
      const t0 = f.k === "s" ? sessOf(f.id)?.t0 : f.k === "c" ? S.get("va_cuts", []).find((x) => x.id === f.id)?.t0 : edits().find((x) => x.id === f.id)?.at;
      const title = f.k === "s" ? sessOf(f.id)?.name || "Vídeo completo" : f.k === "c" ? (S.get("va_cuts", []).find((x) => x.id === f.id)?.name || "Trecho") : edits().find((x) => x.id === f.id)?.name || "Vídeo";
      const meta = { description: "Vídeo enviado pelo app Vôlei Análise", appProperties: { volei: "envio", to, from: me.email, fromName: (me.name || me.email).slice(0, 60), title: title.slice(0, 80), status: "pendente", t0: String(t0 || Date.now()) } };
      const res = await DRV.upload(f.blob, f.name, (p) => upd((base + p * f.blob.size) / tot, `${fmtMB(base + p * f.blob.size)} de ${fmtMB(tot)}`), () => stop, meta);
      const pr = await DRV.api(`https://www.googleapis.com/drive/v3/files/${res.id}/permissions?sendNotificationEmail=true&emailMessage=${FRD.q(`${me.name || "Um amigo"} te enviou "${title}" pelo app Vôlei Análise. Abra o app e veja em Vídeos → Gravações → Amigos.`)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "user", role: "writer", emailAddress: to }) });
      if (!pr.ok) throw new Error("perm" + pr.status);
      base += f.blob.size;
      sent.push({ gid: res.id, k: f.k, id: f.id, title, to, toName: friend.name, at: Date.now(), size: f.blob.size, status: "pendente" });
    }
    FRD.setSent(sent);
    if (!["jogo", "placar", "truco"].includes(A.route) && !CAM.on()) SCREEN.release();
    sheet(`<h3>Enviado para ${esc(friend.name)}</h3><p class="mute" style="margin:4px 0 0">${files.length === 1 ? esc(files[0].name) : files.length + " vídeos"} · aguardando ele aceitar.</p>
      <p class="small mute">O Google avisa ele por e-mail. Quando ele aceitar, o vídeo vai para o app dele e sai do seu Drive. Acompanhe em Vídeos → Gravações → Amigos.</p>
      <button class="btn wide" data-a="close">Fechar</button>`);
    if (A.route === "videos") rerender();
  } catch (err) {
    if (!["jogo", "placar", "truco"].includes(A.route) && !CAM.on()) SCREEN.release();
    closeSheet(); const m = err?.message;
    if (m === "cancel") toast("Envio cancelado");
    else if (m === "auth") { toast("O acesso ao Google expirou. Entre de novo.", "bad", 4000); frdSend(src, to); }
    else if (/^perm4/.test(m || "")) toast("O Google não deixou compartilhar com esse e-mail. Confira o e-mail e se ele é usuário de teste no projeto.", "bad", 6000);
    else toast(m === "net" ? "A internet caiu. Tente de novo." : "Não deu para enviar. Tente de novo.", "bad", 5000);
  }
}

/* ---------- painel Amigos: para aceitar, enviados, amigos ---------- */
function frdCard() {
  const fs = FRD.list(), sent = FRD.sent(), inbox = A.ui.inbox || [];
  if (!DRV.cid() && !fs.length && !sent.length) return "";
  const wait = sent.filter((x) => x.status === "pendente").length;
  return `<button class="card frdcard" data-a="frdPanel"><span class="camic">${ic("users")}</span><div class="grow"><b>Amigos</b><span class="small mute">${inbox.length ? `<b class="ball">${inbox.length} para aceitar</b> · ` : ""}${wait ? `${wait} aguardando · ` : ""}${fs.length} ${fs.length === 1 ? "amigo" : "amigos"}</span></div><span class="btn sm">Abrir</span></button>`;
}
ACT.frdPanel = () => {
  A.ui.frdSrc = null;
  const fs = FRD.list(), sent = FRD.sent().slice().reverse(), inbox = A.ui.inbox;
  const st = (x) => x.status === "aceito" ? `<span class="tag ok">aceito</span>` : x.status === "recusado" ? `<span class="tag no">recusado</span>` : `<span class="tag">aguardando</span>`;
  sheet(`<h3>Amigos</h3>
    <div class="row" style="margin:8px 0"><b class="grow">Para aceitar</b><button class="btn sm" data-a="frdInbox">${ic("refresh")} Ver agora</button></div>
    ${inbox == null ? `<p class="small mute" style="margin:0">Toque em Ver agora para buscar vídeos que mandaram para você.</p>` : inbox.length ? inbox.map((f, i) => `<div class="sugrow"><div class="grow"><b>${esc(f.appProperties?.title || f.name)}</b><span class="small mute">de ${esc(f.appProperties?.fromName || f.owners?.[0]?.displayName || "amigo")} · ${fmtMB(+f.size || 0)}</span></div><button class="btn sm pri" data-a="frdAccept" data-n="${i}">Aceitar</button><button class="btn sm ghost" data-a="frdRefuse" data-n="${i}">Recusar</button></div>`).join("") : `<p class="small mute" style="margin:0">Nada para aceitar agora.</p>`}
    <p class="small mute" style="margin:6px 0 0">Recebeu o e-mail do Google mas o vídeo não aparece aqui? Baixe pelo Drive e use <button class="linkbtn" data-a="frdFile">Receber de arquivo</button>.</p>
    ${sent.length ? `<div class="row" style="margin:14px 0 6px"><b class="grow">Enviados</b><button class="btn sm ghost" data-a="frdSent">${ic("refresh")} Atualizar</button></div>${sent.slice(0, 12).map((x) => `<div class="sugrow"><div class="grow"><b>${esc(x.title)}</b><span class="small mute">para ${esc(x.toName || x.to)} · ${sessDay(x.at)}</span></div>${st(x)}${x.status === "aceito" && frdLocal(x) ? `<button class="btn sm no" data-a="frdDelLocal" data-g="${esc(x.gid)}">Apagar daqui</button>` : ""}</div>`).join("")}` : ""}
    <div class="row" style="margin:14px 0 6px"><b class="grow">Seus amigos</b></div>
    ${fs.map((f) => `<div class="sugrow"><span class="jer">${esc(initials(f.name || f.email))}</span><div class="grow"><b>${esc(f.name)}</b><span class="small mute">${esc(f.email)}</span></div><button class="btn sm ghost" data-a="frdDel" data-e="${esc(f.email)}" aria-label="Remover">${ic("x")}</button></div>`).join("") || `<p class="small mute" style="margin:0">Nenhum ainda.</p>`}
    <div class="row" style="margin-top:10px"><button class="btn grow" data-a="frdAdd">${ic("plus")} Adicionar</button><button class="btn grow" data-a="frdInvite">${ic("share")} Convidar</button></div>`);
};
const frdLocal = (x) => (x.k === "s" ? !!sessOf(x.id) && !sessOf(x.id).trimmed : x.k === "c" ? S.get("va_cuts", []).some((c) => c.id === x.id) : edits().some((e) => e.id === x.id));
ACT.frdInbox = async () => {
  if (!FRD.need({ act: "inbox" })) return;
  toast("Procurando vídeos para você…", "", 1500);
  try {
    const me = await FRD.whoami();
    const fs = await FRD.listFiles("sharedWithMe and appProperties has { key='volei' and value='envio' } and trashed=false");
    A.ui.inbox = fs.filter((f) => (f.appProperties?.status || "pendente") === "pendente" && (!f.appProperties?.to || f.appProperties.to.toLowerCase() === (me.email || "").toLowerCase()));
  } catch (e) { if (e?.message === "auth") { FRD.need({ act: "inbox" }); return; } toast("Não deu para buscar agora. Tente de novo.", "bad"); return; }
  ACT.frdPanel(); if (A.route === "videos") rerender();
};
ACT.frdSent = async () => {
  if (!FRD.need({ act: "inbox" })) return;
  try {
    const fs = await FRD.listFiles("'me' in owners and appProperties has { key='volei' and value='envio' } and trashed=false");
    const by = Object.fromEntries(fs.map((f) => [f.id, f]));
    const sent = FRD.sent();
    for (const x of sent) {
      const f = by[x.gid];
      if (f) { x.status = f.appProperties?.status || "pendente"; if (x.status === "aceito") { await DRV.api(`https://www.googleapis.com/drive/v3/files/${x.gid}`, { method: "DELETE" }).catch(() => {}); x.cleaned = true; } }
      else if (x.status === "pendente") x.status = "sumiu";
    }
    FRD.setSent(sent.filter((x) => x.status !== "sumiu"));
    const acc = sent.filter((x) => x.status === "aceito" && frdLocal(x)).length;
    if (acc) toast(`${acc} ${acc === 1 ? "vídeo foi aceito" : "vídeos foram aceitos"}: já pode apagar daqui`, "good", 3500);
  } catch { toast("Não deu para atualizar agora", "bad"); return; }
  ACT.frdPanel();
};
ACT.frdDelLocal = async (d) => {
  const x = FRD.sent().find((s) => s.gid === d.g); if (!x) return;
  if (!(await ask("Apagar do seu celular?", "O seu amigo já aceitou: o vídeo está no app dele.", "Apagar", true))) { ACT.frdPanel(); return; }
  if (x.k === "s") await trimSession(x.id);
  else if (x.k === "c") { const c = S.get("va_cuts", []).find((y) => y.id === x.id); S.set("va_cuts", S.get("va_cuts", []).filter((y) => y.id !== x.id)); if (c?.sid) await sweepSession(c.sid); }
  else { await VDB.del("ed:" + x.id).catch(() => {}); S.set("va_edits", edits().filter((e) => e.id !== x.id)); }
  toast("Apagado do celular", "good"); ACT.frdPanel(); if (A.route === "videos") rerender();
};
ACT.frdRefuse = async (d) => {
  const f = (A.ui.inbox || [])[+d.n]; if (!f) return;
  try { await FRD.setStatus(f.id, "recusado"); A.ui.inbox = A.ui.inbox.filter((x) => x !== f); toast("Recusado. O vídeo continua com quem enviou."); } catch { toast("Não deu para recusar agora", "bad"); }
  ACT.frdPanel(); if (A.route === "videos") rerender();
};
ACT.frdAccept = async (d) => {
  const f = (A.ui.inbox || [])[+d.n]; if (!f) return;
  const total = +f.size || 0;
  sheet(`<div class="edmk"><h3>Recebendo o vídeo</h3><div class="edring" id="gRing" style="--p:0"><div><b id="gPct">0%</b><span class="small mute" id="gSub">${fmtMB(total)}</span></div></div><p class="small mute">Mantenha o app aberto até terminar.</p></div>`, { sticky: true });
  SCREEN.keepOn();
  try {
    const r = await DRV.api(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`); if (!r.ok) throw new Error("get" + r.status);
    const parts = []; let got = 0; const rd = r.body?.getReader?.();
    if (rd) { while (true) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; const p = total ? got / total : 0; const g = $("#gRing"); if (g) g.style.setProperty("--p", Math.round(p * 100)); const t = $("#gPct"); if (t) t.textContent = Math.round(p * 100) + "%"; } }
    else parts.push(new Uint8Array(await r.arrayBuffer()));
    const blob = new Blob(parts, { type: "video/mp4" });
    const ap = f.appProperties || {};
    await importFrag(blob, { title: ap.title || f.name, from: ap.fromName || f.owners?.[0]?.displayName || "", t0: +ap.t0 || Date.now() });
    await FRD.setStatus(f.id, "aceito").catch(() => {});
    A.ui.inbox = A.ui.inbox.filter((x) => x !== f);
    if (!["jogo", "placar", "truco"].includes(A.route) && !CAM.on()) SCREEN.release();
    closeSheet(); toast("Vídeo recebido: está em Gravações", "good", 3000); A.ui.vtab = "grav"; if (A.route === "videos") rerender(); else go("videos");
  } catch (e) {
    if (!["jogo", "placar", "truco"].includes(A.route) && !CAM.on()) SCREEN.release();
    closeSheet(); toast(e?.message === "fmt" ? "Este arquivo não é um vídeo do app" : e?.message === "auth" ? "O acesso ao Google expirou. Entre de novo." : "Não deu para receber agora. Tente de novo.", "bad", 4500);
  }
};
/* alternativa: vídeo do app baixado pelo Drive (ou recebido de outro jeito) */
ACT.frdFile = async () => {
  closeSheet(); const f = await pickFile("video/mp4,video/*"); if (!f) return;
  try { await importFrag(f, { title: f.name.replace(/\.mp4$/i, ""), from: "", t0: f.lastModified || Date.now() }); toast("Vídeo recebido: está em Gravações", "good"); A.ui.vtab = "grav"; if (A.route === "videos") rerender(); else go("videos"); }
  catch (e) { toast(e?.message === "fmt" ? "Este arquivo não é um vídeo feito pelo app. Vídeos de câmera abrem em Abrir vídeo da câmera." : "Não deu para receber este arquivo", "bad", 5000); }
};
/* MP4 feito pelo app (fragmentado) → gravação dentro do app, pedaço por pedaço, sem refazer a imagem */
async function importFrag(blob, meta) {
  let o = 0, headEnd = 0, frags = [], cur = null;
  while (o + 8 <= blob.size) {
    const h = new Uint8Array(await blob.slice(o, o + 16).arrayBuffer()); const dv = new DataView(h.buffer);
    let size = dv.getUint32(0); const t = String.fromCharCode(h[4], h[5], h[6], h[7]);
    if (size === 1) size = Number(dv.getBigUint64(8)); if (size === 0) size = blob.size - o; if (size < 8) break;
    if (t === "moov") headEnd = o + size;
    if (t === "moof") cur = { o };
    if (t === "mdat" && cur) { cur.end = o + size; frags.push(cur); cur = null; }
    o += size;
  }
  if (!headEnd || !frags.length) throw new Error("fmt");
  const init = new Uint8Array(await blob.slice(0, headEnd).arrayBuffer()); const H = MP4J.header(init);
  if (H.vid == null || !H.trex[H.vid]) throw new Error("fmt");
  const vts = H.tracks[H.vid].ts; let first = null; const ends = [];
  for (const f of frags) {
    const u8 = new Uint8Array(await blob.slice(f.o, f.end).arrayBuffer());
    const fr = MP4J.frags(u8, H)[0]; const tv = fr?.trafs.find((t) => t.id === H.vid);
    if (!tv) { ends.push(ends.at(-1) ?? 0); continue; }
    if (first == null) first = tv.dt / vts;
    ends.push((tv.dt + tv.samples.reduce((a, s) => a + s.dur, 0)) / vts - first);
  }
  const sid = "r" + Date.now(); const t0 = meta.t0 || Date.now();
  await VDB.put({ id: "ch:" + sid + ":000000", kind: "ch", sid, n: 0, t: t0, blob: new Blob([init], { type: "video/mp4" }) });
  let bytes = 0;
  for (const [k, f] of frags.entries()) { const b = blob.slice(f.o, f.end, "video/mp4"); bytes += b.size; await VDB.put({ id: "ch:" + sid + ":" + String(k + 1).padStart(6, "0"), kind: "ch", sid, n: k + 1, t: t0 + ends[k] * 1000, blob: b }); }
  const sess = { id: sid, owner: "rx", t0, ts: [t0, ...ends.map((e) => t0 + e * 1000)], mime: "video/mp4", bytes, name: (meta.title || "Vídeo recebido").slice(0, 40), from: meta.from || "", rx: Date.now() };
  S.set("va_sess", [...S.get("va_sess", []), sess]);
  return sess;
}
