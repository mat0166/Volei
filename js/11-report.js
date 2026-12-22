/* ------------------------------ RELATÓRIO ------------------------------ */
function bars(items, max, cls = "") { return items.map(([l, v, sub, c]) => `<div class="bar ${cls}"><span class="bl">${esc(l)}</span><span class="bt"><i style="width:${max ? Math.max(2, (v / max) * 100) : 0}%" class="${c || ""}"></i></span><b class="num">${esc(sub ?? v)}</b></div>`).join(""); }
function momentum(m, setIdx) {
  const st = E.replayCached(m);
  const rs = st.rallies.filter((r) => setIdx == null || r.set === setIdx);
  if (rs.length < 2) return "";
  const W = 640, H = 170, pad = 10;
  let maxD = 3; const pts = [[0, 0]]; let prevSet = rs[0].set; const seps = [];
  rs.forEach((r, i) => { if (r.set !== prevSet) { seps.push(i); prevSet = r.set; pts.push([i, 0]); } const d = r.after.us - r.after.them; maxD = Math.max(maxD, Math.abs(d)); pts.push([i + 1, d]); });
  const x = (i) => pad + (i / rs.length) * (W - 2 * pad), y = (d) => H / 2 - (d / maxD) * (H / 2 - pad);
  const path = pts.map(([i, d], k) => `${k ? "L" : "M"}${x(i).toFixed(1)} ${y(d).toFixed(1)}`).join("");
  return `<div class="card"><h3>Andamento do placar</h3><p class="small mute">Acima da linha: vantagem nossa. Cada passo é um rali.</p>
    <svg viewBox="0 0 ${W} ${H}" class="mom" preserveAspectRatio="none" role="img" aria-label="Diferença de pontos ao longo do jogo">
      <rect x="0" y="0" width="${W}" height="${H / 2}" fill="rgba(23,196,124,.08)"/><rect x="0" y="${H / 2}" width="${W}" height="${H / 2}" fill="rgba(240,68,59,.08)"/>
      <line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="rgba(255,255,255,.3)"/>
      ${seps.map((i) => `<line x1="${x(i)}" y1="0" x2="${x(i)}" y2="${H}" stroke="rgba(255,255,255,.25)" stroke-dasharray="4 4"/>`).join("")}
      <path d="${path}" fill="none" stroke="var(--ball)" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
    </svg></div>`;
}
function lineChart(points, label) {
  if (points.length < 2) return `<p class="mute small">Precisa de pelo menos 2 partidas com registros desse fundamento.</p>`;
  const W = 640, H = 180, pad = 26;
  const vals = points.map((p) => p[1]); const mn = Math.min(0, ...vals), mx = Math.max(10, ...vals);
  const x = (i) => pad + (i / (points.length - 1)) * (W - 2 * pad), y = (v) => H - pad - ((v - mn) / (mx - mn || 1)) * (H - 2 * pad);
  return `<svg viewBox="0 0 ${W} ${H}" class="mom" role="img" aria-label="${esc(label)}">
    <line x1="${pad}" y1="${y(0)}" x2="${W - pad}" y2="${y(0)}" stroke="rgba(255,255,255,.25)"/>
    <path d="${points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p[1])}`).join("")}" fill="none" stroke="var(--ball)" stroke-width="3"/>
    ${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p[1])}" r="5" fill="var(--ball)"/><text x="${x(i)}" y="${y(p[1]) - 10}" text-anchor="middle" fill="#fff" font-size="13" font-weight="700">${p[1]}</text><text x="${x(i)}" y="${H - 6}" text-anchor="middle" fill="#93A3C8" font-size="11">${esc(p[0])}</text>`).join("")}
  </svg>`;
}
function mergeLines(all) {
  const map = {};
  for (const lines of all) for (const L of lines) {
    const k = L.id;
    if (!map[k]) { map[k] = E.clone(L); continue; }
    const t = map[k];
    t.p += L.p; t.e += L.e; t.t += L.t; t.name = L.name; t.num = L.num;
    for (const s of E.SKILLS) { for (const f of ["p", "j", "e", "t", "A", "B", "C"]) t.sk[s][f] += L.sk[s][f]; for (const d in L.sk[s].sub) t.sk[s].sub[d] = (t.sk[s].sub[d] || 0) + L.sk[s].sub[d]; }
  }
  return Object.values(map).filter((x) => x.t > 0).sort((a, b) => b.p - a.p || b.t - a.t);
}
const fr = (L) => (L.t ? `${L.p}/${L.t}` : "–");

ACT.repExport = () => {
  const single = (A.ui.reportIds || []).length === 1;
  sheet(`<h3>Exportar relatório</h3><div class="stack" style="gap:8px;margin-top:12px">
    ${single ? `<button class="btn wide xrow" data-a="repImg">${ic("image")}<span class="grow"><b>Imagem do resumo</b><small>Para mandar no grupo do time</small></span></button>` : ""}
    <button class="btn wide xrow" data-a="repCsvX">${ic("down")}<span class="grow"><b>Planilha (CSV)</b><small>Abre no Excel ou no Google Planilhas</small></span></button>
    ${!IN_FRAME ? `<button class="btn wide xrow" data-a="repPrintX">${ic("list")}<span class="grow"><b>Imprimir ou PDF</b><small>O relatório que está aberto, em páginas</small></span></button>` : ""}</div>`);
};
ACT.repCsvX = () => { closeSheet(); ACT.repCsv(); };
ACT.repPrintX = () => { closeSheet(); ACT.repPrint(); };
VIEWS.relatorio = {
  html() {
    const ms = (A.ui.reportIds || []).map(getMatch).filter(Boolean);
    if (!ms.length) return `<main class="page"><div class="empty">Escolha uma partida no histórico.<br><br><button class="btn" data-a="nav" data-r="historico">Histórico</button></div></main>`;
    const single = ms.length === 1 ? ms[0] : null;
    const setF = single ? A.ui.repSet ?? null : null;
    const sts = ms.map((m) => E.replayCached(m));
    const rallies = sts.flatMap((st) => st.rallies.filter((r) => setF == null || r.set === setF));
    /* de quem é o relatório: nosso time ou adversário. Atletas e rotações deles só existem no modo Completo */
    const sd = A.ui.repSide === "them" ? "them" : "us", ours = sd === "us", op = E.other(sd);
    const inSet = (st) => st.rallies.filter((r) => setF == null || r.set === setF);
    const full = ms.map((m, i) => ({ m, rallies: inSet(sts[i]) })).filter((x) => x.m.config.mode === "full");
    const det = ours ? ms : full.map((x) => x.m), hasDet = ours || full.length > 0;
    const detR = ours ? rallies : full.flatMap((x) => x.rallies);
    const lines = mergeLines(det.map((m) => E.playerLines(m, sd, setF)));
    const tl = E.teamLine(lines);
    const ph = E.phases(rallies, sd);
    const so = E.sideoutByPass(detR, sd);
    const rot = E.byRotation(detR, sd);
    const orU = { Ataque: 0, Saque: 0, Bloqueio: 0, "Erro do adversário": 0, Outros: 0 }, orT = { ...orU };
    for (const r of rallies) {
      const m = ms.find((x) => E.replayCached(x).rallies.includes(r));
      const ev = r.evs.find((e) => e.id === r.endEv); const o = r.win === sd ? orU : orT;
      if (ev?.t === "act" && ev.side === r.win && ev.r === "p") o[["Ataque", "Saque", "Bloqueio"].includes(ev.sk) ? ev.sk : "Outros"]++;
      else if (ev?.t === "act" && ev.side !== r.win && ev.r === "e") o["Erro do adversário"]++;
      else if (ev?.t === "pt" && ev.why && o[ev.why] !== undefined) o[ev.why]++;
      else o.Outros++;
      void m;
    }
    const won = rallies.filter((r) => r.win === sd).length, lost = rallies.length - won;
    const errs = lines.reduce((a, x) => a + x.e, 0);
    const hl = E.highlights(lines);
    const rotRows = [1, 6, 5, 4, 3, 2].map((n) => [n, rot[n]]);
    const worst = rotRows.filter(([, o]) => o.w + o.l >= 3).sort((a, b) => (a[1].w - a[1].l) - (b[1].w - b[1].l))[0];
    const best = rotRows.filter(([, o]) => o.w + o.l >= 3).sort((a, b) => (b[1].w - b[1].l) - (a[1].w - a[1].l))[0];
    const maxRot = Math.max(1, ...rotRows.map(([, o]) => Math.max(o.w, o.l)));
    const title = single ? single.title : `${ms.length} partidas juntas`;
    const wins = sts.filter((s) => s.won.us > s.won.them).length;
    const back = A.ui.reportFrom === "jogo" && A.live ? "goGame" : "nav";
    const kpi = (v, l, s) => `<div class="kpi"><b class="num">${v}</b><span>${l}</span>${s ? `<small>${s}</small>` : ""}</div>`;
    const evoP = A.ui.evoP || lines[0]?.id, evoM = A.ui.evoM || "atk";
    const allForEvo = (ms.length > 1 ? ms : A.matches.map((r) => getMatch(r.id)).filter(Boolean)).slice().sort((a, b) => a.createdAt - b.createdAt);
    const metric = { atk: ["Eficiência de ataque (%)", (L) => (L.sk.Ataque.t ? E.net(L.sk.Ataque) : null)], atkp: ["Aproveitamento de ataque (%)", (L) => (L.sk.Ataque.t ? E.pct(L.sk.Ataque.p, L.sk.Ataque.t) : null)], pas: ["Índice de passe (0–100)", (L) => (L.sk.Passe.t ? E.passIndex(L.sk.Passe) : null)], srv: ["Saque: (aces − erros) por 10 saques", (L) => (L.sk.Saque.t ? Math.round(((L.sk.Saque.p - L.sk.Saque.e) / L.sk.Saque.t) * 100) / 10 : null)], pts: ["Pontos", (L) => (L.t ? L.p : null)] };
    const evoPts = allForEvo.map((m) => { const L = E.playerLines(m, "us").find((x) => x.id === evoP); const v = L ? metric[evoM][1](L) : null; return v == null ? null : [new Date(m.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), v]; }).filter(Boolean);
    return `<main class="page rep">
      <div class="top"><button class="back" data-a="${back}" data-r="historico" aria-label="Voltar">${ic("back")}</button><h2>${esc(title)}</h2>
        <button class="btn sm pri" data-a="repExport">${ic("share")} Exportar</button></div>
      <section class="rhead">
        ${single ? `<div><span class="small mute">${fmtDate(single.createdAt)} · ${fmtClock((single.finishedAt || Date.now()) - single.createdAt)} de jogo</span>
          <p class="bigres num"><span class="us">${esc(single.teams.us.name)} ${sts[0].won.us}</span> × <span class="them">${sts[0].won.them} ${esc(single.teams.them.name)}</span></p>
          <div class="seg">${[[null, "Jogo todo"], ...sts[0].sets.map((s, i) => [i, `Set ${i + 1} · ${s.us}–${s.them}`])].map(([k, l]) => `<button class="${setF === k ? "on" : ""}" data-a="repSet" data-k="${k ?? ""}">${l}</button>`).join("")}</div></div>`
        : `<div><p class="bigres num">${wins} vitória${wins === 1 ? "" : "s"} · ${ms.length - wins} derrota${ms.length - wins === 1 ? "" : "s"}</p><p class="mute">${ms.map((m) => esc(m.title)).join(" · ")}</p></div>`}
      </section>
      ${ANL.html(ANL.build({ ms, sts, rallies, perMatch: sts.map(inSet), full, setF }))}
      <div class="seg rsd" role="group" aria-label="De quem são os números">${[["us", single ? single.teams.us.name : "Nosso time"], ["them", single ? single.teams.them.name : "Adversários"]].map(([k, l]) => `<button class="${sd === k ? "on" : ""}" data-a="repSide" data-k="${k}">${esc(l)}</button>`).join("")}</div>
      ${!hasDet ? `<div class="card"><h3>O que dá para ver do adversário</h3><p class="small mute">Esta partida foi marcada no modo Focado, só com os nossos atletas. Por isso, aqui aparecem a virada de bola, de onde vieram os pontos e onde o nosso saque rendeu mais. Para ter atletas, rotações, levantador e direção do ataque deles, escolha o modo Completo ao criar o jogo e cadastre o time adversário.</p></div>`
        : !ours && full.length < ms.length ? `<p class="small mute">Atletas, rotações e mapas vêm só das partidas no modo Completo (${full.length} de ${ms.length}).</p>` : ""}
      <section class="kpis">
        ${kpi(E.pct(ph.k1w, ph.k1) + "%", "Side-out (K1)", `${ph.k1w}/${ph.k1} recebendo`)}
        ${kpi(E.pct(ph.k2w, ph.k2) + "%", "Break point (K2)", `${ph.k2w}/${ph.k2} sacando`)}
        ${hasDet ? `${kpi(E.net(tl.Ataque) + "%", "Eficiência de ataque", `${tl.Ataque.p} pts · ${tl.Ataque.e} erros · ${tl.Ataque.t} ataques`)}
        ${kpi(`${tl.Saque.p}/${tl.Saque.e}`, "Aces / erros de saque", `${tl.Saque.t} saques`)}
        ${kpi(E.passIndex(tl.Passe), "Índice de passe", `${tl.Passe.A} A · ${tl.Passe.B} B · ${tl.Passe.C} C · ${tl.Passe.e} erros`)}` : ""}
        ${kpi(`${won}–${lost}`, "Ralis ganhos–perdidos", hasDet ? `${errs} erros registrados` : "")}
      </section>
      ${single && ours ? momentum(single, setF) : ""}
      <div class="grid2">
        ${!hasDet ? "" : `<div class="card"><h3>${ours ? "Onde ganhamos e perdemos" : "Onde ganham e perdem"} (por rotação)</h3>
          <p class="small mute">Rotação = onde o levantador estava no começo do rali.${worst && best && worst[0] !== best[0] ? ` Melhor: <b class="us">P${best[0]}</b>. Mais difícil: <b class="them">P${worst[0]}</b>.` : ""}</p>
          <div class="rot">${rotRows.map(([n, o]) => `<div class="rr ${worst && worst[0] === n ? "bad" : ""}"><span class="num">P${n}</span>
            <span class="rbar"><i class="l" style="width:${(o.l / maxRot) * 100}%"></i><i class="w" style="width:${(o.w / maxRot) * 100}%"></i></span>
            <span class="small">${o.w}–${o.l}<br><span class="mute">SO ${E.pct(o.so[0], o.so[1])}% · BP ${E.pct(o.bp[0], o.bp[1])}%</span></span></div>`).join("")}</div></div>
        <div class="card"><h3>Side-out pela qualidade do passe</h3>${(() => { const graded = ["A", "B", "C", "Erro"].reduce((n, k) => n + so[k][1], 0), none = so["Sem nota"][1];
          return graded >= 3 ? `<p class="small mute">${ours ? "Quanto viramos" : "Quanto viraram"} a bola depois de cada tipo de passe.${none ? ` ${none} recepções sem nota de passe ficaram de fora.` : ""}</p>${bars(["A", "B", "C", "Erro"].filter((k) => so[k][1]).map((k) => [k === "Erro" ? "Erro de passe" : "Passe " + k, E.pct(so[k][0], so[k][1]), `${E.pct(so[k][0], so[k][1])}% (${so[k][0]}/${so[k][1]})`, k === "A" ? "g" : k === "Erro" ? "r" : ""]), 100)}`
            : `<p class="small mute">Poucas recepções com nota (A, B ou C) nesta seleção. Marque a nota do passe no lance (ex.: “Matheus passe A”) para ver esta análise.</p><p class="small">Side-out geral: <b>${E.pct(ph.k1w, ph.k1)}%</b> (${ph.k1w}/${ph.k1})</p>`; })()}
        </div>`}
        <div class="card"><h3>Origem dos ${ours ? "nossos pontos" : "pontos deles"}</h3><p class="small mute">Registre o motivo com Ponto, Ace ou Bloqueio no painel para aparecer aqui.</p>${bars(Object.entries(orU).map(([k, v]) => [!ours && k === "Erro do adversário" ? "Erros nossos" : k === "Outros" ? "Sem motivo registrado" : k, v, v, "g"]), Math.max(1, ...Object.values(orU)))}</div>
        <div class="card"><h3>Origem dos ${ours ? "pontos deles" : "nossos pontos"}</h3>${bars(Object.entries(orT).map(([k, v]) => [k === "Erro do adversário" ? (ours ? "Erros nossos" : "Erros deles") : k === "Outros" ? "Sem motivo registrado" : k, v, v, "r"]), Math.max(1, ...Object.values(orT)))}</div>
      </div>
      ${(() => {
        const zo = E.zones(detR, sd), er = E.errorTypes(rallies, sd), erT = E.errorTypes(rallies, op);
        const cell = (p, kind) => {
          if (kind === "atk") { const a = zo[p].atk; const ef = a.t ? Math.round(((a.p - a.e) / a.t) * 100) : null;
            return `<div class="zc ${ef == null ? "nz" : ef >= 30 ? "z3" : ef >= 10 ? "z2" : ef >= 0 ? "z1" : "z0"}"><span class="zp">P${p}</span>${a.t ? `<b>${ef}%</b><small>${a.p} pts · ${a.e} err · ${a.t} atq</small>` : `<small>sem ataques</small>`}</div>`; }
          const a = zo[p].pas; const ix = a.t ? E.passIndex({ A: a.A, B: a.B, C: a.C, e: a.e }) : null;
          return `<div class="zc ${ix == null ? "nz" : ix >= 70 ? "z3" : ix >= 55 ? "z2" : ix >= 40 ? "z1" : "z0"}"><span class="zp">P${p}</span>${a.t ? `<b>${ix}</b><small>${a.A} A · ${a.B} B · ${a.C} C · ${a.e} err</small>` : `<small>sem passes</small>`}</div>`; };
        const court = (kind) => `<div class="zcourt"><div class="znet">rede</div>${[4, 3, 2, 5, 6, 1].map((p) => cell(p, kind)).join("")}</div>`;
        const anyAtk = Object.values(zo).some((x) => x.atk.t), anyPas = Object.values(zo).some((x) => x.pas.t);
        const errBars = (o, cls) => bars(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v, v, cls]), Math.max(1, ...Object.values(o)));
        return `<div class="grid2">
          ${hasDet ? ANL.dirCard(detR, sd, det.map((m) => m.teams[sd])) : ""}${hasDet ? ANL.distCard(detR, sd) : ""}
          ${!ours ? serveTargetCard(rallies) : ""}
          ${!hasDet ? "" : `<div class="card"><h3>Ataque por posição de quadra</h3><p class="small mute">Posição do atacante no rodízio: P4, P3 e P2 na rede, P5, P6 e P1 no fundo. Por onde ele atacou de fato está na distribuição do levantador. Número = eficiência (pontos − erros) ÷ ataques.</p>${anyAtk ? court("atk") : `<p class="small mute">Sem ataques com atleta registrado.</p>`}</div>
          <div class="card"><h3>Recepção por posição de quadra</h3><p class="small mute">Índice de passe (0–100) de quem recebeu em cada posição.</p>${anyPas ? court("pas") : `<p class="small mute">Sem recepções com atleta registrado.</p>`}</div>`}
          <div class="card"><h3>${ours ? "Nossos erros" : "Erros deles"} que deram ponto</h3><p class="small mute">Não forçados: <b class="them">${er.nfT}</b> · ${ours ? "Forçados pelo adversário" : "Forçados por nós"}: <b>${er.fT}</b></p>
            ${er.nfT + er.fT ? `${er.nfT ? `<p class="small" style="margin:8px 0 2px">Não forçados (dava para evitar)</p>${errBars(er.nf, "r")}` : ""}${er.fT ? `<p class="small" style="margin:8px 0 2px">Forçados (mérito ${ours ? "do adversário" : "nosso"})</p>${errBars(er.f, "")}` : ""}` : `<p class="small mute">Nenhum erro ${ours ? "nosso" : "deles"} registrado como fim de rali.</p>`}</div>
          <div class="card"><h3>${ours ? "Erros deles que nos deram" : "Erros nossos que deram"} ponto</h3><p class="small mute">Não forçados: <b class="us">${erT.nfT}</b> · Forçados ${ours ? "por nós" : "por eles"}: <b>${erT.fT}</b></p>
            ${erT.nfT + erT.fT ? `${erT.nfT ? errBars(erT.nf, "g") : ""}${erT.fT ? `<p class="small" style="margin:8px 0 2px">Forçados ${ours ? "por nós" : "por eles"}</p>${errBars(erT.f, "g")}` : ""}` : `<p class="small mute">Nenhum erro ${ours ? "deles" : "nosso"} registrado como fim de rali.</p>`}</div>
        </div>
        <style>.zcourt{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:var(--court);border:3px solid var(--line);border-radius:6px;padding:4px;position:relative;margin-top:8px}
          .znet{grid-column:1/-1;text-align:center;font-size:11px;font-weight:700;color:#fff;background:#14213F;border-radius:4px;padding:2px}
          .zc{display:grid;gap:1px;justify-items:center;text-align:center;padding:8px 4px;border-radius:6px;min-height:68px;align-content:center;color:#fff}
          .zc .zp{font-size:11px;font-weight:700;opacity:.85}.zc b{font-size:20px;font-family:var(--num);line-height:1.1}.zc small{font-size:10.5px;opacity:.95}
          .zc.z3{background:#0E8A55}.zc.z2{background:#4F9A3A}.zc.z1{background:#B07A12}.zc.z0{background:#B3261E}.zc.nz{background:rgba(10,23,51,.55)}</style>`;
      })()}
      ${hl.length ? `<section class="card"><h3>Destaques</h3><div class="hls">${hl.map(([t, p, s]) => `<div class="hl"><span class="small mute">${t}</span><b>${esc(plabel(p))}</b><span class="small">${esc(s)}</span></div>`).join("")}</div></section>` : ""}
      ${!hasDet ? "" : `<section class="card"><h3>Atletas</h3><p class="small mute">Números absolutos primeiro, depois o percentual. Pontos, erros e saldo contam só ataque, saque e bloqueio. Toque no atleta para ver tudo.</p>
        <div class="scroll"><table class="pt"><thead><tr><th>Atleta</th><th>Pts</th><th>Erros</th><th>Saldo</th><th>Ataque</th><th>Saque</th><th>Passe</th><th>Bloq.</th><th>Def.</th></tr></thead><tbody>
        ${lines.map((L) => `<tr data-a="pDetail" data-id="${L.id}"><td><b>${esc(plabel(L))}</b></td><td class="num">${L.p}</td><td class="num">${L.e}</td><td class="num ${L.p - L.e >= 0 ? "us" : "them"}">${L.p - L.e >= 0 ? "+" : ""}${L.p - L.e}</td>
          <td class="num">${fr(L.sk.Ataque)}${L.sk.Ataque.t ? `<br><span class="mute">${E.net(L.sk.Ataque)}%</span>` : ""}</td>
          <td class="num">${L.sk.Saque.t ? `${L.sk.Saque.p}/${L.sk.Saque.e}/${L.sk.Saque.t}` : "–"}</td>
          <td class="num">${L.sk.Passe.t ? `${L.sk.Passe.A}/${L.sk.Passe.B}/${L.sk.Passe.C}/${L.sk.Passe.e} <span class="mute">${E.passIndex(L.sk.Passe)}</span>` : "–"}</td>
          <td class="num">${L.sk.Bloqueio.p || "–"}</td><td class="num">${L.sk.Defesa.j || "–"}</td></tr>`).join("") || `<tr><td colspan="9" class="mute">Sem ações individuais registradas.</td></tr>`}
        </tbody></table></div>
        <p class="small mute">Saque: aces/erros/total · Passe: A/B/C/erros e índice (100 = todos A).</p></section>`}
      ${ours && lines.length ? `<section class="card"><h3>Evolução</h3>
        <div class="row"><select data-c="evoP" style="max-width:260px">${lines.map((L) => `<option value="${L.id}" ${L.id === evoP ? "selected" : ""}>${esc(plabel(L))}</option>`).join("")}</select>
        <div class="seg">${Object.entries(metric).map(([k, [l]]) => `<button class="${evoM === k ? "on" : ""}" data-a="evoM" data-k="${k}">${l.split(" (")[0].split(":")[0]}</button>`).join("")}</div></div>
        <p class="small mute">${metric[evoM][0]} em cada partida${ms.length > 1 ? " selecionada" : " do histórico"}.</p>
        ${lineChart(evoPts, metric[evoM][0])}</section>` : ""}
      <style>
        ${ANL.CSS}.rsd{margin:0 0 12px}
        .rhead{padding-bottom:12px}.bigres{font-size:clamp(28px,5vw,44px);font-weight:800;margin:4px 0 12px}
        .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:10px;margin:8px 0 14px}
        .kpi{background:var(--arena2);border:1px solid var(--edge);border-radius:14px;padding:12px;display:grid;gap:2px}
        .kpi b{font-size:34px;font-weight:800;color:var(--ball);line-height:1}.kpi span{font-weight:700;font-size:14px}.kpi small{color:var(--mute);font-size:12px}
        .rep .card{margin-bottom:14px}.mom{width:100%;height:180px;display:block}
        .bar{display:grid;grid-template-columns:minmax(0,9em) minmax(0,1fr) auto;gap:10px;align-items:center;margin:6px 0;font-size:14px}
        .bt{height:12px;background:var(--arena);border-radius:6px;overflow:hidden}.bt i{display:block;height:100%;background:var(--zone);border-radius:6px}.bt i.g{background:var(--us)}.bt i.r{background:var(--them)}
        .rot{display:grid;gap:6px}.rr{display:grid;grid-template-columns:40px minmax(0,1fr) 120px;gap:10px;align-items:center;padding:4px 6px;border-radius:10px}.rr.bad{background:rgba(240,68,59,.12)}
        .rr .num{font-weight:800;font-size:18px}.rbar{display:flex;justify-content:center;height:16px;position:relative;padding:0;gap:0}.rbar::after{content:"";position:absolute;left:50%;top:-3px;bottom:-3px;border-left:1px solid rgba(255,255,255,.3)}
        .rbar i{height:16px}.rbar .l{background:var(--them);margin-left:auto;border-radius:6px 0 0 6px}.rbar .w{background:var(--us);margin-right:auto;border-radius:0 6px 6px 0}
        .rbar{justify-content:stretch}.rbar .l{margin-left:auto}.rbar{display:grid;grid-template-columns:1fr 1fr}.rbar .l{justify-self:end}.rbar .w{justify-self:start}
        .hls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px}.hl{display:grid;gap:2px;padding:10px;border-radius:12px;background:var(--arena)}.hl b{font-size:18px}
        .pt{width:100%;border-collapse:collapse;font-size:14px}.pt th{text-align:left;color:var(--mute);font-weight:600;padding:6px;border-bottom:1px solid var(--edge);white-space:nowrap}
        .pt td{padding:8px 6px;border-bottom:1px solid var(--edge);white-space:nowrap}.pt tr[data-a]{cursor:pointer}.pt tr[data-a]:hover{background:var(--arena)}
        @media print{body{background:#fff;color:#000}.top .btn,.back,.seg{display:none}.card,.kpi{border-color:#ccc;background:#fff}.mute{color:#555}}
      </style>
    </main>`;
  },
};
/** Resultado do nosso saque por zona de queda: serve nos dois modos de marcação. */
function serveTargetCard(rallies) {
  const it = DIR.list(rallies, "us", "Saque").filter((x) => x.zn);
  const z = Object.entries(DIR.byZone(it)).sort((a, b) => b[1].w / b[1].t - a[1].w / a[1].t);
  return `<div class="card"><h3>Onde sacar neles</h3>${it.length ? `<p class="small mute">Ralis que ganhamos sacando em cada zona da quadra deles. Poucas bolas numa zona ainda não dizem muito.</p>${bars(z.map(([n, a]) => [`${n} · ${DIR.ZN[n]}`, E.pct(a.w, a.t), `${E.pct(a.w, a.t)}% (${a.w}/${a.t})`]), 100)}`
    : `<p class="small mute">Marque onde o nosso saque caiu durante o jogo para ver em que zona eles têm mais dificuldade.</p>`}</div>`;
}
ACT.repSet = (d) => { A.ui.repSet = d.k === "" ? null : +d.k; rerender(); };
ACT.evoP = (d, el) => { A.ui.evoP = el.value; rerender(); };
ACT.evoM = (d) => { A.ui.evoM = d.k; rerender(); };
ACT.repCsv = () => { const ms = A.ui.reportIds.map(getMatch).filter(Boolean); saveFile(`volei-${ms.length > 1 ? "periodo" : slug(ms[0].title)}.csv`, csvFor(ms), "text/csv"); };
ACT.repPrint = () => { try { window.print(); } catch {} };
ACT.pDetail = (d) => {
  const ms = A.ui.reportIds.map(getMatch).filter(Boolean);
  const sd = A.ui.repSide === "them" ? "them" : "us";
  const L = mergeLines(ms.map((m) => E.playerLines(m, sd, ms.length === 1 ? A.ui.repSet ?? null : null))).find((x) => x.id === d.id);
  if (!L) return;
  sheet(`<h3>${esc(plabel(L))}</h3><p class="mute">${L.p} pontos · ${L.e} erros · ${L.t} ações</p>
    <div class="stack" style="margin-top:10px">${E.SKILLS.filter((s) => L.sk[s].t).map((s) => { const x = L.sk[s]; return `<div class="card" style="padding:12px"><b>${s}</b> <span class="mute">· ${x.t} ações</span>
      <p class="small" style="margin:6px 0 0">${E.GRADED[s] ? `A ${x.A} · B ${x.B} · C ${x.C} · erros ${x.e} · índice ${E.passIndex(x)}` : `${s === "Saque" ? "Aces" : "Pontos"} ${x.p}/${x.t} (${E.pct(x.p, x.t)}%) · em jogo ${x.j} · erros ${x.e} (${E.pct(x.e, x.t)}%) · eficiência ${E.net(x)}%`}</p>
      ${Object.keys(x.sub).length ? `<p class="small mute" style="margin:4px 0 0">${Object.entries(x.sub).map(([k, v]) => `${DET_TXT[k] || k}: ${v}`).join(" · ")}</p>` : ""}</div>`; }).join("") || `<p class="mute">Sem registros.</p>`}</div>`);
};
