/* ===================== CÂMERA DO CELULAR (gravação por rali) ===================== */
/* ------------------------------ câmera por rali ------------------------------ */
const CAM = (() => {
  /* Uma gravação contínua por sessão, guardada em pedaços de ~1 s (cada um começa num quadro-chave).
     O vídeo completo é a soma dos pedaços; cortes e ralis são intervalos desses pedaços. */
  let stream = null, rec = null, on = false, sess = null, quick = false, waiters = [], lastSave = 0, warned = false;
  const supported = () => !IN_FRAME && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  const pickMime = () => ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported?.(t)) || "";
  const QUAL = { max: { w: 3840, h: 2160 }, 1080: { w: 1920, h: 1080 }, 720: { w: 1280, h: 720 } };
  const quality = () => (A.settings.vq === "720" ? "720" : "1080");
  const fps = () => (A.settings.vfps === 30 ? 30 : 60);
  const bitrateFor = (h, f) => (h >= 2000 ? 16e6 : h >= 1000 ? 8e6 : 4e6) * (f >= 50 ? 1.5 : 1);
  const sessions = () => S.get("va_sess", []);
  const saveSess = () => { if (!sess) return; const all = sessions().filter((x) => x.id !== sess.id); S.set("va_sess", [...all, sess]); lastSave = Date.now(); };
  async function openCam() {
    const q = QUAL[quality()] || QUAL[1080];
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: q.w }, height: { ideal: q.h }, frameRate: { ideal: fps() } }, audio: true });
    return stream.getVideoTracks()[0].getSettings();
  }
  async function begin(owner, set) {
    const st = await openCam();
    const mime = pickMime();
    const h = Math.min(st.width || 0, st.height || 0) || 720;
    const opts = { videoBitsPerSecond: bitrateFor(h, st.frameRate || fps()), audioBitsPerSecond: 128000, videoKeyFrameIntervalDuration: 1000 };
    if (mime) opts.mimeType = mime;
    try { rec = new MediaRecorder(stream, opts); } catch { rec = new MediaRecorder(stream); }
    A.settings.camGot = { w: st.width, h: st.height, fps: Math.round(st.frameRate || 0) || null, want: fps(), at: Date.now() }; saveSettings();
    sess = { id: "s" + Date.now(), owner, set: set || 0, t0: Date.now(), ts: [], mime: rec.mimeType || mime || "video/webm", w: st.width, h: st.height, fps: Math.round(st.frameRate || 0) || null };
    const my = sess;
    rec.ondataavailable = (e) => {
      if (!e.data.size) return;
      const n = my.ts.length, t = Date.now();
      my.ts.push(t); my.bytes = (my.bytes || 0) + e.data.size;
      VDB.put({ id: "ch:" + my.id + ":" + String(n).padStart(6, "0"), kind: "ch", sid: my.id, n, t, blob: e.data })
        .then(() => { if (my === sess && Date.now() - lastSave > 4000) saveSess(); waiters.splice(0).forEach((fn) => fn()); if (n % 60 === 59) checkSpace(); })
        .catch(() => { toast("Sem espaço: gravação parada", "bad", 6000); api.stop(); });
    };
    rec.onstop = () => { const s = my; setTimeout(() => { const all = sessions().filter((x) => x.id !== s.id); s.t1 = s.ts.at(-1) || Date.now(); S.set("va_sess", [...all, s]); waiters.splice(0).forEach((fn) => fn()); afterStop(s); }, 400); };
    rec.start(1000);
    on = true; warned = false; saveSess(); floatShow(); SCREEN.keepOn(); // tela apagada pararia a gravação
    navigator.storage?.persist?.().catch(() => {});
    return st;
  }
  /* ---------- mini tela da câmera: flutua sobre o app, não interfere na gravação ---------- */
  let floatTimer = null;
  function floatShow() {
    floatRemove();
    const f = document.createElement("div"); f.id = "camFloat";
    f.innerHTML = `<video muted playsinline autoplay></video><span class="cfrec">● <b>0:00</b></span><button class="cfbig" data-a="camFloatBig" aria-label="Aumentar ou diminuir">⤢</button><button class="cfx" data-a="camFloatHide" aria-label="Fechar a mini tela">✕</button>`;
    const p = document.createElement("button"); p.id = "camPill"; p.dataset.a = "camFloatShow"; p.innerHTML = `● Gravando <b>0:00</b> · ver câmera`;
    document.body.append(f, p);
    const v = f.querySelector("video"); v.srcObject = stream; v.play?.().catch(() => {});
    floatSync();
    // arrastar a mini tela
    let drag = null;
    f.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; drag = { x: e.clientX, y: e.clientY, r: f.getBoundingClientRect() }; f.setPointerCapture(e.pointerId); e.stopPropagation(); });
    f.addEventListener("pointermove", (e) => { if (!drag) return; const L = Math.min(innerWidth - drag.r.width, Math.max(0, drag.r.left + e.clientX - drag.x)), T = Math.min(innerHeight - drag.r.height, Math.max(0, drag.r.top + e.clientY - drag.y)); f.style.left = L + "px"; f.style.top = T + "px"; f.style.right = "auto"; f.style.bottom = "auto"; });
    f.addEventListener("pointerup", () => { drag = null; });
    const t0 = Date.now();
    floatTimer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000), txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; document.querySelectorAll("#camFloat .cfrec b, #camPill b").forEach((b) => (b.textContent = txt)); }, 1000);
  }
  function floatSync() { const f = $("#camFloat"), p = $("#camPill"); if (!f) return; f.classList.toggle("hid", !!A.ui.camHidden); f.classList.toggle("big", !!A.ui.camBig); p.classList.toggle("hid", !A.ui.camHidden); }
  function floatRemove() { clearInterval(floatTimer); $("#camFloat")?.remove(); $("#camPill")?.remove(); }
  function checkSpace() {
    navigator.storage?.estimate?.().then((e) => {
      const free = (e.quota - e.usage) / 1048576;
      if (free < 400) { toast("Pouco espaço no aparelho: gravação parada para não perder o vídeo", "bad", 7000); api.stop(); }
      else if (free < 1500 && !warned) { warned = true; toast(`Pouco espaço: ${Math.round(free)} MB livres`, "bad", 6000); }
    }).catch(() => {});
  }
  /* corte = os pedaços dos últimos `sec` segundos; espera o próximo pedaço chegar para incluir o lance que acabou de acontecer */
  function cutLast(sec = 45, how = "botão") {
    if (!on || !sess) { toast("Ligue a gravação antes de cortar", "bad"); return; }
    const s = sess, now = Date.now();
    toast("Cortando…", "", 1200);
    let done = false;
    const make = () => {
      if (done) return; done = true;
      const ts = s.ts; if (!ts.length) { toast("Espere 1 segundo de gravação e corte de novo", "bad"); return; }
      let from = ts.findIndex((t) => t > now - sec * 1000); if (from < 0) from = 0;
      const to = ts.length - 1;
      const st0 = from ? ts[from - 1] : s.t0, real = Math.max(1, Math.round((ts[to] - st0) / 1000));
      const c = { id: "cut:" + s.owner + ":" + Date.now(), matchId: s.owner, sid: s.id, from, to, sec: Math.min(sec, real), t0: st0, t1: ts[to] };
      (s.marks ||= []).push({ t: now, sec, how }); c.at = now;
      saveSess();
      S.set("va_cuts", [...S.get("va_cuts", []), c]);
      FX.play("neutral"); toast(`Trecho de ${c.sec} s marcado`, "good", 2000);
      if (A.route === "videos") rerender();
    };
    waiters.push(make); setTimeout(make, 5000);
  }
  async function afterStop(s) {
    if (!s.ts.length) return;
    const min = Math.round((s.t1 - s.t0) / 60000);
    toast(`Vídeo completo salvo (${min || 1} min)`, "good", 2500);
  }
  const api = {
    supported, on: () => on, quality, sessions, curId: () => sess?.id,
    async startQuick() {
      if (on) return;
      try { const st = await begin("q" + Date.now(), 0); quick = true; toast(`Gravando em ${qLabel(st)}. Toque em 30 s ou 60 s para guardar um lance.`, "good", 4000); }
      catch { toast("Não foi possível abrir a câmera", "bad"); on = false; quick = false; stream?.getTracks().forEach((t) => t.stop()); stream = null; }
    },
    stop() {
      if (!on) return; on = false; quick = false;
      try { rec?.stop(); } catch {}
      stream?.getTracks().forEach((t) => t.stop());
      stream = null; rec = null; sess = null; floatRemove();
      if (!["jogo", "placar", "truco"].includes(A.route)) SCREEN.release();
    },
    onPoint() {},
    /* telão: cada ponto vira uma marcação de rali no vídeo completo (só horários, nenhum arquivo novo) */
    quickPoint(side, us, them) {
      if (!on || !quick || !sess) return;
      const q = Q();
      (sess.rallies ||= []).push({ t: Date.now(), side, us, them, set: q.sets.length, gn: q.gn || 0 });
      saveSess();
    },
    unmarkLast(side) {
      if (!on || !quick || !sess?.rallies?.length) return;
      const gn = Q().gn || 0; const rs = sess.rallies;
      for (let i = rs.length - 1; i >= 0; i--) if (rs[i].gn === gn && (!side || rs[i].side === side)) { rs.splice(i, 1); saveSess(); return; }
    },
    cutLast,
    isQuick: () => on && quick,
    attachPreview() { floatSync(); },
  };
  return api;
})();

