/* ---------- vídeo de exemplo (só na versão de teste) ----------
   Um jogo de mentira de 1 minuto (quadra desenhada, bola, placar e apito), feito por nós,
   sem imagem de ninguém. Fica no próprio site (demo/exemplo.mp4, ~4 MB). O app guarda ele
   como uma gravação normal, em pedaços de 1 s, com ralis e dois trechos já marcados. */
const DEMO_PTS = [[9, "us", 1, 0], [17, "them", 1, 1], [26, "us", 2, 1], [36, "us", 3, 1], [44, "them", 3, 2], [53, "us", 4, 2]];
function demoCard() {
  const has = S.get("va_sess", []).some((x) => x.demo);
  return `<div class="card stack"><b>Testar com um vídeo de exemplo</b><p class="small mute" style="margin:0">Coloca em Gravações um jogo de mentira de 1 minuto, com placar e ralis, para você testar cortes, o editor e o envio sem precisar gravar.${has ? " Você já tem um, e pode pôr outro." : ""}</p><button class="btn wide" data-a="demoMake">${ic("video")} Pôr vídeo de exemplo</button></div>`;
}
/* separa o MP4 em pedaços: cabeçalho + 1 fragmento (moof+mdat) por pedaço, com o tempo de início de cada um */
function demoSplit(buf) {
  const dv = new DataView(buf); const u8 = new Uint8Array(buf);
  const typ = (o) => String.fromCharCode(u8[o + 4], u8[o + 5], u8[o + 6], u8[o + 7]);
  const kids = (from, to) => { const out = []; let o = from; while (o + 8 <= to) { const sz = dv.getUint32(o); if (sz < 8) break; out.push([o, sz, typ(o)]); o += sz; } return out; };
  const top = kids(0, buf.byteLength);
  let vid = null, scale = 1;
  for (const [o, sz, t] of top) if (t === "moov") for (const [o2, sz2, t2] of kids(o + 8, o + sz)) if (t2 === "trak") {
    let id = null, ts = null, vide = false;
    for (const [o3, sz3, t3] of kids(o2 + 8, o2 + sz2)) {
      if (t3 === "tkhd") id = dv.getUint32(o3 + 8 + (u8[o3 + 8] === 1 ? 20 : 12));
      if (t3 === "mdia") for (const [o4, , t4] of kids(o3 + 8, o3 + sz3)) { if (t4 === "mdhd") ts = dv.getUint32(o4 + 8 + (u8[o4 + 8] === 1 ? 20 : 12)); if (t4 === "hdlr") vide = typ(o4 + 12) === "vide"; }
    }
    if (vide) { vid = id; scale = ts || 1; }
  }
  const frags = [];
  for (let i = 0; i < top.length; i++) {
    const [o, sz, t] = top[i]; if (t !== "moof") continue;
    const md = top[i + 1]; const end = md && md[2] === "mdat" ? md[0] + md[1] : o + sz;
    let start = null;
    for (const [o2, sz2, t2] of kids(o + 8, o + sz)) if (t2 === "traf") {
      let id = null, at = null;
      for (const [o3, , t3] of kids(o2 + 8, o2 + sz2)) { if (t3 === "tfhd") id = dv.getUint32(o3 + 12); if (t3 === "tfdt") at = u8[o3 + 8] === 1 ? Number(dv.getBigUint64(o3 + 12)) : dv.getUint32(o3 + 12); }
      if (id === vid && at != null) start = at / scale;
    }
    frags.push({ a: o, b: end, start });
  }
  return frags;
}
ACT.demoMake = async () => {
  if (A.ui.demoBusy) return; A.ui.demoBusy = true;
  toast("Pondo o vídeo de exemplo…", "", 3000);
  try {
    const res = await fetch("demo/exemplo.mp4"); if (!res.ok) throw new Error("net");
    const buf = await res.arrayBuffer(); const frags = demoSplit(buf);
    if (!frags.length) throw new Error("fmt");
    const dur = 60; const t0 = Date.now() - dur * 1000; // como uma gravação que acabou agora
    const sess = { id: "s" + Date.now(), owner: "qdemo" + Date.now(), set: 0, t0, ts: [], mime: "video/mp4", w: 960, h: 540, fps: 30, name: "Vídeo de exemplo", demo: true, rallies: [], marks: [], bytes: buf.byteLength };
    // pedaço 0 = só o cabeçalho (o app junta ele na frente de qualquer trecho); depois, 1 pedaço por fragmento
    const put = (n, t, part) => { sess.ts.push(t); return VDB.put({ id: "ch:" + sess.id + ":" + String(n).padStart(6, "0"), kind: "ch", sid: sess.id, n, t, blob: new Blob([part], { type: "video/mp4" }) }); };
    await put(0, t0, buf.slice(0, frags[0].a));
    for (let k = 0; k < frags.length; k++) {
      const f = frags[k]; const next = frags[k + 1]?.start;
      await put(k + 1, t0 + Math.round((next ?? dur) * 1000), buf.slice(f.a, f.b));
    }
    sess.t1 = sess.ts.at(-1);
    sess.rallies = DEMO_PTS.map(([s, side, us, them]) => ({ t: t0 + s * 1000, side, us, them, set: 0, gn: 0 }));
    // dois trechos já marcados, como os botões de 30 s / 60 s durante o jogo
    const marks = [[28, "Exemplo · ataque"], [46, "Exemplo · bloqueio"]];
    const cuts = marks.map(([s, name], i) => {
      const mt = t0 + s * 1000; sess.marks.push({ t: mt, sec: 10, how: "demo" });
      let from = sess.ts.findIndex((t) => t > mt - 10000); if (from < 0) from = 0;
      let to = sess.ts.findIndex((t) => t >= mt); if (to < 0) to = sess.ts.length - 1;
      const st0 = from ? sess.ts[from - 1] : t0;
      return { id: "cut:" + sess.owner + ":" + i, matchId: sess.owner, sid: sess.id, from, to, t0: st0, t1: sess.ts[to], sec: Math.max(1, Math.round((sess.ts[to] - st0) / 1000)), at: mt, name };
    });
    S.set("va_sess", [...S.get("va_sess", []), sess]);
    S.set("va_cuts", [...S.get("va_cuts", []), ...cuts]);
    toast("Vídeo de exemplo em Gravações", "good", 3000);
    A.ui.vtab = "grav"; go("videos");
  } catch (err) {
    toast(err?.message === "net" || err instanceof TypeError ? "Sem internet: o vídeo de exemplo precisa ser baixado (4 MB)" : err?.name === "QuotaExceededError" ? "Sem espaço no celular" : "Não deu para pôr o vídeo de exemplo", "bad", 4000);
  } finally { A.ui.demoBusy = false; }
};
