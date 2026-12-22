/* ------------------------------ LANCES (editor) ------------------------------ */
VIEWS.lances = {
  html() {
    const m = getMatch(A.ui.editId);
    if (!m) return `<main class="page"><div class="empty">Partida não encontrada.</div></main>`;
    const st = E.replay(m);
    const all = [...st.rallies, ...(st.rally && st.rally.evs.length ? [st.rally] : [])];
    const bySet = {};
    for (const r of all) (bySet[r.set] ||= []).push(r);
    const back = A.ui.editFrom === "jogo" && A.live?.id === m.id ? "goGame" : "nav";
    const loose = m.events.filter((e) => !all.some((r) => r.evs.includes(e)) && e.t !== "setStart");
    return `<main class="page">
      <div class="top"><button class="back" data-a="${back}" data-r="historico" aria-label="Voltar">${ic("back")}</button><h2>Lances · ${esc(m.title)}</h2></div>
      <p class="small mute">Toque num lance para trocar atleta, fundamento, resultado ou nota, apagar ou inserir um lance antes dele. Placar, rodízio e estatísticas são recalculados na hora.</p>
      <div class="row" style="margin:10px 0 16px"><button class="btn sm" data-a="evNew" data-before="">${ic("plus")} Inserir lance no fim</button></div>
      ${Object.entries(bySet).reverse().map(([si, rs]) => `<section class="stack" style="margin-bottom:18px"><h3>Set ${+si + 1} · ${st.sets[si].us}–${st.sets[si].them}</h3>
        ${rs.slice().reverse().map((r) => `<div class="card ral"><div class="small mute">Rali ${r.i + 1} · saque ${r.server === "us" ? "nosso" : "deles"} · ${r.after ? `<b class="${r.win}">${r.after.us}–${r.after.them}</b>` : "em andamento"}</div>
          ${r.evs.map((e) => `<button class="evr ${e.side || e.to || ""}" data-a="evEdit" data-id="${e.id}">${esc(evLabel(e, m))}</button>`).join("")}</div>`).join("")}</section>`).join("") || `<div class="empty">Nenhum lance ainda.</div>`}
      ${loose.length ? `<section class="stack"><h3>Outros registros</h3>${loose.map((e) => `<button class="evr" data-a="evEdit" data-id="${e.id}">${esc(evLabel(e, m))}</button>`).join("")}</section>` : ""}
      <style>.ral{display:grid;gap:4px;padding:10px 12px}.evr{display:block;width:100%;text-align:left;padding:8px 10px;border-radius:10px;background:var(--arena);font-size:14px;border-left:3px solid transparent}.evr.us{border-left-color:var(--us)}.evr.them{border-left-color:var(--them)}</style>
    </main>`;
  },
};
function evEditor(m, ev, isNew, beforeId) {
  A.ui.evDraft = E.clone(ev); A.ui.evMeta = { isNew, beforeId };
  const draw = () => {
    const e = A.ui.evDraft;
    const players = m.teams[e.side || "us"]?.players || [];
    const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${e[k] === v ? "on" : ""}" data-a="evSet" data-k="${k}" data-v="${v}">${l}</button>`).join("")}</div>`;
    const kind = e.t;
    return `<h3>${isNew ? "Novo lance" : "Editar lance"}</h3>
      ${kind === "act" || kind === "pt" ? `<div class="field"><span>Tipo</span>${seg("t", [["act", "Ação de atleta"], ["pt", "Ponto sem atleta"]])}</div>` : ""}
      <div class="stack" style="margin-top:10px">
      ${kind === "act" ? `
        ${m.config.mode === "full" ? `<div class="field"><span>Time</span>${seg("side", [["us", esc(m.teams.us.name)], ["them", esc(m.teams.them.name)]])}</div>` : ""}
        <label class="field"><span>Atleta</span><select data-c="evSel" data-k="pid">${players.map((p) => `<option value="${p.id}" ${p.id === e.pid ? "selected" : ""}>${esc(plabel(p))}</option>`).join("")}</select></label>
        <div class="field"><span>Fundamento</span><div class="seg">${E.SKILLS.map((s) => `<button class="${e.sk === s ? "on" : ""}" data-a="evSet" data-k="sk" data-v="${s}">${s}</button>`).join("")}</div></div>
        <div class="field"><span>Resultado</span>${seg("r", [["p", e.sk === "Saque" ? "Ace/ponto" : "Ponto"], ["j", "Em jogo"], ["e", "Erro"]])}</div>
        ${E.GRADED[e.sk] && e.r !== "e" ? `<div class="field"><span>Nota</span>${seg("gr", [["A", "A"], ["B", "B"], ["C", "C"]])}</div>` : ""}
        <label class="field"><span>Detalhe</span><select data-c="evSel" data-k="d"><option value="">—</option>${Object.entries(DET_TXT).map(([k, l]) => `<option value="${k}" ${e.d === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        ${DIR.canHave(e) ? `<div class="field"><span>Onde a bola caiu (opcional)</span>${DIR.picker(e.o || DIR.originOf(evRally(m, e), e), e.z, "evDir")}
          <p class="small mute" style="text-align:center;margin:0">Em cima, onde caiu. Embaixo, de onde saiu.</p>${e.z ? `<button class="btn sm" data-a="evDirClr">${ic("x")} Tirar a direção</button>` : ""}<style>${DIR.CSS}</style></div>` : ""}`
      : kind === "pt" ? `<div class="field"><span>Ponto para</span>${seg("to", [["us", esc(m.teams.us.name)], ["them", esc(m.teams.them.name)]])}</div>
        <label class="field"><span>Como foi</span><select data-c="evSel" data-k="why"><option value="">Não informado</option>${["Ataque", "Saque", "Bloqueio", "Erro do adversário"].map((w) => `<option ${e.why === w ? "selected" : ""}>${w}</option>`).join("")}</select></label>`
      : `<p>${esc(evLabel(e, m))}</p>`}
      <div class="row">${!isNew ? `<button class="btn no" data-a="evDel">${ic("trash")} Apagar</button><button class="btn" data-a="evNew" data-before="${ev.id}">${ic("plus")} Inserir antes</button>` : ""}<span class="grow"></span><button class="btn pri" data-a="evSave">Salvar</button></div>
      </div>`;
  };
  A.ui.evDrawFn = draw;
  sheet(draw());
}
const evRally = (m, e) => { const st = E.replay(m); return [...st.rallies, st.rally].find((r) => r?.evs.some((x) => x.id === e.id)); };
ACT.evDir = (d, el, ev) => { const e = A.ui.evDraft, t = DIR.fromTap(el, ev); if (t.o) { e.o = t.o; e.om = 1; } else { e.o ||= DIR.originOf(evRally(getMatch(A.ui.editId), e), e); e.z = t.z; } evRedraw(); };
ACT.evDirClr = () => { const e = A.ui.evDraft; delete e.z; delete e.o; delete e.om; evRedraw(); };
const evRedraw = () => { const sh = $("#scrim .sheet"); if (sh) sh.innerHTML = A.ui.evDrawFn(); };
ACT.evEdit = (d) => { const m = getMatch(A.ui.editId); const ev = m.events.find((e) => e.id === d.id); if (ev) evEditor(m, ev, false); };
ACT.evNew = (d) => { closeSheet(); const m = getMatch(A.ui.editId); const p = m.teams.us.players[0]; evEditor(m, { t: "act", side: "us", pid: p?.id, sk: "Ataque", r: "p" }, true, d.before || null); };
ACT.evSet = (d) => { const e = A.ui.evDraft; e[d.k] = d.v; if (d.k === "sk" || d.k === "side") { delete e.z; delete e.o; delete e.om; } if (d.k === "t" && d.v === "pt") { e.to = e.to || "us"; } if (d.k === "t" && d.v === "act") { const m = getMatch(A.ui.editId); e.side = e.side || "us"; e.pid = e.pid || m.teams.us.players[0]?.id; e.sk = e.sk || "Ataque"; e.r = e.r || "p"; } if (d.k === "side") { const m = getMatch(A.ui.editId); e.pid = m.teams[d.v].players[0]?.id; } evRedraw(); };
ACT.evSel = (d, el) => { const e = A.ui.evDraft; if (el.value) e[d.k] = el.value; else delete e[d.k]; if (d.k !== "why") { if (!e.om) delete e.o; if (e.z) e.o ||= DIR.originOf(evRally(getMatch(A.ui.editId), e), e); evRedraw(); } };
ACT.evSave = () => {
  const m = getMatch(A.ui.editId); const e = A.ui.evDraft; const meta = A.ui.evMeta;
  let clean = e.t === "act" ? { t: "act", side: e.side || "us", pid: e.pid, sk: e.sk, r: e.r, ...(E.GRADED[e.sk] && e.r !== "e" && e.gr ? { gr: e.gr } : {}), ...(e.d ? { d: e.d } : {}), ...(DIR.canHave(e) && e.z ? { z: e.z, o: e.o, ...(e.om ? { om: 1 } : {}) } : {}) }
    : e.t === "pt" ? { t: "pt", to: e.to, ...(e.why ? { why: e.why } : {}) } : e;
  if (meta.isNew) {
    const ne = { id: E.uid(), g: E.uid(), ts: Date.now(), ...clean };
    const i = meta.beforeId ? m.events.findIndex((x) => x.id === meta.beforeId) : -1;
    if (i >= 0) { ne.ts = m.events[i].ts - 1; m.events.splice(i, 0, ne); } else m.events.push(ne);
  } else {
    const i = m.events.findIndex((x) => x.id === e.id);
    m.events[i] = { ...clean, id: e.id, g: e.g, ts: e.ts };
  }
  m.events = [...m.events];
  putMatch(m); closeSheet(); toast("Lance salvo · tudo recalculado", "good"); rerender();
};
ACT.evDel = async () => {
  const m = getMatch(A.ui.editId); const e = A.ui.evDraft;
  closeSheet();
  if (!(await ask("Apagar este lance?", evLabel(e, m), "Apagar", true))) return;
  m.events = m.events.filter((x) => x.id !== e.id); putMatch(m); toast("Lance apagado · tudo recalculado"); rerender();
};
