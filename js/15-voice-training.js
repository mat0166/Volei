/* ------------------------------ VOZ ------------------------------ */
const MEANINGS = [["Ponto nosso", { r: "p", side: "us" }], ["Ponto deles", { r: "p", side: "them" }], ["Ataque", { sk: "Ataque" }], ["Ataque ponto", { sk: "Ataque", r: "p" }], ["Ataque erro (fora)", { sk: "Ataque", r: "e", d: "fora" }], ["Ataque bloqueado", { sk: "Ataque", r: "e", d: "bloqueado" }], ["Largada", { sk: "Ataque", d: "largada" }], ["Saque", { sk: "Saque" }], ["Ace", { sk: "Saque", r: "p" }], ["Erro de saque", { sk: "Saque", r: "e" }], ["Passe", { sk: "Passe" }], ["Passe A", { sk: "Passe", g: "A" }], ["Passe B", { sk: "Passe", g: "B" }], ["Passe C", { sk: "Passe", g: "C" }], ["Erro de passe", { sk: "Passe", r: "e" }], ["Levantamento", { sk: "Levantamento" }], ["Defesa", { sk: "Defesa", r: "j" }], ["Bloqueio ponto", { sk: "Bloqueio", r: "p" }], ["Bloqueio amorteceu", { sk: "Bloqueio", r: "j", d: "amorteceu" }], ["Resultado: ponto", { r: "p" }], ["Resultado: em jogo", { r: "j" }], ["Resultado: erro", { r: "e" }]];
const EXAMPLES = [
  ["Ataque", "Matheus ataque ponto · Matheus matou · Matheus cravou na diagonal · Matheus largada ponto · Matheus pipe ponto · Matheus atacou pra fora · Matheus na rede · Matheus foi bloqueado · Matheus tomou toco · Matheus explorou o bloqueio · Matheus china ponto · Matheus de segunda"],
  ["Saque", "Ace (vai para quem está em P1) · Matheus ace · Matheus errou o saque · saque na rede · Matheus saque viagem em jogo"],
  ["Passe e levantamento", "Matheus passe A · Matheus passe na mão · Matheus passe quebrado · Matheus tomou ace · Matheus levantamento B · Matheus dois toques"],
  ["Defesa e bloqueio", "Matheus defendeu · Matheus peixinho · Matheus bloqueou · Matheus deu um toco · Matheus amorteceu · Matheus invadiu"],
  ["Narração encadeada", "Matheus bloqueou, camisa 10 defendeu, camisa 4 levantamento A, camisa 7 atacou ponto"],
  ["Atletas", "Pelo nome, apelido, número (“camisa 7”, “sete”, “número meia”) ou nome + inicial (“Matheus ó”, “Matheus zê”)"],
  ["Placar e jogo", "Ponto · ponto nosso · ponto deles · erro deles · virada · desfazer · errei · tempo · tempo deles · placar 12 a 10 · inversão · gira o rodízio · fim do set · encerrar partida"],
  ["Substituição", "Entra Matheus, sai o camisa 10 · Matheus no lugar do camisa 10 · troca o camisa 10 pelo Matheus"],
  ["Consultas", "Consulta placar · consulta sacador · consulta sets · consulta rotação · consulta Matheus · consulta passe · consulta ataque · quem fez mais pontos"],
  ["Avisos", "Avisa aos 20 · avisa aos vinte e três · cancela aviso (e a reta final é avisada sozinha)"],
];
VIEWS.voz = {
  html() {
    const r = A.ui.vtest;
    const players = (A.live?.teams.us.players) || (A.teams[0]?.players) || [];
    return `<main class="page">
      <div class="top"><button class="back" data-a="${A.live ? "goGame" : "home"}" aria-label="Voltar">${ic("back")}</button><h2>Treinar a voz</h2></div>
      <div class="stack">
        <section class="card stack"><h3>Teste uma frase</h3>
          <p class="small mute">Fale ou digite como você narraria. Usa os atletas de ${A.live ? "o jogo atual" : A.teams[0] ? esc(A.teams[0].name) : "nenhum time (cadastre um)"}.</p>
          <form id="vform" class="row"><input type="text" id="vin" class="grow" placeholder="ex.: 7 ponto" value="${esc(A.ui.vtxt || "")}"><button class="btn pri" type="submit">Testar</button><button class="btn ${MIC.isOn() ? "go" : ""}" type="button" data-a="vtMic" data-micstate="${MIC.state()}">${ic("mic")}</button></form>
          ${r ? `<div class="vres ${r.kind}"><span class="small mute">Ouvido: “${esc(r.heard)}”</span><b>${r.kind === "none" ? "Não entendi" : r.kind === "pending" ? "Esperando o resultado" : r.kind === "confirm" ? "Vou pedir confirmação" : "Entendi"}</b><span>${esc(r.summary || r.reason || "")}</span>
            ${r.kind === "none" ? `<button class="btn sm" data-a="vTeach">${ic("plus")} Ensinar essa palavra</button>` : ""}</div>` : ""}
          <p class="small mute">${players.length} atletas carregados. Melhor no Chrome do Android; no iPhone o reconhecimento de voz do navegador é limitado.</p>
        </section>
        <section class="card stack"><h3>Palavras ensinadas</h3>
          <p class="small mute">Quando o app não entender uma palavra da sua equipe, ensine aqui. Apelidos de atletas ficam em Times.</p>
          ${A.settings.custom.length ? A.settings.custom.map((c, i) => `<div class="row"><span class="chip">“${esc(c.phrase)}”</span><span class="grow">→ ${esc(c.label)}</span><button class="btn sm ghost" data-a="vEdit" data-i="${i}" aria-label="Editar">${ic("edit")}</button><button class="btn sm ghost" data-a="vDel" data-i="${i}" aria-label="Remover">${ic("x")}</button></div>`).join("") : `<p class="mute">Nenhuma ainda.</p>`}
          <form id="vadd" class="row"><input type="text" id="vph" style="flex:1 1 100%" placeholder="Palavra ou frase (ex.: pancadão)" value="${esc(A.ui.vteach || "")}"><select id="vmn" style="flex:1;min-width:0">${MEANINGS.map(([l], i) => `<option value="${i}" ${A.ui.vedit != null && A.settings.custom[A.ui.vedit] && A.settings.custom[A.ui.vedit].label === l ? "selected" : ""}>${l}</option>`).join("")}</select><button class="btn go" type="submit">${ic(A.ui.vedit != null ? "check" : "plus")}</button>${A.ui.vedit != null ? `<button class="btn" type="button" data-a="vEditCancel">Cancelar</button>` : ""}</form>
        </section>
        <section class="card stack"><h3>Retorno</h3>
          <label class="sw"><span>Falar confirmações e avisos no fone</span><input type="checkbox" ${A.settings.tts ? "checked" : ""} data-c="setS" data-k="tts"></label>
          <label class="sw"><span>Sons de ponto e erro</span><input type="checkbox" ${A.settings.sounds ? "checked" : ""} data-c="setS" data-k="sounds"></label>
          <label class="sw"><span>Vibrar ao registrar</span><input type="checkbox" ${A.settings.vibrate ? "checked" : ""} data-c="setS" data-k="vibrate"></label>
        </section>
        <section class="card"><h3>O que dá para falar</h3><p class="small mute" style="margin:4px 0 6px">Toque num assunto para ver as frases.</p>${EXAMPLES.map(([t, x], i) => `<details class="vex" data-k="${i}" ${A.ui.vex?.[i] ? "open" : ""}><summary><b>${t}</b>${ic("back", "vexi")}</summary><p class="small mute">${esc(x)}</p></details>`).join("")}</section>
      </div>
      <style>.vres{display:grid;gap:4px;padding:12px;border-radius:12px;background:var(--arena)}.vres.exec{border-left:4px solid var(--us)}.vres.none{border-left:4px solid var(--them)}.vres.confirm,.vres.pending{border-left:4px solid var(--ball)}.vres .btn{justify-self:start}.vex{border-top:1px solid var(--edge)}.vex summary{list-style:none;display:flex;align-items:center;justify-content:space-between;min-height:48px;cursor:pointer}.vex summary::-webkit-details-marker{display:none}.vex .vexi{transform:rotate(-90deg);transition:transform .15s;opacity:.6}.vex[open] .vexi{transform:rotate(90deg)}.vex p{margin:0 0 12px}</style>
    </main>`;
  },
};
function vtest(text) {
  const players = (A.live?.teams.us.players) || (A.teams[0]?.players) || [];
  const st = A.live ? ST() : null;
  const r = V.interpret(text, { players, onCourt: st ? st.court.us.map((s) => s.pid) : players.map((p) => p.id), serverId: st && st.serving === "us" ? st.court.us[0]?.pid : players[0]?.id, serving: st?.serving || "us" });
  A.ui.vtest = { ...r, heard: text }; A.ui.vtxt = text;
  FX.play(r.kind === "none" ? "fail" : "neutral");
  rerender();
}
document.addEventListener("submit", (e) => {
  if (e.target.id === "vform") { e.preventDefault(); const t = $("#vin").value.trim(); if (t) vtest(t); }
  if (e.target.id === "vadd") {
    e.preventDefault();
    const ph = $("#vph").value.trim(); if (!ph) return;
    const [label, tags] = MEANINGS[+$("#vmn").value];
    if (A.ui.vedit != null && A.settings.custom[A.ui.vedit]) { A.settings.custom[A.ui.vedit] = { phrase: ph, label, tags }; toast(`Palavra atualizada: “${ph}” = ${label}`, "good"); }
    else { A.settings.custom.push({ phrase: ph, label, tags }); toast(`Aprendido: “${ph}” = ${label}`, "good"); }
    A.ui.vedit = null; saveSettings(); A.ui.vteach = "";
    V.buildLex(A.settings.custom); rerender();
  }
});
ACT.vTeach = () => { A.ui.vteach = A.ui.vtest?.heard || ""; rerender(); setTimeout(() => $("#vph")?.focus(), 50); };
ACT.vDel = (d) => { A.settings.custom.splice(+d.i, 1); saveSettings(); rerender(); };
ACT.vEdit = (d) => { const c = A.settings.custom[+d.i]; if (!c) return; A.ui.vedit = +d.i; A.ui.vteach = c.phrase; rerender(); setTimeout(() => { const i = $("#vph"); i?.focus(); i?.select(); }, 50); };
ACT.vEditCancel = () => { A.ui.vedit = null; A.ui.vteach = ""; rerender(); };
ACT.setS = (d, el) => { A.settings[d.k] = el.checked; saveSettings(); };
ACT.vtMic = async () => { if (MIC.isOn()) { MIC.stop(); rerender(); return; } if (await MIC.start((alts) => { if (A.route === "voz") vtest(alts[0]); }, (p) => { const i = $("#vin"); if (i && p) i.value = p; })) rerender(); };

/* lembra quais assuntos estão abertos quando a tela é redesenhada */
document.addEventListener("toggle", (e) => { const d = e.target; if (d.classList?.contains("vex")) (A.ui.vex ||= {})[d.dataset.k] = d.open; }, true);
