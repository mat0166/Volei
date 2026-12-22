/* ===================== MP4, ENVIO, JOGADORES, MONTADOS, RESUMO, GOOGLE DRIVE ===================== */

/* ---------- juntar trechos num MP4 só, sem refazer a imagem ----------
   A gravação é um MP4 fragmentado (cabeçalho + pares moof/mdat de ~1 s, todos no mesmo formato).
   Para juntar, copiamos as amostras de cada trecho e reescrevemos só os tempos.
   Câmera lenta = mesmas imagens com duração maior (sem recodificar). Som: mantido, tirado ou removido no trecho lento. */
const MP4J = (() => {
  const T = (u8, o) => String.fromCharCode(u8[o + 4], u8[o + 5], u8[o + 6], u8[o + 7]);
  function each(u8, dv, from, to, fn) {
    let o = from;
    while (o + 8 <= to) {
      let size = dv.getUint32(o), hdr = 8;
      if (size === 1) { size = Number(dv.getBigUint64(o + 8)); hdr = 16; }
      if (size === 0) size = to - o;
      if (size < 8 || o + size > to) return;
      fn(o, size, hdr, T(u8, o));
      o += size;
    }
  }
  const view = (u8) => new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  /* cabeçalho (ftyp + moov) do primeiro pedaço de uma gravação */
  function header(u8) {
    const dv = view(u8); const H = { u8, ftyp: null, moov: null, tracks: {}, trex: {} };
    each(u8, dv, 0, u8.length, (o, sz, h, t) => {
      if (t === "ftyp") H.ftyp = u8.slice(o, o + sz);
      if (t !== "moov") return;
      H.moov = { o, sz, h };
      each(u8, dv, o + h, o + sz, (o2, sz2, h2, t2) => {
        if (t2 === "trak") {
          const tr = { o: o2, sz: sz2 };
          each(u8, dv, o2 + h2, o2 + sz2, (o3, sz3, h3, t3) => {
            if (t3 === "tkhd") tr.id = dv.getUint32(o3 + h3 + (u8[o3 + h3] === 1 ? 20 : 12));
            if (t3 === "mdia") each(u8, dv, o3 + h3, o3 + sz3, (o4, sz4, h4, t4) => {
              if (t4 === "mdhd") tr.ts = dv.getUint32(o4 + h4 + (u8[o4 + h4] === 1 ? 20 : 12));
              if (t4 === "hdlr") tr.hd = String.fromCharCode(...u8.subarray(o4 + h4 + 8, o4 + h4 + 12));
              if (t4 === "minf") each(u8, dv, o4 + h4, o4 + sz4, (o5, sz5, h5, t5) => {
                if (t5 === "stbl") each(u8, dv, o5 + h5, o5 + sz5, (o6, sz6, h6, t6) => { if (t6 === "stsd") tr.stsd = Array.from(u8.subarray(o6, o6 + sz6)).join(","); });
              });
            });
          });
          if (tr.id != null) H.tracks[tr.id] = tr;
        }
        if (t2 === "mvex") each(u8, dv, o2 + h2, o2 + sz2, (o3, sz3, h3, t3) => {
          if (t3 !== "trex") return; const b = o3 + h3 + 4;
          H.trex[dv.getUint32(b)] = { o: o3, sz: sz3, dur: dv.getUint32(b + 8), size: dv.getUint32(b + 12), flags: dv.getUint32(b + 16) };
        });
      });
    });
    H.vid = Object.values(H.tracks).find((x) => x.hd === "vide")?.id;
    H.aud = Object.values(H.tracks).find((x) => x.hd === "soun")?.id;
    return H;
  }
  function box(type, parts) {
    const len = 8 + parts.reduce((a, p) => a + p.length, 0); const out = new Uint8Array(len); const dv = view(out);
    dv.setUint32(0, len); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    let p = 8; for (const x of parts) { out.set(x, p); p += x.length; } return out;
  }
  /* moov sem a faixa de som (vídeo todo sem som) */
  function moovWithout(H, dropId) {
    const u8 = H.u8, dv = view(u8), m = H.moov; const kids = [];
    each(u8, dv, m.o + m.h, m.o + m.sz, (o, sz, h, t) => {
      if (t === "trak" && H.tracks[dropId]?.o === o) return;
      if (t === "mvex") { const k2 = []; each(u8, dv, o + h, o + sz, (o2, sz2, h2, t2) => { if (!(t2 === "trex" && H.trex[dropId]?.o === o2)) k2.push(u8.subarray(o2, o2 + sz2)); }); kids.push(box("mvex", k2)); return; }
      kids.push(u8.subarray(o, o + sz));
    });
    return box("moov", kids);
  }
  /* lê os fragmentos (moof + mdat) e devolve as amostras de cada faixa */
  function frags(u8, H) {
    const dv = view(u8); const out = []; let moof = null;
    each(u8, dv, 0, u8.length, (o, sz, h, t) => {
      if (t === "moof") moof = { o, sz, h };
      else if (t === "mdat" && moof) { out.push(parseMoof(u8, dv, moof, H)); moof = null; }
    });
    return out;
  }
  function parseMoof(u8, dv, m, H) {
    const trafs = []; let prevEnd = m.o;
    each(u8, dv, m.o + m.h, m.o + m.sz, (o, sz, h, t) => {
      if (t !== "traf") return;
      let id = null, tf = 0, base = null, dDur, dSize, dFlags, dt = 0; const runs = [];
      each(u8, dv, o + h, o + sz, (o2, sz2, h2, t2) => {
        const b = o2 + h2;
        if (t2 === "tfhd") { tf = dv.getUint32(b) & 0xffffff; id = dv.getUint32(b + 4); let p = b + 8; if (tf & 1) { p += 8; } if (tf & 2) p += 4; if (tf & 8) { dDur = dv.getUint32(p); p += 4; } if (tf & 0x10) { dSize = dv.getUint32(p); p += 4; } if (tf & 0x20) { dFlags = dv.getUint32(p); p += 4; } }
        if (t2 === "tfdt") dt = u8[b] === 1 ? Number(dv.getBigUint64(b + 4)) : dv.getUint32(b + 4);
        if (t2 === "trun") runs.push(b);
      });
      if (id == null) return;
      base = tf & 0x20000 ? m.o : prevEnd;
      const tx = H.trex[id] || {}; if (dDur == null) dDur = tx.dur || 0; if (dSize == null) dSize = tx.size || 0; if (dFlags == null) dFlags = tx.flags || 0;
      const samples = []; let next = base;
      for (const b of runs) {
        const ver = u8[b], fl = dv.getUint32(b) & 0xffffff, n = dv.getUint32(b + 4); let p = b + 8, off = next, first = null;
        if (fl & 1) { off = base + dv.getInt32(p); p += 4; }
        if (fl & 4) { first = dv.getUint32(p); p += 4; }
        for (let i = 0; i < n; i++) {
          let dur = dDur, size = dSize, flags = i === 0 && first != null ? first : dFlags, cto = 0;
          if (fl & 0x100) { dur = dv.getUint32(p); p += 4; }
          if (fl & 0x200) { size = dv.getUint32(p); p += 4; }
          if (fl & 0x400) { flags = dv.getUint32(p); p += 4; }
          if (fl & 0x800) { cto = ver ? dv.getInt32(p) : dv.getUint32(p); p += 4; }
          if (off + size > u8.length) break;
          samples.push({ dur, size, flags, cto, sync: !(flags & 0x10000), data: u8.subarray(off, off + size) });
          off += size;
        }
        next = off;
      }
      prevEnd = next;
      trafs.push({ id, dt, samples });
    });
    return { trafs };
  }
  /* escreve um fragmento novo: moof (tempos novos) + mdat (as mesmas amostras) */
  function frag(seq, trafs) {
    const tl = trafs.map((t) => 8 + 16 + 20 + 20 + 16 * t.samples.length);
    const moofLen = 8 + 16 + tl.reduce((a, b) => a + b, 0);
    const dataLen = trafs.reduce((a, t) => a + t.samples.reduce((x, s) => x + s.size, 0), 0);
    const hd = new Uint8Array(moofLen + 8); const dv = view(hd); let p = 0;
    const tag = (s) => { for (let i = 0; i < 4; i++) hd[p + 4 + i] = s.charCodeAt(i); };
    dv.setUint32(p, moofLen); tag("moof"); p += 8;
    dv.setUint32(p, 16); tag("mfhd"); dv.setUint32(p + 8, 0); dv.setUint32(p + 12, seq); p += 16;
    let dataOff = moofLen + 8;
    trafs.forEach((t, k) => {
      dv.setUint32(p, tl[k]); tag("traf"); p += 8;
      dv.setUint32(p, 16); tag("tfhd"); dv.setUint32(p + 8, 0x020000); dv.setUint32(p + 12, t.id); p += 16;
      dv.setUint32(p, 20); tag("tfdt"); dv.setUint32(p + 8, 0x01000000); dv.setBigUint64(p + 12, BigInt(Math.max(0, Math.round(t.dt)))); p += 20;
      dv.setUint32(p, 20 + 16 * t.samples.length); tag("trun"); dv.setUint32(p + 8, 0x01000f01); dv.setUint32(p + 12, t.samples.length); dv.setInt32(p + 16, dataOff); p += 20;
      for (const s of t.samples) { dv.setUint32(p, s.dur); dv.setUint32(p + 4, s.size); dv.setUint32(p + 8, s.flags); dv.setInt32(p + 12, s.cto); p += 16; dataOff += s.size; }
    });
    dv.setUint32(p, dataLen + 8); tag("mdat");
    return [hd, ...trafs.flatMap((t) => t.samples.map((s) => s.data))];
  }
  async function readRange(sid, from, to) {
    const cs = (await VDB.list("ch:" + sid)).sort((a, b) => a.n - b.n);
    const head = cs[0]?.n === 0 ? cs[0] : null;
    const body = cs.filter((c) => c.n >= from && c.n <= to);
    return { head, body };
  }
  /* items: [{sid, from, to, speed, mute}] · opt: {mute, onStep} → {blob, sec} */
  async function join(items, opt = {}) {
    const heads = {};
    for (const it of items) if (!heads[it.sid]) {
      const { head } = await readRange(it.sid, 0, -1);
      if (!head) throw new Error("head");
      heads[it.sid] = header(new Uint8Array(await head.blob.arrayBuffer()));
    }
    const H0 = heads[items[0].sid];
    if (!H0.moov || H0.vid == null) throw new Error("fmt");
    for (const H of Object.values(heads)) {
      if (H.vid !== H0.vid || H.tracks[H.vid]?.stsd !== H0.tracks[H0.vid]?.stsd || H.tracks[H.vid]?.ts !== H0.tracks[H0.vid]?.ts) throw new Error("mix");
      if (!opt.mute && (H.aud !== H0.aud || (H.aud != null && H.tracks[H.aud]?.stsd !== H0.tracks[H0.aud]?.stsd))) throw new Error("mix");
    }
    const parts = [H0.ftyp || new Uint8Array(0), opt.mute && H0.aud != null ? moovWithout(H0, H0.aud) : H0.u8.subarray(H0.moov.o, H0.moov.o + H0.moov.sz)];
    let cursor = 0, seq = 1, k = 0;
    for (const it of items) {
      opt.onStep?.(k++, items.length);
      const H = heads[it.sid]; const { body } = await readRange(it.sid, it.from, it.to);
      if (!body.length) continue;
      const u8 = new Uint8Array(await new Blob(body.map((c) => c.blob)).arrayBuffer());
      const fr = frags(u8, H);
      const vts = H.tracks[H.vid].ts;
      let vStart = null;
      for (const f of fr) for (const t of f.trafs) if (t.id === H.vid) { let x = t.dt; for (const s of t.samples) { if (vStart == null && s.sync) vStart = x / vts; x += s.dur; } }
      if (vStart == null) continue;
      const m = 1 / (it.speed || 1);
      const keepAud = H.aud != null && !opt.mute && !it.mute && m === 1;
      let end = 0; const itemParts = [];
      for (const f of fr) {
        const out = [];
        for (const t of f.trafs) {
          const isV = t.id === H.vid; if (!isV && !(t.id === H.aud && keepAud)) continue;
          const ts = H.tracks[t.id].ts; let x = t.dt, firstT = null; const keep = [];
          for (const s of t.samples) { const st = x / ts; x += s.dur; if (st < vStart - 1e-6) continue; if (firstT == null) firstT = st; keep.push(s); }
          if (!keep.length) continue;
          const mul = isV ? m : 1;
          const ss = mul === 1 ? keep : keep.map((s) => ({ ...s, dur: Math.round(s.dur * mul), cto: Math.round(s.cto * mul) }));
          const rel = (firstT - vStart) * mul;
          out.push({ id: t.id, dt: (rel + cursor) * ts, samples: ss });
          end = Math.max(end, rel + ss.reduce((a, s) => a + s.dur, 0) / ts);
        }
        if (out.length) itemParts.push(...frag(seq++, out));
      }
      if (itemParts.length) parts.push(new Blob(itemParts));
      cursor += end;
    }
    opt.onStep?.(items.length, items.length);
    return { blob: new Blob(parts, { type: "video/mp4" }), sec: cursor };
  }
  return { join, header, frags, frag, box };
})();

