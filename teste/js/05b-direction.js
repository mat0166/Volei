/* ===================== DIREÇÃO DO SAQUE E DO ATAQUE =====================
   Cada saque ou ataque pode guardar, sem ser obrigatório:
     o: [x, y]  de onde saiu, na quadra de quem bateu
     z: [x, y]  onde caiu, na quadra de quem recebeu
   Sempre pelo olhar de quem bate, de frente para a rede: x de 0 (esquerda)
   a 9 (direita) e y = distância da rede. Fora da quadra = bola fora.
   ======================================================================= */
const DIR = (() => {
  const SK = { Ataque: 1, Saque: 1 };
  /* zonas de quem recebe: 1 6 5 no fundo, 9 8 7 no meio, 2 3 4 na rede */
  const GRID = [[2, 3, 4], [9, 8, 7], [1, 6, 5]];
  const ZN = { 1: "fundo direito", 6: "fundo do meio", 5: "fundo esquerdo", 9: "meio direito", 8: "centro da quadra", 7: "meio esquerdo", 2: "rede direita", 3: "rede do meio", 4: "rede esquerda" };
  const isOut = ([x, y]) => x < 0 || x > 9 || y > 9;
  const third = (v) => Math.max(0, Math.min(2, Math.floor(v / 3)));
  const zoneOf = (z) => (isOut(z) ? 0 : GRID[third(z[1])][third(z[0])]);
  const canHave = (e) => e?.t === "act" && !!SK[e.sk] && (e.r !== "e" || (e.sk === "Ataque" ? e.d === "fora" || !e.d : true));
  /* de onde a bola costuma sair, pela função e posição do atleta no rali */
  const SPOT_XY = { entrada: [0.8, 1.2], meio: [4.5, 1], saida: [8.2, 1.2], fundo: [4.6, 4.2], segunda: [6.1, 0.8] };
  function spotOf(r, e) {
    if (e.d === "segunda") return "segunda";
    if (e.om && e.o) return e.o[1] >= 3 ? "fundo" : ["entrada", "meio", "saida"][third(e.o[0])];
    const i = (r?.court?.[e.side] || []).indexOf(e.pid);
    if (i < 0) return null;
    const role = E.rolesAt(r.sp[e.side], 0)[i];
    if (role === "S") return "segunda";
    if (E.isBack(i + 1) || e.d === "pipe") return "fundo";
    return role === "M1" || role === "M2" ? "meio" : role === "OP" ? "saida" : "entrada";
  }
  function originOf(r, e) {
    if (e.o) return e.o;
    if (e.sk === "Saque") return [7.6, 9.6];
    return SPOT_XY[spotOf(r, e)] || [4.5, 1.5];
  }

  /* desenho: quem bate fica embaixo, com a própria quadra encurtada para caber no celular */
  const K = 0.42, L = -1, W = 11, T = -10.4, H = 10.4 + 10 * K + 0.3;
  const sy = (y) => y * K;
  const field = (cells = "") => `<rect x="${L}" y="${T}" width="${W}" height="${H}" fill="#0A1733"/>
    <rect x="0" y="-9" width="9" height="9" fill="var(--court)"/><rect x="0" y="0" width="9" height="${sy(9)}" fill="var(--court2)"/>
    ${cells}<g stroke="#F4F7FC" stroke-width=".07" fill="none"><rect x="0" y="-9" width="9" height="9"/><rect x="0" y="0" width="9" height="${sy(9)}"/><path d="M0 -3H9M0 ${sy(3)}H9"/></g>
    <g stroke="#F4F7FC" stroke-opacity=".35" stroke-width=".04" stroke-dasharray=".2 .2"><path d="M3 -9V0M6 -9V0M0 -6H9"/></g>
    <rect x="-.5" y="-.14" width="10" height=".28" fill="#14213F"/><path d="M-.5 0H9.5" stroke="#F4F7FC" stroke-width=".06"/>`;
  const svg = (inner, label, attrs = "") => `<svg class="dirc" viewBox="${L} ${T} ${W} ${H}" role="img" aria-label="${esc(label)}" ${attrs}>${inner}</svg>`;
  const P = ([x, y], far) => [Math.max(L + 0.25, Math.min(L + W - 0.25, x)), far ? -Math.min(10.1, y) : sy(Math.min(10, y))];

  /** Quadra para tocar: em cima marca onde caiu, embaixo corrige de onde saiu. */
  function picker(o, z, act) {
    const [ox, oy] = P(o, false);
    const nums = GRID.map((row, j) => row.map((n, i) => `<text x="${i * 3 + 1.5}" y="${-(j * 3 + 1.5)}" class="dz">${n}</text>`).join("")).join("");
    const end = z ? P(z, true) : null;
    return svg(`${field()}${nums}${end ? `<path d="M${ox} ${oy}L${end[0]} ${end[1]}" stroke="#fff" stroke-width=".14"/><circle cx="${end[0]}" cy="${end[1]}" r=".42" fill="var(--ball)" stroke="#14213F" stroke-width=".1"/>` : ""}
      <circle cx="${ox}" cy="${oy}" r=".42" fill="#fff" stroke="#14213F" stroke-width=".1"/>`, "Quadra: toque onde a bola caiu", `data-a="${act}"`);
  }
  /** Toque na quadra achatada do jogo ao vivo: só onde caiu, com a rede embaixo e a borda valendo bola fora. */
  function fromPad(el, ev) {
    const b = el.getBoundingClientRect(), r1 = (v) => Math.round(v * 10) / 10;
    return [r1(-1 + ((ev.clientX - b.left) / b.width) * 11), r1(Math.max(0, 10.4 - ((ev.clientY - b.top) / b.height) * 10.4))];
  }
  /** Converte o toque na tela em quadra. */
  function fromTap(el, ev) {
    const b = el.getBoundingClientRect();
    const x = L + ((ev.clientX - b.left) / b.width) * W, y = T + ((ev.clientY - b.top) / b.height) * H;
    const r1 = (v) => Math.round(v * 10) / 10;
    return y < 0 ? { z: [r1(x), r1(-y)] } : { o: [r1(x), r1(Math.min(10, y / K))] };
  }

  /** Saques ou ataques com direção marcada: [{ e, r, o, z, zn }] */
  function list(rallies, side, sk, pid) {
    const out = [];
    for (const r of rallies) for (const e of r.evs) if (e.t === "act" && e.side === side && e.sk === sk && e.z && (!pid || e.pid === pid)) out.push({ e, r, o: originOf(r, e), z: e.z, zn: zoneOf(e.z) });
    return out;
  }
  /** Por zona: total, pontos, erros e ralis ganhos por quem bateu. */
  function byZone(items) {
    const o = {};
    for (const { e, r, zn } of items) { const a = (o[zn] ||= { t: 0, p: 0, e: 0, w: 0 }); a.t++; if (e.r === "p") a.p++; if (e.r === "e") a.e++; if (r.win === e.side) a.w++; }
    return o;
  }
  /** Diagonal ou paralela, só para ataque de ponta (entrada ou saída). */
  function lineOf({ o, z }) { const a = third(o[0]); return a === 1 || isOut(z) ? null : third(z[0]) === a ? "paralela" : "diagonal"; }
  const COL = { p: "#17C47C", j: "#EEF3FF", e: "#FF6B62" }, TX = { p: "ponto", j: "em jogo", e: "erro" };
  function map(items, label, nameOf) {
    const bz = byZone(items), n = items.length, mx = Math.max(1, ...Object.entries(bz).filter(([k]) => +k).map(([, v]) => v.t));
    const cells = GRID.map((row, j) => row.map((zn, i) => { const a = bz[zn]; const x = i * 3, y = -(j + 1) * 3;
      return `<rect x="${x}" y="${y}" width="3" height="3" fill="#0A1733" fill-opacity="${(0.25 + (a ? (a.t / mx) * 0.6 : 0)).toFixed(2)}"/>`; }).join("")).join("");
    const labs = GRID.map((row, j) => row.map((zn, i) => (bz[zn] ? `<text x="${i * 3 + 0.18}" y="${-(j + 1) * 3 + 0.72}" class="dl">${E.pct(bz[zn].t, n)}%</text>` : "")).join("")).join("");
    const thin = n > 45;
    const lines = items.map(({ e, o, z, r }) => { const a = P(o, false), b = P(z, true); const c = COL[e.r];
      return `<g><title>${esc(`${nameOf(e)} · ${TX[e.r]} · set ${r.set + 1}, ${r.before.us}–${r.before.them}`)}</title><path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${c}" stroke-width="${thin ? 0.05 : 0.09}" stroke-opacity="${thin ? 0.4 : 0.7}" ${e.r === "e" ? 'stroke-dasharray=".25 .18"' : ""}/>
        ${e.r === "e" ? `<path d="M${b[0] - 0.2} ${b[1] - 0.2}l.4 .4m0 -.4l-.4 .4" stroke="${c}" stroke-width=".13"/>` : `<circle cx="${b[0]}" cy="${b[1]}" r="${e.r === "p" ? 0.24 : 0.17}" fill="${c}" stroke="#0A1733" stroke-width=".06"/>`}</g>`; }).join("");
    return svg(field(cells) + lines + labs, label);
  }
  const legend = `<p class="dleg small"><span><i style="background:#17C47C"></i>ponto</span><span><i style="background:#EEF3FF"></i>em jogo</span><span><i class="xx">×</i>erro</span></p>`;
  const CSS = `.dirc{display:block;width:100%;max-width:340px;margin:8px auto 0;border-radius:10px;touch-action:manipulation}
    .dirc[data-a]{cursor:crosshair}.dirc .dz{font:700 1.3px var(--num);fill:#fff;fill-opacity:.35;text-anchor:middle;dominant-baseline:central}
    .dirc .dl{font:700 .72px var(--num);fill:#fff;paint-order:stroke;stroke:#0A1733;stroke-width:.14px}
    .dleg{display:flex;gap:14px;justify-content:center;margin:8px 0}.dleg span{display:inline-flex;align-items:center;gap:5px}.dleg i{width:10px;height:10px;border-radius:50%}.dleg .xx{width:auto;height:auto;color:#FF6B62;font-weight:800;font-style:normal;font-size:16px;line-height:1}`;
  return { SK, ZN, GRID, canHave, isOut, zoneOf, spotOf, originOf, picker, fromTap, fromPad, list, byZone, lineOf, map, legend, CSS };
})();

