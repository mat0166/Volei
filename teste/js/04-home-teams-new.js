/* ===================== INÍCIO, TIMES, NOVO JOGO ===================== */

function courtArt() {
  // quadra vista de cima com a formação de recepção (rotação 1)
  const pts = E.REC[1].map(([x, y], i) => [20 + x * 26, 18 + y * 26, i]);
  const nums = ["5", "9", "12", "4", "7", "L"];
  return `<svg viewBox="0 0 274 280" class="art" aria-hidden="true">
    <rect x="0" y="0" width="274" height="280" rx="22" fill="var(--zone)"/>
    <rect x="20" y="18" width="234" height="234" fill="var(--court)" stroke="var(--line)" stroke-width="3"/>
    <line x1="20" y1="96" x2="254" y2="96" stroke="var(--line)" stroke-width="2.5"/>
    <line x1="10" y1="18" x2="264" y2="18" stroke="#fff" stroke-width="6"/>
    ${pts.map(([x, y, i]) => `<g><circle cx="${x}" cy="${y}" r="15" fill="${nums[i] === "L" ? "var(--ball)" : "var(--us)"}" stroke="#0A1733" stroke-width="2.5"/><text x="${x}" y="${y + 6}" text-anchor="middle" font-family="Saira Condensed,sans-serif" font-weight="800" font-size="17" fill="#0A1733">${nums[i]}</text></g>`).join("")}
    <circle cx="210" cy="250" r="10" fill="var(--ball)" stroke="#0A1733" stroke-width="2"/><path d="M203 246q7 4 14 0M201 252q9 3 18 0" stroke="#1C4AA6" stroke-width="2" fill="none"/>
  </svg>`;
}

