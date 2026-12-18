/* ===================== CÂMERA DE AÇÃO (DJI Osmo Action) =====================
   O app não controla a câmera: ele abre o vídeo dela que já está na galeria (passado pelo DJI Mimo).
   O vídeo inteiro não é copiado. O app lê só as partes que você guardar como trecho, sem refazer a imagem,
   e usa o horário dos pontos marcados no placar do telão para separar o jogo em ralis. */

/* ---------- leitura do MP4 da câmera (moov com as tabelas de amostras) ---------- */
const XMP4 = (() => {
  const rd = async (file, a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer());
  const T = (u8, o) => String.fromCharCode(u8[o + 4], u8[o + 5], u8[o + 6], u8[o + 7]);
  const view = (u8) => new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  function each(u8, dv, from, to, fn) {
    let o = from;
    while (o + 8 <= to) {
      let size = dv.getUint32(o), hdr = 8;
      if (size === 1) { size = Number(dv.getBigUint64(o + 8)); hdr = 16; }
      if (size === 0) size = to - o;
      if (size < 8 || o + size > to) return;
      fn(o, size, hdr, T(u8, o)); o += size;
    }
  }
  /* acha o moov sem ler o arquivo inteiro (na câmera ele costuma ficar no fim) */
  async function findMoov(file) {
    let o = 0, ftyp = null;
    while (o + 8 <= file.size) {
      const h = await rd(file, o, o + 16); const dv = view(h);
      let size = dv.getUint32(0), hdr = 8; const t = T(h, 0);
      if (size === 1) { size = Number(dv.getBigUint64(8)); hdr = 16; }
      if (size === 0) size = file.size - o;
      if (size < 8) break;
      if (t === "ftyp") ftyp = await rd(file, o, o + size);
      if (t === "moov") return { u8: await rd(file, o, o + size), ftyp };
      o += size;
    }
    return null;
  }
  function parse(u8) {
    const dv = view(u8); const out = { tracks: [], mvhd: null, u8 };
    each(u8, dv, 8, u8.length, (o, sz, h, t) => {
      if (t === "mvhd") { const v = u8[o + h]; const b = o + h + 4; out.mvhd = { o, sz, ct: v ? Number(dv.getBigUint64(b)) : dv.getUint32(b), ts: dv.getUint32(b + (v ? 16 : 8)), dur: v ? Number(dv.getBigUint64(b + 20)) : dv.getUint32(b + 12) }; }
      if (t !== "trak") return;
      const tr = { o, sz, box: {} };
      each(u8, dv, o + h, o + sz, (o2, sz2, h2, t2) => {
        if (t2 === "tkhd") { tr.box.tkhd = [o2, sz2]; const v = u8[o2 + h2]; tr.id = dv.getUint32(o2 + h2 + (v ? 20 : 12)); const e = o2 + sz2; tr.w = dv.getUint32(e - 8) / 65536; tr.h = dv.getUint32(e - 4) / 65536; }
        if (t2 === "mdia") each(u8, dv, o2 + h2, o2 + sz2, (o3, sz3, h3, t3) => {
          if (t3 === "mdhd") { tr.box.mdhd = [o3, sz3]; const v = u8[o3 + h3]; tr.ts = dv.getUint32(o3 + h3 + (v ? 20 : 12)); }
          if (t3 === "hdlr") { tr.box.hdlr = [o3, sz3]; tr.hd = String.fromCharCode(...u8.subarray(o3 + h3 + 8, o3 + h3 + 12)); }
          if (t3 === "minf") each(u8, dv, o3 + h3, o3 + sz3, (o4, sz4, h4, t4) => {
            if (t4 === "vmhd" || t4 === "smhd" || t4 === "dinf") tr.box[t4] = [o4, sz4];
            if (t4 === "stbl") each(u8, dv, o4 + h4, o4 + sz4, (o5, sz5, h5, t5) => { tr.box[t5] = [o5, sz5, h5]; });
          });
        });
      });
      if (tr.id != null && (tr.hd === "vide" || tr.hd === "soun") && tr.box.stsd && tr.box.stsz) out.tracks.push(tr);
    });
    out.vid = out.tracks.find((x) => x.hd === "vide"); out.aud = out.tracks.find((x) => x.hd === "soun");
    return out;
  }
  /* tabela de amostras de uma faixa: onde está cada quadro no arquivo, tempo, duração e se é quadro-chave */
  function samples(X, tr) {
    if (tr.tab) return tr.tab;
    const u8 = X.u8, dv = view(u8); const B = (k) => tr.box[k] && tr.box[k][0] + tr.box[k][2];
    const zb = B("stsz"); const fixed = dv.getUint32(zb + 4); const n = dv.getUint32(zb + 8);
    const size = new Uint32Array(n); for (let i = 0; i < n; i++) size[i] = fixed || dv.getUint32(zb + 12 + i * 4);
    const dur = new Uint32Array(n), dts = new Float64Array(n), cto = new Int32Array(n), sync = new Uint8Array(n), off = new Float64Array(n);
    let k = 0, t = 0; const sb = B("stts");
    for (let e = 0, ne = dv.getUint32(sb + 4); e < ne; e++) { const c = dv.getUint32(sb + 8 + e * 8), d = dv.getUint32(sb + 12 + e * 8); for (let j = 0; j < c && k < n; j++) { dur[k] = d; dts[k] = t; t += d; k++; } }
    if (tr.box.ctts) { const cb = B("ctts"); const v = u8[cb]; let q = 0; for (let e = 0, ne = dv.getUint32(cb + 4); e < ne; e++) { const c = dv.getUint32(cb + 8 + e * 8), o = v ? dv.getInt32(cb + 12 + e * 8) : dv.getUint32(cb + 12 + e * 8); for (let j = 0; j < c && q < n; j++) cto[q++] = o; } }
    if (tr.box.stss) { const ssb = B("stss"); for (let e = 0, ne = dv.getUint32(ssb + 4); e < ne; e++) { const i = dv.getUint32(ssb + 8 + e * 4) - 1; if (i < n) sync[i] = 1; } } else sync.fill(1);
    const co = [], cob = B("stco") ?? B("co64"); const is64 = !tr.box.stco;
    for (let e = 0, ne = dv.getUint32(cob + 4); e < ne; e++) co.push(is64 ? Number(dv.getBigUint64(cob + 8 + e * 8)) : dv.getUint32(cob + 8 + e * 4));
    const sc = B("stsc"); const ent = []; for (let e = 0, ne = dv.getUint32(sc + 4); e < ne; e++) ent.push([dv.getUint32(sc + 8 + e * 12), dv.getUint32(sc + 12 + e * 12)]);
    let s = 0;
    for (let e = 0; e < ent.length; e++) {
      const first = ent[e][0], per = ent[e][1], last = e + 1 < ent.length ? ent[e + 1][0] - 1 : co.length;
      for (let c = first; c <= last && s < n; c++) { let p = co[c - 1]; for (let j = 0; j < per && s < n; j++) { off[s] = p; p += size[s]; s++; } }
    }
    tr.tab = { n, size, dur, dts, cto, sync, off };
    return tr.tab;
  }
  /* cabeçalho de MP4 fragmentado (o mesmo jeito que o app grava): mesmas faixas, tabelas vazias e mvex */
  function initSeg(X) {
    const u8 = X.u8, dv = view(u8); const box = MP4J.box; const sl = ([o, sz]) => u8.subarray(o, o + sz);
    const u32 = (...v) => { const a = new Uint8Array(v.length * 4); const d = view(a); v.forEach((x, i) => d.setUint32(i * 4, x)); return a; };
    const tag = (s) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));
    const keep = [X.vid, X.aud].filter(Boolean);
    /* durações zeradas: num MP4 fragmentado quem diz a duração são os pedaços */
    const zero = ([o, sz], at) => { const c = u8.slice(o, o + sz); const d = view(c); const h = 8, v = c[h]; const p = h + at(v); if (v) d.setBigUint64(p, 0n); else d.setUint32(p, 0); return c; };
    const mvhd = zero([X.mvhd.o, X.mvhd.sz], (v) => (v ? 4 + 8 + 8 + 4 : 4 + 4 + 4 + 4));
    const tkhd = (tr) => zero(tr.box.tkhd, (v) => (v ? 4 + 8 + 8 + 4 + 4 : 4 + 4 + 4 + 4 + 4));
    const mdhd = (tr) => zero(tr.box.mdhd, (v) => (v ? 4 + 8 + 8 + 4 : 4 + 4 + 4 + 4));
    const traks = keep.map((tr) => box("trak", [tkhd(tr), box("mdia", [mdhd(tr), sl(tr.box.hdlr), box("minf", [...["vmhd", "smhd", "dinf"].filter((k) => tr.box[k]).map((k) => sl(tr.box[k])), box("stbl", [sl(tr.box.stsd), box("stts", [u32(0, 0)]), box("stsc", [u32(0, 0)]), box("stsz", [u32(0, 0, 0)]), box("stco", [u32(0, 0)])])])])]));
    const mvex = box("mvex", keep.map((tr) => box("trex", [u32(0, tr.id, 1, 0, 0, 0)])));
    const ftyp = box("ftyp", [tag("iso5"), u32(512), tag("iso5"), tag("iso6"), tag("mp41")]);
    return [ftyp, box("moov", [mvhd, ...traks, mvex])];
  }
  /* recorta [a, b] segundos sem refazer a imagem: começa no quadro-chave anterior e vira pedaços de ~1 s */
  async function cut(file, X, a, b, onp) {
    const v = X.vid, vt = samples(X, v), vts = v.ts;
    let i0 = 0; for (let i = 0; i < vt.n; i++) { if (vt.dts[i] / vts > a + 1e-6) break; if (vt.sync[i]) i0 = i; }
    let i1 = vt.n; for (let i = i0; i < vt.n; i++) if (vt.dts[i] / vts >= b) { i1 = i; break; }
    if (i1 <= i0) throw new Error("vazio");
    const groups = []; let gs = i0;
    for (let i = i0 + 1; i < i1; i++) if (vt.sync[i] && (vt.dts[i] - vt.dts[gs]) / vts >= 0.9) { groups.push([gs, i]); gs = i; }
    groups.push([gs, i1]);
    const at = X.aud && samples(X, X.aud); const ats = X.aud?.ts;
    let ai = 0; if (at) while (ai < at.n && at.dts[ai] / ats < vt.dts[i0] / vts) ai++;
    const chunks = []; const endT = [];
    for (const [k, [s0, s1]] of groups.entries()) {
      const tEnd = s1 < vt.n ? vt.dts[s1] / vts : (vt.dts[s1 - 1] + vt.dur[s1 - 1]) / vts;
      const vs = []; for (let i = s0; i < s1; i++) vs.push(i);
      const as = []; if (at) while (ai < at.n && at.dts[ai] / ats < tEnd) as.push(ai++);
      let lo = Infinity, hi = 0; for (const i of vs) { lo = Math.min(lo, vt.off[i]); hi = Math.max(hi, vt.off[i] + vt.size[i]); } for (const i of as) { lo = Math.min(lo, at.off[i]); hi = Math.max(hi, at.off[i] + at.size[i]); }
      const buf = await rd(file, lo, hi);
      const smp = (t, i, vid) => ({ dur: t.dur[i], size: t.size[i], cto: t.cto[i], flags: vid ? (t.sync[i] ? 0x02000000 : 0x01010000) : 0x02000000, data: buf.subarray(t.off[i] - lo, t.off[i] - lo + t.size[i]) });
      const trafs = [{ id: v.id, dt: vt.dts[s0], samples: vs.map((i) => smp(vt, i, true)) }];
      if (as.length) trafs.push({ id: X.aud.id, dt: at.dts[as[0]], samples: as.map((i) => smp(at, i, false)) });
      chunks.push(new Blob(MP4J.frag(k + 1, trafs))); endT.push(tEnd);
      onp?.((k + 1) / groups.length);
    }
    return { chunks, endT, t0: vt.dts[i0] / vts };
  }
  return { findMoov, parse, samples, initSeg, cut };
})();

