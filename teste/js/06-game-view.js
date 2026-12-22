/* ===================== JOGO AO VIVO: TELA E AÇÕES ===================== */
/* ------------------------------ painel de ações ------------------------------ */
const SK_BTNS = {
  Ataque: [["p", "Ponto", "go"], ["j", "Em jogo", ""], ["e", "Fora", "no", "fora"], ["e", "Rede", "no", "rede"], ["e", "Bloqueado", "no", "bloqueado"]],
  Saque: [["p", "Ace", "go"], ["j", "Em jogo", ""], ["e", "Erro", "no"]],
  Passe: [["jA", "A", "go"], ["jB", "B", "mid"], ["jC", "C", ""], ["e", "Erro", "no"]],
  Levantamento: [["jA", "A", "go"], ["jB", "B", "mid"], ["jC", "C", ""], ["e", "Erro", "no"]],
  Defesa: [["j", "Defendeu", "mid"], ["e", "Erro", "no"]],
  Bloqueio: [["p", "Ponto", "go"], ["j", "Amorteceu", "mid", "amorteceu"], ["e", "Rede/invasão", "no", "falta"]],
  Toque: [["j", "Em jogo", "mid"], ["e", "Erro", "no"]],
};
const ATK_DET = [["largada", "Largada"], ["diagonal", "Diagonal"], ["paralela", "Paralela"], ["pipe", "Pipe"], ["rapida", "Rápida"], ["explorou", "Explorou bloqueio"], ["segunda", "De segunda"]];
function panelPlayer(st, side, pid) {
  const gs = G(), m = M();
  const p = pById(side, pid);
  const slot = st.court[side].find((s) => s.pid === pid);
  const p1Serving = st.serving === side && slot?.pos === 1 && !(st.rally?.evs || []).some((e) => e.t === "act" && e.sk === "Saque" && e.side === side);
  let skills = m.config.skills.slice();
  if (p1Serving) skills = ["Saque", ...skills.filter((s) => s !== "Saque")];
  else if (st.serving !== side && !(st.rally?.evs || []).some((e) => e.t === "act" && e.side === side)) skills = ["Passe", ...skills.filter((s) => s !== "Passe" && s !== "Saque"), ...(skills.includes("Saque") ? ["Saque"] : [])].filter((s) => m.config.skills.includes(s));
  if (slot?.lib) skills = skills.filter((s) => s !== "Bloqueio" && s !== "Saque" || (s === "Saque" && p1Serving));
  return `<div class="pp">
    <div class="pph"><div><b class="num">${esc(plabel(p))}</b><span class="mute small"> · ${slot ? (slot.lib ? "Líbero" : E.ROLE_NAME[slot.role]) + " · P" + slot.pos : ""}</span></div><button class="btn sm ghost" data-a="selClear" aria-label="Fechar">${ic("x")}</button></div>
    <div class="sks">${skills.map((sk) => `<div class="skr"><span class="skn">${sk}${sk === "Saque" && p1Serving ? " · sacando" : ""}</span><div class="skb">${SK_BTNS[sk].map(([r, l, c, d]) => `<button class="rb ${c}" data-a="act" data-sk="${sk}" data-r="${r}" ${d ? `data-d="${d}"` : ""}>${l}</button>`).join("")}</div>
      ${sk === "Ataque" ? `<div class="det">${ATK_DET.map(([k, l]) => `<button class="${gs.det === k ? "on" : ""}" data-a="det" data-k="${k}">${l}</button>`).join("")}</div>` : ""}</div>`).join("")}</div>
    <div class="row" style="margin-top:10px"><button class="btn sm" data-a="subOpen" data-pid="${pid}" data-side="${side}">${ic("swap")} Substituir</button><button class="btn sm" data-a="swapStart" data-pid="${pid}" data-side="${side}">${ic("rotate")} Trocar de lugar</button></div>
  </div>`;
}
function panelIdle(st) {
  const m = M(), gs = G();
  const evs = (st.rally?.evs || []);
  const lastR = st.rallies[st.rallies.length - 1];
  const tl = m.config.toLimit, sl = m.config.subsLimit;
  const t = st.tos[st.cur] || { us: 0, them: 0 }, sb = st.subs[st.cur] || { us: 0, them: 0 };
  return `<div class="idle">
    ${dirPanel() || `
    <div class="feed" data-keep="feed">
      <p class="small mute">Rali ${st.rallies.filter((r) => r.set === st.cur).length + 1} · saque ${st.serving === "us" ? "nosso" : "deles"}</p>
      ${evs.length ? evs.map((e) => `<p class="fe ${e.side || ""}">${esc(evLabel(e))}</p>`).join("") : `<p class="mute">Toque num atleta para registrar a jogada, ou use + Nós / + Eles.</p>`}
      ${lastR && !evs.length ? `<p class="small mute">Último: ${esc(lastR.evs.length ? evLabel(lastR.evs[lastR.evs.length - 1]) : "")}</p>` : ""}
    </div>`}
    <div class="tools">
      <button class="tool" data-a="timeout" data-side="us">${ic("timer")}<span>Tempo nosso</span><b class="num">${t.us}${tl ? "/" + tl : ""}</b></button>
      <button class="tool" data-a="timeout" data-side="them">${ic("timer")}<span>Tempo deles</span><b class="num">${t.them}${tl ? "/" + tl : ""}</b></button>
      <button class="tool" data-a="subPick">${ic("swap")}<span>Substituição</span><b class="num">${sb.us}${sl ? "/" + sl : ""}</b></button>
      <button class="tool" data-a="invert" data-side="us">${ic("rotate")}<span>Inversão 5×1</span></button>
      <button class="tool" data-a="log">${ic("list")}<span>Lances</span></button>
      <button class="tool" data-a="fixOpen">${ic("edit")}<span>Corrigir</span></button>
    </div>
    ${gs.alertAt ? `<p class="small mute">Aviso programado aos ${gs.alertAt} pontos.</p>` : ""}
  </div>`;
}
function attribBar() {
  const gs = G(); const a = gs.attrib; if (!a) return "";
  const m = M();
  const ev = m.events.find((e) => e.id === a.id);
  if (!ev || ev.t !== "pt") { gs.attrib = null; return ""; }
  if (a.need) return `<div class="attr ${a.to}"><span>Toque no atleta: <b>${esc(a.label)}</b></span><button class="btn sm ghost" data-a="attrCancel">${ic("x")}</button></div>`;
  const opts = a.to === "us"
    ? [["us:Ataque:p", "Ataque"], ["us:Saque:p", "Ace"], ["us:Bloqueio:p", "Bloqueio"], ["why:Erro do adversário", "Erro deles"]]
    : [["why:Ataque", "Ataque deles"], ["why:Saque", "Ace deles"], ["why:Bloqueio", "Bloqueio deles"], ["us:Ataque:e", "Erro nosso: ataque"], ["us:Saque:e", "Erro nosso: saque"], ["us:Passe:e", "Erro nosso: passe"]];
  return `<div class="attr ${a.to}"><span>Ponto ${a.to === "us" ? "nosso" : "deles"} · como foi?</span><div class="seg">${opts.map(([k, l]) => `<button data-a="attr" data-k="${k}">${l}</button>`).join("")}</div><button class="btn sm ghost" data-a="attrCancel" aria-label="Fechar">${ic("x")}</button></div>`;
}
function voiceBar() {
  const gs = G();
  if (!MIC.isOn() && !gs.pendingVoice) return "";
  const pv = gs.pendingVoice;
  return `<div class="vbar" data-micstate="${MIC.state()}">
    <span class="vdot"></span>
    <span class="vtxt" id="vtxt">${esc(gs.voicePartial || gs.voiceLast || "Ouvindo… fale a jogada")}</span>
    ${pv ? `<button class="btn sm go" data-a="vYes">${ic("check")} Confirmar</button><button class="btn sm" data-a="vNo">${ic("x")}</button>` : ""}
  </div>`;
}