/* ------------------------------ marcar durante o jogo ------------------------------ */
const dirAsks = () => A.settings.dir !== false;
/** Depois de um saque ou ataque, oferece marcar onde a bola caiu. Não trava nada: o próximo lance segue normal. */
function dirOffer(id) {
  const e = M()?.events.find((x) => x.id === id);
  if (!dirAsks() || !DIR.canHave(e) || ST().finished) return;
  G().dir = { id };
  rerender();
}
function dirFind() {
  const id = G().dir?.id; if (!id) return null;
  const e = M().events.find((x) => x.id === id); if (!e) return null;
  const st = ST();
  return { e, r: [...st.rallies, st.rally].find((r) => r?.evs.includes(e)) };
}
function dirPanel() {
  const f = dirFind(); if (!f) return "";
  const p = pById(f.e.side, f.e.pid);
  return `<div class="dirp"><div class="dirh"><div><b>Onde caiu?</b> <span class="small mute">${esc(plabel(p))} · ${f.e.sk.toLowerCase()}</span></div>
      <button class="btn sm" data-a="dirSkip">Pular</button></div>
    <div class="dq" data-a="dirTap" role="img" aria-label="Quadra de quem recebe: toque onde a bola caiu. A rede está embaixo."><div class="dqc">${[1, 6, 5, 9, 8, 7, 2, 3, 4].map((n) => `<span class="num">${n}</span>`).join("")}</div></div>
    <style>.dirh{display:flex;gap:8px;align-items:center;margin-bottom:4px}.dirh>div{flex:1;line-height:1.2}.dirh .btn{min-height:32px}
    .dq{position:relative;height:108px;background:var(--arena);border-radius:10px;cursor:crosshair;touch-action:manipulation}
    .dqc{position:absolute;left:calc(100%/11);right:calc(100%/11);top:calc(100%*1.4/10.4);bottom:0;background:var(--court);border:2px solid var(--line);border-bottom:5px solid #fff;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);pointer-events:none}
    .dqc span{display:grid;place-items:center;border:1px dashed rgba(244,247,252,.3);font-weight:700;font-size:18px;color:rgba(255,255,255,.75)}
    .courtwrap .legend{display:none}@media (orientation:landscape) and (min-width:640px){.dq{height:clamp(120px,42dvh,300px)}}</style></div>`;
}
ACT.dirTap = (d, el, ev) => {
  const f = dirFind(); if (!f) return;
  const z = DIR.fromPad(el, ev);
  f.e.o ||= DIR.originOf(f.r, f.e); f.e.z = z;
  saveMatch(M()); G().dir = null;
  const zn = DIR.zoneOf(z);
  toast(`${f.e.sk}: ${zn ? `zona ${zn}, ${DIR.ZN[zn]}` : "bola fora"}`, "good");
  rerender();
};
ACT.dirSkip = () => { G().dir = null; rerender(); };
ACT.dirToggle = () => { A.settings.dir = !dirAsks(); saveSettings(); G().dir = null; closeSheet(); toast(dirAsks() ? "Vou perguntar onde a bola caiu" : "Não vou mais perguntar onde a bola caiu"); rerender(); };
