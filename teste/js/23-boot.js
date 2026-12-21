/* ===================== INÍCIO ===================== */
(() => {
  const fromGoogle = DRV.catchToken();
  const fromInvite = !fromGoogle && FRD.catchInvite();
  const r = fromGoogle || fromInvite ? "" : location.hash.slice(1);
  if (r && VIEWS[r] && !["relatorio", "lances", "video", "camera"].includes(r) && !(r === "editor" && !S.get("va_ed_draft", null))) A.route = r;
  if (A.route === "jogo" && !A.live) A.route = "inicio";
  render(true);
  setTimeout(() => sweepSession(), 600); // termina uma exclusão que ficou pela metade (página fechada ou atualizada)
  if (fromGoogle) setTimeout(() => { if (A.ui.gResume) { const s = A.ui.gResume; A.ui.gResume = null; if (s.act) FRD.resume(s); else drvRun(s); } else toast("Login do Google cancelado ou recusado", "bad", 4000); }, 300);
  if (fromInvite) setTimeout(() => FRD.welcome(), 300);
  /* botão Voltar do celular: volta para o início do app; no início, pergunta antes de sair */
  if (!IN_FRAME) {
    const arm = () => { try { history.pushState({ va: 1 }, "", location.hash || "#" + A.route); } catch {} };
    try { history.replaceState({ va: 0 }, "", location.hash || "#" + A.route); } catch {}
    arm();
    let leaving = false;
    addEventListener("popstate", async () => {
      if (leaving) return;
      if ($("#scrim")) { closeSheet(); arm(); return; }
      if (A.route === "placar") { ACT.qExit(); arm(); return; }
      if (A.route === "jogo") { ACT.leaveGame(); arm(); return; }
      if (A.route === "editor") { ACT.edBack(); arm(); return; }
      if (A.route === "video") { ACT.vBack(); arm(); return; }
      if (A.route === "camera") { ACT.camBack(); arm(); return; }
      if (A.route !== "inicio") { go("inicio"); arm(); return; }
      if (await ask("Sair do app?", "Seus jogos e vídeos ficam salvos no aparelho.", "Sair", true)) { leaving = true; history.back(); }
      else arm();
    });
  }
  document.addEventListener("pointerdown", () => FX.unlock(), { once: true });
  /* segurar o dedo no placar não abre menu nem pesquisa */
  const noSel = () => ["placar", "jogo", "truco"].includes(A.route);
  document.addEventListener("contextmenu", (e) => { if (noSel() && !e.target.closest("input,textarea")) e.preventDefault(); });
  document.addEventListener("selectstart", (e) => { if (noSel() && !e.target.closest?.("input,textarea")) e.preventDefault(); });
  if (!IN_FRAME && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  window.claude?.hot?.ready?.(() => {});
})();