VIEWS.jogo = {
  html() {
    const m = M();
    if (!m) return `<main class="page"><div class="empty">Nenhuma partida em andamento.<br><br><button class="btn pri" data-a="newGame">Novo jogo</button></div></main>`;
    const st = ST(), gs = G();
    const s = st.set;
    const side = gs.side || "us";
    const full = m.config.mode === "full";
    const phase = gs.manualPhase || autoPhase(st);
    const selSide = gs.selSide || side;
    return `<main class="game ${gs.flipLR ? "lr" : ""}">
      <header class="sb">
        <button class="sbb" data-a="menu" aria-label="Menu">${ic("menu")}</button>
        <div class="team us"><span class="tnm">${st.serving === "us" ? ic("ball", "sv1") : ""}<span class="tnx">${esc(m.teams.us.name)}</span></span><div class="scw"><b class="score num">${s.us}</b><button class="mn" data-a="minus" data-side="us" aria-label="Tirar ponto nosso">${ic("minus")}</button></div></div>
        <div class="mid"><span class="small mute">Set ${st.cur + 1} · ${st.target} pts</span><b class="num sets">${st.won.us}<i>sets</i>${st.won.them}</b><span class="small num mute" id="clock">${fmtClock(Date.now() - m.createdAt)}</span></div>
        <div class="team them"><span class="tnm"><span class="tnx">${esc(m.teams.them.name)}</span>${st.serving === "them" ? ic("ball", "sv1") : ""}</span><div class="scw"><button class="mn" data-a="minus" data-side="them" aria-label="Tirar ponto deles">${ic("minus")}</button><b class="score num">${s.them}</b></div></div>
        <button class="sbb mic ${MIC.isOn() ? "on" : ""}" data-a="mic" data-micstate="${MIC.state()}" aria-label="Voz">${ic(MIC.isOn() ? "mic" : "micoff")}</button>
        <button class="sbb" data-a="undo" aria-label="Desfazer">${ic("undo")}</button>
      </header>
      ${voiceBar()}${attribBar()}
      ${gs.swapFrom ? `<div class="attr"><span>Toque no atleta para trocar de lugar com <b>${esc(plabel(pById(gs.swapSide, gs.swapFrom)))}</b></span><button class="btn sm ghost" data-a="swapCancel">${ic("x")}</button></div>` : ""}
      <button class="big us" data-a="quick" data-to="us">${ic("plus")}<span>Nós</span></button>
      <section class="cz">
        <div class="ctrl">
          ${full ? `<div class="seg sides"><button class="${side === "us" ? "on" : ""}" data-a="side" data-s="us">${esc(m.teams.us.name)}</button><button class="${side === "them" ? "on" : ""}" data-a="side" data-s="them">${esc(m.teams.them.name)}</button></div>` : ""}
          ${side === "us" ? `<div class="seg ph">${PHASES.map(([k, l]) => `<button class="${phase === k ? "on" : ""}" data-a="phase" data-k="${k}">${l}</button>`).join("")}</div>` : ""}
          <button class="btn sm ghost" data-a="flip" aria-label="Inverter quadra">${ic("swap")}</button>

        </div>
        ${courtHTML(st, side)}
      </section>
      <section class="pz" data-keep="pz">${gs.sel ? panelPlayer(st, selSide, gs.sel) : panelIdle(st)}</section>
      <button class="big them" data-a="quick" data-to="them">${ic("plus")}<span>Eles</span></button>
    </main>
    <style>${GAME_CSS}</style>`;
  },
  after() {
    const gs = G();
    clearInterval(gs.clockT);
    gs.clockT = setInterval(() => { const c = $("#clock"); if (c && M()) c.textContent = fmtClock(Date.now() - M().createdAt); else clearInterval(gs.clockT); }, 1000);
    SCREEN.keepOn();
    CAM.attachPreview();
    bindLongPress();
    const st = ST();
    if (!st.sets[st.cur]?.done && gs.setPrompt === st.cur) gs.setPrompt = null; // set reaberto (desfazer ou 'Não salvar')
    if (st.waitingSet && st.cur >= 0 && st.sets[st.cur]?.done && !st.finished && gs.setPrompt !== st.cur && !$("#scrim")) { gs.setPrompt = st.cur; setTimeout(setStartSheet, 250); }
    if (MIC.isOn()) MIC.retarget(handleVoice, voicePartial);
  },
};