/* ---------- vídeos da câmera abertos no app (só os dados; o arquivo continua na galeria) ---------- */
const CAMX = {
  list() { return S.get("va_ext", []); },
  get(id) { return CAMX.list().find((x) => x.id === id); },
  save(rec) { S.set("va_ext", [...CAMX.list().filter((x) => x.id !== rec.id), rec].slice(-30)); },
  file: null, X: null, url: null,
  /* quando a gravação começou: nome do arquivo da DJI (DJI_20261218193012_…) ou dados do próprio vídeo */
  starts(file, X) {
    const out = []; const m = file.name.match(/(20\d{2})(\d{2})(\d{2})[_-]?(\d{2})(\d{2})(\d{2})/);
    if (m) out.push(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime());
    if (X.mvhd?.ct > 0) { const utc = (X.mvhd.ct - 2082844800) * 1000; out.push(utc, utc + new Date(utc).getTimezoneOffset() * 60000); }
    const dur = CAMX.dur(X); if (file.lastModified) out.push(file.lastModified - dur * 1000);
    return out.filter((t) => t > 1.5e12 && t < Date.now() + 864e5);
  },
  dur(X) { return X.mvhd?.ts ? X.mvhd.dur / X.mvhd.ts : 0; },
  /* placar do telão que bate com o horário do vídeo */
  match(rec) {
    const games = QLOG.all().filter((g) => g.pts.length);
    let best = null;
    for (const st of rec.starts) for (const g of games) {
      const n = g.pts.filter((p) => p.t >= st - 5000 && p.t <= st + rec.dur * 1000 + 5000).length;
      if (n && (!best || n > best.n)) best = { k: g.k, start: st, n };
    }
    return best;
  },
  game(rec) { return rec.k ? QLOG.all().find((g) => g.k === rec.k) : null; },
  /* posição de um ponto no vídeo (segundos) */
  pos(rec, t) { return (t - rec.start) / 1000 + (rec.off || 0); },
};
const camRallyPre = () => A.settings.rallyPre || 25;
function camWin(rec, g, i) {
  const p = g.pts[i], q = g.pts[i - 1];
  const sameSet = q && q.set === p.set;
  const a = Math.max(0, CAMX.pos(rec, p.t) - camRallyPre(), sameSet ? CAMX.pos(rec, q.t) + 3 : 0);
  return [a, Math.min(rec.dur, CAMX.pos(rec, p.t) + 2)];
}

