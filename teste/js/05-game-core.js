/* ===================== JOGO AO VIVO ===================== */
const G = () => (A.ui.game ??= {});
const M = () => A.live;
const ST = () => E.replayCached(A.live);
const teamOf = (side) => M().teams[side];
const pById = (side, id) => teamOf(side).players.find((p) => p.id === id);
const anyP = (id) => pById("us", id) || pById("them", id);
const SIDE_NAME = (s) => (s === "us" ? M().teams.us.name : M().teams.them.name);

/* ------------------------------ registrar eventos ------------------------------ */
function rec(evs, opts = {}) {
  const m = M();
  const g = E.uid();
  const before = ST();
  const nR = before.rallies.length, nSet = before.cur, wasDone = before.set?.done, wasFin = before.finished;
  for (const e of evs) m.events.push({ id: E.uid(), g, ts: Date.now(), ...e });
  const st = ST();
  saveMatch(m);
  const gs = G();
  gs.sel = null; gs.swapFrom = null; gs.manualPhase = null; gs.dir = null;
  if (!opts.keepAttrib) gs.attrib = null;
  if (st.rallies.length > nR) {
    const r = st.rallies[st.rallies.length - 1];
    if (!opts.silent) FX.play(r.win === "us" ? "us" : "them");
    CAM.onPoint(r);
    const endEv = m.events.find((e) => e.id === r.endEv);
    if (endEv?.t === "pt" && !opts.noAttrib) gs.attrib = { id: endEv.id, to: endEv.to, step: "how", t: Date.now() };
    checkAlerts(st);
  }
  if (st.set.done && !wasDone || st.cur !== nSet && before.sets[nSet]?.done !== st.sets[nSet]?.done) {
    const s = st.sets[nSet] || st.set;
    if (s.done) { FX.play("set"); FX.say(`Fim do set. ${s.win === "us" ? SIDE_NAME("us") : SIDE_NAME("them")}, ${Math.max(s.us, s.them)} a ${Math.min(s.us, s.them)}`); A.ui.setLastG = m.events[m.events.length - 1].g; }
  }
  if (st.finished && !wasFin) setTimeout(matchEndSheet, 400);
  rerender();
  return g;
}

/** Ação de atleta com saque automático: se estamos sacando e ainda não há saque no rali, registra o saque do P1. */
function actEvents(side, pid, sk, r, gr, d) {
  const st = ST();
  const out = [];
  const rallyEvs = st.rally?.evs || [];
  const serveDone = rallyEvs.some((e) => e.t === "act" && e.sk === "Saque" && e.side === st.serving);
  if (sk !== "Saque" && !serveDone && st.serving === side && M().config.skills.includes("Saque")) {
    const p1 = st.court[side][0];
    if (p1?.pid && p1.pid !== pid) out.push({ t: "act", side, pid: p1.pid, sk: "Saque", r: "j", auto: 1 });
  }
  const ev = { t: "act", side, pid, sk, r };
  if (gr) ev.gr = gr;
  if (d) ev.d = d;
  out.push(ev);
  return out;
}

function undoLast() {
  const m = M();
  if (!m.events.length) return;
  const last = m.events[m.events.length - 1];
  if (last.t === "setStart" && m.events.length === 1) { toast("Nada para desfazer"); return; }
  m.events = m.events.filter((e) => e.g !== last.g);
  saveMatch(m);
  G().attrib = null; G().sel = null;
  FX.play("undo");
  toast("Desfeito: " + evLabel(last));
  rerender();
}
function removeLastPoint(side) {
  const m = M(); const st = ST();
  const r = [...st.rallies].reverse().find((x) => x.win === side && x.set === st.cur);
  if (!r) { toast("Sem ponto para tirar neste set"); return; }
  const ev = m.events.find((e) => e.id === r.endEv);
  m.events = m.events.filter((e) => e.g !== ev.g);
  saveMatch(m); FX.play("undo"); toast("Ponto removido (rodízio recalculado)"); rerender();
}