VIEWS.inicio = {
  html() {
    const live = A.live && !A.live.finishedAt ? A.live : null;
    let liveCard = "";
    if (live) {
      const st = E.replayCached(live);
      liveCard = `<div class="liveW"><button class="livex" data-a="liveEnd" aria-label="Encerrar a partida em andamento">${ic("x")}</button><button class="live" data-a="goGame">
        <span class="small mute">Partida em andamento · set ${st.cur + 1}</span>
        <span class="liveRow"><b>${esc(live.teams.us.name)}</b><span class="num us">${st.set.us}</span><span class="num mute">${st.won.us}–${st.won.them}</span><span class="num them">${st.set.them}</span><b>${esc(live.teams.them.name)}</b></span>
        <span class="btn go sm">${ic("play")} Continuar</span></button></div>`;
    }
    const tiles = [
      ["times", "users", "Times e atletas", `${A.teams.length} time${A.teams.length === 1 ? "" : "s"} salvo${A.teams.length === 1 ? "" : "s"}`],
      ["historico", "chart", "Histórico e análises", `${A.matches.length} partida${A.matches.length === 1 ? "" : "s"}`],
      ["videos", "video", "Vídeos", "Gravar, cortar, montar e enviar"],
      ["voz", "mic", "Treinar a voz", "Teste frases e ensine palavras novas"],
      ["ajustes", "gear", "Backup e ajustes", S.ok() ? "Exportar, importar, instalar" : "Esta prévia não guarda dados"],
    ];
    return `<style>
      .home{max-width:1080px;margin:0 auto;padding:max(18px,env(safe-area-inset-top)) 16px 60px}
      .hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,320px);gap:22px;align-items:center;padding:10px 0 22px}
      .hero p{font-size:17px;color:var(--mute);max-width:46ch;margin:10px 0 0}
      .art{width:100%;height:auto;display:block;filter:drop-shadow(0 18px 40px rgba(0,0,0,.45))}
      .main2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:18px}
      .bigT{display:grid;gap:6px;text-align:left;padding:18px;border-radius:18px;min-height:128px;align-content:end}
      .bigT b{font-family:var(--num);font-size:28px;line-height:1}
      .bigT.a{background:var(--ball);color:#14213F}.bigT.b{background:var(--court);color:#fff}
      .bigT .ico{width:30px;height:30px;margin-bottom:auto}
      .live{display:grid;gap:8px;width:100%;text-align:left;padding:14px 16px;border-radius:16px;background:var(--arena2);border:1px solid var(--edge);margin-top:16px}
      .liveW{position:relative;margin-top:16px}.liveW .live{margin-top:0;padding-right:60px}.livex{position:absolute;top:8px;right:8px;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:var(--arena3);border:1px solid var(--edge);z-index:1;color:var(--mute)}.livex .ico{width:20px;height:20px}
      .liveRow{display:grid;grid-template-columns:minmax(0,1fr) auto auto auto minmax(0,1fr);gap:12px;align-items:center}
      .liveRow b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.liveRow b:last-child{text-align:right}
      .liveRow .num{font-size:38px;font-weight:800}
      .live .btn{justify-self:start}
      .trucoT{grid-column:1/-1;display:flex;align-items:center;gap:14px;text-align:left;padding:14px 16px;border-radius:18px;background:#0F4D33;border:3px solid #5A3A22;color:#F6EBD2}
      .trucoT .trfan{margin:0;flex:none}.trucoT .tt{display:grid;gap:3px}.trucoT b{font-family:Georgia,serif;font-size:24px;line-height:1;color:#F2C84B;font-weight:500}.trucoT .tt span{font-size:13px;color:#CFE6D6}
      .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px;margin-top:22px}
      .tile{display:flex;gap:14px;align-items:center;text-align:left;padding:14px 16px;border-radius:14px;background:var(--arena2);border:1px solid var(--edge);min-height:72px}
      .tile .ico{color:var(--ball)}.tile b{display:block}.tile span{font-size:13px;color:var(--mute)}
      @media(max-width:640px){.hero{grid-template-columns:1fr}.hero .art{max-width:240px;justify-self:center;grid-row:1}}
    </style>
    <main class="home">
      <section class="hero">
        <div>
          <h1>Vôlei</h1>
          <p>Placar, rodízio 5×1, scout por toque ou voz e vídeo de cada rali. Feito para a beira da quadra, com uma mão.</p>
          ${liveCard}
          <div class="main2">
            <button class="bigT a" data-a="newGame">${ic("ball")}<b>Novo jogo</b><span>Scout com rodízio e atletas</span></button>
            <button class="bigT b" data-a="goScore">${ic("full")}<b>Placar telão</b><span>Tela cheia, na horizontal</span></button>
            <button class="trucoT" data-a="goTruco">${TR.fan("sm")}<span class="tt"><b>Placar de truco</b><span>Tentos, truco, mão de 11 · Paulista ou Mineiro</span></span></button>
          </div>
        </div>
        ${courtArt()}
      </section>
      <nav class="tiles">${tiles.map(([r, i, t, s]) => `<button class="tile" data-a="nav" data-r="${r}">${ic(i)}<div><b>${t}</b><span>${s}</span></div></button>`).join("")}</nav>
    </main>`;
  },
};
ACT.nav = (d) => go(d.r);
ACT.home = () => go("inicio");
ACT.goGame = () => go("jogo");
ACT.goScore = () => go("placar");
ACT.newGame = async () => {
  if (A.live && !A.live.finishedAt) {
    const ok = await ask("Começar outra partida?", "A partida em andamento fica salva no histórico e pode ser aberta depois.", "Começar nova");
    if (!ok) return;
    A.live = null; A.liveId = null; S.del("va_live");
  }
  go("novo");
};