const GAME_CSS = `
body[data-route=jogo]{overflow:hidden}
.game{height:100dvh;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto auto auto minmax(0,1fr) auto auto;grid-template-areas:"sb sb" "msg msg" "cz cz" "pz pz" "bu bt";gap:8px;padding:max(6px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}
.sb{grid-area:sb;display:grid;grid-template-columns:44px minmax(0,1fr) auto minmax(0,1fr) 44px 44px;gap:6px;align-items:center;background:var(--arena2);border:1px solid var(--edge);border-radius:16px;padding:6px}
.sbb{width:44px;height:44px;border-radius:12px;background:var(--arena3);display:grid;place-items:center}
.sbb.mic.on{background:var(--us);color:#04281A}.sbb.mic[data-micstate=wait]{background:var(--ball);color:#14213F}
.team{display:grid;position:relative}.team.them{text-align:right}
.tnm{font-size:12px;font-weight:700;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:4px}.team.them .tnm{justify-content:flex-end}.tnx{min-width:0;overflow:hidden;text-overflow:ellipsis}.tnm .ico{flex:none}.sv1{color:var(--ball);width:18px;height:18px}
.scw{display:flex;align-items:center;gap:6px}.team.them .scw{justify-content:flex-end}
.score{font-size:clamp(40px,8vw,64px);font-weight:800;line-height:.95}.team.us .score{color:var(--us)}.team.them .score{color:var(--them)}
.mn{width:34px;height:34px;border-radius:10px;background:var(--arena3);display:grid;place-items:center;opacity:.8}
.srvdot{position:absolute;top:0;color:var(--ball)}.team.us .srvdot{right:4px}.team.them .srvdot{left:4px}
.mid{display:grid;text-align:center;padding:0 6px}.sets{font-size:24px;font-weight:800}.sets i{font-style:normal;font-size:12px;color:var(--mute);margin:0 6px;font-family:var(--txt);font-weight:600}
.vbar,.attr{grid-area:msg;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;border-radius:12px;background:var(--arena3);font-weight:600;font-size:14px}
.vbar+.attr{grid-row:auto}
.attr.us{background:var(--usd)}.attr.them{background:var(--themd)}
.attr .seg button{min-height:36px;background:rgba(0,0,0,.25);border-color:transparent}
.attr>span{flex:1 1 160px}
.vdot{width:12px;height:12px;border-radius:50%;background:var(--mute);flex:none}.vbar[data-micstate=on] .vdot{background:var(--us);animation:pulse 1.2s infinite}
@keyframes pulse{50%{opacity:.3}}
.vtxt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.big{display:flex;align-items:center;justify-content:center;gap:6px;border-radius:16px;font-family:var(--num);font-weight:800;font-size:24px;min-height:62px}
.big .ico{width:28px;height:28px;stroke-width:3}
.big.us{grid-area:bu;background:var(--us);color:#04281A}.big.them{grid-area:bt;background:var(--them);color:#fff}
.big:active{transform:scale(.97)}
.cz{grid-area:cz;display:grid;gap:6px;justify-items:center}
.ctrl{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center;width:100%}
.ctrl .seg button{min-height:36px;padding:0 10px;font-size:13px}
.courtwrap{width:min(92%,40dvh);position:relative;padding-bottom:9%}
.court{position:relative;aspect-ratio:1;background:var(--court);border:3px solid var(--line);border-radius:4px;margin:10px 0 22px}
.court .netbar{position:absolute;left:-10px;right:-10px;top:-6px;height:7px;background:#fff;border-radius:4px;box-shadow:0 2px 0 rgba(0,0,0,.25)}
.court .atk{position:absolute;left:0;right:0;top:33.3%;border-top:2px solid var(--line)}
.court.flip .netbar{top:auto;bottom:-6px}.court.flip .atk{top:auto;bottom:33.3%}
.arr{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden}
.arr .mv circle{fill:rgba(11,18,36,.55);stroke:#fde047;stroke-width:2px;vector-effect:non-scaling-stroke}
.arr .mv line{stroke:#fde047;stroke-width:3px;stroke-linecap:round;vector-effect:non-scaling-stroke;filter:drop-shadow(0 0 1px #0b1224)}
.arr .mvl rect{fill:#0b1224;opacity:.88}
.arr .mvl text{fill:#fff;font-size:3.1px;font-weight:600;font-family:var(--txt)}
.arr .mv polygon{fill:#fde047;stroke:#0b1224;stroke-width:1.5px;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.legend{margin:-14px 0 0;font-size:12px;color:var(--mute);display:flex;align-items:center;gap:6px;justify-content:center}
.legend i{display:inline-block;width:10px;height:10px;border-radius:50%}
.legend .lg-o{border:2px solid #fde047;background:rgba(11,18,36,.55)}
.legend .lg-a{border-radius:0;width:0;height:0;border-left:10px solid #fde047;border-top:6px solid transparent;border-bottom:6px solid transparent;margin:0 2px}
.tok{position:absolute;transform:translate(-50%,-50%);width:19%;aspect-ratio:1;border-radius:50%;background:var(--arena);border:3px solid var(--us);display:grid;place-items:center;align-content:center;transition:left .55s cubic-bezier(.3,.7,.2,1),top .55s cubic-bezier(.3,.7,.2,1),transform .1s;touch-action:manipulation;user-select:none;-webkit-user-select:none;z-index:2}
.tok.them{border-color:var(--them)}
.tok .tn{font-size:clamp(16px,3.6dvh,28px);font-weight:800;line-height:.9}
.tok .tl{font-size:11px;font-weight:700;max-width:92%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tok .tp{position:absolute;bottom:-17px;font-size:10px;font-weight:700;color:#fff;background:rgba(10,23,51,.7);padding:0 5px;border-radius:6px;white-space:nowrap}
.tok.lib{background:var(--ball);color:#14213F;border-color:#14213F}
.tok.srv{box-shadow:0 0 0 4px var(--ball)}
.tok .sv{position:absolute;top:-10px;right:-8px;color:var(--ball);background:var(--arena);border-radius:50%;padding:1px;display:grid}
.tok .sv .ico{width:18px;height:18px}
.tok.sel{transform:translate(-50%,-50%) scale(1.12);box-shadow:0 0 0 5px #fff;z-index:3}
.tok.tgt{animation:pulse 1s infinite}
.tok.vazio{opacity:.45}
.tok:active{transform:translate(-50%,-50%) scale(.94)}
.fault{position:absolute;bottom:-4px;left:0;right:0;text-align:center;font-size:12px;color:var(--ball)}
.pz{grid-area:pz;overflow:auto;background:var(--arena2);border:1px solid var(--edge);border-radius:16px;padding:10px 12px}
.pph{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}.pph b{font-size:22px}
.sks{display:grid;gap:8px}
.skr{display:grid;gap:4px}.skn{font-size:12px;font-weight:700;color:var(--mute)}
.skb{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px}
.rb{min-height:50px;border-radius:12px;background:var(--arena3);font-weight:800;font-size:14px;padding:0 3px;line-height:1.1;overflow-wrap:break-word}.skb:has(>:nth-child(5)) .rb{font-size:min(12.5px,2.95vw);letter-spacing:-.2px;padding:0 1px}
.rb.go{background:var(--us);color:#04281A}.rb.no{background:var(--them);color:#fff}.rb.mid{background:#2E5BB8}
.rb:active{transform:scale(.96)}
.det{display:flex;gap:5px;flex-wrap:wrap}.det button{font-size:12px;padding:4px 9px;border-radius:99px;background:var(--arena);border:1px solid var(--edge);font-weight:600}.det button.on{background:var(--ball);color:#14213F}
.idle{display:grid;gap:10px}
.feed{display:grid;gap:4px;max-height:140px;overflow:auto}.fe{margin:0;font-size:14px;padding:4px 8px;border-radius:8px;background:var(--arena)}.fe.us{border-left:3px solid var(--us)}.fe.them{border-left:3px solid var(--them)}
.tools{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.tool{display:grid;justify-items:center;gap:2px;padding:8px 4px;border-radius:12px;background:var(--arena3);font-size:12px;font-weight:700;min-height:64px;position:relative}
.tool b{position:absolute;top:4px;right:8px;font-size:15px;color:var(--ball)}

.recchip{background:var(--themd)}
/* celular em pé e baixo: quadra e botões menores para sobrar painel */
@media (orientation:portrait) and (max-height:900px){.courtwrap{width:min(92%,max(230px,calc(100dvh - 500px)));padding-bottom:4%}.pz{padding:8px 10px}
  .ctrl .seg{flex-wrap:nowrap}.ctrl .seg button{padding:0 8px}.ctrl .btn.sm{padding:0 8px}}
@media (orientation:portrait) and (max-height:760px){.ctrl .seg button,.ctrl .btn.sm{min-height:32px}.big{min-height:52px}.dq{height:86px!important}.tok .tn{font-size:17px}.tok .tl{font-size:9px}}
@media (orientation:landscape) and (min-width:640px){
  .game{grid-template-columns:96px minmax(0,1fr) minmax(300px,42%) 96px;grid-template-rows:auto auto minmax(0,1fr);grid-template-areas:"sb sb sb sb" "msg msg msg msg" "bu cz pz bt"}
  .game.lr{grid-template-columns:96px minmax(300px,42%) minmax(0,1fr) 96px;grid-template-areas:"sb sb sb sb" "msg msg msg msg" "bu pz cz bt"}
  .big{flex-direction:column;font-size:22px}.big .ico{width:40px;height:40px}
  .cz{align-content:start;min-height:0;overflow:hidden}.ctrl{flex-wrap:nowrap}.ctrl .seg{flex-wrap:nowrap}.courtwrap{width:min(100%,calc(100dvh - 190px))}
  .score{font-size:clamp(44px,9dvh,72px)}
}
@media (orientation:landscape) and (max-height:520px){.ctrl .seg button{min-height:32px;padding:0 7px;font-size:12px}.ctrl .btn.sm{min-height:32px}.sb{padding:3px}.court{margin:8px 0 16px}.tok .tl{display:none}.tok .tn{font-size:clamp(15px,5.2dvh,26px)}.tok .tp{font-size:9px;bottom:-14px}.score{font-size:clamp(36px,11dvh,60px)}.big{min-height:0}}
`;