/* "Full HD 60" etc., e avisa quando o celular entregou menos do que foi pedido */
function qLabel(st) { const h = Math.min(st.width || 0, st.height || 0); const f = Math.round(st.frameRate || 0); const q = h >= 1000 ? "Full HD" : h >= 700 ? "HD" : "qualidade baixa"; const want = A.settings.vfps === 30 ? 30 : 60; return `${q}${f ? " " + f : ""}${want === 60 && f && f < 50 ? " (este celular não liberou 60)" : ""}`; }
const VQ = [["1080", "Full HD", 3.6], ["720", "HD", 1.8]];
function vqSeg() {
  const q = CAM.quality(), f = A.settings.vfps === 30 ? 30 : 60;
  const got = A.settings.camGot; const gotTxt = got?.h ? (() => { const h = Math.min(got.w, got.h), gq = h >= 1000 ? "Full HD" : h >= 700 ? "HD" : "baixa"; return `Última gravação neste celular: <b>${gq}${got.fps ? " " + got.fps : ""}</b>${got.want === 60 && got.fps && got.fps < 50 ? ". O celular não liberou 60 qps para o app, então gravou na melhor opção que aceitou." : "."}`; })() : "Se o celular não aceitar o que foi escolhido, o app grava na melhor opção que ele aceitar e avisa.";
  const gb = (VQ.find((x) => x[0] === q)?.[2] ?? 3.6) * (f === 60 ? 1.5 : 1);
  return `<div class="vqbox"><div class="vqrow"><span class="vqlab">Qualidade</span><div class="seg vqseg">${VQ.map(([v, l]) => `<button class="${q === v ? "on" : ""}" data-a="vqSet" data-v="${v}">${l}</button>`).join("")}</div></div>
    <div class="vqrow"><span class="vqlab">Fluidez</span><div class="seg vqseg"><button class="${f === 30 ? "on" : ""}" data-a="vfpsSet" data-v="30">30 qps</button><button class="${f === 60 ? "on" : ""}" data-a="vfpsSet" data-v="60">60 qps</button></div></div>
    <p class="small mute vqhint">Cerca de ${gb.toFixed(1).replace(".", ",")} GB por hora.${f === 60 ? " 60 qps deixa a câmera lenta suave. Em ginásio escuro, 30 qps fica mais claro." : " Melhor em ginásio com pouca luz."}</p><p class="small mute vqhint">${gotTxt}</p></div>`;
}
ACT.vNoAudio = (d, el) => { A.settings.vNoAudio = el.checked; saveSettings(); toast(el.checked ? "Vídeos sem som: o microfone fica só para a voz" : "Vídeos com som"); };
ACT.vfpsSet = (d) => { A.settings.vfps = +d.v; saveSettings(); const sh = $("#scrim .sheet"); if (sh && A.route === "jogo") { closeSheet(); ACT.menu?.(); } else rerender(); };
ACT.vqSet = (d) => { A.settings.vq = d.v; saveSettings(); const sh = $("#scrim .sheet"); if (sh && A.route === "jogo") { closeSheet(); ACT.menu?.(); } else rerender(); };
ACT.camFloatHide = () => { A.ui.camHidden = true; CAM.attachPreview(); toast("Mini tela fechada. A gravação continua."); };
ACT.camFloatShow = () => { A.ui.camHidden = false; CAM.attachPreview(); };
ACT.camFloatBig = () => { A.ui.camBig = !A.ui.camBig; CAM.attachPreview(); };