/* ---------- Enviar para… (YouTube, Drive, WhatsApp): usa a janela de compartilhar do Android ---------- */
function sendSheet(list, opts = {}) {
  const files = list.map((x) => new File([x.blob], x.name, { type: x.blob.type || "video/mp4" }));
  const tot = files.reduce((a, f) => a + f.size, 0);
  const LIM = 50 * 1024 * 1024; // limite do Chrome para compartilhar arquivos (e no máximo 10 arquivos)
  const tooBig = tot > LIM - 64 * 1024 || files.length > 10;
  const can = !tooBig && !IN_FRAME && !!navigator.canShare && (() => { try { return navigator.canShare({ files }); } catch { return false; } })();
  const cell = navigator.connection?.type === "cellular";
  const isImg = files.every((f) => f.type.startsWith("image/"));
  A.ui.share = { files, list, done: opts.done, src: opts.src };
  const drv = !IN_FRAME && opts.src && !isImg ? `<button class="btn pri wide drvbtn" data-a="drvGo" style="margin-top:8px">Salvar no meu Drive<small>qualquer tamanho, qualidade original</small></button>` : "";
  const frd = !IN_FRAME && opts.src && !isImg ? `<button class="btn wide" data-a="frdGo" style="margin-top:8px">${ic("users")} Enviar para um amigo</button>` : "";
  const other = can ? `<button class="btn ${isImg ? "pri" : ""} wide" data-a="shareGo" style="margin-top:8px">${ic("share")} ${isImg ? "Compartilhar" : "Mandar por outro app"}</button>` : "";
  sheet(`<h3>${esc(opts.title || (files.length > 1 ? `Enviar ${files.length} ${isImg ? "imagens" : "vídeos"}` : `Enviar ${isImg ? "imagem" : "vídeo"}`))}</h3>
    <p class="small mute" style="margin:2px 0 10px">${files.length === 1 ? esc(files[0].name) + " · " : ""}${fmtMB(tot)}</p>
    ${cell && !isImg && drv ? `<div class="sendwarn">${ic("bolt")} Você está nos dados móveis. Salvar no Drive usa cerca de ${fmtMB(tot)} do seu plano. No Wi-Fi não gasta.</div>` : ""}
    ${drv}${frd}${isImg ? other : ""}
    <button class="btn wide" data-a="shareDl" style="margin-top:8px">${ic("down")} ${isImg ? "Salvar no celular" : "Baixar no celular"}</button>
    ${isImg ? "" : other}${!isImg && !can && !tooBig ? "" : !isImg && tooBig && !IN_FRAME ? `<p class="small mute" style="margin:8px 0 0">Vídeos acima de 50 MB não passam para outros apps por aqui. Use o Drive ou baixe.</p>` : ""}`);
}
ACT.shareGo = async () => {
  const s = A.ui.share; if (!s) return;
  try { await navigator.share({ files: s.files }); closeSheet(); s.done?.("sent"); toast("Arquivo entregue ao app escolhido", "good"); if (A.route === "videos") rerender(); }
  catch (e) { if (e?.name !== "AbortError") toast(`Não deu para enviar (${e?.name || "erro"}). Baixe e envie pelo app do YouTube ou Drive.`, "bad", 4000); }
};
ACT.shareDl = async () => { const s = A.ui.share; if (!s) return; closeSheet(); for (const x of s.list) { await saveFile(x.name, x.blob, x.blob.type); await new Promise((r) => setTimeout(r, 500)); } s.done?.("dl"); if (A.route === "videos") rerender(); };
const sessFileName = (s, b) => { const m = getMatch(s.owner); const when = new Date(s.t0); const tag = `${when.toISOString().slice(0, 10)}-${String(when.getHours()).padStart(2, "0")}h${String(when.getMinutes()).padStart(2, "0")}`; return `${slug(s.name || m?.title || "gravacao")}-completo-${tag}.${extOf(b.type)}`; };
const cutFileName = (c, b) => { const m = getMatch(c.matchId); const when = new Date(c.t1 || Date.now()).toTimeString().slice(0, 5).replace(":", "h"); return c.name ? `${slug(c.name)}.${extOf(b.type)}` : `${slug(sessOf(c.sid)?.name || m?.title || "gravacao")}-trecho-${c.sec}s-${when}.${extOf(b.type)}`; };
const markSent = (k, id, how) => { const key = k === "s" ? "va_sess" : k === "c" ? "va_cuts" : "va_edits"; S.set(key, S.get(key, []).map((x) => (x.id === id ? { ...x, dl: Date.now(), ...(how === "sent" || how === "drive" ? { sent: Date.now() } : {}) } : x))); };
ACT.sendSess = async (d) => {
  const s = sessOf(d.i); if (!s) return; toast("Preparando o vídeo…", "", 2000);
  const b = await sessBlob(d.i); if (!b) { toast("Vídeo não encontrado", "bad"); return; }
  sendSheet([{ blob: b, name: sessFileName(s, b) }], { src: [["s", s.id]], done: (how) => markSent("s", s.id, how) });
};
ACT.sendCut = async (d) => {
  const c = S.get("va_cuts", []).find((x) => x.id === d.i); if (!c) return;
  if (A.ui.trim?.dirty) trimApply();
  const b = await cutBlob(c); if (!b) { toast("Vídeo do trecho não encontrado", "bad"); return; }
  if (A.ui.trim?.url) URL.revokeObjectURL(A.ui.trim.url); A.ui.trim = null;
  sendSheet([{ blob: b, name: cutFileName(c, b) }], { src: [["c", c.id]], done: (how) => markSent("c", c.id, how) });
};
ACT.selSend = async () => {
  const ss = SEL.ids("s").filter((id) => !sessOf(id)?.trimmed), cs = SEL.ids("c").map((id) => S.get("va_cuts", []).find((x) => x.id === id)).filter((c) => c?.sid);
  if (!ss.length && !cs.length) { toast("Nada para enviar"); return; }
  toast("Preparando…", "", 2000);
  const list = [], marks = [];
  for (const id of ss) { const b = await sessBlob(id); if (b) { list.push({ blob: b, name: sessFileName(sessOf(id), b) }); marks.push(["s", id]); } }
  for (const c of cs) { const b = await cutBlob(c); if (b) { list.push({ blob: b, name: cutFileName(c, b) }); marks.push(["c", c.id]); } }
  const st = SEL.st(); st.on = false; st.s = {}; st.c = {};
  sendSheet(list, { src: marks, done: (how) => marks.forEach(([k, id]) => markSent(k, id, how)) });
};