/* ------------------------------ ações do jogo ------------------------------ */
ACT.quick = (d) => { rec([{ t: "pt", to: d.to }]); };
ACT.minus = (d) => removeLastPoint(d.side);
ACT.undo = () => undoLast();
ACT.flip = () => { G().flip = !G().flip; G()._prev = null; rerender(); };
ACT.side = (d) => { G().side = d.s; G().sel = null; rerender(); };
ACT.phase = (d) => { const gs = G(); gs.manualPhase = gs.manualPhase === d.k ? null : d.k; rerender(); };
ACT.selClear = () => { G().sel = null; G().det = null; rerender(); };
ACT.det = (d) => { const gs = G(); gs.det = gs.det === d.k ? null : d.k; rerender(); };
ACT.tok = (d) => {
  const gs = G();
  if (gs._lp) { gs._lp = false; return; }
  if (!d.pid) return;
  if (gs.swapFrom) {
    if (d.pid !== gs.swapFrom && d.side === gs.swapSide) rec([{ t: "swap", side: d.side, a: gs.swapFrom, b: d.pid }], { silent: true });
    gs.swapFrom = null; rerender(); return;
  }
  if (gs.attrib?.need && d.side === "us") return attribApply(d.pid);
  gs.sel = gs.sel === d.pid ? null : d.pid; gs.selSide = d.side; gs.det = null;
  rerender();
};
ACT.act = (d) => {
  const gs = G(); const side = gs.selSide || "us";
  let r = d.r, gr = null;
  if (r.length === 2) { gr = r[1]; r = "j"; }
  const det = d.d || (d.sk === "Ataque" ? gs.det : null);
  const evs = actEvents(side, gs.sel, d.sk, r, gr, det);
  rec(evs);
  if (r === "j") FX.play("neutral");
  gs.det = null;
  dirOffer(M()?.events[M().events.length - 1]?.id);
};
function bindLongPress() {
  document.querySelectorAll(".tok").forEach((el) => {
    let t = null;
    const cancel = () => { clearTimeout(t); t = null; };
    el.addEventListener("pointerdown", () => { cancel(); t = setTimeout(() => { G()._lp = true; navigator.vibrate?.(40); if (el.dataset.pid) ACT.subOpen({ pid: el.dataset.pid, side: el.dataset.side }); }, 650); });
    el.addEventListener("pointerup", cancel); el.addEventListener("pointerleave", cancel); el.addEventListener("pointercancel", cancel);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  });
}

