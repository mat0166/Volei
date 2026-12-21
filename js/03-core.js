/* ===================== NÚCLEO DO APP ===================== */
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const IN_FRAME = (() => { try { return window.self !== window.top; } catch { return true; } })();

/* ícones (traço) */
const IC = {
  back: '<path d="M15 18l-6-6 6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
  micoff: '<path d="M3 3l18 18M9 9v2a3 3 0 005 2.2M15 9.3V6a3 3 0 00-5.7-1.3M19 11a7 7 0 01-1.2 3.9M5 11a7 7 0 0010.5 6M12 18v3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>', timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M18 14a6 6 0 013.5 6"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  play: '<path d="M7 4l13 8-13 8z"/>', flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  rotate: '<path d="M21 12a9 9 0 11-3-6.7L21 8"/><path d="M21 3v5h-5"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cut: '<circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.5 8.5L20 19M8.5 15.5L20 5"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  down: '<path d="M12 4v12M6 11l6 6 6-6M4 20h16"/>', check: '<path d="M5 12l5 5L20 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', rec: '<circle cx="12" cy="12" r="7" fill="currentColor"/>',
  refresh: '<path d="M20 12a8 8 0 11-2.3-5.6L20 8"/><path d="M20 3v5h-5"/>', share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>', cloud: '<path d="M7 18h10a4 4 0 00.6-7.95A6 6 0 006 11.5 3.3 3.3 0 007 18z"/>', chat: '<path d="M4 20l1.4-4.2A8 8 0 1112 20a8 8 0 01-3.9-1z"/>', film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M12 3a14 14 0 010 18M3.5 9c5 1 12 1 17 0M4 16c4-2 11-3 16-1"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
};
const ic = (n, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ""}</svg>`;

/* ------------------------------ armazenamento ------------------------------ */
const S = (() => {
  let ok = true;
  const mem = {};
  try { localStorage.setItem("va_t", "1"); localStorage.removeItem("va_t"); } catch { ok = false; }
  const get = (k, d) => { try { const v = ok ? localStorage.getItem(k) : mem[k]; return v == null ? d : JSON.parse(v); } catch { return d; } };
  const set = (k, v) => { const s = JSON.stringify(v); try { if (ok) localStorage.setItem(k, s); else mem[k] = s; } catch (e) { ok && toast("Memória do aparelho cheia: faça um backup e apague vídeos antigos", "bad"); } };
  const del = (k) => { try { ok ? localStorage.removeItem(k) : delete mem[k]; } catch {} };
  return { ok: () => ok, get, set, del };
})();

/* IndexedDB para vídeos */
const VDB = (() => {
  let dbp = null;
  const open = () => (dbp ??= new Promise((res, rej) => {
    try {
      const r = indexedDB.open("volei-analise", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("clips", { keyPath: "id" });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction("clips", mode); const st = t.objectStore("clips"); const out = fn(st); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); }); };
  return {
    put: (clip) => tx("readwrite", (s) => s.put(clip)),
    get: (id) => tx("readonly", (s) => s.get(id)),
    del: (id) => tx("readwrite", (s) => s.delete(id)),
    /* só as chaves (sem carregar os vídeos), e apagar várias de uma vez numa transação só */
    keys: (pre) => tx("readonly", (s) => s.getAllKeys(IDBKeyRange.bound(pre + ":", pre + ":\uffff"))).then((k) => k || []),
    delMany: (ids) => tx("readwrite", (s) => { for (const id of ids) s.delete(id); }),
    delPrefix: (pre) => tx("readwrite", (s) => s.delete(IDBKeyRange.bound(pre + ":", pre + ":\uffff"))),
    list: async (matchId) => { const all = await tx("readonly", (s) => (matchId ? s.getAll(IDBKeyRange.bound(matchId + ":", matchId + ":\uffff")) : s.getAll())); return (all || []).sort((a, b) => a.t0 - b.t0); },
  };
})();

/* ------------------------------ estado global ------------------------------ */
const A = {
  route: "inicio",
  teams: S.get("va_teams", []),
  matches: S.get("va_matches", []), // índice: [{id,title,date,us,them,won,finished}]
  settings: Object.assign({ tts: true, sounds: true, custom: [], vibrate: true, camera: false, pre: 3, post: 3 }, S.get("va_settings", {})),
  liveId: S.get("va_live", null),
  live: null,
  ui: {},
};
const saveTeams = () => S.set("va_teams", A.teams);
const saveSettings = () => { S.set("va_settings", A.settings); V.buildLex(A.settings.custom); };
V.buildLex(A.settings.custom);
function loadMatch(id) { return S.get("va_m_" + id, null); }
function saveMatch(m) {
  if (!m) return;
  S.set("va_m_" + m.id, m);
  const st = E.replayCached(m);
  const row = { id: m.id, title: m.title, date: m.createdAt, us: m.teams.us.name, them: m.teams.them.name, won: st.won, finished: !!m.finishedAt, sets: st.sets.map((s) => [s.us, s.them]), kind: m.config.bestOf === 0 ? "treino" : "jogo" };
  const i = A.matches.findIndex((x) => x.id === m.id);
  if (i >= 0) A.matches[i] = row; else A.matches.unshift(row);
  S.set("va_matches", A.matches);
}
function deleteMatch(id) {
  S.del("va_m_" + id);
  A.matches = A.matches.filter((x) => x.id !== id);
  S.set("va_matches", A.matches);
  if (A.liveId === id) { A.liveId = null; A.live = null; S.del("va_live"); }
  VDB.list(id).then((cs) => cs.forEach((c) => VDB.del(c.id))).catch(() => {});
  S.get("va_segs", []).filter((x) => x.matchId === id).forEach((x) => VDB.del(x.id).catch(() => {}));
  S.set("va_segs", S.get("va_segs", []).filter((x) => x.matchId !== id));
  S.set("va_cuts", S.get("va_cuts", []).filter((x) => x.matchId !== id));
  S.get("va_sess", []).filter((x) => x.owner === id).forEach((x) => VDB.list("ch:" + x.id).then((cs) => cs.forEach((c) => VDB.del(c.id))).catch(() => {}));
  S.set("va_sess", S.get("va_sess", []).filter((x) => x.owner !== id));
}
if (A.liveId) { A.live = loadMatch(A.liveId); if (!A.live || A.live.finishedAt) { A.live = null; } }

/* ------------------------------ roteador ------------------------------ */
const VIEWS = {};
const ACT = {};
function go(route, ui) {
  if (ui) Object.assign(A.ui, ui);
  A.route = route;
  if (location.hash !== "#" + route) { try { history.replaceState(null, "", "#" + route); } catch { location.hash = route; } }
  render(true);
}
let renderQueued = false;
function render(top) {
  const v = VIEWS[A.route] || VIEWS.inicio;
  const app = $("#app");
  const sy = top ? 0 : window.scrollY;
  const scrolls = top ? [] : [...app.querySelectorAll("[data-keep]")].map((el) => [el.dataset.keep, el.scrollTop]);
  app.innerHTML = v.html();
  document.body.dataset.route = A.route;
  v.after?.();
  window.scrollTo(0, sy);
  for (const [k, t] of scrolls) { const el = app.querySelector(`[data-keep="${k}"]`); if (el) el.scrollTop = t; }
}
const rerender = () => { if (renderQueued) return; renderQueued = true; requestAnimationFrame(() => { renderQueued = false; render(false); }); };
addEventListener("hashchange", () => { const r = location.hash.slice(1); if (r && r !== A.route && VIEWS[r]) { A.route = r; render(true); } });

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-a]");
  if (!el || el.disabled) return;
  if (A.ui.lpEat && Date.now() - A.ui.lpEat < 700) { A.ui.lpEat = 0; e.preventDefault(); return; } // clique de quem acabou de segurar
  const f = ACT[el.dataset.a];
  if (f) { e.preventDefault(); f(el.dataset, el, e); }
});
document.addEventListener("change", (e) => {
  const el = e.target.closest("[data-c]");
  if (!el) return;
  const f = ACT[el.dataset.c];
  if (f) f(el.dataset, el, e);
});
document.addEventListener("input", (e) => {
  const el = e.target.closest("[data-i]");
  if (!el) return;
  const f = ACT[el.dataset.i];
  if (f) f(el.dataset, el, e);
});

/* ------------------------------ avisos e diálogos ------------------------------ */
function toast(msg, kind = "", ms = 2600) {
  const box = $("#toasts");
  const t = document.createElement("div");
  t.className = "toast " + kind;
  t.textContent = msg;
  box.appendChild(t);
  while (box.children.length > 1) box.firstChild.remove();
  setTimeout(() => t.remove(), Math.min(ms, 2600));
}
function sheet(html, opts = {}) {
  closeSheet();
  const s = document.createElement("div");
  s.className = "scrim"; s.id = "scrim";
  s.innerHTML = `<div class="sheet ${opts.cls || ""}" role="dialog" aria-modal="true">${html}</div>`;
  s.addEventListener("click", (e) => { if (e.target === s && !opts.sticky) closeSheet(); });
  document.body.appendChild(s);
  opts.after?.(s);
  return s;
}
function closeSheet() { $("#scrim")?.remove(); }
ACT.close = () => closeSheet();
function ask(title, text, okLabel = "Confirmar", danger = false) {
  return new Promise((res) => {
    sheet(`<h3>${esc(title)}</h3>${text ? `<p class="mute">${esc(text)}</p>` : ""}<div class="row" style="margin-top:16px"><button class="btn grow" id="askNo">Cancelar</button><button class="btn grow ${danger ? "no" : "pri"}" id="askOk">${esc(okLabel)}</button></div>`, {
      after: (s) => { $("#askNo", s).onclick = () => { closeSheet(); res(false); }; $("#askOk", s).onclick = () => { closeSheet(); res(true); }; },
    });
  });
}
function askText(title, value = "", label = "") {
  return new Promise((res) => {
    sheet(`<h3>${esc(title)}</h3><label class="field"><span>${esc(label)}</span><input type="text" id="askTxt" value="${esc(value)}"></label><div class="row" style="margin-top:16px"><button class="btn grow" id="askNo">Cancelar</button><button class="btn grow pri" id="askOk">Salvar</button></div>`, {
      after: (s) => { const i = $("#askTxt", s); i.focus(); i.select(); const done = (v) => { closeSheet(); res(v); }; $("#askNo", s).onclick = () => done(null); $("#askOk", s).onclick = () => done(i.value.trim()); i.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); done(i.value.trim()); } }; },
    });
  });
}

/* ------------------------------ som, vibração, fala ------------------------------ */
const FX = (() => {
  let ctx = null;
  const ac = () => { try { return (ctx ??= new (window.AudioContext || window.webkitAudioContext)()); } catch { return null; } };
  const tone = (f, d, delay = 0, type = "sine", vol = 0.18) => {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    const t = c.currentTime + delay;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.02);
  };
  const play = (k) => {
    if (A.settings.vibrate) navigator.vibrate?.(k === "fail" ? [60, 40, 60] : k === "us" ? 25 : 15);
    if (!A.settings.sounds) return;
    if (k === "us") { tone(660, 0.1); tone(990, 0.14, 0.1); }
    else if (k === "them") { tone(520, 0.1); tone(330, 0.16, 0.1); }
    else if (k === "fail") { tone(180, 0.22, 0, "square", 0.08); }
    else if (k === "undo") { tone(440, 0.08); tone(440, 0.08, 0.12); }
    else if (k === "set") { tone(523, 0.12); tone(659, 0.12, 0.12); tone(784, 0.25, 0.24); }
    else tone(880, 0.07);
  };
  let speaking = 0;
  const say = (text, force) => {
    if (!force && !A.settings.tts) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "pt-BR"; u.rate = 1.08;
      speaking = Date.now() + 400 + text.length * 70;
      u.onend = () => { speaking = Date.now() + 350; };
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch {}
  };
  return { play, say, unlock: () => ac()?.resume?.(), isSpeaking: () => Date.now() < speaking };
})();

/* ------------------------------ microfone ------------------------------ */
const MIC = (() => {
  let rec = null, on = false, handler = null, partialCb = null, state = "off", fails = 0, timer = null, dict = null, mode = null;
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  const setState = (s) => { state = s; document.querySelectorAll("[data-micstate]").forEach((el) => (el.dataset.micstate = s)); };
  async function startNative() {
    rec = new Ctor();
    rec.lang = "pt-BR"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 5;
    rec.onresult = (e) => {
      fails = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (!r.isFinal) { partialCb?.(r[0].transcript); continue; }
        if (FX.isSpeaking()) continue; // ignora o eco da própria voz do app
        const alts = []; for (let j = 0; j < r.length; j++) if (r[j].transcript.trim()) alts.push(r[j].transcript.trim());
        partialCb?.("");
        if (alts.length) handler?.(alts);
      }
    };
    rec.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") document.querySelectorAll("[data-heard]").forEach((el) => (el.textContent = "Voz sem microfone (" + e.error + ")")); if (e.error === "not-allowed" || e.error === "service-not-allowed") { on = false; toast("Permita o microfone para usar a voz", "bad"); setState("off"); } else fails++; };
    rec.onend = () => { if (!on) return setState("off"); setState("wait"); timer = setTimeout(() => { try { rec.start(); setState("on"); } catch {} }, Math.min(200 * 2 ** Math.min(fails, 4), 3000)); };
    rec.start(); setState("on");
  }
  async function startDictation() {
    dict = await window.claude?.use?.("dictation");
    if (!dict) throw new Error("none");
    dict.onPartial(({ text }) => partialCb?.(text));
    dict.onFinal(({ text }) => { partialCb?.(""); if (text.trim() && !FX.isSpeaking()) handler?.([text.trim()]); });
    dict.onState(({ state: s }) => { if (s === "listening") setState("on"); else if (on) { setState("wait"); setTimeout(() => on && dict.start().catch(() => {}), 400); } else setState("off"); });
    await dict.start();
  }
  return {
    supported: () => !!Ctor || IN_FRAME,
    state: () => state,
    async start(onText, onPartial) {
      handler = onText; partialCb = onPartial; on = true; fails = 0;
      try {
        if (Ctor && !IN_FRAME) { mode = "native"; await startNative(); }
        else if (IN_FRAME) { mode = "dict"; await startDictation(); }
        else throw new Error("none");
        return true;
      } catch (e) {
        on = false; setState("off");
        toast(Ctor ? "Não foi possível ligar o microfone" : "Este navegador não tem reconhecimento de voz. Use o Chrome no Android.", "bad", 4000);
        return false;
      }
    },
    stop() { on = false; clearTimeout(timer); try { mode === "native" ? rec?.stop() : dict?.stop(); } catch {} setState("off"); },
    isOn: () => on,
    retarget(onText, onPartial) { handler = onText; partialCb = onPartial; },
  };
})();

/* ------------------------------ tela acesa / tela cheia ------------------------------ */
const SCREEN = (() => {
  let lock = null;
  const keep = async () => { try { if (document.visibilityState === "visible" && navigator.wakeLock) lock = await navigator.wakeLock.request("screen"); } catch {} };
  document.addEventListener("visibilitychange", () => { if (lock !== null || A.ui.wantWake) keep(); });
  return {
    keepOn() { A.ui.wantWake = true; keep(); },
    release() { A.ui.wantWake = false; try { lock?.release(); } catch {} lock = null; },
    async full(landscape) {
      try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: "hide" }); } catch {}
      if (landscape) { try { await screen.orientation?.lock?.("landscape"); } catch {} }
    },
    async exitFull() { try { screen.orientation?.unlock?.(); } catch {} try { if (document.fullscreenElement) await document.exitFullscreen(); } catch {} },
  };
})();

/* ------------------------------ arquivos ------------------------------ */
async function saveFile(name, data, mime = "text/plain") {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  if (IN_FRAME) {
    const d = await window.claude?.use?.("downloads");
    if (d) { try { await d.save({ filename: name, data: blob }); return true; } catch { toast("Download cancelado"); return false; } }
    if (typeof data === "string") { try { await navigator.clipboard.writeText(data); toast("Copiado para a área de transferência", "good"); return true; } catch {} }
    toast("Downloads não estão disponíveis nesta prévia", "bad"); return false;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  return true;
}
function pickFile(accept) {
  return new Promise((res) => {
    const i = document.createElement("input"); i.type = "file"; i.accept = accept;
    i.onchange = () => res(i.files?.[0] || null); i.click();
  });
}
const fmtClock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const fmtDate = (t) => new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
const plabel = (p) => (p ? (p.num ? "#" + p.num + " " : "") + p.name : "—");