ACT.camOpen = async () => {
  if (IN_FRAME) { toast("Abrir vídeo da câmera funciona no app instalado no celular", "bad"); return; }
  const f = await pickFile("video/mp4,video/quicktime,video/*"); if (!f) return;
  toast("Lendo o vídeo…", "", 1500);
  let X;
  try { const mv = await XMP4.findMoov(f); if (!mv) throw 0; X = XMP4.parse(mv.u8); if (!X.vid) throw 0; XMP4.samples(X, X.vid); if (X.aud) XMP4.samples(X, X.aud); }
  catch { toast("Não consegui ler este vídeo. Ele precisa ser o arquivo MP4 original da câmera.", "bad", 5000); return; }
  const id = "x" + f.size.toString(36) + "-" + f.name.replace(/\W+/g, "").slice(-24);
  const old = CAMX.get(id);
  const v = X.vid; const dur = CAMX.dur(X);
  const codec = (() => { const s = v.box.stsd; const t = String.fromCharCode(...X.u8.subarray(s[0] + 20, s[0] + 24)); return /hvc1|hev1/.test(t) ? "H.265" : /avc1|avc3/.test(t) ? "H.264" : t; })();
  const rec = old || { id, name: f.name, size: f.size, at: Date.now(), dur, w: v.w, h: v.h, fps: Math.round(XMP4.samples(X, v).n / Math.max(1, dur)), codec, starts: CAMX.starts(f, X), off: 0, conf: false };
  if (!old) { const m = CAMX.match(rec); rec.start = m?.start ?? rec.starts[0] ?? Date.now(); rec.k = m?.k || null; }
  CAMX.save(rec);
  if (CAMX.url) URL.revokeObjectURL(CAMX.url);
  CAMX.file = f; CAMX.X = X; CAMX.url = URL.createObjectURL(f); A.ui.camId = id; A.ui.camNow = null;
  go("camera");
};
ACT.camReopen = (d) => { A.ui.camWant = d.i; ACT.camOpen(); };