/* atribuição de ponto rápido */
ACT.attr = (d) => {
  const gs = G(); const a = gs.attrib; const m = M();
  const ev = m.events.find((e) => e.id === a.id); if (!ev) return;
  const [kind, x, r] = d.k.split(":");
  if (kind === "why") { ev.why = x; saveMatch(m); gs.attrib = null; toast("Ponto classificado: " + x); rerender(); return; }
  if (x === "Saque" && r === "p") { // ace: sacador automático
    const st = E.replay({ ...m, events: m.events.slice(0, m.events.indexOf(ev)) });
    const pid = st.court.us[0]?.pid;
    if (pid) return attribReplace({ t: "act", side: "us", pid, sk: "Saque", r: "p" });
  }
  gs.attrib = { ...a, need: { sk: x, r }, label: `${x} · ${r === "p" ? "ponto" : "erro"}` };
  rerender();
};
function attribApply(pid) {
  const a = G().attrib;
  const ev = { t: "act", side: "us", pid, sk: a.need.sk, r: a.need.r };
  if (a.need.sk === "Passe") ev.r = "e";
  attribReplace(ev);
}
function attribReplace(newEv) {
  const m = M(); const gs = G(); const a = gs.attrib;
  const i = m.events.findIndex((e) => e.id === a.id); if (i < 0) return;
  const old = m.events[i];
  m.events[i] = { ...newEv, id: old.id, g: old.g, ts: old.ts };
  // saque automático antes da ação, se estávamos sacando
  const st0 = E.replay({ ...m, events: m.events.slice(0, i) });
  const serveDone = (st0.rally?.evs || []).some((e) => e.t === "act" && e.sk === "Saque" && e.side === st0.serving);
  if (newEv.sk !== "Saque" && st0.serving === "us" && !serveDone && newEv.r === "p") {
    const p1 = st0.court.us[0]?.pid;
    if (p1 && p1 !== newEv.pid) m.events.splice(i, 0, { id: E.uid(), g: old.g, ts: old.ts - 1, t: "act", side: "us", pid: p1, sk: "Saque", r: "j", auto: 1 });
  }
  m.events = [...m.events]; // mesma quantidade de lances: a lista nova força recalcular
  saveMatch(m); gs.attrib = null;
  toast(evLabel(m.events.find((e) => e.id === old.id)), "good");
  rerender();
  dirOffer(old.id);
}
ACT.attrCancel = () => { G().attrib = null; rerender(); };