/* ------------------------------ TIMES ------------------------------ */
const POS_OPTS = [["OH", "Ponteiro"], ["MB", "Central"], ["S", "Levantador"], ["OP", "Oposto"], ["L", "Líbero"]];
function teamById(id) { return A.teams.find((t) => t.id === id); }
VIEWS.times = {
  html() {
    const t = A.ui.teamId && teamById(A.ui.teamId);
    if (t) return teamEditor(t);
    return `<main class="page">
      <div class="top"><button class="back" data-a="home" aria-label="Voltar">${ic("back")}</button><h2>Times e atletas</h2><button class="btn pri" data-a="teamNew">${ic("plus")} Novo time</button></div>
      ${A.teams.length ? `<div class="grid2">${A.teams.map((t) => `<button class="card tcard" data-a="teamOpen" data-id="${t.id}"><b class="num" style="font-size:24px">${esc(t.name)}</b><span class="mute small">${t.players.length} atletas · ${POS_OPTS.map(([k, n]) => { const c = t.players.filter((p) => p.pos === k).length; return c ? c + " " + (c > 1 ? (k === "MB" ? "centrais" : n.toLowerCase() + "s") : n.toLowerCase()) : ""; }).filter(Boolean).join(", ")}</span></button>`).join("")}</div>`
        : `<div class="empty">Cadastre seu time uma vez e use em todos os treinos e amistosos.<br><br><button class="btn pri" data-a="teamNew">${ic("plus")} Criar o primeiro time</button></div>`}
      <style>.tcard{display:grid;gap:6px;text-align:left}</style>
    </main>`;
  },
};
function teamEditor(t) {
  const nums = {};
  t.players.forEach((p) => { if (p.num) nums[p.num] = (nums[p.num] || 0) + 1; });
  const dupN = Object.keys(nums).filter((n) => nums[n] > 1);
  const names = {};
  t.players.forEach((p) => { const f = V.norm(p.name).split(" ")[0]; if (f) names[f] = (names[f] || 0) + 1; });
  const dupF = Object.keys(names).filter((n) => names[n] > 1);
  return `<main class="page">
    <div class="top"><button class="back" data-a="teamClose" aria-label="Voltar">${ic("back")}</button><h2>Editar time</h2><button class="btn sm no" data-a="teamDel" data-id="${t.id}">${ic("trash")} Excluir</button></div>
    <div class="stack">
      <label class="field"><span>Nome do time</span><input type="text" value="${esc(t.name)}" data-c="teamName"></label>
      ${dupN.length ? `<p class="chip" style="background:var(--themd)">Camisa repetida: ${dupN.map(esc).join(", ")} — a voz pode confundir</p>` : ""}
      ${dupF.length ? `<p class="small mute">Nomes iguais (${dupF.map(esc).join(", ")}): para a voz diferenciar, use sobrenome, inicial (“Matheus Z.”) ou um apelido.</p>` : ""}
      <div class="plist">
        <div class="phead small mute"><span>Nº</span><span>Nome</span><span>Posição</span><span>Apelidos para a voz</span><span></span></div>
        ${t.players.map((p) => `<div class="prow">
          <input type="text" inputmode="numeric" maxlength="3" value="${esc(p.num)}" data-c="pEdit" data-id="${p.id}" data-f="num" aria-label="Número">
          <input type="text" value="${esc(p.name)}" data-c="pEdit" data-id="${p.id}" data-f="name" aria-label="Nome">
          <select data-c="pEdit" data-id="${p.id}" data-f="pos" aria-label="Posição">${POS_OPTS.map(([k, n]) => `<option value="${k}" ${p.pos === k ? "selected" : ""}>${n}</option>`).join("")}</select>
          <input type="text" value="${esc((p.nick || []).join(", "))}" placeholder="ex.: Theus, Matheuzinho" data-c="pEdit" data-id="${p.id}" data-f="nick" aria-label="Apelidos">
          <button class="btn sm ghost" data-a="pDel" data-id="${p.id}" aria-label="Remover atleta">${ic("x")}</button>
        </div>`).join("")}
      </div>
      <form class="card addp" id="addp">
        <h3>Adicionar atleta</h3>
        <div class="prow">
          <input type="text" inputmode="numeric" maxlength="3" id="npNum" placeholder="Nº" aria-label="Número">
          <input type="text" id="npName" placeholder="Nome" aria-label="Nome">
          <select id="npPos" aria-label="Posição">${POS_OPTS.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select>
          <input type="text" id="npNick" placeholder="Apelidos (opcional)" aria-label="Apelidos">
          <button class="btn go" type="submit" aria-label="Adicionar">${ic("plus")}</button>
        </div>
      </form>
      <p class="small mute">Dica: os apelidos e iniciais ajudam a voz a acertar o atleta. Alterar o time não muda partidas já jogadas.</p>
    </div>
    <style>
      .plist{display:grid;gap:8px}
      .prow,.phead{display:grid;grid-template-columns:64px minmax(0,1.4fr) minmax(0,1fr) minmax(0,1.2fr) 48px;gap:8px;align-items:center}
      @media(max-width:700px){.phead{display:none}.prow{grid-template-columns:58px minmax(0,1fr) 48px}.prow select{grid-column:2}.prow input[data-f=nick],.prow #npNick{grid-column:1/3}
        .addp .prow{grid-template-columns:58px minmax(0,1fr)}.addp .prow .btn{grid-column:1/-1}}
    </style>
  </main>`;
}
ACT.teamNew = async () => {
  const name = await askText("Novo time", "", "Nome do time");
  if (!name) return;
  const t = { id: E.uid(), name, players: [] };
  A.teams.push(t); saveTeams();
  go("times", { teamId: t.id });
};
ACT.teamOpen = (d) => go("times", { teamId: d.id });
ACT.teamClose = () => go("times", { teamId: null });
ACT.teamName = (d, el) => { const t = teamById(A.ui.teamId); t.name = el.value.trim() || t.name; saveTeams(); };
ACT.teamDel = async (d) => {
  if (!(await ask("Excluir este time?", "As partidas já jogadas continuam no histórico.", "Excluir", true))) return;
  A.teams = A.teams.filter((t) => t.id !== d.id); saveTeams(); go("times", { teamId: null });
};
ACT.pEdit = (d, el) => {
  const t = teamById(A.ui.teamId); const p = t.players.find((x) => x.id === d.id); if (!p) return;
  if (d.f === "nick") p.nick = el.value.split(",").map((s) => s.trim()).filter(Boolean);
  else p[d.f] = d.f === "num" ? el.value.replace(/\D/g, "") : el.value.trim();
  saveTeams(); if (d.f === "num" || d.f === "name") rerender();
};
ACT.pDel = (d) => { const t = teamById(A.ui.teamId); t.players = t.players.filter((p) => p.id !== d.id); saveTeams(); rerender(); };
document.addEventListener("submit", (e) => {
  if (e.target.id !== "addp") return;
  e.preventDefault();
  const name = $("#npName").value.trim(); if (!name) { $("#npName").focus(); return; }
  const t = teamById(A.ui.teamId);
  t.players.push({ id: E.uid(), name, num: $("#npNum").value.replace(/\D/g, ""), pos: $("#npPos").value, nick: $("#npNick").value.split(",").map((s) => s.trim()).filter(Boolean) });
  saveTeams(); rerender();
  setTimeout(() => $("#npNum")?.focus(), 50);
});