ACT.camBack = () => { A.ui.vtab = "grav"; go("videos"); };
ACT.camPickGame = (d) => { const rec = CAMX.get(A.ui.camId); const g = QLOG.all().find((x) => x.k === d.k); if (!rec || !g) return; const st = rec.starts.find((s) => g.pts.some((p) => p.t >= s && p.t <= s + rec.dur * 1000)); rec.k = g.k; rec.start = st ?? g.pts[0].t - 30000; rec.off = 0; rec.conf = false; CAMX.save(rec); A.ui.camSeek = CAMX.pos(rec, g.pts[0].t); rerender(); };
ACT.camUnlink = () => { const rec = CAMX.get(A.ui.camId); if (!rec) return; rec.k = null; rec.conf = false; CAMX.save(rec); rerender(); };
ACT.camNudge = (d) => { const v = $("#camV"); if (!v) return; v.pause(); v.currentTime = Math.max(0, v.currentTime + +d.n); };
ACT.camSyncPlay = () => { const v = $("#camV"); if (!v) return; const end = v.currentTime; v.currentTime = Math.max(0, end - 6); v.play().catch(() => {}); v.ontimeupdate = () => { if (v.currentTime >= end) { v.pause(); v.currentTime = end; v.ontimeupdate = null; } }; };
ACT.camSyncOk = () => {
  const v = $("#camV"); const rec = CAMX.get(A.ui.camId); const g = rec && CAMX.game(rec); if (!v || !g) return;
  rec.off = v.currentTime - (g.pts[0].t - rec.start) / 1000; rec.conf = true; CAMX.save(rec);
  toast("Pronto: os ralis estão alinhados com o vídeo", "good"); rerender();
};
ACT.camResync = () => { const rec = CAMX.get(A.ui.camId); const g = rec && CAMX.game(rec); if (!g) return; rec.conf = false; CAMX.save(rec); A.ui.camSeek = CAMX.pos(rec, g.pts[0].t); rerender(); };
ACT.camRally = (d) => {
  const rec = CAMX.get(A.ui.camId); const g = rec && CAMX.game(rec); if (!g || !CAMX.url) return;
  const ex = d.cid && S.get("va_cuts", []).find((c) => c.id === d.cid);
  const i = +d.n; const [a, b] = ex && ex.vpos != null ? [ex.vpos, ex.vpos + ex.sec] : camWin(rec, g, i); const p = g.pts[i]; A.ui.camNow = i; A.ui.camSet = p.set;
  const pos = CAMX.pos(rec, p.t); const lo = Math.max(0, pos - 60), hi = Math.min(rec.dur, pos + 15);
  const name = `Rali ${p.us}×${p.them} · set ${p.set + 1}`;
  rangeSheet({
    title: name, sub: `Ponto ${p.side === "us" ? "nosso" : "deles"}. Ajuste o começo e o fim do lance.`, src: CAMX.url, base: lo, total: Math.max(1, hi - lo),
    a: Math.max(0, a - lo), b: Math.min(hi - lo, b - lo),
    saveLabel: d.cid ? "Salvar ajuste" : null,
    save: async (x, y) => {
      const old = ex; const cc = await camSave(lo + x, lo + y, { rally: i, name, ...(old?.who ? { who: old.who } : {}) }); if (!cc || !old) return;
      S.set("va_cuts", S.get("va_cuts", []).filter((y2) => y2.id !== old.id)); await sweepSession(old.sid);
      const e = ED.get(); if (e) { e.items.forEach((it) => { if (it.c === old.id) it.c = cc.id; }); ED.save(); }
      if (A.ui.camBackTo === "editor") { A.ui.camBackTo = null; go("editor"); } else rerender();
    },
    dl: async (x, y) => { const cc = await camSave(lo + x, lo + y, { rally: i, name }); if (!cc) return; const bl = await cutBlob(cc); if (bl) await saveFile(`${slug(name)}.mp4`, bl, bl.type); },
  });
};
async function camSave(a, b, extra) {
  const rec = CAMX.get(A.ui.camId); if (!rec || !CAMX.X) return null;
  sheet(`<div class="edmk"><h3>Guardando o trecho</h3><div class="edring" id="cRing" style="--p:0"><div><b id="cPct">0%</b><span class="small mute">${Math.round(b - a)} s</span></div></div><p class="small mute">Na qualidade original da câmera.</p></div>`, { sticky: true });
  try {
    const r = await XMP4.cut(CAMX.file, CAMX.X, a, b, (p) => { const el = $("#cRing"); if (el) el.style.setProperty("--p", Math.round(p * 100)); const t = $("#cPct"); if (t) t.textContent = Math.round(p * 100) + "%"; });
    const sid = "x" + Date.now(); const base = rec.start - (rec.off || 0) * 1000; // horário real do segundo 0 do vídeo
    await VDB.put({ id: "ch:" + sid + ":000000", kind: "ch", sid, n: 0, t: base, blob: new Blob(XMP4.initSeg(CAMX.X), { type: "video/mp4" }) });
    let bytes = 0; const ts = [];
    for (const [k, c] of r.chunks.entries()) { const t = base + r.endT[k] * 1000; await VDB.put({ id: "ch:" + sid + ":" + String(k + 1).padStart(6, "0"), kind: "ch", sid, n: k + 1, t, blob: c }); bytes += c.size; ts.push(t); }
    const t0 = base + r.t0 * 1000; const tsAll = [t0, ...ts];
    const sess = { id: sid, owner: "cam:" + rec.id, t0, ts: tsAll, mime: "video/mp4", w: rec.w, h: rec.h, fps: rec.fps, bytes, name: rec.name, trimmed: true, src: "cam" };
    S.set("va_sess", [...S.get("va_sess", []), sess]);
    const c = { id: "cut:cam:" + Date.now(), matchId: "cam:" + rec.id, sid, from: 1, to: r.chunks.length, sec: Math.max(1, Math.round((ts.at(-1) - t0) / 1000)), t0, t1: ts.at(-1), at: ts.at(-1), ext: rec.id, vpos: r.t0, ...extra };
    S.set("va_cuts", [...S.get("va_cuts", []), c]);
    closeSheet(); toast(`Trecho de ${c.sec} s guardado`, "good"); rerender();
    return c;
  } catch (e) { closeSheet(); toast("Não deu para guardar este trecho", "bad"); return null; }
}
ACT.camSaveRally = async () => {
  const rec = CAMX.get(A.ui.camId); const g = rec && CAMX.game(rec); const i = A.ui.camNow; if (!g || i == null) return;
  const [a, b] = camWin(rec, g, i); const p = g.pts[i];
  await camSave(a, b, { rally: i, name: `Rali ${p.us}×${p.them} · set ${p.set + 1}` });
};
/* cartão "Câmera de ação" na aba Gravar */
function camCard() {
  const on = !!A.settings.extCam;
  return `<div class="card stack"><div class="row" style="align-items:center"><span class="camic">${ic("video")}</span><div class="grow"><b>Câmera de ação</b><span class="small mute" style="display:block">${on ? "DJI Osmo Action · ligada" : "DJI Osmo Action"}</span></div><button class="btn sm ${on ? "" : "pri"}" data-a="camSetup">${on ? "Como usar" : "Conectar"}</button></div>
    ${on ? `<button class="btn wide" data-a="camOpen">${ic("video")} Abrir vídeo da câmera</button>` : ""}</div>`;
}
ACT.camSetup = () => {
  const on = !!A.settings.extCam;
  sheet(`<h3>DJI Osmo Action</h3><p class="small mute" style="margin:4px 0 10px">O app não controla a câmera: ele abre os vídeos dela que estão na galeria e separa o jogo em ralis.</p>
    <ol class="sendsteps">
      <li><b>Na câmera:</b> grave em <b>1080p e 60 qps</b>. Fica nítido e bem mais leve que 4K.</li>
      <li><b>Relógio:</b> conecte a câmera no app <b>DJI Mimo</b> antes do jogo. Assim o horário dela fica igual ao do celular.</li>
      <li><b>No jogo:</b> alguém marca os pontos no <b>Placar telão</b> deste app. Não precisa gravar no celular.</li>
      <li><b>Depois:</b> no Mimo, abra o <b>Álbum</b>, escolha o vídeo e toque em <b>Baixar</b>. Ele vai para a galeria.</li>
      <li><b>Aqui:</b> Vídeos → <b>Abrir vídeo da câmera</b>. Confirme o fim do 1º ponto e os ralis aparecem separados.</li>
    </ol>
    <p class="small mute">Nada vai para a internet. O vídeo inteiro fica na galeria; o app guarda só os trechos que você escolher.</p>
    ${on ? `<div class="row"><button class="btn grow" data-a="close">Fechar</button><button class="btn ghost" data-a="camOff">Desligar</button></div>` : `<button class="btn pri wide" data-a="camOn">${ic("check")} Ligar a câmera de ação no app</button>`}`);
};
ACT.camOn = () => { A.settings.extCam = true; saveSettings(); closeSheet(); toast("Câmera de ação ligada. O botão Abrir vídeo da câmera fica em Vídeos.", "good", 3500); rerender(); };
ACT.camOff = () => { A.settings.extCam = false; saveSettings(); closeSheet(); rerender(); };