/* ---------- jogadores dos trechos ---------- */
function rosterAll() {
  const seen = new Map();
  for (const t of A.teams) for (const p of t.players || []) if (p.name && !seen.has(p.name.toLowerCase())) seen.set(p.name.toLowerCase(), { name: p.name, num: p.num || "" });
  for (const n of S.get("va_vplayers", [])) if (!seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), { name: n, num: "" });
  for (const c of S.get("va_cuts", [])) if (c.who && !seen.has(c.who.toLowerCase())) seen.set(c.who.toLowerCase(), { name: c.who, num: "" });
  return [...seen.values()];
}
const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("");
const jersey = (p, on, extra = "") => `<span class="jer ${on ? "on" : ""}" ${extra}>${p.num ? esc(p.num) : esc(initials(p.name))}</span>`;
function whoRow(c) {
  const ps = rosterAll();
  return `<div class="field"><span>De quem é a jogada?</span><div class="whorow">${ps.map((p) => `<button class="whob ${c.who === p.name ? "on" : ""}" data-a="cutWho" data-i="${esc(c.id)}" data-v="${esc(p.name)}">${jersey(p, c.who === p.name)}<span>${esc(p.name)}</span></button>`).join("")}<button class="whob" data-a="cutWhoNew" data-i="${esc(c.id)}"><span class="jer">${ic("plus")}</span><span>Novo</span></button></div></div>`;
}
const whoRedraw = (id) => { const el = $("#whoBox"); const c = S.get("va_cuts", []).find((x) => x.id === id); if (el && c) el.innerHTML = whoRow(c); };
ACT.cutWho = (d) => { const cuts = S.get("va_cuts", []); const c = cuts.find((x) => x.id === d.i); if (!c) return; c.who = c.who === d.v ? undefined : d.v; S.set("va_cuts", cuts); whoRedraw(d.i); toast(c.who ? `Jogada de ${c.who}` : "Jogador removido"); };
ACT.cutWhoNew = async (d) => {
  const keep = A.ui.trim; A.ui.trim = null; closeSheet();
  const v = await askText("Nome do jogador", "", "Ex.: Matheus"); const name = (v || "").slice(0, 24);
  if (name) { S.set("va_vplayers", [...new Set([...S.get("va_vplayers", []), name])]); const cuts = S.get("va_cuts", []); const c = cuts.find((x) => x.id === d.i); if (c) { c.who = name; S.set("va_cuts", cuts); } }
  if (keep?.url) URL.revokeObjectURL(keep.url);
  ACT.openCut({ i: d.i });
};
function jogadasCard(filter) {
  const cuts = visCuts().filter((c) => c.sid && filter(c));
  const tagged = cuts.filter((c) => c.who);
  if (!cuts.length) return "";
  const ps = rosterAll().filter((p) => tagged.some((c) => c.who === p.name));
  const sel = A.ui.jog && ps.some((p) => p.name === A.ui.jog) ? A.ui.jog : null;
  const mine = sel ? tagged.filter((c) => c.who === sel).sort((a, b) => (a.at || a.t0) - (b.at || b.t0)) : [];
  const groups = []; for (const c of mine) { let g = groups.find((x) => x.sid === c.sid); if (!g) groups.push((g = { sid: c.sid, list: [] })); g.list.push(c); }
  const head = `<div class="row" style="align-items:center"><b class="grow">Jogadas por jogador</b>${tagged.length ? `<span class="small mute">${tagged.length} de ${cuts.length} trechos com nome</span>` : ""}</div>`;
  if (!ps.length) return `<div class="card stack">${head}<p class="small mute" style="margin:0">Toque num trecho e escolha “De quem é a jogada?”. Depois as jogadas de cada um aparecem juntas aqui.</p></div>`;
  return `<div class="card stack">${head}
    <div class="jerrow">${ps.map((p) => `<button class="jerb" data-a="jogPick" data-v="${esc(p.name)}">${jersey(p, p.name === sel)}<span>${esc(p.name)}</span></button>`).join("")}</div>
    ${sel ? `<video id="vplayerJ" controls playsinline style="width:100%;max-height:50dvh;background:#000;border-radius:12px;display:none"></video>
      ${groups.map((g) => { const s = sessOf(g.sid); return `<div class="stack" style="gap:6px"><span class="small mute">${esc(s?.name || (s ? sessDay(s.t0) : "Trechos guardados"))}</span><div class="cutgrid">${g.list.map(cutChip).join("")}</div></div>`; }).join("")}
      <div class="row"><button class="btn pri grow" data-a="jogSeq">${ic("play")} Assistir em sequência</button><button class="btn grow" data-a="jogEdit">${ic("film")} Montar vídeo</button></div>`
    : `<p class="small mute" style="margin:0">Escolha um jogador para ver todas as jogadas dele, de todos os jogos.</p>`}
  </div>`;
}
ACT.jogPick = (d) => { A.ui.jog = A.ui.jog === d.v ? null : d.v; rerender(); };
const jogCuts = () => visCuts().filter((c) => c.sid && c.who === A.ui.jog).sort((a, b) => (a.at || a.t0) - (b.at || b.t0));
ACT.jogSeq = async () => {
  const list = jogCuts(); const v = $("#vplayerJ"); if (!v || !list.length) return;
  v.style.display = ""; let k = 0;
  const next = async () => {
    if (k >= list.length) { v.onended = null; toast("Fim das jogadas"); return; }
    const b = await cutBlob(list[k++]); if (!b) return next();
    if (v.dataset.blob) URL.revokeObjectURL(v.dataset.blob);
    const u = URL.createObjectURL(b); v.dataset.blob = u; v.src = u; v.onended = next; v.play().catch(() => {});
    toast(`Jogada ${k} de ${list.length}`, "", 1500);
  };
  v.scrollIntoView({ behavior: "smooth", block: "center" }); next();
};
ACT.jogEdit = () => edStart(jogCuts().map((c) => c.id), `Jogadas de ${A.ui.jog}`);