/* substituições, trocas, inversão */
ACT.subOpen = (d) => {
  const st = ST(); const m = M(); const side = d.side || "us";
  const team = teamOf(side);
  const onIds = new Set(st.court[side].map((s) => s.pid).concat([st.lu[side].L]).filter(Boolean));
  const out = pById(side, d.pid);
  const isLib = st.lu[side].L === d.pid;
  const bench = team.players.filter((p) => !onIds.has(p.id));
  const used = st.subs[st.cur]?.[side] || 0, lim = m.config.subsLimit;
  sheet(`<h3>Substituir ${esc(plabel(out))}</h3>
    <p class="small mute">${isLib ? "Troca de líbero não conta como substituição." : `Substituições no set: ${used}${lim ? " de " + lim : " (livre)"}`}</p>
    <label class="sw"><span>Só ajustar (não contar como substituição)</span><input type="checkbox" id="subAdj" ${isLib ? "checked" : ""}></label>
    <div class="benchg">${bench.map((p) => `<button class="btn" data-a="subDo" data-side="${side}" data-out="${d.pid}" data-in="${p.id}">${esc(plabel(p))}<span class="small mute">${E.POS_LABEL[p.pos] || ""}</span></button>`).join("") || `<p class="mute">Ninguém no banco.</p>`}</div>
    <style>.benchg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:12px}.benchg .btn{display:grid;min-height:62px;text-align:center}</style>`);
};
ACT.subPick = () => {
  const st = ST();
  sheet(`<h3>Quem sai?</h3><div class="benchg">${st.court.us.filter((s) => s.pid).map((s) => { const p = pById("us", s.pid); return `<button class="btn" data-a="subOpen" data-pid="${s.pid}" data-side="us">${esc(plabel(p))}<span class="small mute">P${s.pos} · ${s.lib ? "Líbero" : E.ROLE_NAME[s.role]}</span></button>`; }).join("")}</div>
  <style>.benchg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:12px}.benchg .btn{display:grid;min-height:62px}</style>`);
};
ACT.subDo = async (d) => {
  const m = M(); const st = ST();
  const adj = $("#subAdj")?.checked || st.lu[d.side].L === d.out;
  closeSheet();
  const used = st.subs[st.cur]?.[d.side] || 0, lim = m.config.subsLimit;
  if (!adj && lim && used >= lim && !(await ask("Limite de substituições atingido", `Já foram ${used} no set. Registrar mesmo assim?`, "Registrar"))) return;
  rec([{ t: "sub", side: d.side, out: d.out, in: d.in, ...(adj ? { adj: 1 } : {}) }], { silent: true });
  FX.play("neutral");
  toast(`Entrou ${plabel(pById(d.side, d.in))}`, "good");
};
ACT.swapStart = (d) => { const gs = G(); gs.swapFrom = d.pid; gs.swapSide = d.side; gs.sel = null; rerender(); };
ACT.swapCancel = () => { G().swapFrom = null; rerender(); };
ACT.invert = (d) => doInvert(d.side || "us");
function doInvert(side) {
  const st = ST(); const team = teamOf(side); const lu = st.lu[side];
  const onIds = new Set([...E.ROLES.map((r) => lu[r]), lu.L].filter(Boolean));
  const posOf = (id) => team.players.find((p) => p.id === id)?.pos;
  const inverted = posOf(lu.S) !== "S";
  const benchS = team.players.find((p) => p.pos === "S" && !onIds.has(p.id));
  const benchOP = team.players.find((p) => p.pos === "OP" && !onIds.has(p.id));
  if (!benchS || !benchOP) { toast("Para a inversão é preciso ter levantador e oposto reservas cadastrados", "bad", 3500); FX.play("fail"); return; }
  const evs = inverted
    ? [{ t: "sub", side, out: lu.S, in: benchS.id }, { t: "sub", side, out: lu.OP, in: benchOP.id }]
    : [{ t: "sub", side, out: lu.S, in: benchOP.id }, { t: "sub", side, out: lu.OP, in: benchS.id }];
  rec(evs, { silent: true }); FX.play("neutral");
  toast(inverted ? "Inversão desfeita" : "Inversão do 5×1 feita", "good");
}
ACT.timeout = async (d) => {
  const m = M(); const st = ST(); const used = st.tos[st.cur]?.[d.side] || 0, lim = m.config.toLimit;
  if (lim && used >= lim && !(await ask("Limite de tempos atingido", `${SIDE_NAME(d.side)} já pediu ${used} tempos neste set. Registrar mesmo assim?`, "Registrar"))) return;
  rec([{ t: "to", side: d.side }], { silent: true });
  FX.play("neutral");
  toast(`Tempo ${d.side === "us" ? "nosso" : "deles"} · ${used + 1}${lim ? "/" + lim : ""}`);
};