/* ------------------------------ rótulos ------------------------------ */
const RES_TXT = (sk, r) => (r === "p" ? (sk === "Saque" ? "Ace" : "Ponto") : r === "e" ? "Erro" : "Em jogo");
const DET_TXT = { bloqueado: "bloqueado", fora: "fora", rede: "rede", largada: "largada", explorou: "explorou bloqueio", amorteceu: "amorteceu", pipe: "pipe", diagonal: "diagonal", paralela: "paralela", segunda: "de segunda", rapida: "rápida", falta: "falta", viagem: "viagem", flutuante: "flutuante" };
function evLabel(e, m = M()) {
  const P = (side, id) => m.teams[side].players.find((p) => p.id === id);
  switch (e.t) {
    case "act": { const p = P(e.side, e.pid); return `${p ? plabel(p) : "?"} · ${e.sk}${e.gr ? " " + e.gr : ""}${e.d ? " (" + (DET_TXT[e.d] || e.d) + ")" : ""} · ${RES_TXT(e.sk, e.r)}${e.auto ? " (auto)" : ""}`; }
    case "pt": return `Ponto ${e.to === "us" ? m.teams.us.name : m.teams.them.name}${e.why ? " · " + e.why : ""}`;
    case "sub": { const a = P(e.side, e.in), b = P(e.side, e.out); return `${e.adj ? "Ajuste" : "Substituição"}: entra ${plabel(a)}, sai ${plabel(b)}`; }
    case "swap": return `Troca de posição: ${plabel(P(e.side, e.a))} ↔ ${plabel(P(e.side, e.b))}`;
    case "to": return `Tempo ${e.side === "us" ? m.teams.us.name : m.teams.them.name}`;
    case "fix": return `Placar ajustado para ${e.us} × ${e.them}`;
    case "rot": return `Rodízio girado (${e.side === "us" ? "nosso" : "deles"})`;
    case "serve": return `Saque corrigido: ${e.side === "us" ? "nosso" : "deles"}`;
    case "setStart": return `Início de set · saque ${e.serve === "us" ? "nosso" : "deles"}`;
    case "endSet": return "Set encerrado manualmente";
    case "end": return "Partida encerrada";
    case "note": return e.txt;
  }
  return e.t;
}

/* ------------------------------ fase da quadra ------------------------------ */
function autoPhase(st) {
  const evs = (st.rally?.evs || []).filter((e) => e.t === "act");
  if (!evs.length) return st.serving === "us" ? "saque" : "recepcao";
  const l = evs[evs.length - 1];
  if (l.side === "us") {
    if (l.sk === "Saque") return "defesa";
    if (l.sk === "Passe" || l.sk === "Defesa" || l.sk === "Levantamento" || l.sk === "Toque" || (l.sk === "Bloqueio" && l.r === "j")) return "ataque";
    if (l.sk === "Ataque") return "defesa";
  }
  return "defesa";
}
const PHASES = [["saque", "Saque"], ["recepcao", "Recepção"], ["defesa", "Defesa"], ["ataque", "Ataque"]];