/* ---------- vídeos montados ---------- */
const edits = () => S.get("va_edits", []);
function editsCard() {
  const list = edits().sort((a, b) => b.at - a.at); const dr = S.get("va_ed_draft", null);
  const draft = dr?.items?.length ? `<div class="sugrow"><div class="grow"><b>Montagem em andamento</b><span class="small mute">${esc(dr.name || "Sem nome")} · ${dr.items.length} ${dr.items.length === 1 ? "corte" : "cortes"}</span></div><button class="btn sm pri" data-a="edOpen">Continuar</button></div>` : "";
  if (!list.length && !draft) return "";
  return `<div class="card stack"><b>Vídeos montados</b>${draft}
    ${list.length ? `<video id="vplayerE" controls playsinline style="width:100%;max-height:50dvh;background:#000;border-radius:12px;display:none"></video>` : ""}
    ${list.map((e) => `<div class="edrow"><button class="edth" data-a="edWatch" data-i="${e.id}" data-eth="${e.id}" aria-label="Assistir">${ic("play")}<span>${mmss(e.sec * 1000)}</span></button><div class="grow"><b>${esc(e.name)}</b>${e.sent ? ` <span class="dlbadge">enviado</span>` : e.dl ? ` <span class="dlbadge">baixado</span>` : ""}<span class="small mute">${sessDay(e.at)} · ${e.n} ${e.n === 1 ? "corte" : "cortes"} · ${fmtMB(e.bytes)}</span></div>
      <button class="ibtn" data-a="edSend" data-i="${e.id}" aria-label="Enviar">${ic("share")}</button><button class="ibtn ghost" data-a="edDel" data-i="${e.id}" aria-label="Apagar">${ic("trash")}</button></div>`).join("")}</div>`;
}
/* miniatura dos vídeos montados (um quadro do começo), guardada no app */
const EDTHUMB = { mem: {}, busy: false };
async function edThumbFill() {
  if (EDTHUMB.busy) return; EDTHUMB.busy = true;
  try {
    for (const el of document.querySelectorAll(".edth[data-eth]:not([data-done])")) {
      const id = el.dataset.eth; el.dataset.done = 1;
      let u = EDTHUMB.mem[id];
      if (!u) {
        const c = await VDB.get("th:e:" + id).catch(() => null);
        if (c?.blob) u = URL.createObjectURL(c.blob);
        else {
          const b = await edBlob(id); if (!b) continue;
          const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(b);
          await new Promise((r) => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 4000); });
          const src = v.src; let blob = null, dark = true;
          if (v.videoWidth > 0) {
            const cv = document.createElement("canvas"); cv.width = 160; cv.height = Math.round((160 * v.videoHeight) / v.videoWidth) || 90; const g = cv.getContext("2d");
            for (const t of [0.6, 2]) { // quadro preto (vídeo ainda não pintado): tenta mais à frente
              try { v.currentTime = Math.min(t, (v.duration || 1) / 2); await new Promise((r) => { v.onseeked = r; setTimeout(r, 2000); }); } catch {}
              await new Promise((r) => setTimeout(r, 120));
              g.drawImage(v, 0, 0, cv.width, cv.height); const px = g.getImageData(0, 0, cv.width, cv.height).data; let sum = 0; for (let i = 0; i < px.length; i += 16) sum += px[i] + px[i + 1] + px[i + 2];
              dark = sum / (px.length / 16) / 3 < 6; if (!dark) break;
            }
            blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.7));
          }
          v.removeAttribute("src"); v.load(); URL.revokeObjectURL(src);
          if (!blob || dark) continue; // sem quadro bom: fica o ícone e tenta de novo na próxima vez
          await VDB.put({ id: "th:e:" + id, kind: "th", blob }).catch(() => {});
          u = URL.createObjectURL(blob);
        }
        EDTHUMB.mem[id] = u;
      }
      document.querySelectorAll(`.edth[data-eth="${id}"]`).forEach((x) => (x.style.backgroundImage = `url("${u}")`));
    }
  } finally { EDTHUMB.busy = false; }
}
const edBlob = async (id) => (await VDB.get("ed:" + id).catch(() => null))?.blob || null;
/* (nome próprio: ACT.edPlay é o ▶ do editor) */
ACT.edWatch = async (d) => { const v = $("#vplayerE"); const b = await edBlob(d.i); if (!v || !b) { toast("Vídeo não encontrado", "bad"); return; } if (v.dataset.blob) URL.revokeObjectURL(v.dataset.blob); const u = URL.createObjectURL(b); v.dataset.blob = u; v.src = u; v.style.display = ""; v.play().catch(() => {}); v.scrollIntoView({ behavior: "smooth", block: "center" }); };
ACT.edSend = async (d) => { const e = edits().find((x) => x.id === d.i); const b = await edBlob(d.i); if (!e || !b) { toast("Vídeo não encontrado", "bad"); return; } sendSheet([{ blob: b, name: slug(e.name) + ".mp4" }], { src: [["e", e.id]], done: (how) => markSent("e", e.id, how) }); };
ACT.edDel = async (d) => { const e = edits().find((x) => x.id === d.i); if (!e || !(await ask("Apagar este vídeo montado?", "Os cortes usados nele continuam salvos.", "Apagar", true))) return; await VDB.del("ed:" + d.i).catch(() => {}); await VDB.del("th:e:" + d.i).catch(() => {}); if (EDTHUMB.mem[d.i]) { URL.revokeObjectURL(EDTHUMB.mem[d.i]); delete EDTHUMB.mem[d.i]; } S.set("va_edits", edits().filter((x) => x.id !== d.i)); toast("Vídeo montado apagado"); rerender(); };