/* menu, correções, sets */
ACT.menu = () => {
  sheet(`<h3>Partida</h3><div class="mgrid">
    <button class="btn" data-a="liveReport">${ic("chart")} Relatório ao vivo</button>
    <button class="btn" data-a="log">${ic("list")} Lances e correções</button>
    <button class="btn" data-a="fixOpen">${ic("edit")} Ajustar placar / saque / rodízio</button>
    <button class="btn" data-a="lrSwap">${ic("swap")} Quadra à ${G().flipLR ? "direita" : "esquerda"}</button>
    <button class="btn" data-a="dirToggle">${ic("ball")} Perguntar onde a bola caiu: ${dirAsks() ? "sim" : "não"}</button>
    <button class="btn" data-a="nav" data-r="voz">${ic("mic")} Comandos de voz</button>
    <button class="btn" data-a="endSetAsk">${ic("flag")} Encerrar set agora</button>
    <button class="btn no" data-a="endMatchAsk">${ic("flag")} Encerrar partida</button>
    <button class="btn ghost" data-a="leaveGame">${ic("back")} Voltar ao início (a partida fica salva)</button>
  </div><style>.mgrid{display:grid;gap:8px}.mgrid .btn{justify-content:flex-start}</style>`);
};
ACT.lrSwap = () => { G().flipLR = !G().flipLR; closeSheet(); rerender(); };
ACT.leaveGame = () => { closeSheet(); MIC.stop(); CAM.stop(); SCREEN.release(); go("inicio"); };
ACT.liveReport = () => { closeSheet(); A.ui.repSide = "us"; A.ui.reportIds = [M().id]; A.ui.reportFrom = "jogo"; go("relatorio"); };
ACT.log = () => { closeSheet(); A.ui.editId = M().id; A.ui.editFrom = "jogo"; go("lances"); };
ACT.endSetAsk = async () => { closeSheet(); if (await ask("Encerrar o set agora?", "Vence quem tem mais pontos. Use quando o tempo de quadra acabar.", "Encerrar set")) rec([{ t: "endSet" }]); };
ACT.endMatchAsk = async () => { closeSheet(); if (await ask("Encerrar a partida?", "O resultado atual fica salvo no histórico.", "Encerrar", true)) { rec([{ t: "end" }], { silent: true }); finishMatch(); } };
function finishMatch() {
  const m = M(); if (!m) return;
  m.finishedAt = Date.now(); saveMatch(m);
  MIC.stop(); CAM.stop(); SCREEN.release();
  A.ui.repSide = "us"; A.ui.reportIds = [m.id]; A.ui.reportFrom = "inicio";
  A.live = null; A.liveId = null; S.del("va_live");
  closeSheet();
  go("relatorio");
}
function matchEndSheet() {
  const m = M(); if (!m) return; const st = ST(); if (!st.finished) return;
  const w = st.won.us > st.won.them;
  FX.say(`Fim de jogo. ${w ? m.teams.us.name : m.teams.them.name} venceu por ${Math.max(st.won.us, st.won.them)} a ${Math.min(st.won.us, st.won.them)}`);
  sheet(`<h3>Fim de jogo</h3><p class="num" style="font-size:44px;margin:6px 0"><span class="us">${st.won.us}</span> × <span class="them">${st.won.them}</span></p>
    <p class="mute">${st.sets.map((s) => `${s.us}–${s.them}`).join(" · ")}</p>
    <div class="row" style="margin-top:14px"><button class="btn grow" data-a="undoClose">${ic("undo")} Desfazer último ponto</button><button class="btn pri grow" data-a="finishNow">${ic("chart")} Salvar e ver relatório</button></div>`, { sticky: true });
}
ACT.setDiscard = () => {
  const m = M(); const last = m?.events[m.events.length - 1];
  const expected = A.ui.setLastG; A.ui.setLastG = null;
  if (!last || !expected || last.g !== expected) { toast("Só dá para não salvar logo após o fim do set"); closeSheet(); return; }
  closeSheet(); G().setPrompt = null; undoLast();
};
ACT.undoClose = () => { closeSheet(); undoLast(); };
ACT.finishNow = () => finishMatch();