ACT.cselToggle = () => { const id = A.ui.camId; A.ui.csel = A.ui.csel?.id === id ? null : { id, set: [] }; rerender(); };
ACT.cselTog = (d) => { const r = A.ui.csel; if (!r) return; const i = +d.n; r.set = r.set.includes(i) ? r.set.filter((x) => x !== i) : [...r.set, i]; rerender(); };
ACT.cselAll = (d) => { const r = A.ui.csel; const rec = CAMX.get(A.ui.camId); const g = rec && CAMX.game(rec); if (!r || !g) return; r.set = d.v === "none" ? [] : g.pts.map((p, i) => (d.v === "us" && p.side !== "us" ? -1 : i)).filter((i) => i >= 0 && camWin(rec, g, i)[1] > camWin(rec, g, i)[0]); rerender(); };
ACT.cselMake = async () => {
  const r = A.ui.csel; const rec = CAMX.get(A.ui.camId); const g = rec && CAMX.game(rec); if (!r?.set.length || !g) return;
  const ids = [];
  for (const i of r.set.slice().sort((a, b) => a - b)) {
    let c = S.get("va_cuts", []).find((x) => x.ext === rec.id && x.rally === i);
    if (!c) { const [a, b] = camWin(rec, g, i); const p = g.pts[i]; c = await camSave(a, b, { rally: i, name: `Rali ${p.us}×${p.them} · set ${p.set + 1}` }); }
    if (c) ids.push(c.id);
  }
  A.ui.csel = null; if (ids.length) edStart(ids, `Ralis · ${rec.name.replace(/\.mp4$/i, "")}`);
};