/* (o núcleo do editor fica em 21-editor.js) */
/* ---------- resumo da partida como imagem ---------- */
async function summaryPng(m) {
  const st = E.replayCached(m); const lines = E.playerLines(m, "us"); const tl = E.teamLine(lines);
  const top = [...lines].sort((a, b) => b.p - a.p)[0];
  const er = E.errorTypes(st.rallies, "us");
  const pas = tl.Passe, pasN = pas.A + pas.B + pas.C + pas.e;
  try { await Promise.race([Promise.all(["700 120px 'Saira Condensed'", "700 40px Manrope", "500 30px Manrope"].map((f) => document.fonts?.load?.(f))), new Promise((r) => setTimeout(r, 1200))]); } catch {}
  const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
  const NUM = "'Saira Condensed','Arial Narrow',sans-serif", TXT = "Manrope,system-ui,sans-serif";
  const rr = (x, y, w, h, r, fill, stroke) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); } };
  const txt = (s, x, y, font, col, al = "left") => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
  const fit = (s, max, font) => { g.font = font; let t = String(s); while (g.measureText(t).width > max && t.length > 3) t = t.slice(0, -2) + "…"; return t; };
  g.fillStyle = "#0A1733"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#E3622A"; g.fillRect(0, 0, W, 14);
  // quadra estilizada ao fundo
  g.strokeStyle = "rgba(244,247,252,.06)"; g.lineWidth = 6; g.strokeRect(90, 170, 900, 560); g.beginPath(); g.moveTo(540, 170); g.lineTo(540, 730); g.stroke();
  txt("Vôlei Análise", 70, 92, `700 34px ${TXT}`, "#F7CD3B");
  txt(new Date(m.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }), W - 70, 92, `500 30px ${TXT}`, "#93A3C8", "right");
  const anySets = st.won.us + st.won.them > 0; const lastSet = st.sets[st.sets.length - 1] || { us: 0, them: 0 };
  const bigU = anySets ? st.won.us : lastSet.us, bigT = anySets ? st.won.them : lastSet.them;
  const won = st.won.us > st.won.them, done = !!m.finishedAt && anySets && st.won.us !== st.won.them;
  txt(done ? (won ? "Vitória" : "Derrota") : "Parcial", W / 2, 200, `700 38px ${TXT}`, done ? (won ? "#17C47C" : "#F0443B") : "#93A3C8", "center");
  txt(fit(m.teams.us.name, 400, `700 40px ${TXT}`), 280, 300, `700 40px ${TXT}`, "#EEF3FF", "center");
  txt(fit(m.teams.them.name, 400, `700 40px ${TXT}`), 800, 300, `700 40px ${TXT}`, "#EEF3FF", "center");
  txt(String(bigU), 280, 500, `700 220px ${NUM}`, "#F7CD3B", "center");
  txt(String(bigT), 800, 500, `700 220px ${NUM}`, "#EEF3FF", "center");
  txt(anySets ? "sets" : "pontos", 540, 430, `500 30px ${TXT}`, "#93A3C8", "center");
  const sets = anySets ? st.sets.filter((s) => s.us + s.them > 0) : []; const cw = 150, gap = 16, sx = W / 2 - (sets.length * cw + (sets.length - 1) * gap) / 2;
  sets.forEach((s, i) => { const x = sx + i * (cw + gap), win = s.us > s.them; rr(x, 560, cw, 70, 16, win ? "rgba(247,205,59,.16)" : "rgba(255,255,255,.07)"); txt(`${s.us}-${s.them}`, x + cw / 2, 610, `700 44px ${NUM}`, win ? "#F7CD3B" : "#EEF3FF", "center"); });
  let y = 690;
  if (top && top.p > 0) {
    rr(70, y, W - 140, 150, 28, "#0F2147", "rgba(255,255,255,.08)");
    rr(100, y + 30, 90, 90, 22, "#F7CD3B"); txt(top.num ? String(top.num) : initials(top.name), 145, y + 92, `700 50px ${NUM}`, "#14213F", "center");
    txt("Destaque do jogo", 220, y + 62, `500 28px ${TXT}`, "#93A3C8");
    txt(fit(top.name, 560, `700 46px ${TXT}`), 220, y + 112, `700 46px ${TXT}`, "#EEF3FF");
    txt(`${top.p} pts`, W - 110, y + 100, `700 64px ${NUM}`, "#F7CD3B", "right");
    y += 190;
  }
  const bars = [
    ["Recepção boa (A + B)", pasN ? Math.round(((pas.A + pas.B) / pasN) * 100) : null, "%"],
    ["Ataque eficiente", tl.Ataque.t ? E.net(tl.Ataque) : null, "%"],
    ["Aces", tl.Saque.t ? tl.Saque.p : null, ""],
    ["Erros não forçados", er.nfT, ""],
  ].filter((b) => b[1] != null);
  const bw = (W - 140 - 40) / 2;
  bars.forEach(([l, v, u], i) => {
    const x = 70 + (i % 2) * (bw + 40), yy = y + Math.floor(i / 2) * 130;
    txt(l, x, yy + 30, `500 28px ${TXT}`, "#93A3C8"); txt(`${v}${u}`, x + bw, yy + 34, `700 46px ${NUM}`, "#EEF3FF", "right");
    rr(x, yy + 56, bw, 16, 8, "#1C2D55");
    const frac = u === "%" ? Math.max(0, Math.min(1, v / 100)) : Math.max(0.04, Math.min(1, v / 20));
    rr(x, yy + 56, Math.max(16, bw * frac), 16, 8, l.startsWith("Erros") ? "#F0443B" : "#F7CD3B");
  });
  txt("Feito com o app Vôlei Análise", W / 2, H - 50, `500 26px ${TXT}`, "#56658A", "center");
  return new Promise((res) => cv.toBlob(res, "image/png"));
}
ACT.repImg = async () => {
  const m = getMatch((A.ui.reportIds || [])[0]); if (!m) return;
  const b = await summaryPng(m); if (!b) { toast("Não deu para criar a imagem", "bad"); return; }
  const u = URL.createObjectURL(b);
  A.ui.repImg = { blob: b, name: `resumo-${slug(m.title)}.png` };
  sheet(`<h3>Resumo da partida</h3><img src="${u}" alt="Imagem do resumo da partida" style="width:100%;border-radius:14px;margin:10px 0;display:block">
    <div class="row"><button class="btn pri grow" data-a="repImgSend">${ic("share")} Compartilhar</button><button class="btn" data-a="repImgSave">${ic("down")} Salvar</button></div>`);
};
ACT.repImgSend = () => { const r = A.ui.repImg; if (!r) return; sendSheet([r], { title: "Compartilhar resumo", src: [["img", (A.ui.reportIds || [])[0]]] }); };
ACT.repImgSave = async () => { const r = A.ui.repImg; if (!r) return; closeSheet(); await saveFile(r.name, r.blob, "image/png"); };