/* ------------------------------ NOVO JOGO ------------------------------ */
function defaultSetup() {
  return {
    usTeam: A.teams[0]?.id || null, themTeam: null, themName: "Adversário", title: "",
    mode: "focus", bestOf: 3, target: 25, deciderTarget: 15, rule: "margin", capPlus: 3,
    subsLimit: 6, toLimit: 2, liberoAuto: true, firstServe: "us", skills: [...E.SKILLS],
    lu: { us: A.teams[0] ? E.autoLineup(A.teams[0].players) : E.newLineup(), them: E.newLineup() },
  };
}
function getSetup() {
  if (!A.ui.setup) {
    const saved = S.get("va_setup", null);
    A.ui.setup = saved ? Object.assign(defaultSetup(), saved) : defaultSetup();
    if (A.ui.setup.usTeam && !teamById(A.ui.setup.usTeam)) A.ui.setup.usTeam = A.teams[0]?.id || null;
  }
  return A.ui.setup;
}
const saveSetup = () => S.set("va_setup", A.ui.setup);

function lineupEditor(side, team, lu, cfgLib) {
  if (!team) return `<p class="mute">Escolha o time acima.</p>`;
  const roles = E.rolesAt(lu.start, 0);
  const slots = E.courtOf(lu, 0, false, { liberoAuto: cfgLib });
  const pname = (id) => { const p = team.players.find((x) => x.id === id); return p ? plabel(p) : "—"; };
  const cell = (pos) => { const s = slots[pos - 1]; return `<div class="lc ${s.lib ? "lib" : ""} ${roles[pos - 1] === "S" ? "set" : ""}"><span class="small">P${pos} · ${E.ROLE_SHORT[s.lib ? "L" : s.role]}</span><b>${esc(pname(s.pid))}</b></div>`; };
  const roleList = lu.single ? ["S", "O1", "M1", "OP", "O2"] : E.ROLES;
  const opts = (sel) => `<option value="">—</option>` + team.players.map((p) => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${esc(plabel(p))} · ${E.POS_LABEL[p.pos] || ""}</option>`).join("");
  const chk = E.lineupComplete(lu);
  return `<div class="lu">
    <div class="mini"><div class="net"></div>${[4, 3, 2, 5, 6, 1].map(cell).join("")}</div>
    <div class="stack">
      <div class="field"><span>Rotação inicial (onde o levantador começa)</span>
        <div class="seg">${[1, 6, 5, 4, 3, 2].map((n) => `<button class="${lu.start === n ? "on" : ""}" data-a="luStart" data-side="${side}" data-n="${n}">P${n}</button>`).join("")}</div></div>
      <div class="lsel">${roleList.map((r) => `<label class="field"><span>${E.ROLE_NAME[r]}${lu.single && r === "M1" ? " (único)" : ""}</span><select data-c="luSet" data-side="${side}" data-r="${r}">${opts(lu[r])}</select></label>`).join("")}
        <label class="field"><span>Líbero</span><select data-c="luSet" data-side="${side}" data-r="L">${opts(lu.L)}</select></label></div>
      <label class="sw"><span>5×1 adaptado: 1 central só na rede + líbero no fundo</span><input type="checkbox" ${lu.single ? "checked" : ""} data-c="luFlag" data-side="${side}" data-f="single"></label>
      <label class="sw"><span>Central saca em P1 (senão o líbero saca)</span><input type="checkbox" ${lu.midServes !== false ? "checked" : ""} data-c="luFlag" data-side="${side}" data-f="midServes"></label>
      <div class="row"><button class="btn sm" data-a="luAuto" data-side="${side}">${ic("bolt")} Preencher pelas posições</button>${chk.dup ? `<span class="chip" style="background:var(--themd)">Atleta repetido na escalação</span>` : chk.ok ? `<span class="chip" style="background:var(--usd)">${ic("check")} Escalação completa</span>` : `<span class="chip">Faltam posições</span>`}</div>
    </div>
  </div>`;
}

VIEWS.novo = {
  html() {
    const s = getSetup();
    let us = teamById(s.usTeam);
    const them = teamById(s.themTeam);
    const teamOpts = (sel, none) => (none ? `<option value="">${none}</option>` : "") + A.teams.map((t) => `<option value="${t.id}" ${t.id === sel ? "selected" : ""}>${esc(t.name)}</option>`).join("");
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(s[key] ?? "") === String(v) ? "on" : ""}" data-a="setVal" data-k="${key}" data-v="${v}">${l}</button>`).join("")}</div>`;
    if (!s.usTeam && A.teams.length) { s.usTeam = A.teams[0].id; s.lu.us = E.autoLineup(A.teams[0].players); saveSetup(); }
    us = teamById(s.usTeam);
    const canStart = us && E.lineupComplete(s.lu.us).ok && (s.mode === "focus" || (them && E.lineupComplete(s.lu.them).ok));
    const why = !us ? "Escolha o nosso time." : us.players.length < 6 ? "Cadastre pelo menos 6 atletas em Times e atletas." : !E.lineupComplete(s.lu.us).ok ? "Complete a escalação do nosso time: 6 posições com atletas diferentes." : s.mode === "full" && !them ? "Escolha o adversário." : s.mode === "full" && !E.lineupComplete(s.lu.them).ok ? "Complete a escalação do adversário." : "";
    return `<main class="page">
      <div class="top"><button class="back" data-a="home" aria-label="Voltar">${ic("back")}</button><h2>Novo jogo</h2></div>
      ${!A.teams.length ? `<div class="empty">Primeiro cadastre seu time com os atletas.<br><br><button class="btn pri" data-a="teamNew">${ic("plus")} Criar time</button></div>` : `
      <div class="stack">
        <section class="card stack"><h3>Times</h3>
          <div class="grid2">
            <label class="field"><span>Nosso time</span><select data-c="setTeam" data-k="usTeam">${teamOpts(s.usTeam)}</select></label>
            ${s.mode === "full"
              ? `<label class="field"><span>Adversário (time cadastrado)</span><select data-c="setTeam" data-k="themTeam">${teamOpts(s.themTeam, "Escolha…")}</select></label>`
              : `<label class="field"><span>Nome do adversário</span><input type="text" value="${esc(s.themName)}" data-c="setTxt" data-k="themName"></label>`}
          </div>
          <div class="field"><span>Modo</span>${seg("mode", [["focus", "Focado · só o nosso time"], ["full", "Completo · os dois times"]])}</div>
          <label class="field"><span>Nome da partida (opcional)</span><input type="text" value="${esc(s.title)}" placeholder="ex.: Treino de terça, Amistoso x Time B" data-c="setTxt" data-k="title"></label>
        </section>
        <section class="card stack"><h3>Formato e regras</h3>
          <div class="field"><span>Formato</span>${seg("bestOf", [[3, "Melhor de 3"], [5, "Melhor de 5"], [1, "Set único"], [0, "Treino · sets livres"]])}</div>
          <div class="grid2">
            <div class="field"><span>Pontos por set</span><div class="row">${seg("target", [[15, "15"], [21, "21"], [25, "25"]])}<input type="number" min="1" max="99" value="${s.target}" data-c="setNum" data-k="target" style="width:84px" aria-label="Meta personalizada"></div></div>
            ${s.bestOf > 1 ? `<div class="field"><span>Set de desempate</span><div class="row">${seg("deciderTarget", [[15, "15"], [25, "25"]])}<input type="number" min="1" max="99" value="${s.deciderTarget}" data-c="setNum" data-k="deciderTarget" style="width:84px" aria-label="Meta do desempate"></div></div>` : ""}
          </div>
          <div class="field"><span>Fim do set</span>${seg("rule", [["margin", "Diferença de 2"], ["cap", `Teto: meta + ${s.capPlus}`]])}</div>
          <p class="small mute">${s.rule === "cap" ? `Com meta ${s.target}, quem chegar a ${s.target + s.capPlus} vence mesmo sem 2 de vantagem.` : `Com meta ${s.target}, o set só termina com 2 pontos de vantagem (${s.target}×${s.target - 2}, ${s.target + 1}×${s.target - 1}…).`}</p>
          <div class="grid2">
            <div class="field"><span>Substituições por set</span>${seg("subsLimit", [[6, "6 (oficial)"], [12, "12"], ["", "Livre"]])}</div>
            <div class="field"><span>Pedidos de tempo por set</span>${seg("toLimit", [[2, "2"], ["", "Livre"]])}</div>
          </div>
          <label class="sw"><span>Líbero entra e sai sozinho no lugar do central</span><input type="checkbox" ${s.liberoAuto ? "checked" : ""} data-c="setChk" data-k="liberoAuto"></label>
          <div class="field"><span>Primeiro saque</span>${seg("firstServe", [["us", "Nosso"], ["them", "Deles"]])}</div>
          <div class="field"><span>Fundamentos que vamos registrar</span><div class="seg">${E.SKILLS.map((k) => `<button class="${s.skills.includes(k) ? "on" : ""}" data-a="setSkill" data-k="${k}">${k}</button>`).join("")}</div></div>
        </section>
        <section class="card stack"><h3>Escalação · ${esc(us?.name || "")}</h3>${lineupEditor("us", us, s.lu.us, s.liberoAuto)}</section>
        ${s.mode === "full" ? `<section class="card stack"><h3>Escalação · ${esc(them?.name || "adversário")}</h3>${lineupEditor("them", them, s.lu.them, s.liberoAuto)}</section>` : ""}
        <button class="btn pri wide" style="min-height:60px;font-size:18px" data-a="startMatch" ${canStart ? "" : "disabled"}>${ic("play")} Começar a partida</button>
        ${canStart ? "" : `<p class="small mute" style="text-align:center">${why}</p>`}
      </div>`}
      <style>
        .lu{display:grid;grid-template-columns:minmax(0,280px) minmax(0,1fr);gap:18px;align-items:start}
        @media(max-width:720px){.lu{grid-template-columns:1fr}}
        .mini{position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:16px 10px 10px;background:var(--court);border:3px solid var(--line);border-radius:6px}
        .mini .net{position:absolute;top:-3px;left:-8px;right:-8px;height:6px;background:#fff;border-radius:3px}
        .lc{background:rgba(10,23,51,.78);border-radius:10px;padding:8px 6px;text-align:center;display:grid;gap:2px;min-height:62px;align-content:center}
        .lc b{font-size:13px;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lc span{color:var(--mute)}
        .lc.lib{background:var(--ball);color:#14213F}.lc.lib span{color:#14213F}.lc.set{outline:2px solid var(--ball)}
        .lsel{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px}
      </style>
    </main>`;
  },
};
ACT.setVal = (d) => { const s = getSetup(); const v = d.v === "" ? null : isNaN(+d.v) ? d.v : +d.v; s[d.k] = v; if (d.k === "mode" && v === "full" && !s.themTeam) s.themTeam = A.teams.find((t) => t.id !== s.usTeam)?.id || null; if (s.themTeam && d.k === "mode") s.lu.them = E.autoLineup(teamById(s.themTeam).players); saveSetup(); rerender(); };
ACT.setNum = (d, el) => { const s = getSetup(); s[d.k] = Math.max(1, Math.min(99, +el.value || 1)); saveSetup(); rerender(); };
ACT.setTxt = (d, el) => { const s = getSetup(); s[d.k] = el.value.trim(); saveSetup(); };
ACT.setChk = (d, el) => { const s = getSetup(); s[d.k] = el.checked; saveSetup(); rerender(); };
ACT.setSkill = (d) => { const s = getSetup(); s.skills = s.skills.includes(d.k) ? s.skills.filter((x) => x !== d.k) : E.SKILLS.filter((x) => x === d.k || s.skills.includes(x)); if (!s.skills.length) s.skills = [d.k]; saveSetup(); rerender(); };
ACT.setTeam = (d, el) => { const s = getSetup(); s[d.k] = el.value || null; const side = d.k === "usTeam" ? "us" : "them"; const t = teamById(el.value); s.lu[side] = t ? E.autoLineup(t.players) : E.newLineup(); saveSetup(); rerender(); };
ACT.luStart = (d) => { const s = getSetup(); s.lu[d.side].start = +d.n; saveSetup(); rerender(); };
ACT.luSet = (d, el) => { const s = getSetup(); const lu = s.lu[d.side]; const id = el.value || null; if (id) for (const r of [...E.ROLES, "L"]) if (lu[r] === id) lu[r] = null; lu[d.r] = id; saveSetup(); rerender(); };
ACT.luFlag = (d, el) => { const s = getSetup(); const lu = s.lu[d.side]; lu[d.f] = el.checked; if (d.f === "single" && el.checked) { lu.M2 = null; lu.midServes = false; } saveSetup(); rerender(); };
ACT.luAuto = (d) => { const s = getSetup(); const t = teamById(d.side === "us" ? s.usTeam : s.themTeam); if (t) { const st = s.lu[d.side].start; s.lu[d.side] = E.autoLineup(t.players); s.lu[d.side].start = st; } saveSetup(); rerender(); };
ACT.startMatch = () => {
  const s = getSetup();
  const us = teamById(s.usTeam);
  const them = s.mode === "full" ? teamById(s.themTeam) : { id: null, name: s.themName || "Adversário", players: [] };
  const snap = (t) => ({ id: t.id, name: t.name, players: E.clone(t.players) });
  const m = {
    id: E.uid(), createdAt: Date.now(),
    title: s.title || `${us.name} x ${them.name}`,
    config: { bestOf: s.bestOf, target: s.target, deciderTarget: s.deciderTarget, rule: s.rule, capPlus: s.capPlus, subsLimit: s.subsLimit, toLimit: s.toLimit, liberoAuto: s.liberoAuto, firstServe: s.firstServe, skills: s.skills, mode: s.mode },
    teams: { us: snap(us), them: snap(them) },
    lineup: { us: E.clone(s.lu.us), them: s.mode === "full" ? E.clone(s.lu.them) : E.newLineup() },
    events: [], video: {},
  };
  m.events.push({ id: E.uid(), g: E.uid(), ts: Date.now(), t: "setStart", serve: s.firstServe, lu: E.clone(m.lineup) });
  A.live = m; A.liveId = m.id; S.set("va_live", m.id); saveMatch(m);
  A.ui.game = {};
  FX.unlock();
  go("jogo");
};

/* encerrar a partida em andamento direto do início: salvar no histórico ou descartar */
ACT.liveEnd = () => {
  const m = A.live; if (!m) return;
  const st = E.replayCached(m); const vids = S.get("va_sess", []).some((x) => x.owner === m.id);
  sheet(`<h3>Encerrar a partida?</h3><p class="mute" style="margin:4px 0 0">${esc(m.teams.us.name)} ${st.won.us} × ${st.won.them} ${esc(m.teams.them.name)} · set ${st.cur + 1} em ${st.set.us}–${st.set.them}</p>
    <div class="stack" style="gap:8px;margin-top:16px">
      <button class="btn pri wide" data-a="liveEndSave">${ic("check")} Salvar no histórico</button>
      <button class="btn no wide" data-a="liveEndDrop">${ic("trash")} Não salvar</button>
      <p class="small mute" style="margin:0">Não salvar apaga esta partida${vids ? " e os vídeos gravados nela" : ""}. Não dá para desfazer.</p>
      <button class="btn ghost wide" data-a="close">Cancelar</button></div>`);
};
ACT.liveEndSave = () => { const m = A.live; if (!m) return; closeSheet(); MIC.stop(); CAM.stop(); m.finishedAt = Date.now(); saveMatch(m); A.live = null; A.liveId = null; S.del("va_live"); toast("Partida salva no histórico", "good"); rerender(); };
ACT.liveEndDrop = () => { const m = A.live; if (!m) return; closeSheet(); MIC.stop(); CAM.stop(); deleteMatch(m.id); A.live = null; A.liveId = null; S.del("va_live"); toast("Partida descartada"); rerender(); };

