/* ===================== ANÁLISE ESCRITA E GRÁFICOS TÁTICOS =====================
   Texto montado no próprio aparelho, só com os números registrados na partida.
   Cada frase exige uma quantidade mínima de lances; sem isso, ela não aparece.
   ============================================================================= */
const SPOT_N = { entrada: "Entrada", meio: "Meio", saida: "Saída", fundo: "Fundo", segunda: "De segunda" };
const SPOT_C = { entrada: "#3987e5", meio: "#d95926", saida: "#199e70", fundo: "#c98500", segunda: "#d55181" };
const SPOT_DE = { entrada: "da entrada", meio: "do meio", saida: "da saída", fundo: "do fundo", segunda: "de segunda" };
const znTxt = (z) => `zona ${z} (${DIR.ZN[z]})`;

const ANL = (() => {
  const nPl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  /** Maior sequência de pontos seguidos de um lado. */
  function run(sts, side) {
    let best = null;
    for (const rs of sts) {
      let cur = null;
      for (const r of rs) {
        if (r.win !== side || (cur && cur.set !== r.set)) cur = null;
        if (r.win !== side) continue;
        cur ||= { n: 0, set: r.set, from: r.before, rot: r.sp };
        cur.n++; cur.to = r.after;
        if (!best || cur.n > best.n) best = { ...cur };
      }
    }
    return best;
  }
  const topKey = (o, f) => Object.entries(o).sort((a, b) => f(b[1]) - f(a[1]))[0];
  function rotExtremes(rot) {
    /* mesma ordem de desempate do gráfico por rotação */
    const d = (x) => x[1].w - x[1].l, xs = [1, 6, 5, 4, 3, 2].map((n) => [n, rot[n]]).filter(([, o]) => o.w + o.l >= 5);
    return { worst: xs.slice().sort((a, b) => d(a) - d(b))[0], best: xs.slice().sort((a, b) => d(b) - d(a))[0] };
  }
  /** Onde o nosso saque rendeu mais: ralis ganhos por zona de queda. */
  function serveTargets(rallies, side) {
    const it = DIR.list(rallies, side, "Saque").filter((x) => x.zn);
    const z = Object.entries(DIR.byZone(it)).filter(([, a]) => a.t >= 4).sort((a, b) => b[1].w / b[1].t - a[1].w / a[1].t);
    return z.length >= 2 ? { best: z[0], worst: z[z.length - 1] } : null;
  }

  function build({ ms, sts, rallies, perMatch, full, setF }) {
    const good = [], bad = [], opp = [], train = [];
    const G1 = (w, t) => good.push([w, t]);
    const B1 = (w, t, tr) => { bad.push([w, t]); if (tr) train.push([w, tr]); };
    const O1 = (w, t) => opp.push([w, t]);
    const single = ms.length === 1;
    const nR = rallies.length, won = rallies.filter((r) => r.win === "us").length;
    const lines = mergeLines(ms.map((m) => E.playerLines(m, "us", setF))), tl = E.teamLine(lines);
    const ph = E.phases(rallies, "us"), so = E.pct(ph.k1w, ph.k1), soT = E.pct(ph.k2 - ph.k2w, ph.k2);

    /* ---- resumo ---- */
    const sum = [];
    if (single) {
      const st = sts[0], us = ms[0].teams.us.name, them = ms[0].teams.them.name;
      if (setF != null) { const s = st.sets[setF]; sum.push(`No set ${setF + 1}, ${esc(us)} ${s.us} × ${s.them} ${esc(them)}.`); }
      else {
        const { us: a, them: b } = st.won, pl = st.sets.filter((s) => s.us + s.them).map((s) => `${s.us}–${s.them}`).join(", ");
        const over = st.finished || ms[0].finishedAt;
        sum.push(!over ? `Até aqui, ${esc(us)} ${a} × ${b} ${esc(them)} em sets (${pl}).` : a === b ? `${esc(us)} e ${esc(them)} terminaram empatados em ${a} a ${b} (${pl}).` : a > b ? `${esc(us)} venceu ${esc(them)} por ${a} a ${b} (${pl}).` : `${esc(us)} perdeu para ${esc(them)} por ${b} a ${a} (${pl}).`);
      }
    } else { const w = sts.filter((s) => s.won.us > s.won.them).length, l = sts.filter((s) => s.won.us < s.won.them).length; sum.push(`Em ${ms.length} partidas, foram ${nPl(w, "vitória", "vitórias")} e ${nPl(l, "derrota", "derrotas")}.`); }
    sum.push(`Ganhamos ${won} dos ${nR} ralis (${E.pct(won, nR)}%).`);
    if (ph.k1 >= 8 && ph.k2 >= 8) {
      const d = so - soT;
      sum.push(Math.abs(d) < 5 ? `Os dois times viraram a bola quase igual na recepção: nós ${so}%, eles ${soT}%.` : d > 0 ? `A diferença esteve na virada de bola: recebendo, fizemos o ponto em ${so}% das vezes, contra ${soT}% deles.` : `Eles viraram a bola melhor: ${soT}% recebendo, contra ${so}% nossos.`);
      if (d >= 8) G1(d, `Virada de bola: ${ph.k1w} pontos em ${ph.k1} recepções (${so}%), ${d} pontos percentuais acima deles.`);
      if (d <= -8) B1(-d, `Virada de bola: só ${ph.k1w} pontos em ${ph.k1} recepções (${so}%), contra ${soT}% deles.`, "Virada de bola: séries de recepção, levantamento e ataque valendo ponto, até virar três seguidas em cada rotação.");
    }

    /* ---- nosso jogo ---- */
    const at = tl.Ataque, sv = tl.Saque, ps = tl.Passe, nP = ps.A + ps.B + ps.C + ps.e;
    if (at.t >= 10) {
      const ef = E.net(at), t = `${at.p} pontos e ${nPl(at.e, "erro", "erros")} em ${at.t} ataques (eficiência ${ef}%)`;
      if (ef >= 25) G1(ef - 10, `Ataque: ${t}.`); else if (ef < 10) B1(25 - ef, `Ataque: ${t}.`, "Ataque: treinar opções além da força, como largada, bola no fundo e explorar o bloqueio, para errar menos.");
    }
    if (sv.t >= 10) {
      if (sv.e - sv.p >= 3 && sv.e / sv.t >= 0.15) B1(10 + sv.e - sv.p, `Saque: ${nPl(sv.e, "erro", "erros")} para ${nPl(sv.p, "ace", "aces")} em ${sv.t} saques.`, "Saque: série com alvo marcado na quadra, contando só o que entra na zona escolhida.");
      else if (sv.p >= 3 && sv.p >= sv.e) G1(10 + sv.p - sv.e, `Saque: ${nPl(sv.p, "ace", "aces")} e ${nPl(sv.e, "erro", "erros")} em ${sv.t} saques.`);
    }
    if (nP >= 8) {
      const ix = E.passIndex(ps), t = `Passe: índice ${ix} de 100, com ${ps.A} passes A e ${nPl(ps.e, "erro", "erros")} em ${nP}.`;
      if (ix >= 70) G1(ix - 55, t); else if (ix < 50) B1(65 - ix, t, "Recepção: saque forte e flutuante em cima dos passadores, com nota A, B ou C em cada bola.");
    }
    const bp = E.sideoutByPass(rallies, "us"), cT = bp.C[1] + bp.Erro[1], cW = bp.C[0] + bp.Erro[0];
    if (bp.A[1] >= 5 && cT >= 5) {
      const a = E.pct(...bp.A), c = E.pct(cW, cT);
      if (a - c >= 25) B1((a - c) / 3, `Dependemos do passe bom: ganhamos ${a}% dos ralis com passe A e ${c}% com passe C ou errado.`, "Bola alta: atacar com passe quebrado, contra bloqueio montado, para pontuar quando a recepção não sai.");
    }
    const { worst, best } = rotExtremes(E.byRotation(rallies, "us"));
    if (best && best[1].w - best[1].l >= 3) G1(best[1].w - best[1].l + 4, `Melhor rotação: levantador em P${best[0]}, ${best[1].w} pontos ganhos e ${best[1].l} perdidos.`);
    if (worst && worst[1].l - worst[1].w >= 3) B1(worst[1].l - worst[1].w + 6, `Rotação mais difícil: levantador em P${worst[0]}, ${worst[1].w} pontos ganhos e ${worst[1].l} perdidos.`, `Rotação com o levantador em P${worst[0]}: repetir a saída de rede e o ataque dessa formação até virar com facilidade.`);
    const er = E.errorTypes(rallies, "us"), lost = nR - won;
    if (er.nfT >= 5 && er.nfT / lost >= 0.35) { const k = topKey(er.nf, (v) => v); B1(8 + er.nfT / 2, `Demos ${er.nfT} dos ${lost} pontos deles em erros não forçados (${E.pct(er.nfT, lost)}%). O mais comum foi ${k[0].toLowerCase()}, com ${k[1]}.`, "Erros não forçados: jogo reduzido em que cada erro de saque, rede ou bola fora vale dois pontos para o outro lado."); }
    const rT = run(perMatch, "them"), rU = run(perMatch, "us");
    const runTxt = (r, me) => `${r.n} pontos seguidos no set ${r.set + 1}, de ${r.from.us}–${r.from.them} para ${r.to.us}–${r.to.them}`;
    if (rU?.n >= 5) G1(rU.n + 2, `Melhor sequência: ${runTxt(rU)}.`);
    if (rT?.n >= 5) B1(rT.n + 3, `Pior sequência: levamos ${runTxt(rT)}.`, "Quebra de sequência: combinar antes a jogada de segurança e a hora do pedido de tempo.");

    /* ---- atletas ---- */
    const top = lines[0];
    if (top?.p >= 3) G1(9, `${esc(plabel(top))} foi quem mais pontuou, com ${top.p} pontos${top.sk.Ataque.t >= 5 ? ` e ${E.net(top.sk.Ataque)}% de eficiência no ataque` : ""}.`);
    const pw = lines.filter((l) => l.sk.Passe.t >= 5).sort((a, b) => E.passIndex(a.sk.Passe) - E.passIndex(b.sk.Passe))[0];
    if (pw && E.passIndex(pw.sk.Passe) < 45) B1(7, `${esc(plabel(pw))} sofreu na recepção: índice ${E.passIndex(pw.sk.Passe)} em ${pw.sk.Passe.t} passes.`);

    /* ---- levantamento e direção ---- */
    const ds = E.setDist(rallies, "us", DIR.spotOf);
    if (ds.all.t >= 12) {
      const ks = Object.keys(SPOT_N).filter((k) => ds.all[k]).sort((a, b) => ds.all[b] - ds.all[a]), k = ks[0], p = E.pct(ds.all[k], ds.all.t);
      if (p >= 50) B1(p / 5, `Levantamento previsível: ${p}% dos ataques saíram ${SPOT_DE[k]} (${ds.all[k]} de ${ds.all.t}).`, "Distribuição: com passe A, obrigar o levantador a usar pelo menos três atacantes diferentes por série.");
      else G1(6, `Levantamento bem dividido: nenhuma posição passou de ${p}% dos ataques.`);
      const ef = Object.entries(ds.eff).filter(([, a]) => a.t >= 4).map(([s, a]) => [s, E.net(a), a]).sort((a, b) => b[1] - a[1])[0];
      if (ef && ef[0] !== k && ef[1] >= 25 && ds.all[ef[0]] / ds.all.t <= 0.25) G1(8, `Dá para usar mais o ataque ${SPOT_DE[ef[0]]}: ${ef[2].p} pontos em ${ef[2].t} bolas (eficiência ${ef[1]}%), mas recebeu só ${E.pct(ds.all[ef[0]], ds.all.t)}% dos levantamentos.`);
    }
    const dirTxt = (side) => {
      const it = DIR.list(rallies, side, "Ataque"), inn = it.filter((x) => x.zn); if (inn.length < 8) return null;
      const [z, a] = topKey(DIR.byZone(inn), (v) => v.t); const ln = it.map(DIR.lineOf).filter(Boolean), dg = ln.filter((x) => x === "diagonal").length;
      return { z, a, n: inn.length, p: E.pct(a.t, inn.length), diag: ln.length >= 6 ? E.pct(dg, ln.length) : null };
    };
    const du = dirTxt("us");
    if (du && du.p >= 35) B1(du.p / 5, `Ataque com alvo repetido: ${du.p}% das bolas caíram na ${znTxt(du.z)} deles${du.diag != null ? `, e ${du.diag}% dos ataques de ponta foram na diagonal` : ""}.`, "Direção do ataque: alternar diagonal e paralela com alvo no chão, sem avisar o defensor.");

    /* ---- adversário ---- */
    const tg = serveTargets(rallies, "us");
    if (tg && tg.best[1].w / tg.best[1].t - tg.worst[1].w / tg.worst[1].t >= 0.2) O1(20, `Onde sacar neles: na ${znTxt(tg.best[0])} ganhamos ${tg.best[1].w} de ${tg.best[1].t} ralis. Na ${znTxt(tg.worst[0])}, ${tg.worst[1].w ? "só " + tg.worst[1].w : "nenhum"} de ${tg.worst[1].t}.`);
    const et = E.errorTypes(rallies, "them"), etT = et.nfT + et.fT;
    if (et.nfT >= 4 && won) O1(8, `Eles nos deram ${et.nfT} pontos em erros não forçados (${E.pct(et.nfT, won)}% dos nossos).`);
    if (full.length) {
      const fr2 = full.flatMap((f) => f.rallies);
      const tls = mergeLines(full.map((f) => E.playerLines(f.m, "them", setF)));
      const t0 = tls[0];
      if (t0?.p >= 4) O1(16, `Quem mais pontuou: ${esc(plabel(t0))}, com ${t0.p} pontos${t0.sk.Ataque.t >= 5 ? ` e ${E.net(t0.sk.Ataque)}% de eficiência no ataque` : ""}. É quem o bloqueio precisa marcar primeiro.`);
      const w = tls.filter((l) => l.sk.Passe.t >= 4).sort((a, b) => E.passIndex(a.sk.Passe) - E.passIndex(b.sk.Passe));
      if (w.length >= 2 && E.passIndex(w[0].sk.Passe) < 60) O1(18, `Passe mais fraco: ${esc(plabel(w[0]))}, índice ${E.passIndex(w[0].sk.Passe)} em ${w[0].sk.Passe.t} recepções. Bom alvo para o saque.`);
      const rx = rotExtremes(E.byRotation(fr2, "them"));
      if (rx.worst && rx.worst[1].l - rx.worst[1].w >= 3) O1(12, `Pior rotação deles: levantador em P${rx.worst[0]}, ${rx.worst[1].w} pontos ganhos e ${rx.worst[1].l} perdidos.`);
      if (rx.best && rx.best[1].w - rx.best[1].l >= 3) O1(11, `Melhor rotação deles: levantador em P${rx.best[0]}, ${rx.best[1].w} ganhos e ${rx.best[1].l} perdidos.`);
      const dt = E.setDist(fr2, "them", DIR.spotOf);
      if (dt.all.t >= 10) { const [k, v] = topKey(Object.fromEntries(Object.keys(SPOT_N).map((x) => [x, dt.all[x]])), (x) => x); O1(14, `O levantador deles procura mais o ataque ${SPOT_DE[k]}: ${E.pct(v, dt.all.t)}% das bolas (${v} de ${dt.all.t}).`); }
      const d2 = dirTxt("them");
      if (d2 && d2.p >= 25) O1(13, `O ataque deles cai mais na nossa ${znTxt(d2.z)}: ${d2.p}% das bolas${d2.diag != null ? `. Na ponta, ${d2.diag}% vão na diagonal` : ""}.`);
    }
    const by = (l, n) => l.sort((a, b) => b[0] - a[0]).slice(0, n).map((x) => x[1]);
    const acts = rallies.reduce((n, r) => n + (r.evs.some((e) => e.t === "act" && !e.auto) ? 1 : 0), 0);
    const notes = [];
    if (nR && acts / nR < 0.4) notes.push(`Só ${acts} dos ${nR} ralis têm lance de atleta registrado, então a análise fala pouco dos fundamentos.`);
    return { ok: nR >= 10, nR, sum, good: by(good, 5), bad: by(bad, 5), opp: by(opp, 6), train: by(train, 4), notes };
  }
  const ul = (t, xs, cls) => (xs.length ? `<div class="anb ${cls}"><h4>${t}</h4><ul>${xs.map((x) => `<li>${x}</li>`).join("")}</ul></div>` : "");
  function html(a) {
    if (!a.ok) return `<section class="card anl"><h3>Análise do jogo</h3><p class="small mute">A análise escrita aparece a partir de 10 ralis. Até agora ${a.nR === 1 ? "foi 1" : `foram ${a.nR}`}.</p></section>`;
    return `<section class="card anl"><h3>Análise do jogo</h3><p class="ans">${a.sum.join(" ")}</p>
      <div class="ang">${ul("O que funcionou", a.good, "g")}${ul("O que atrapalhou", a.bad, "r")}${ul("Sobre o adversário", a.opp, "o")}${ul("O que treinar", a.train, "t")}</div>
      ${a.notes.map((n) => `<p class="small mute">${n}</p>`).join("")}
      <p class="small mute" style="margin-bottom:0">Texto montado com os lances que você registrou. Quanto mais lances marcados, mais completo.</p></section>`;
  }

  /* ------------------------------ gráficos táticos ------------------------------ */
  const KEYS = Object.keys(SPOT_N);
  const stack = (label, o) => `<div class="stk"><span class="stl">${label}<small class="mute">${nPl(o.t, "bola", "bolas")}</small></span><span class="stb">${KEYS.filter((k) => o[k]).map((k) => { const p = E.pct(o[k], o.t); return `<i style="flex:${o[k]};background:${SPOT_C[k]}" title="${SPOT_N[k]}: ${o[k]} de ${o.t} (${p}%)">${p >= 14 ? p + "%" : ""}</i>`; }).join("")}</span></div>`;
  function distCard(rallies, side) {
    const d = E.setDist(rallies, side, DIR.spotOf);
    if (d.all.t < 3) return `<div class="card"><h3>Distribuição do levantador</h3><p class="small mute">Registre os ataques com o atleta para ver para quem o levantador joga em cada rotação e com cada passe.</p></div>`;
    const used = KEYS.filter((k) => d.all[k]);
    return `<div class="card"><h3>Distribuição do levantador</h3><p class="small mute">Para onde foi a bola em cada ataque registrado.</p>
      <p class="stleg small">${used.map((k) => `<span><i style="background:${SPOT_C[k]}"></i>${SPOT_N[k]}</span>`).join("")}</p>
      ${stack("Total", d.all)}
      <h4>Pela bola que chegou</h4>${["Passe A", "Passe B", "Passe C", "Sem nota", "Contra-ataque"].filter((k) => d.ball[k]).map((k) => stack(k, d.ball[k])).join("")}
      <h4>Por rotação (posição do levantador)</h4>${[1, 6, 5, 4, 3, 2].filter((n) => d.rot[n]).map((n) => stack("P" + n, d.rot[n])).join("")}
      <h4>Resultado de cada opção</h4><div class="scroll"><table class="pt"><thead><tr><th>Opção</th><th>Bolas</th><th>Pontos</th><th>Erros</th><th>Eficiência</th></tr></thead><tbody>${used.map((k) => { const a = d.eff[k]; return `<tr><td>${SPOT_N[k]}</td><td class="num">${a.t}</td><td class="num">${a.p}</td><td class="num">${a.e}</td><td class="num">${E.net(a)}%</td></tr>`; }).join("")}</tbody></table></div></div>`;
  }
  function dirCard(rallies, side, teams) {
    const sk = A.ui.dirSk === "Saque" ? "Saque" : "Ataque";
    const all = DIR.list(rallies, side, sk);
    const nm = (pid) => { for (const t of teams) { const p = t.players.find((x) => x.id === pid); if (p) return plabel(p); } return "Atleta"; };
    const cnt = {}; for (const x of all) if (x.e.pid) cnt[x.e.pid] = (cnt[x.e.pid] || 0) + 1;
    const who = cnt[A.ui.dirWho] ? A.ui.dirWho : "";
    const it = who ? all.filter((x) => x.e.pid === who) : all;
    const zs = Object.entries(DIR.byZone(it)).sort((a, b) => b[1].t - a[1].t), ln = it.map(DIR.lineOf).filter(Boolean), dg = ln.filter((x) => x === "diagonal").length;
    return `<div class="card"><h3>Direção do ${sk.toLowerCase()}</h3>
      <div class="row" style="margin-top:8px"><div class="seg">${["Ataque", "Saque"].map((s) => `<button class="${s === sk ? "on" : ""}" data-a="dirSk" data-k="${s}">${s}</button>`).join("")}</div>
      ${Object.keys(cnt).length > 1 ? `<select data-c="dirWho" aria-label="Atleta" style="flex:1;min-width:150px"><option value="">Todos os atletas</option>${Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([id, n]) => `<option value="${id}" ${id === who ? "selected" : ""}>${esc(nm(id))} (${n})</option>`).join("")}</select>` : ""}</div>
      ${it.length ? `<p class="small mute">Quem bate está embaixo. Zona mais escura recebeu mais bolas. ${nPl(it.length, "bola marcada", "bolas marcadas")}.</p>
        ${DIR.map(it, `Direção do ${sk.toLowerCase()}, ${it.length} bolas`, (e) => nm(e.pid))}${DIR.legend}
        ${sk === "Ataque" && ln.length ? `<p class="small">Ataques de ponta: <b>${E.pct(dg, ln.length)}%</b> na diagonal e <b>${100 - E.pct(dg, ln.length)}%</b> na paralela.</p>` : ""}
        <div class="scroll"><table class="pt dt"><thead><tr><th>Onde caiu</th><th>Bolas</th><th>${sk === "Saque" ? "Aces" : "Pontos"}</th><th>Erros</th><th>Rali ganho</th></tr></thead><tbody>${zs.map(([z, a]) => `<tr><td>${+z ? `${z} · ${DIR.ZN[z]}` : "Fora da quadra"}</td><td class="num">${a.t}</td><td class="num">${a.p}</td><td class="num">${a.e}</td><td class="num">${E.pct(a.w, a.t)}%</td></tr>`).join("")}</tbody></table></div>`
      : `<p class="small mute">Nenhum ${sk.toLowerCase()} com direção marcada. Durante o jogo, depois de registrar um saque ou ataque, toque na quadra onde a bola caiu. Também dá para marcar depois, em Lances.</p>`}</div>`;
  }
  const CSS = `.anl h4,.rep .card h4{margin:14px 0 6px;font-size:15px;font-family:var(--num)}.ans{font-size:16px;margin:8px 0 4px}
    .ang{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:4px 18px}.anb ul{margin:0;padding:0;list-style:none;display:grid;gap:8px}.anb li{padding-left:12px;border-left:3px solid var(--mute);font-size:15px}
    .anb.g li{border-color:var(--us)}.anb.r li{border-color:var(--them)}.anb.o li{border-color:var(--zone)}.anb.t li{border-color:var(--ball)}
    .dt td:first-child,.dt th{white-space:normal}.stk{display:grid;grid-template-columns:92px minmax(0,1fr);gap:10px;align-items:center;margin:6px 0;font-size:14px}.stl{display:grid;line-height:1.2}.stl small{font-size:11px}
    .stb{display:flex;gap:2px;height:24px}.stb i{font-style:normal;font-size:12px;font-weight:700;color:#fff;display:grid;place-items:center;border-radius:3px;min-width:3px;overflow:hidden;text-shadow:0 0 3px rgba(0,0,0,.7)}
    .stleg{display:flex;flex-wrap:wrap;gap:4px 14px}.stleg span{display:inline-flex;align-items:center;gap:5px}.stleg i{width:11px;height:11px;border-radius:3px}
    .rep,.rep *{print-color-adjust:exact;-webkit-print-color-adjust:exact}@media print{.card{break-inside:avoid}.anl{break-inside:auto}.stb i{color:#fff}}${DIR.CSS}`;
  return { build, html, distCard, dirCard, CSS };
})();
ACT.dirSk = (d) => { A.ui.dirSk = d.k; rerender(); };
ACT.dirWho = (d, el) => { A.ui.dirWho = el.value; rerender(); };
ACT.repSide = (d) => { A.ui.repSide = d.k; A.ui.dirWho = ""; rerender(); };