/* ---------- Salvar no meu Drive: envio direto, de qualquer tamanho ----------
   Login do Google pelo próprio navegador (sem biblioteca de terceiros). Permissão "drive.file":
   o app só enxerga os arquivos que ele mesmo criou, nunca o resto do Drive. O acesso dura 1 hora
   e fica só nesta aba (não é salvo no celular). */
const DRV = {
  SCOPE: "https://www.googleapis.com/auth/drive.file",
  cid() { return S.get("va_gcid", ""); },
  redirect() { return location.origin + location.pathname.replace(/index\.html$/, ""); },
  tok() { try { const t = JSON.parse(sessionStorage.getItem("va_gtok") || "null"); return t && t.exp > Date.now() + 60000 ? t.v : null; } catch { return null; } },
  /* volta do login do Google: o endereço traz o acesso (#access_token=…) */
  catchToken() {
    const raw = location.hash.slice(1); if (!/(^|&)(access_token|error)=/.test(raw)) return false;
    const h = new URLSearchParams(raw); const st = S.get("va_gpend", null); S.del("va_gpend");
    if (h.get("access_token") && st && h.get("state") === st.state) {
      try { sessionStorage.setItem("va_gtok", JSON.stringify({ v: h.get("access_token"), exp: Date.now() + (+h.get("expires_in") || 3600) * 1000 })); } catch {}
      A.ui.gResume = st.src || null;
    } else A.ui.gErr = h.get("error") || "state";
    A.route = st?.route && VIEWS[st.route] ? st.route : "videos";
    try { history.replaceState(null, "", location.pathname + "#" + A.route); } catch {}
    return true;
  },
  login(src) {
    const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
    S.set("va_gpend", { state, src, route: A.route });
    location.href = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: DRV.cid(), redirect_uri: DRV.redirect(), response_type: "token", scope: DRV.SCOPE, state, include_granted_scopes: "true" });
  },
  async api(url, opt = {}) {
    const r = await fetch(url, { ...opt, headers: { Authorization: "Bearer " + DRV.tok(), ...(opt.headers || {}) } });
    if (r.status === 401) { try { sessionStorage.removeItem("va_gtok"); } catch {} throw new Error("auth"); }
    return r;
  },
  async folder() {
    let id = S.get("va_gfolder", null);
    if (id) { const r = await DRV.api(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,trashed`); if (r.ok && !(await r.json()).trashed) return id; }
    const r = await DRV.api("https://www.googleapis.com/drive/v3/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Vôlei Análise", mimeType: "application/vnd.google-apps.folder" }) });
    if (!r.ok) throw new Error("folder"); id = (await r.json()).id; S.set("va_gfolder", id); return id;
  },
  /* envio em partes de 8 MB: se a internet cair, continua de onde parou */
  async upload(blob, name, onp, cancelled, meta) {
    const fid = await DRV.folder();
    const r = await DRV.api("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink", { method: "POST", headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": blob.type || "video/mp4", "X-Upload-Content-Length": String(blob.size) }, body: JSON.stringify({ name, parents: [fid], ...(meta || {}) }) });
    if (!r.ok) throw new Error("start"); const loc = r.headers.get("Location"); if (!loc) throw new Error("start");
    const CH = 8 * 1024 * 1024; let off = 0, tries = 0;
    const doneJ = async (res) => { try { return await res.json(); } catch { return {}; } };
    while (true) {
      if (cancelled?.()) throw new Error("cancel");
      const end = Math.min(blob.size, off + CH); let res = null;
      try { res = await fetch(loc, { method: "PUT", headers: { "Content-Range": blob.size ? `bytes ${off}-${end - 1}/${blob.size}` : "bytes */0" }, body: blob.slice(off, end) }); } catch {}
      if (res && (res.status === 200 || res.status === 201)) { onp?.(1); return doneJ(res); }
      if (res && res.status === 308) { const rg = res.headers.get("Range"); off = rg ? +rg.split("-")[1] + 1 : end; tries = 0; onp?.(off / blob.size); continue; }
      if (res && res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) throw new Error("http" + res.status);
      if (++tries > 6) throw new Error("net");
      await new Promise((ok) => setTimeout(ok, Math.min(15000, 1500 * tries)));
      try { const q = await fetch(loc, { method: "PUT", headers: { "Content-Range": `bytes */${blob.size}` } }); if (q.status === 200 || q.status === 201) { onp?.(1); return doneJ(q); } if (q.status === 308) { const rg = q.headers.get("Range"); off = rg ? +rg.split("-")[1] + 1 : 0; } } catch {}
    }
  },
};
/* refaz os arquivos a partir dos ids (depois do login a página recarrega) */
async function drvFiles(src) {
  const out = [];
  for (const [k, id] of src || []) {
    if (k === "s") { const s = sessOf(id); const b = s && (await sessBlob(id)); if (b) out.push({ k, id, blob: b, name: sessFileName(s, b) }); }
    if (k === "c") { const c = S.get("va_cuts", []).find((x) => x.id === id); const b = c && (await cutBlob(c)); if (b) out.push({ k, id, blob: b, name: cutFileName(c, b) }); }
    if (k === "e") { const e = edits().find((x) => x.id === id); const b = e && (await edBlob(id)); if (b) out.push({ k, id, blob: b, name: slug(e.name) + ".mp4" }); }
    if (k === "img") { const m = getMatch(id); const b = m && (await summaryPng(m)); if (b) out.push({ k, id, blob: b, name: `resumo-${slug(m.title)}.png` }); }
  }
  return out;
}
ACT.drvGo = () => { const s = A.ui.share; if (!s?.src) return; closeSheet(); drvStart(s.src); };
function drvSetup(src) {
  A.ui.gSrc = src;
  const origin = location.origin, redir = DRV.redirect();
  sheet(`<h3>Ligar o Google Drive</h3><p class="small mute" style="margin:4px 0 10px">Só precisa fazer uma vez. É gratuito. Faça no computador, com a sua conta Google.</p>
    <ol class="sendsteps drvsteps">
      <li>Abra <b>console.cloud.google.com</b> e crie um projeto chamado <b>Volei</b>.</li>
      <li>No menu, vá em <b>APIs e serviços → Biblioteca</b>, procure <b>Google Drive API</b> e toque em <b>Ativar</b>.</li>
      <li>Vá em <b>Google Auth Platform</b> (tela de consentimento): nome <b>Vôlei Análise</b>, público <b>Externo</b>, e coloque o seu e-mail como <b>usuário de teste</b> (e o e-mail dos amigos que vão receber vídeos).</li>
      <li>Em <b>Clientes → Criar cliente</b>, escolha <b>Aplicativo da Web</b>.<br>Em <b>Origens JavaScript autorizadas</b> coloque:<code>${esc(origin)}</code>Em <b>URIs de redirecionamento autorizados</b> coloque:<code>${esc(redir)}</code></li>
      <li>Copie o <b>ID do cliente</b> (termina em <b>.apps.googleusercontent.com</b>) e cole aqui:</li>
    </ol>
    <input type="text" id="gcid" placeholder="123…apps.googleusercontent.com" value="${esc(DRV.cid())}" autocomplete="off" spellcheck="false">
    <p class="small mute" style="margin:8px 0 0">O ID do cliente não é senha: ele só diz ao Google qual app está pedindo. Não coloque aqui nenhuma senha ou “chave secreta”.</p>
    <button class="btn pri wide" style="margin-top:12px" data-a="drvSaveCid">Salvar e entrar com o Google</button>`);
}
ACT.drvSaveCid = () => {
  const v = ($("#gcid")?.value || "").trim();
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) { toast("Cole o ID do cliente inteiro, terminando em .apps.googleusercontent.com", "bad", 4500); return; }
  S.set("va_gcid", v); closeSheet(); const g = A.ui.gSrc; if (g && g.act) { if (FRD.need(g)) FRD.resume(g); } else drvStart(g);
};
ACT.drvSetupOpen = () => drvSetup(null);
function drvStart(src) {
  if (IN_FRAME) { toast("O Drive funciona no app instalado no celular", "bad"); return; }
  if (!DRV.cid()) { drvSetup(src); return; }
  if (!DRV.tok()) {
    sheet(`<h3>Entrar com o Google</h3><p class="mute" style="margin:4px 0 0">Abre a tela do Google. Escolha a sua conta e permita. Depois o app volta sozinho e começa o envio.</p>
      <p class="small mute">Se aparecer “O Google não verificou este app”, toque em <b>Continuar</b>: o app é seu e só pede acesso aos arquivos que ele mesmo criar.</p>
      <button class="btn pri wide" style="margin-top:10px" data-a="drvLogin">${ic("cloud")} Entrar com o Google</button>
      <button class="btn ghost wide" style="margin-top:6px" data-a="drvSetupOpen">Trocar o ID do cliente</button>`);
    A.ui.gSrc = src; return;
  }
  drvRun(src);
}
ACT.drvLogin = () => { DRV.login(A.ui.gSrc); };
async function drvRun(src) {
  const cell = navigator.connection?.type === "cellular";
  let stop = false; A.ui.gStop = () => (stop = true);
  sheet(`<div class="edmk"><h3>Salvando no Drive</h3><div class="edring" id="gRing" style="--p:0"><div><b id="gPct">0%</b><span class="small mute" id="gSub">preparando</span></div></div>
    <p class="small mute" id="gTxt">Mantenha o app aberto até terminar.${cell ? " Você está nos dados móveis." : ""}</p><button class="btn ghost" data-a="drvCancel">Cancelar</button></div>`, { sticky: true });
  SCREEN.keepOn();
  const upd = (p, sub) => { const r = $("#gRing"); if (r) r.style.setProperty("--p", Math.round(p * 100)); const t = $("#gPct"); if (t) t.textContent = Math.round(p * 100) + "%"; const s2 = $("#gSub"); if (s2 && sub) s2.textContent = sub; };
  const done = [];
  try {
    const files = await drvFiles(src); if (!files.length) throw new Error("none");
    const tot = files.reduce((a, f) => a + f.blob.size, 0); let base = 0;
    for (const [i, f] of files.entries()) {
      const res = await DRV.upload(f.blob, f.name, (p) => upd((base + p * f.blob.size) / tot, `${fmtMB(base + p * f.blob.size)} de ${fmtMB(tot)}${files.length > 1 ? ` · ${i + 1}/${files.length}` : ""}`), () => stop);
      base += f.blob.size; done.push({ ...f, gid: res.id, link: res.webViewLink });
      if (f.k !== "img") markSent(f.k, f.id, "drive");
    }
    if (!["jogo", "placar", "truco"].includes(A.route) && !CAM.on()) SCREEN.release();
    A.ui.gDone = done;
    sheet(`<h3>Salvo no seu Drive</h3><p class="mute" style="margin:4px 0 0">${done.length === 1 ? esc(done[0].name) : done.length + " arquivos"} · pasta <b>Vôlei Análise</b></p>
      <p class="small mute">Só você vê, até compartilhar. “Compartilhar link” deixa qualquer pessoa com o link assistir (sem poder mexer).</p>
      <button class="btn pri wide" data-a="drvShareLink">${ic("share")} Compartilhar link</button>
      <div class="row" style="margin-top:8px"><a class="btn grow" href="${esc(done[0].link || "https://drive.google.com/drive/my-drive")}" target="_blank" rel="noopener">Abrir no Drive</a><button class="btn grow" data-a="close">Fechar</button></div>`);
    if (A.route === "videos") rerender();
  } catch (err) {
    if (!["jogo", "placar", "truco"].includes(A.route) && !CAM.on()) SCREEN.release();
    closeSheet(); if (done.length && A.route === "videos") rerender();
    const m = err?.message;
    if (m === "cancel") toast("Envio cancelado");
    else if (m === "auth") { toast("O acesso ao Google expirou. Entre de novo.", "bad", 4000); drvStart(src); }
    else toast(m === "net" ? "A internet caiu. Tente de novo quando estiver conectado." : m === "http403" ? "O Google recusou: confira se a Google Drive API está ativada no projeto." : "Não deu para salvar no Drive. Tente de novo.", "bad", 5000);
  }
}
ACT.drvCancel = () => { A.ui.gStop?.(); };
ACT.drvShareLink = async () => {
  const d = A.ui.gDone || []; if (!d.length) return;
  try {
    for (const f of d) await DRV.api(`https://www.googleapis.com/drive/v3/files/${f.gid}/permissions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "reader", type: "anyone" }) });
    const text = d.map((f) => f.link).filter(Boolean).join("\n");
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e?.name === "AbortError") return; } }
    await navigator.clipboard?.writeText(text); toast("Link copiado", "good");
  } catch { toast("Não deu para criar o link. Abra no Drive e compartilhe por lá.", "bad", 4000); }
};
