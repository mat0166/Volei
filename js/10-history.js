/* ===================== HISTÓRICO, RELATÓRIO, LANCES, VÍDEO, VOZ, AJUSTES ===================== */
const getMatch = (id) => (A.live && A.live.id === id ? A.live : loadMatch(id));
function putMatch(m) { if (A.live && A.live.id === m.id) A.live = m; saveMatch(m); }

/* ------------------------------ HISTÓRICO ------------------------------ */
VIEWS.historico = {
  html() {
    const q = (A.ui.hq || "").toLowerCase();
    const f = A.ui.hf || "all";
    const sel = A.ui.hsel ||= {};
    const list = A.matches.filter((m) => {
      const txt = `${m.title} ${m.us} ${m.them} ${fmtDate(m.date)} ${m.won.us}x${m.won.them}`.toLowerCase();
      if (q && !txt.includes(q)) return false;
      if (f === "win") return m.won.us > m.won.them;
      if (f === "loss") return m.won.them > m.won.us;
      if (f === "treino") return m.kind === "treino";
      return true;
    });
    const nSel = Object.keys(sel).filter((k) => sel[k]).length;
    return `<main class="page">
      <div class="top"><button class="back" data-a="home" aria-label="Voltar">${ic("back")}</button><h2>Histórico</h2><button class="btn sm" data-a="importJson">${ic("down")} Importar</button></div>
      <div class="stack">
        <input type="search" placeholder="Buscar por time, nome, data ou placar" value="${esc(A.ui.hq || "")}" data-i="hq" aria-label="Buscar">
        <div class="seg">${[["all", "Todas"], ["win", "Vitórias"], ["loss", "Derrotas"], ["treino", "Treinos"]].map(([k, l]) => `<button class="${f === k ? "on" : ""}" data-a="hf" data-k="${k}">${l}</button>`).join("")}</div>
        ${list.length > 1 && !nSel ? `<p class="small mute" style="margin:0 4px">Marque a caixinha de duas ou mais partidas para analisar juntas.</p>` : ""}
        ${list.length ? list.map((m) => `<div class="hrow card">
          <label class="hchk"><input type="checkbox" ${sel[m.id] ? "checked" : ""} data-c="hsel" data-id="${m.id}" aria-label="Selecionar"></label>
          <button class="hmain" data-a="openReport" data-id="${m.id}">
            <span class="small mute">${fmtDate(m.date)}${m.finished ? "" : " · em andamento"}${m.kind === "treino" ? " · treino" : ""}</span>
            <b>${esc(m.title)}</b>
            <span class="num hres"><span class="${m.won.us > m.won.them ? "us" : m.won.us < m.won.them ? "them" : ""}">${m.won.us} × ${m.won.them}</span> <span class="small mute hsets">${m.sets.length === 1 ? "set" : "sets"} · ${m.sets.map((s) => s.join("–")).join(" · ")}</span></span>
          </button>
          <button class="btn sm ghost" data-a="hMore" data-id="${m.id}" aria-label="Opções">${ic("menu")}</button>
        </div>`).join("") : `<div class="empty">${A.matches.length ? "Nenhuma partida com esse filtro." : "As partidas aparecem aqui assim que você começa um jogo."}</div>`}
      </div>
      ${nSel ? `<div class="hbar"><span>${nSel} selecionada${nSel > 1 ? "s" : ""}</span><button class="btn sm" data-a="hClear">Limpar</button><button class="btn pri" data-a="hAnalyze">${ic("chart")} Analisar juntas</button></div>` : ""}
      <style>.hrow{display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:8px;align-items:center;padding:10px 12px}.hchk input{width:22px;height:22px}
      .hmain{display:grid;gap:2px;text-align:left}.hres{font-size:22px;font-weight:800}.hsets{font-size:13px;font-weight:600;letter-spacing:0}
      .hbar{position:fixed;left:50%;transform:translateX(-50%);bottom:max(14px,env(safe-area-inset-bottom));display:flex;gap:10px;align-items:center;background:var(--arena3);border:1px solid var(--edge);padding:8px 8px 8px 16px;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.5);z-index:20;font-weight:700}</style>
    </main>`;
  },
};
ACT.hq = (d, el) => { A.ui.hq = el.value; clearTimeout(A.ui.hqT); A.ui.hqT = setTimeout(() => { render(false); const i = $("input[type=search]"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); };
ACT.hf = (d) => { A.ui.hf = d.k; rerender(); };
ACT.hsel = (d, el) => { A.ui.hsel[d.id] = el.checked; rerender(); };
ACT.hClear = () => { A.ui.hsel = {}; rerender(); };
ACT.hAnalyze = () => { A.ui.repSide = "us"; A.ui.reportIds = Object.keys(A.ui.hsel).filter((k) => A.ui.hsel[k]); A.ui.reportFrom = "historico"; A.ui.repSet = null; go("relatorio"); };
ACT.openReport = (d) => { A.ui.repSide = "us"; A.ui.reportIds = [d.id]; A.ui.reportFrom = "historico"; A.ui.repSet = null; go("relatorio"); };
ACT.hMore = (d) => {
  const row = A.matches.find((m) => m.id === d.id);
  sheet(`<h3>${esc(row.title)}</h3><div class="mgrid">
    ${!row.finished ? `<button class="btn go" data-a="resume" data-id="${d.id}">${ic("play")} Continuar esta partida</button>` : ""}
    <button class="btn" data-a="openReport" data-id="${d.id}">${ic("chart")} Relatório</button>
    <button class="btn" data-a="openLances" data-id="${d.id}">${ic("list")} Corrigir lances</button>
    <button class="btn" data-a="openVideos" data-id="${d.id}">${ic("video")} Vídeos</button>
    <button class="btn" data-a="rename" data-id="${d.id}">${ic("edit")} Renomear</button>
    <button class="btn" data-a="expOne" data-id="${d.id}">${ic("down")} Exportar (CSV para Excel/Power BI)</button>
    <button class="btn no" data-a="delMatch" data-id="${d.id}">${ic("trash")} Excluir partida</button>
  </div><style>.mgrid{display:grid;gap:8px}.mgrid .btn{justify-content:flex-start}</style>`);
};
ACT.resume = (d) => { closeSheet(); const m = loadMatch(d.id); if (!m) return; A.live = m; A.liveId = m.id; S.set("va_live", m.id); A.ui.game = {}; go("jogo"); };
ACT.openLances = (d) => { closeSheet(); A.ui.editId = d.id; A.ui.editFrom = "historico"; go("lances"); };
ACT.openVideos = (d) => { closeSheet(); A.ui.vidId = d.id; A.ui.clips = null; go("videos"); };
ACT.rename = async (d) => { closeSheet(); const m = getMatch(d.id); const t = await askText("Nome da partida", m.title, "Ex.: Treino de terça"); if (!t) return; m.title = t; putMatch(m); rerender(); };
ACT.delMatch = async (d) => {
  closeSheet();
  if (!(await ask("Excluir a partida?", "Ela some do histórico e os vídeos dela são apagados. Não dá para desfazer.", "Excluir", true))) return;
  deleteMatch(d.id);
  const still = A.matches.some((m) => m.id === d.id) || S.get("va_m_" + d.id, null);
  toast(still ? "Não foi possível excluir" : "Partida excluída", still ? "bad" : "good");
  delete A.ui.hsel?.[d.id];
  rerender();
};
ACT.expOne = (d) => { closeSheet(); const m = getMatch(d.id); saveFile(`volei-${slug(m.title)}.csv`, csvFor([m]), "text/csv"); };
const slug = (s) => V.norm(s).replace(/\s+/g, "-").slice(0, 40) || "partida";

/* ------------------------------ CSV ------------------------------ */
function csvFor(ms) {
  const head = ["partida", "data", "set", "rali", "placar_nos", "placar_eles", "saque", "rotacao_nos", "lado", "atleta", "numero", "posicao", "fundamento", "resultado", "nota", "detalhe", "ponto_para", "hora"];
  const rows = [head];
  for (const m of ms) {
    const st = E.replay(m);
    const all = [...st.rallies, ...(st.rally ? [st.rally] : [])];
    for (const r of all) for (const e of r.evs) {
      if (e.t !== "act" && e.t !== "pt") continue;
      const p = e.pid ? m.teams[e.side]?.players.find((x) => x.id === e.pid) : null;
      rows.push([m.title, new Date(m.createdAt).toLocaleDateString("pt-BR"), r.set + 1, r.i + 1, r.before.us, r.before.them, r.server === "us" ? "nos" : "eles", "P" + r.sp.us,
        e.t === "pt" ? (e.to === "us" ? "nos" : "eles") : e.side === "us" ? "nos" : "eles", p?.name || "", p?.num || "", p ? E.POS_LABEL[p.pos] || "" : "",
        e.sk || (e.why ? e.why : "ponto rápido"), e.t === "pt" ? "ponto" : { p: "ponto", j: "em jogo", e: "erro" }[e.r], e.gr || "", e.d || "", (E.pointOf(e) || "") === "us" ? "nos" : E.pointOf(e) ? "eles" : "", new Date(e.ts).toLocaleTimeString("pt-BR")]);
    }
  }
  return "\ufeff" + rows.map((r) => r.map((c) => { const s = String(c ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(";")).join("\n");
}