/* ------------------------------ quadra ------------------------------ */
function courtHTML(st, side) {
  const gs = G();
  const m = M();
  const slots = st.court[side];
  const serving = st.serving === side;
  const sp = st.rally?.sp?.[side] || E.setterPos(st.lu[side].start, st.rot[side]);
  const phase = side === "us" ? gs.manualPhase || autoPhase(st) : serving ? "saque" : "recepcao";
  const coords = E.formation(slots, phase, serving, sp);
  const flip = !!gs.flip;
  const X = (x) => (flip ? 9 - x : x) / 9 * 100, Y = (y) => (flip ? 9 - y : y) / 9 * 100;
  // setas: de onde estavam na fase anterior até agora
  const key = side + phase + sp;
  if (gs._ck !== key) { gs._prev = gs._cur; gs._cur = Object.fromEntries(slots.map((s, i) => [s.pid, coords[i]])); gs._ck = key; gs._arrowT = Date.now(); }
  const prev = gs._prev || {};
  const arrows = slots.map((s, i) => {
    const a = prev[s.pid], b = coords[i];
    const pl = s.pid ? pById(side, s.pid) : null;
    if (!a || !s.pid || Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.3) return "";
    const x1 = X(a[0]), y1 = Y(a[1]), x2 = X(b[0]), y2 = Y(b[1]);
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, px = -uy, py = ux;
    const hl = 6, hw = 3.4, gap = Math.min(12, L * 0.45); // ponta de 6%, parada antes do atleta de destino
    const tx = x2 - ux * gap, ty = y2 - uy * gap;
    const bx = tx - ux * hl, by = ty - uy * hl;
    const nm = pl ? `${pl.num ? "#" + pl.num + " " : ""}${pl.name.split(" ")[0]} · P${s.pos} · ${E.ROLE_SHORT[s.lib ? "L" : s.role]}` : "";
    let lab = "";
    if (nm) {
      const w = nm.length * 1.75 + 3, h = 4.6;
      const off = 4.5; let mx = x1 + (x2 - x1) * 0.35 + px * off, my = y1 + (y2 - y1) * 0.35 + py * off; // perto da origem, longe do atleta de destino
      if (L < 22) { const side = x2 > 50 ? -1 : 1; mx = x2 + side * (w / 2 + 9); my = y2; } // movimento curto: ao lado do atleta, para dentro da quadra
      const lx = Math.min(Math.max(mx, w / 2 + 1), 99 - w / 2), ly = Math.min(Math.max(my, h / 2 + 1), 99 - h / 2);
      lab = `<g class="mvl"><rect x="${lx - w / 2}" y="${ly - h / 2}" width="${w}" height="${h}" rx="2.3"/><text x="${lx}" y="${ly}" dominant-baseline="central" text-anchor="middle" textLength="${w - 2.6}" lengthAdjust="spacingAndGlyphs">${esc(nm)}</text></g>`;
    }
    return `<g class="mv"><circle cx="${x1}" cy="${y1}" r="1.9"/><line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}"/><polygon points="${tx},${ty} ${bx + px * hw},${by + py * hw} ${bx - px * hw},${by - py * hw}"/></g>${lab}`;
  }).join("");
  const faults = phase === "recepcao" && side === "us" ? E.overlapFaults(coords) : [];
  const tokens = slots.map((s, i) => {
    const p = s.pid ? pById(side, s.pid) : null;
    const [x, y] = coords[i];
    const isServer = serving && s.pos === 1;
    const target = (gs.attrib?.need && side === "us") || gs.swapFrom;
    return `<button class="tok ${s.lib ? "lib" : ""} ${side} ${gs.sel === s.pid && s.pid ? "sel" : ""} ${isServer ? "srv" : ""} ${target ? "tgt" : ""} ${!p ? "vazio" : ""}"
      style="left:${X(x)}%;top:${Y(y)}%" data-a="tok" data-pid="${s.pid || ""}" data-side="${side}" data-pos="${s.pos}" aria-label="${esc(p ? plabel(p) : "vazio")} posição ${s.pos}">
      <span class="tn num">${esc(p?.num || (p ? p.name.slice(0, 2) : "–"))}</span>
      <span class="tl">${esc(p ? p.name.split(" ")[0] : "vazio")}</span>
      <span class="tp">P${s.pos} · ${E.ROLE_SHORT[s.lib ? "L" : s.role]}</span>
      ${isServer ? `<span class="sv">${ic("ball")}</span>` : ""}
    </button>`;
  }).join("");
  void m;
  return `<div class="courtwrap">
    <div class="court ${flip ? "flip" : ""}">
      <div class="atk"></div><div class="netbar"></div>
      <svg class="arr" viewBox="0 0 100 100" preserveAspectRatio="none">${arrows}</svg>
      ${tokens}
    </div>
    ${arrows ? `<p class="legend"><i class="lg-o"></i> de onde saiu <i class="lg-a"></i> para onde vai</p>` : ""}
    ${faults.length ? `<p class="fault">${faults[0]}</p>` : ""}
  </div>`;
}