function setStartSheet() {
  const st = ST(); const m = M();
  const prev = st.sets[st.cur];
  const lu = E.clone(st.lu.us);
  A.ui.nextSet = { serve: st.nextServe, start: lu.start, flip: !G().flip, lu };
  const ns = A.ui.nextSet;
  const draw = () => {
    const team = teamOf("us");
    const opts = (sel) => `<option value="">—</option>` + team.players.map((p) => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${esc(plabel(p))}</option>`).join("");
    return `<h3>Set ${st.cur + 2}</h3>
    <p class="mute">Set ${st.cur + 1}: ${m.teams.us.name} ${prev.us} × ${prev.them} ${m.teams.them.name}</p>
    <div class="stack" style="margin-top:12px">
      <div class="field"><span>Quem saca primeiro</span><div class="seg"><button class="${ns.serve === "us" ? "on" : ""}" data-a="nsServe" data-v="us">Nós</button><button class="${ns.serve === "them" ? "on" : ""}" data-a="nsServe" data-v="them">Eles</button></div></div>
      <div class="field"><span>Nossa rotação inicial (levantador em)</span><div class="seg">${[1, 6, 5, 4, 3, 2].map((n) => `<button class="${ns.lu.start === n ? "on" : ""}" data-a="nsStart" data-n="${n}">P${n}</button>`).join("")}</div></div>
      <details><summary class="small mute" style="cursor:pointer">Mudar atletas da escalação</summary><div class="lsel" style="margin-top:10px">${(ns.lu.single ? ["S", "O1", "M1", "OP", "O2"] : E.ROLES).concat("L").map((r) => `<label class="field"><span>${E.ROLE_NAME[r]}</span><select data-c="nsLu" data-r="${r}">${opts(ns.lu[r])}</select></label>`).join("")}</div></details>
      <label class="sw"><span>Trocar o lado da quadra na tela</span><input type="checkbox" id="nsFlip" ${ns.flip ? "checked" : ""}></label>
      <p class="small mute" style="text-align:center">O set ${st.cur + 1} já está salvo. Se foi engano, pode não salvar.</p>
      <button class="btn wide" data-a="setDiscard">${ic("undo")} Não salvar o set ${st.cur + 1}</button>
      <button class="btn pri wide" data-a="nsGo">${ic("play")} Começar o set ${st.cur + 2}</button>
    </div><style>.lsel{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}</style>`;
  };
  A.ui.nsDraw = draw;
  sheet(draw(), { sticky: true });
}
const nsRedraw = () => { const sh = $("#scrim .sheet"); if (sh) sh.innerHTML = A.ui.nsDraw(); };
ACT.nsServe = (d) => { A.ui.nextSet.serve = d.v; nsRedraw(); };
ACT.nsStart = (d) => { A.ui.nextSet.lu.start = +d.n; nsRedraw(); };
ACT.nsLu = (d, el) => { const lu = A.ui.nextSet.lu; const id = el.value || null; if (id) for (const r of [...E.ROLES, "L"]) if (lu[r] === id) lu[r] = null; lu[d.r] = id; nsRedraw(); };
ACT.nsGo = () => {
  const ns = A.ui.nextSet; const st = ST();
  G().flip = $("#nsFlip")?.checked ?? ns.flip;
  closeSheet();
  rec([{ t: "setStart", serve: ns.serve, lu: { us: ns.lu, them: E.clone(st.lu.them) } }], { silent: true });
  FX.say(`Set ${st.cur + 2}. Saque ${ns.serve === "us" ? "nosso" : "deles"}`);
};

ACT.fixOpen = () => {
  closeSheet();
  const st = ST();
  A.ui.fix = { us: st.set.us, them: st.set.them, serve: st.serving };
  const f = A.ui.fix;
  const draw = () => `<h3>Ajustar o jogo</h3>
    <p class="small mute">Use para entrar num jogo já começado ou corrigir algo que passou. Para corrigir um lance, prefira “Desfazer” ou a lista de lances.</p>
    <div class="grid2" style="margin-top:10px">${["us", "them"].map((s) => `<div class="field"><span>${esc(SIDE_NAME(s))}</span><div class="row"><button class="btn" data-a="fixStep" data-s="${s}" data-n="-1">${ic("minus")}</button><b class="num grow" style="font-size:40px;text-align:center">${f[s]}</b><button class="btn" data-a="fixStep" data-s="${s}" data-n="1">${ic("plus")}</button></div></div>`).join("")}</div>
    <div class="field" style="margin-top:10px"><span>Quem está sacando</span><div class="seg"><button class="${f.serve === "us" ? "on" : ""}" data-a="fixServe" data-v="us">Nós</button><button class="${f.serve === "them" ? "on" : ""}" data-a="fixServe" data-v="them">Eles</button></div></div>
    <div class="row" style="margin-top:14px"><button class="btn grow" data-a="rotAdj" data-n="1">${ic("rotate")} Girar nosso rodízio</button><button class="btn grow" data-a="rotAdj" data-n="5">Voltar 1 rodízio</button></div>
    <button class="btn pri wide" style="margin-top:12px" data-a="fixSave">Salvar ajuste</button>`;
  A.ui.fixDraw = draw;
  sheet(draw());
};
const fixRedraw = () => { const sh = $("#scrim .sheet"); if (sh) sh.innerHTML = A.ui.fixDraw(); };
ACT.fixStep = (d) => { const f = A.ui.fix; f[d.s] = Math.max(0, f[d.s] + +d.n); fixRedraw(); };
ACT.fixServe = (d) => { A.ui.fix.serve = d.v; fixRedraw(); };
ACT.rotAdj = (d) => { closeSheet(); rec([{ t: "rot", side: "us", n: +d.n }], { silent: true }); toast("Rodízio ajustado"); };
ACT.fixSave = () => { const f = A.ui.fix; const st = ST(); closeSheet(); const evs = []; if (f.us !== st.set.us || f.them !== st.set.them) evs.push({ t: "fix", us: f.us, them: f.them, serve: f.serve }); else if (f.serve !== st.serving) evs.push({ t: "serve", side: f.serve }); if (evs.length) rec(evs, { silent: true }); };
