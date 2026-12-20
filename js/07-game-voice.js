/* ===================== JOGO AO VIVO: AVISOS E VOZ ===================== */
/* ------------------------------ avisos de placar ------------------------------ */
function checkAlerts(st) {
  const gs = G(); const s = st.sets[st.rallies[st.rallies.length - 1]?.set ?? st.cur];
  if (!s || s.done) return;
  const hi = Math.max(s.us, s.them);
  const txt = `${s.us} a ${s.them}, saque ${st.serving === "us" ? "nosso" : "deles"}`;
  if (gs.alertAt && hi >= gs.alertAt) { FX.say("Aviso: " + txt); toast(`Aviso aos ${gs.alertAt}: ${s.us}×${s.them}`); gs.alertAt = null; return; }
  const tgt = st.target; const th = M().config.bestOf === 1 ? tgt - 3 : tgt - 5;
  const k = "f" + st.cur;
  if (th > 0 && hi >= th && !gs[k]) { gs[k] = 1; FX.say("Reta final: " + txt); }
}

/* ------------------------------ voz no jogo ------------------------------ */
function voiceCtx() {
  const st = ST(); const m = M(); const gs = G();
  const evs = st.rally?.evs || [];
  return {
    players: m.teams.us.players, themPlayers: m.teams.them.players,
    onCourt: st.court.us.map((s) => s.pid).filter(Boolean),
    serverId: st.serving === "us" ? st.court.us[0]?.pid : null, serving: st.serving,
    selected: gs.sel, memory: gs.memory && Date.now() - gs.memory.ts < 9000 ? gs.memory : null,
    rallyStarted: evs.some((e) => e.t === "act"), rallyHasPass: evs.some((e) => e.t === "act" && e.sk === "Passe"),
  };
}
function voicePartial(t) { G().voicePartial = t; const el = $("#vtxt"); if (el) el.textContent = t || G().voiceLast || "Ouvindo…"; }
function handleVoice(alts) {
  if (A.route !== "jogo" || !M()) return;
  const gs = G();
  const r = V.interpretBest(alts, voiceCtx());
  gs.voicePartial = "";
  if (r.kind === "none") { gs.voiceLast = `Não entendi: “${alts[0]}”`; FX.play("fail"); rerender(); return; }
  if (r.kind === "pending") { gs.memory = { pid: r.player.id, sk: r.skill, ts: Date.now() }; gs.voiceLast = r.summary; FX.play("neutral"); rerender(); return; }
  const c0 = r.cmds?.[0] || r.cmd;
  if (c0.type === "yes") { const pv = gs.pendingVoice; gs.pendingVoice = null; if (pv && Date.now() - pv.ts < 15000) runVoice(pv.cmds); else FX.play("fail"); rerender(); return; }
  if (c0.type === "no") { gs.pendingVoice = null; gs.voiceLast = "Cancelado"; FX.play("undo"); rerender(); return; }
  if (r.kind === "confirm") { gs.pendingVoice = { cmds: r.cmds || [r.cmd], ts: Date.now() }; gs.voiceLast = r.summary + "? Diga “confirma”"; FX.say(r.summary + "? Confirma?"); FX.play("neutral"); rerender(); return; }
  gs.memory = null;
  gs.voiceLast = r.summary;
  runVoice(r.cmds || [r.cmd]);
}
ACT.vYes = () => { const gs = G(); const pv = gs.pendingVoice; gs.pendingVoice = null; if (pv) runVoice(pv.cmds); rerender(); };
ACT.vNo = () => { G().pendingVoice = null; rerender(); };
function runVoice(cmds) {
  const stats = cmds.filter((c) => c.type === "stat");
  if (stats.length) {
    const evs = [];
    stats.forEach((c, i) => {
      const e = i === 0 ? actEvents(c.side || "us", c.player.id, c.sk, c.r, c.g, c.d) : [{ t: "act", side: c.side || "us", pid: c.player.id, sk: c.sk, r: c.r, ...(c.g ? { gr: c.g } : {}), ...(c.d ? { d: c.d } : {}) }];
      evs.push(...e);
    });
    rec(evs);
    if (!evs.some((e) => e.r === "p" || e.r === "e")) FX.play("neutral");
    if (stats.length === 1) toast(V.describe(stats[0]), "good"); else toast(`${stats.length} ações registradas`, "good");
    return;
  }
  for (const c of cmds) {
    switch (c.type) {
      case "point": rec([{ t: "pt", to: c.to, ...(c.why ? { why: c.why } : {}) }], c.why ? { noAttrib: true } : {}); toast(V.describe(c), c.to === "us" ? "good" : "bad"); break;
      case "undo": undoLast(); break;
      case "timeout": ACT.timeout({ side: c.side }); break;
      case "sub": {
        const st = ST(); const used = st.subs[st.cur]?.us || 0, lim = M().config.subsLimit;
        rec([{ t: "sub", side: "us", out: c.outP.id, in: c.inP.id }], { silent: true }); FX.play("neutral");
        toast(V.describe(c) + (lim && used >= lim ? ` (passou do limite de ${lim})` : ""), lim && used >= lim ? "bad" : "good");
        break;
      }
      case "inv": doInvert(c.side); break;
      case "endSet": rec([{ t: "endSet" }]); break;
      case "endMatch": rec([{ t: "end" }], { silent: true }); finishMatch(); break;
      case "score": rec([{ t: "fix", us: c.us, them: c.them }], { silent: true }); toast(`Placar ${c.us} × ${c.them}`); break;
      case "rot": rec([{ t: "rot", side: c.side, n: 1 }], { silent: true }); toast("Rodízio girado"); break;
      case "alert": G().alertAt = c.target; FX.say(c.target ? `Aviso aos ${c.target}` : "Aviso cancelado"); toast(c.target ? `Aviso aos ${c.target} pontos` : "Aviso cancelado"); rerender(); break;
      case "query": { const ans = answerQuery(c); FX.say(ans, true); toast(ans, "", 6000); break; }
    }
  }
}
function answerQuery(c) {
  const st = ST(); const m = M(); const s = st.set;
  const lines = E.playerLines(m, "us"); const tl = E.teamLine(lines);
  switch (c.q) {
    case "sacador": { if (st.serving !== "us") return `Saque do ${m.teams.them.name}`; const p = pById("us", st.court.us[0]?.pid); return p ? `Sacando: ${p.num ? "número " + p.num + ", " : ""}${p.name}` : "Saque nosso"; }
    case "sets": return `Sets ${st.won.us} a ${st.won.them}. ${st.sets.map((x, i) => `Set ${i + 1}: ${x.us} a ${x.them}`).join(". ")}`;
    case "rotacao": return st.court.us.map((x) => `P${x.pos} ${pById("us", x.pid)?.name || "vazio"}`).join(", ");
    case "tempo": return `Tempo de jogo ${fmtClock(Date.now() - m.createdAt).replace(":", " minutos e ")} segundos`;
    case "atleta": { const L = lines.find((x) => x.id === c.player.id); if (!L) return "Atleta sem registros"; const a = L.sk.Ataque, sv = L.sk.Saque, ps = L.sk.Passe; return `${L.name}: ${L.p} pontos e ${L.e} erros. Ataque ${a.p} de ${a.t}. Saque ${sv.p} aces, ${sv.e} erros.${ps.t ? ` Passe índice ${E.passIndex(ps)}.` : ""}`; }
    case "artilheiro": { const b = [...lines].sort((a, b) => b.p - a.p)[0]; return b && b.p ? `${b.name} com ${b.p} pontos` : "Ninguém pontuou ainda"; }
    case "passe": return `Passe: ${tl.Passe.A} A, ${tl.Passe.B} B, ${tl.Passe.C} C e ${tl.Passe.e} erros. Índice ${E.passIndex(tl.Passe)}`;
    case "saque": return `Saque: ${tl.Saque.p} aces e ${tl.Saque.e} erros em ${tl.Saque.t}`;
    case "ataque": return `Ataque: ${tl.Ataque.p} pontos de ${tl.Ataque.t}, ${tl.Ataque.e} erros, eficiência ${E.net(tl.Ataque)} por cento`;
    case "erros": return `Erros nossos: ${lines.reduce((a, x) => a + x.e, 0)}`;
    case "sideout": { const ph = E.phases(st.rallies, "us"); return `Side-out ${E.pct(ph.k1w, ph.k1)} por cento. Break point ${E.pct(ph.k2w, ph.k2)} por cento`; }
    case "ultimo": { const e = m.events[m.events.length - 1]; return e ? evLabel(e) : "Nada registrado"; }
    default: return `${m.teams.us.name} ${s.us}, ${m.teams.them.name} ${s.them}. ${st.serving === "us" ? "Saque nosso" : "Saque deles"}`;
  }
}
ACT.mic = async () => {
  FX.unlock();
  if (MIC.isOn()) { MIC.stop(); G().voiceLast = ""; rerender(); return; }
  const ok = await MIC.start(handleVoice, voicePartial);
  if (ok) { toast("Voz ligada: fale a jogada", "good"); }
  rerender();
};
