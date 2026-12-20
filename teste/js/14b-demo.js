/* ---------- vídeo de exemplo (só na versão de teste) ----------
   Gera no próprio celular um jogo de mentira (quadra desenhada, bola, placar e apito),
   grava como se fosse a câmera e guarda como uma gravação normal, com ralis e trechos.
   Nenhum vídeo é baixado da internet e nada sai do aparelho. */
const DEMO_SEC = 60;
function demoCard() {
  const has = S.get("va_sess", []).some((x) => x.demo);
  return `<div class="card stack"><b>Testar com um vídeo de exemplo</b><p class="small mute" style="margin:0">Cria um jogo de mentira de 1 minuto, com placar e ralis, para você testar cortes, o editor e o envio sem precisar gravar.${has ? " Você já tem um, e pode criar outro." : ""}</p><button class="btn wide" data-a="demoMake">${ic("video")} Criar vídeo de exemplo</button></div>`;
}
ACT.demoMake = async () => {
  if (A.ui.demoBusy) return;
  const mime = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"].find((m) => window.MediaRecorder?.isTypeSupported?.(m));
  const cv = document.createElement("canvas");
  if (!mime || !cv.captureStream) { toast("Este navegador não consegue criar o vídeo de exemplo", "bad"); return; }
  A.ui.demoBusy = true;
  const W = 1280, H = 720; cv.width = W; cv.height = H; const g = cv.getContext("2d");
  // apito: um bip curto em cada ponto (o vídeo fica com som, como uma gravação de verdade)
  let ac = null, dst = null;
  if (/mp4a|opus/.test(mime)) try { ac = new AudioContext(); dst = ac.createMediaStreamDestination(); } catch {} // só com som se o formato tiver áudio
  const beep = () => { if (!ac) return; const o = ac.createOscillator(), gn = ac.createGain(); o.frequency.value = 2400; gn.gain.value = 0.15; o.connect(gn).connect(dst); o.start(); o.stop(ac.currentTime + 0.35); };
  const stream = new MediaStream([...cv.captureStream(30).getVideoTracks(), ...(dst ? dst.stream.getAudioTracks() : [])]);
  let rec; try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4e6, videoKeyFrameIntervalDuration: 1000 }); } catch { rec = new MediaRecorder(stream); }
  const t0 = Date.now();
  const sess = { id: "s" + t0, owner: "qdemo" + t0, set: 0, t0, ts: [], mime: rec.mimeType || mime, w: W, h: H, fps: 30, name: "Vídeo de exemplo", demo: true, rallies: [], marks: [] };
  // pontos: um a cada ~9 s, alternando quem ganha
  const pts = []; let us = 0, them = 0;
  for (let s = 9, k = 0; s < DEMO_SEC - 2; s += 8 + (k % 3), k++) { const side = k % 3 === 1 ? "them" : "us"; side === "us" ? us++ : them++; pts.push({ s, side, us, them }); }
  const puts = [];
  rec.ondataavailable = (e) => { if (!e.data.size) return; const n = sess.ts.length, t = Date.now(); sess.ts.push(t); sess.bytes = (sess.bytes || 0) + e.data.size; puts.push(VDB.put({ id: "ch:" + sess.id + ":" + String(n).padStart(6, "0"), kind: "ch", sid: sess.id, n, t, blob: e.data })); };
  const draw = (s) => {
    // fundo do ginásio e quadra
    g.fillStyle = "#0A1733"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#E07A2E"; g.fillRect(140, 250, 1000, 380);
    g.strokeStyle = "#fff"; g.lineWidth = 6; g.strokeRect(140, 250, 1000, 380);
    g.beginPath(); g.moveTo(473, 250); g.lineTo(473, 630); g.moveTo(807, 250); g.lineTo(807, 630); g.stroke();
    g.fillStyle = "#ddd"; g.fillRect(636, 170, 8, 470); g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(560, 170, 160, 70);
    // jogadores (bolinhas) se mexendo
    for (let i = 0; i < 12; i++) { const L = i < 6; const bx = L ? 240 + (i % 3) * 140 : 760 + (i % 3) * 140; const by = 320 + Math.floor((i % 6) / 3) * 180; g.fillStyle = L ? "#2F6FE4" : "#E23B3B"; g.beginPath(); g.arc(bx + Math.sin(s * 2 + i) * 18, by + Math.cos(s * 1.6 + i) * 14, 22, 0, 7); g.fill(); }
    // bola: vai e volta por cima da rede
    const ph = (s % 2.4) / 2.4, dir = Math.floor(s / 2.4) % 2;
    const x = dir ? 1000 - ph * 720 : 280 + ph * 720, y = 560 - Math.sin(ph * Math.PI) * 420;
    g.fillStyle = "#F7CD3B"; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill(); g.strokeStyle = "#14213F"; g.lineWidth = 3; g.stroke();
    // placar
    const last = [...pts].reverse().find((p) => p.s <= s) || { us: 0, them: 0 };
    g.fillStyle = "rgba(10,23,51,.9)"; g.fillRect(430, 24, 420, 110); g.fillStyle = "#fff"; g.font = "bold 72px sans-serif"; g.textAlign = "center";
    g.fillText(`${last.us}  ×  ${last.them}`, 640, 108);
    g.font = "bold 26px sans-serif"; g.fillStyle = "#2F6FE4"; g.fillText("NÓS", 380, 92); g.fillStyle = "#E23B3B"; g.fillText("ELES", 905, 92);
    const just = pts.find((p) => s >= p.s && s < p.s + 1.5);
    if (just) { g.fillStyle = just.side === "us" ? "#2F6FE4" : "#E23B3B"; g.font = "bold 54px sans-serif"; g.fillText(just.side === "us" ? "PONTO NOSSO!" : "PONTO DELES", 640, 215); }
    g.textAlign = "left"; g.font = "bold 24px sans-serif"; g.fillStyle = "rgba(255,255,255,.7)"; g.fillText("VÍDEO DE EXEMPLO · " + mmss(s * 1000), 24, H - 24);
  };
  sheet(`<h3>Criando o vídeo de exemplo</h3><p class="small mute">Leva 1 minuto. Deixe o app aberto nesta tela.</p><div class="edring" id="demoRing" style="--p:0"><div><b id="demoPct">0%</b></div></div><canvas id="demoPrev" style="width:100%;border-radius:10px;margin-top:10px"></canvas>`, { sticky: true });
  const prev = $("#demoPrev"); if (prev) { prev.width = 320; prev.height = 180; }
  let done = false; const fired = new Set();
  const loop = () => {
    if (done) return; const s = (Date.now() - t0) / 1000;
    draw(s);
    const pv = $("#demoPrev"); pv?.getContext("2d").drawImage(cv, 0, 0, 320, 180);
    for (const p of pts) if (s >= p.s && !fired.has(p)) { fired.add(p); beep(); sess.rallies.push({ t: Date.now(), side: p.side, us: p.us, them: p.them, set: 0, gn: 0 }); }
    const pc = Math.min(100, Math.round((s / DEMO_SEC) * 100)); const r = $("#demoRing"); if (r) r.style.setProperty("--p", pc); const t = $("#demoPct"); if (t) t.textContent = pc + "%";
    requestAnimationFrame(loop);
  };
  draw(0); rec.start(1000); loop();
  // dois trechos marcados durante o "jogo", como os botões de 30 s / 60 s
  const marks = [22, 47]; marks.forEach((m) => setTimeout(() => sess.marks.push({ t: Date.now(), sec: 10, how: "demo" }), m * 1000));
  await new Promise((r) => setTimeout(r, DEMO_SEC * 1000));
  rec.stop(); await new Promise((r) => (rec.onstop = r)); done = true;
  stream.getTracks().forEach((t) => t.stop()); ac?.close().catch(() => {});
  try { await Promise.all(puts); } catch { A.ui.demoBusy = false; closeSheet(); toast("Sem espaço para o vídeo de exemplo", "bad"); return; }
  sess.t1 = sess.ts.at(-1) || Date.now();
  S.set("va_sess", [...S.get("va_sess", []), sess]);
  const cuts = sess.marks.map((mk, i) => { const ts = sess.ts; let from = ts.findIndex((t) => t > mk.t - mk.sec * 1000); if (from < 0) from = 0; let to = ts.findIndex((t) => t >= mk.t); if (to < 0) to = ts.length - 1; const st0 = from ? ts[from - 1] : sess.t0; return { id: "cut:" + sess.owner + ":" + (t0 + i), matchId: sess.owner, sid: sess.id, from, to, t0: st0, t1: ts[to], sec: Math.max(1, Math.round((ts[to] - st0) / 1000)), at: mk.t, name: i ? "Exemplo · bloqueio" : "Exemplo · ataque" }; });
  S.set("va_cuts", [...S.get("va_cuts", []), ...cuts]);
  A.ui.demoBusy = false; closeSheet();
  toast("Vídeo de exemplo pronto em Gravações", "good", 3500);
  A.ui.vtab = "grav"; go("videos");
};
