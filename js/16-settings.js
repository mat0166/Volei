/* ------------------------------ AJUSTES / BACKUP ------------------------------ */
VIEWS.ajustes = {
  html() {
    let bytes = 0; try { for (const k in localStorage) if (k.startsWith("va_")) bytes += (localStorage.getItem(k) || "").length; } catch {}
    return `<main class="page">
      <div class="top"><button class="back" data-a="home" aria-label="Voltar">${ic("back")}</button><h2>Backup e ajustes</h2></div>
      <div class="stack">
        ${!S.ok() ? `<div class="card" style="border-color:var(--ball)"><b>Esta prévia não guarda dados</b><p class="small mute">Aqui dentro do Claude o navegador não deixa salvar. Instale o app no celular para guardar times, partidas e vídeos.</p></div>` : ""}
        <section class="card stack"><h3>Instalar no celular</h3>
          ${IN_FRAME ? `<p>Você está vendo a prévia dentro do Claude. A câmera, o microfone direto e o uso sem internet funcionam no app instalado, aberto pelo endereço próprio dele.</p>` : `<p><b>Android (Chrome):</b> menu ⋮ → “Instalar app” ou “Adicionar à tela inicial”.<br><b>iPhone (Safari):</b> botão Compartilhar → “Adicionar à Tela de Início”.</p><p class="small mute">Depois de instalado, abre em tela cheia e funciona sem internet (a voz pode precisar de internet, conforme o celular).</p>`}
        </section>
        <section class="card stack"><h3>Backup</h3>
          <p class="small mute">Os dados ficam neste aparelho (${(bytes / 1024).toFixed(0)} KB de partidas e times; vídeos à parte). Faça backup para não perder ao trocar de celular ou limpar o navegador.</p>
          <div class="row"><button class="btn pri" data-a="backup">${ic("down")} Baixar backup completo</button><button class="btn" data-a="importJson">Restaurar backup</button><button class="btn" data-a="csvAll">${ic("down")} Todas as partidas em CSV</button></div>
        </section>
        <section class="card stack"><h3>Ralis das partidas com scout</h3><p class="small mute" style="margin:0">Folga extra nos vídeos dos ralis de partidas antigas, gravadas junto com o scout. O tamanho do rali dos vídeos em Gravações se escolhe na tela de cada vídeo (15, 25 ou 35 s).</p>
          <div class="grid2"><label class="field"><span>Folga antes do rali (s)</span><input type="number" min="0" max="15" value="${A.settings.pre}" data-c="setN" data-k="pre"></label>
          <label class="field"><span>Folga depois do ponto (s)</span><input type="number" min="0" max="15" value="${A.settings.post}" data-c="setN" data-k="post"></label></div>
        </section>
        <section class="card stack"><h3>Apagar tudo</h3><p class="small mute">Remove times, partidas, vídeos e ajustes deste aparelho.</p><button class="btn no" data-a="wipe">${ic("trash")} Apagar todos os dados</button></section>
      </div></main>`;
  },
};
ACT.setN = (d, el) => { A.settings[d.k] = Math.max(0, Math.min(15, +el.value || 0)); saveSettings(); };
ACT.backup = () => {
  const data = { app: "volei-analise", v: 2, at: Date.now(), teams: A.teams, settings: A.settings, matches: A.matches.map((r) => getMatch(r.id)).filter(Boolean) };
  saveFile(`volei-analise-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data), "application/json");
};
ACT.csvAll = () => saveFile("volei-analise-todas.csv", csvFor(A.matches.map((r) => getMatch(r.id)).filter(Boolean)), "text/csv");
ACT.importJson = async () => {
  const f = await pickFile("application/json,.json"); if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d.app !== "volei-analise") throw 0;
    let nt = 0, nm = 0;
    for (const t of d.teams || []) { if (!A.teams.some((x) => x.id === t.id)) { A.teams.push(t); nt++; } }
    for (const m of d.matches || []) { if (!A.matches.some((x) => x.id === m.id)) { saveMatch(m); nm++; } }
    if (d.settings?.custom) for (const c of d.settings.custom) if (!A.settings.custom.some((x) => x.phrase === c.phrase)) A.settings.custom.push(c);
    saveTeams(); saveSettings();
    toast(`Restaurado: ${nt} times e ${nm} partidas`, "good"); rerender();
  } catch { toast("Arquivo não é um backup do app Vôlei", "bad"); }
};
ACT.wipe = async () => {
  if (!(await ask("Apagar todos os dados?", "Times, partidas, vídeos e ajustes deste aparelho. Não dá para desfazer.", "Apagar tudo", true))) return;
  for (const r of A.matches) deleteMatch(r.id);
  ["va_teams", "va_matches", "va_settings", "va_live", "va_qs", "va_setup"].forEach(S.del);
  location.reload();
};
