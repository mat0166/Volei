/* ===================== PLACAR DE TRUCO ===================== */
/* ---------- noite de truco: quantas partidas cada dupla ganhou ---------- */
const TRN = {
  all() { return S.get("va_truco_n", []); },
  cur() { const all = TRN.all(); const n = all[all.length - 1]; return n && !n.closed && Date.now() - (n.last || n.t0) < 8 * 3600e3 ? n : null; },
  add(w) {
    const t = TR.st(); const all = TRN.all(); const c0 = TRN.cur(); let n = c0 && all.find((x) => x.id === c0.id);
    if (!n) { n = { id: "n" + Date.now(), t0: Date.now(), list: [] }; all.push(n); }
    const rec = { id: "p" + Date.now(), w, a: t.a, b: t.b, us: t.end ? null : t.us, th: t.end ? null : t.th, games: t.bo !== 1 ? `${t.w.us}×${t.w.th}` : null, ms: (t.doneAt || Date.now()) - (t.t0 || Date.now()), at: Date.now() };
    n.list.push(rec); n.last = Date.now(); S.set("va_truco_n", all.slice(-30)); t.nrec = rec.id; TR.save();
  },
  undo() { const t = TR.st(); if (!t.nrec) return; const all = TRN.all(); for (const n of all) n.list = n.list.filter((x) => x.id !== t.nrec); S.set("va_truco_n", all); t.nrec = null; },
  tally(n) { return { us: n.list.filter((x) => x.w === "us").length, th: n.list.filter((x) => x.w === "th").length }; },
  card(light) {
    const n = TRN.cur(); if (!n?.list.length) return "";
    const c = TRN.tally(n), t = TR.st(); const lead = c.us === c.th ? null : c.us > c.th ? "us" : "th";
    return `<button class="trnight ${light ? "lt" : ""}" data-a="trNight"><span class="trnl">Hoje à noite</span><span class="trns"><b>${esc(t.a)}</b> <em class="${lead === "us" ? "on" : ""}">${c.us}</em> × <em class="${lead === "th" ? "on" : ""}">${c.th}</em> <b>${esc(t.b)}</b></span><span class="trnl">${n.list.length} ${n.list.length === 1 ? "partida" : "partidas"} · ver</span></button>`;
  },
};
ACT.trNight = () => {
  const all = TRN.all().filter((n) => n.list.length); const cur = TRN.cur(); const t = TR.st();
  const nightHtml = (n, open) => { const c = TRN.tally(n); const a = n.list.at(-1)?.a || t.a, b = n.list.at(-1)?.b || t.b; const lead = c.us === c.th ? null : c.us > c.th ? "us" : "th";
    return `<div class="trnbox"><div class="row" style="align-items:center"><b class="grow">${n.id === cur?.id ? "Hoje à noite" : new Date(n.t0).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}</b><span class="small mute">desde ${new Date(n.t0).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span></div>
      <div class="trnsc"><div class="${lead === "us" ? "on" : ""}"><span>${esc(a)}</span><b>${c.us}</b></div><div class="${lead === "th" ? "on" : ""}"><span>${esc(b)}</span><b>${c.th}</b></div></div>
      ${open ? `<div class="trnl2">${n.list.slice().reverse().map((x, i) => `<div class="row"><span class="grow"><i class="dot ${x.w}"></i>${n.list.length - i}ª partida · ${x.w === "tie" ? "empate" : esc(x.w === "us" ? x.a : x.b)}</span><span class="small mute">${x.games ? "jogos " + x.games + " · " : ""}${x.us == null ? "" : `${x.us} × ${x.th} · `}${TR.dur(x.ms)}</span></div>`).join("")}</div>` : ""}</div>`; };
  const old = all.filter((n) => n.id !== cur?.id).slice(-6).reverse();
  sheet(`<h3>Noites de truco</h3>${cur?.list.length ? nightHtml(cur, true) : `<p class="mute">Nenhuma partida terminada hoje ainda.</p>`}
    ${old.length ? `<p class="small mute" style="margin:14px 0 6px">Noites anteriores</p>${old.map((n) => nightHtml(n, false)).join("")}` : ""}
    <div class="row" style="margin-top:12px">${cur?.list.length ? `<button class="btn grow" data-a="trNightNew">Nova noite</button>` : ""}<button class="btn grow" data-a="close">Fechar</button></div>`);
};
ACT.trNightNew = () => { const all = TRN.all(); const c0 = TRN.cur(); const n = c0 && all.find((x) => x.id === c0.id); if (n) { n.closed = true; S.set("va_truco_n", all); } closeSheet(); toast("Nova noite começada: placar de partidas zerado"); rerender(); };


/* ------------------------------ PLACAR DE TRUCO ------------------------------ */
/* Só contador de tentos. Fica guardado no aparelho (va_truco) e não se mistura com o vôlei. */
const TR = {
  LAD: { paulista: [1, 3, 6, 9, 12], mineiro: [2, 4, 8, 10, 12] },
  NAMES: ["Truco", "Seis", "Nove", "Doze"],
  CARDS: [["4", "♣", 0], ["7", "♥", 1], ["A", "♠", 0], ["7", "♦", 1]],
  st() { return (A.ui.tr ||= S.get("va_truco", null) || { setup: true, mode: "paulista", bo: 3, a: "Nós", b: "Eles", us: 0, th: 0, r: 0, ask: null, w: { us: 0, th: 0 }, h: [], done: null }); },
  save() { S.set("va_truco", A.ui.tr); },
  /* t.bo = quantos jogos tem a partida (0 = livre, só termina em "Encerrar"); t.end = encerrada pela pessoa */
  need() { return Math.floor(TR.st().bo / 2) + 1; },
  lead() { const { w } = TR.st(); return w.us === w.th ? "tie" : w.us > w.th ? "us" : "th"; },
  over() { const t = TR.st(); if (t.end) return true; return !!t.bo && (Math.max(t.w.us, t.w.th) >= TR.need() || t.w.us + t.w.th >= t.bo); },
  boNm() { const { bo } = TR.st(); return bo === 0 ? "Livre" : bo === 1 ? "Jogo único" : `Melhor de ${bo}`; },
  boHint() { const { bo } = TR.st(); return bo === 0 ? "Sem número definido: joguem quantos quiserem e toquem em Encerrar no fim." : bo === 1 ? "Quem ganhar o jogo ganha a partida." : `Ganha quem vencer ${TR.need()} jogos primeiro.${bo % 2 ? "" : ` Pode empatar em ${bo / 2} × ${bo / 2}.`}`; },
  lad() { return TR.LAD[TR.st().mode] || TR.LAD.paulista; },
  val() { const t = TR.st(); return TR.lad()[t.r] ?? TR.lad()[0]; },
  mao() { const t = TR.st(); if (t.us === 11 && t.th === 11) return "ferro"; if (t.us === 11) return "us"; if (t.th === 11) return "th"; return null; },
  nm(s) { const t = TR.st(); return s === "us" ? t.a : t.b; },
  /* verbo que concorda com o nome da dupla: "Nós vencemos", "Eles venceram", "Zé e Tião venceu" */
  vb(name, um, nos, eles) { const k = String(name || "").trim().toLowerCase(); return k === "nós" || k === "nos" ? nos : k === "eles" || k === "elas" ? eles : um; },
  oth: (s) => (s === "us" ? "th" : "us"),
  snap() { const t = TR.st(); t.h.push(JSON.stringify([t.us, t.th, t.r, t.ask, t.w, t.done, t.end || null])); if (t.h.length > 200) t.h.shift(); },
  fan(cls = "") { return `<div class="trfan ${cls}" aria-hidden="true">${TR.CARDS.map(([r, s, red], i) => `<span class="trcd ${red ? "red" : ""}" style="--i:${i}"><span class="r">${r}<br>${s}</span><span class="c">${s}</span></span>`).join("")}</div>`; },
  dur(ms) { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`; },
  clock() { const t = TR.st(); const g = t.g0 || t.t0; return g ? `<span class="trclock" data-trclock>${ic("clock")} ${TR.dur(Date.now() - g)}</span>` : ""; },
  sticks(n) { let o = "", k = 0; while (k < n) { const g = Math.min(3, n - k); o += `<span class="trgrp">${'<i class="trstk"></i>'.repeat(g)}</span>`; k += g; } return `<div class="trsticks">${o}</div>`; },
};

VIEWS.truco = {
  html() {
    const t = TR.st();
    const css = `<style>
      body[data-route=truco]{background:#0B3A26}
      .tr{min-height:100dvh;background:#0F4D33;color:#F6EBD2;padding:max(10px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));box-sizing:border-box;border:8px solid #5A3A22}
      .trw{max-width:560px;margin:0 auto;display:flex;flex-direction:column;gap:10px;min-height:calc(100dvh - 40px)}
      .trtop{display:flex;align-items:center;gap:10px}.trtop h2{font-family:Georgia,serif;font-weight:500;color:#F2C84B;margin:0;font-size:22px}
      .trib{width:42px;height:42px;border-radius:12px;background:#0B3D28;border:1px solid #1E6B48;display:grid;place-items:center;color:#F6EBD2}
      .trp{background:#0B3D28;border:1px solid #1E6B48;border-radius:16px;padding:10px 12px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center}
      .trn{font-size:15px;color:#CFE6D6;display:flex;gap:6px;align-items:center;min-width:0}.trn b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.trn i{width:10px;height:10px;border-radius:50%;flex:none}
      .trv{font-family:Georgia,serif;font-size:clamp(56px,13vh,96px);line-height:.9;color:#FFF8E6;font-variant-numeric:tabular-nums}
      .trpm{display:grid;gap:6px}.trpm button{width:64px;height:54px;border-radius:14px;font-size:26px;font-weight:800;display:grid;place-items:center;line-height:1}
      .trplus{background:#F2C84B;color:#3A2A06}.trplus small{font-size:12px;display:block;font-weight:700}
      .trminus{background:#0F4D33;color:#F6EBD2;border:1px solid #2F7D5A;height:40px!important;font-size:22px!important}
      .trsticks{grid-column:1/-1;display:flex;gap:10px;flex-wrap:wrap;min-height:22px;align-items:center}.trgrp{display:flex;gap:3px}
      .trstk{width:4px;height:20px;background:#E9D6A6;border-radius:2px;position:relative}.trstk:before{content:"";position:absolute;top:-2px;left:-1px;width:6px;height:6px;border-radius:50%;background:#C8381F}
      .trtb{grid-column:1/-1;background:#C8381F;color:#FFF3E0;border-radius:12px;min-height:46px;font-family:Georgia,serif;font-size:18px;letter-spacing:.03em}
      .trtb[disabled]{opacity:.3}
      .trbar{display:flex;align-items:center;justify-content:center;gap:8px;font-size:13px;color:#9CC6AF;flex-wrap:wrap}
      .trlad{display:flex;gap:4px}.trlad span{min-width:28px;height:28px;border-radius:8px;display:grid;place-items:center;font-size:13px;font-weight:700;color:#9CC6AF;border:1px solid #2F7D5A}.trlad span.on{background:#F2C84B;color:#3A2A06;border-color:#F2C84B}
      .trtools{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.trtools button{background:#0B3D28;color:#CFE6D6;border:1px solid #1E6B48;border-radius:12px;min-height:44px;font-size:14px;display:flex;align-items:center;justify-content:center;gap:6px}
      .tral{background:#FBF6EA;color:#2A1E0E;border-radius:14px;padding:12px;display:grid;gap:8px}
      .tral b{font-family:Georgia,serif;font-size:20px;font-weight:500;color:#B3261E}
      .tral .bt{display:grid;grid-template-columns:1fr 1fr;gap:6px}
      .tral button{border-radius:12px;min-height:50px;font-size:15px;font-weight:700;background:#0F4D33;color:#F6EBD2}
      .tral button.o{background:transparent;border:1.5px solid #0F4D33;color:#0F4D33}.tral button.up{background:#C8381F;color:#FFF3E0;grid-column:1/-1}
      .trf{background:#0B3D28;border:1px solid #1E6B48;border-radius:14px;padding:12px;display:grid;gap:8px}
      .trf .l{font-size:13px;color:#9CC6AF}
      .trin{background:#0F4D33;border:1px solid #2F7D5A;border-radius:10px;color:#FFF8E6;height:46px;padding:0 12px;font-size:16px;width:100%;box-sizing:border-box}
      .trsg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px}.trsg button{background:#0F4D33;color:#F6EBD2;border:1px solid #2F7D5A;border-radius:10px;min-height:44px;font-size:15px;font-weight:600}.trsg button.on{background:#F2C84B;color:#3A2A06;border-color:#F2C84B}
      .trstep{display:grid;grid-template-columns:56px 1fr 56px;gap:6px;align-items:center;text-align:center}.trstep button{background:#0F4D33;color:#F6EBD2;border:1px solid #2F7D5A;border-radius:10px;height:48px;font-size:24px;font-weight:800}.trstep button[disabled]{opacity:.3}.trstep b{font-family:Georgia,serif;font-size:30px;font-weight:500;color:#F2C84B}
      .trgo{background:#F2C84B;color:#3A2A06;border-radius:14px;min-height:56px;font-size:19px;font-family:Georgia,serif;width:100%}
      .trwin{background:#FBF6EA;color:#2A1E0E;border-radius:18px;padding:18px;display:grid;gap:10px;text-align:center}
      .trwin h3{font-family:Georgia,serif;font-weight:500;font-size:26px;margin:0;color:#0F4D33}
      .trqd{display:flex;justify-content:center;gap:6px;align-items:center}.trqd i{width:16px;height:16px;border-radius:50%;border:2px solid #9A8B6A}.trqd i.a{background:#0F4D33;border-color:#0F4D33}.trqd i.b{background:#B3261E;border-color:#B3261E}
      @media (orientation:landscape) and (max-height:380px){.trw.game .trside .trfan{display:none}.trw.game .trgames{font-size:12px}}
      .tral button.cx{grid-column:1/-1;min-height:36px;background:transparent;color:#7A6A48;font-weight:600;font-size:14px}
      .tr:has(.trw.game){height:100dvh;overflow:hidden}
      .trw.game{height:100%;min-height:0}
      .trw.game .trp{flex:1 1 0;min-height:0;overflow:hidden;align-content:space-between}
      .trw.game .trv{font-size:clamp(40px,9.5dvh,96px)}
      .trw.game .trpm button{height:clamp(40px,6.2dvh,54px)}
      .trw.game .trtb{min-height:clamp(38px,5.4dvh,46px);font-size:clamp(15px,2.2dvh,18px)}
      .trw.game .tralw{position:fixed;left:14px;right:14px;bottom:max(14px,env(safe-area-inset-bottom));z-index:30}
      .trw.game .tralw .tral{box-shadow:0 12px 36px rgba(0,0,0,.5)}
      @media (orientation:portrait) and (max-height:760px){.trw.game .trhead .trfan{width:90px;height:46px}.trw.game .trhead .trcd{width:26px;height:38px;left:calc(var(--i) * 20px)}.trw.game .trhead .c{font-size:14px}.trw.game .trhead .r{font-size:8px}.trw.game{gap:7px}}
      @media (orientation:portrait) and (max-height:620px){.trw.game .trhead .trfan{display:none}.trw.game .trhead{min-height:34px}.trw.game .trsticks{display:none}.trw.game .trbar{font-size:12px}}
      @media (orientation:portrait){.trw.game .trp{container-type:size}.trw.game .trv{font-size:clamp(40px,9.5dvh,96px);font-size:clamp(40px,44cqh,170px)}}
      .trnight{display:grid;gap:4px;justify-items:center;text-align:center;background:#0B3D28;border:1px solid #1E6B48;border-radius:16px;padding:12px;color:#F6EBD2;width:100%}
      .trnl{font-size:13px;color:#9CC6AF}.trns{font-size:17px}.trns b{font-weight:600}.trns em{font-style:normal;font-family:Georgia,serif;font-size:30px;padding:0 6px;color:#F6EBD2}.trns em.on{color:#F2C84B}
      .lsonly{display:none}.trhead{position:relative}.trhead .trclock{position:absolute;right:0;top:4px}
      .trclock{display:inline-flex;align-items:center;gap:5px;background:#0B3D28;border:1px solid #1E6B48;border-radius:999px;padding:5px 10px;font-size:14px;font-weight:700;color:#F2C84B;font-variant-numeric:tabular-nums}.trclock .ico{width:15px;height:15px}.trgames{text-align:center;font-size:13px;color:#9CC6AF}
      @media (orientation:landscape) and (max-height:560px){
        .tr{border-width:6px;padding:8px}
        .trw.game{display:grid;grid-template-columns:minmax(0,1fr) 124px minmax(0,1fr);max-width:none;min-height:calc(100dvh - 28px);gap:8px;align-items:stretch;align-content:start}
        .trw.game .ptonly{display:none}
        .trw.game .lsonly{display:flex;flex-direction:column;gap:6px;align-items:center;justify-content:space-between}
        .trw.game .trp{align-content:space-between;padding:8px 10px}
        .trw.game .trv{font-size:clamp(48px,24vh,110px)}
        .trw.game .trlad{flex-wrap:wrap;justify-content:center;width:120px}
        .trw.game .trtools{grid-template-columns:1fr;width:100%}.trw.game .trtools button{min-height:36px;font-size:13px}
        .trw.game .tralw,.trw.game .trgames{grid-column:1/-1}
        .trw.game .tralw{position:fixed;left:14px;right:14px;bottom:12px;z-index:30}.trw.game .tralw .tral{box-shadow:0 10px 30px rgba(0,0,0,.45)}.trw.game .tralw .bt{grid-template-columns:1fr 1fr 1fr}.trw.game .tralw button.up{grid-column:auto}
      }
    </style>`;
    if (t.setup) {
      const lad = TR.LAD[t.mode];
      return `${css}<main class="tr"><div class="trw">
        <div class="trtop"><button class="trib" data-a="home" aria-label="Voltar">${ic("back")}</button><h2>Placar de truco</h2></div>
        ${TR.fan()}
        <div class="trf"><span class="l">Duplas</span><input class="trin" id="trA" value="${esc(t.a)}" maxlength="18" placeholder="Nós"><input class="trin" id="trB" value="${esc(t.b)}" maxlength="18" placeholder="Eles"></div>
        <div class="trf"><span class="l">Regra</span><div class="trsg"><button class="${t.mode === "paulista" ? "on" : ""}" data-a="trSet" data-k="mode" data-v="paulista">Paulista</button><button class="${t.mode === "mineiro" ? "on" : ""}" data-a="trSet" data-k="mode" data-v="mineiro">Mineiro</button></div><span class="l">Valores da mão: ${lad.join(" · ")}</span></div>
        <div class="trf"><span class="l">Quantos jogos</span>
          <div class="trsg">${[[1, "1 jogo"], [3, "Melhor de 3"], [5, "Melhor de 5"]].map(([n, l]) => `<button class="${!t.boc && t.bo === n ? "on" : ""}" data-a="trSet" data-k="bo" data-v="${n}">${l}</button>`).join("")}</div>
          <div class="trsg"><button class="${t.boc ? "on" : ""}" data-a="trBoPick">Escolher</button><button class="${!t.boc && t.bo === 0 ? "on" : ""}" data-a="trSet" data-k="bo" data-v="0">Livre</button></div>
          ${t.boc ? `<div class="trstep"><button data-a="trBoN" data-d="-1" ${t.bo <= 2 ? "disabled" : ""} aria-label="Menos um jogo">−</button><span><b>${t.bo}</b> jogos</span><button data-a="trBoN" data-d="1" ${t.bo >= 99 ? "disabled" : ""} aria-label="Mais um jogo">+</button></div>` : ""}
          <span class="l">${TR.boHint()}</span></div>
        ${TRN.card()}
        <div style="flex:1"></div>
        <button class="trgo" data-a="trStart">Começar o jogo</button>
      </div></main>`;
    }
    if (t.done) {
      const over = TR.over(), multi = t.bo !== 1, lead = TR.lead(), nd = TR.need();
      const title = !over ? `${esc(TR.nm(t.done))} ${TR.vb(TR.nm(t.done), "venceu", "vencemos", "venceram")} o jogo` : !multi ? `${esc(TR.nm(t.done))} ${TR.vb(TR.nm(t.done), "ganhou", "ganhamos", "ganharam")} a partida` : lead === "tie" ? "Partida empatada" : `${esc(TR.nm(lead))} ${TR.vb(TR.nm(lead), "ganhou", "ganhamos", "ganharam")} a partida`;
      const dots = (s, c) => Array.from({ length: nd }, (_, i) => `<i class="${t.w[s] > i ? c : ""}"></i>`).join("");
      const line = `Jogos: ${esc(t.a)} <b>${t.w.us} × ${t.w.th}</b> ${esc(t.b)}`;
      return `${css}<main class="tr"><div class="trw">
        ${TR.fan()}
        <div class="trwin"><span style="font-size:14px;color:#7A6A48">${TR.boNm()}</span>
          <h3>${title}</h3>
          <div style="font-family:Georgia,serif;font-size:52px;color:#2A1E0E">${t.end ? `${t.w.us} × ${t.w.th}` : `${t.us} × ${t.th}`}</div>
          <div style="font-size:14px;color:#5C4E33">${t.end ? "Placar em jogos · " : `Este jogo: <b>${TR.dur((t.doneAt || Date.now()) - (t.g0 || t.t0 || Date.now()))}</b>${multi ? " · " : ""}`}${multi ? `Partida: <b>${TR.dur((t.doneAt || Date.now()) - (t.t0 || Date.now()))}</b>` : ""}</div>
          ${!multi || t.end ? "" : t.bo && t.bo % 2 && nd <= 4 ? `<div class="trqd">${dots("us", "a")}<span style="margin:0 6px">×</span>${dots("th", "b")}</div>` : `<div style="font-size:16px">${line}</div>`}
          <div class="trsg" style="margin-top:6px"><button style="background:transparent;color:#0F4D33;border-color:#0F4D33" data-a="trUndo">Desfazer</button><button class="on" data-a="trNext">${over ? "Nova partida" : "Próximo jogo"}</button></div>
          ${t.bo === 0 && !over ? `<div class="trsg"><button data-a="trEnd">Encerrar a partida</button></div>` : ""}
        </div>
        ${TRN.card()}
        <div style="flex:1"></div>
        <button class="trgo" style="background:#0B3D28;color:#CFE6D6;border:1px solid #1E6B48" data-a="home">Sair do truco</button>
      </div></main>`;
    }
    const m = TR.mao(), lad = TR.lad(), v = TR.val();
    const canTr = !(t.r >= 4 || m || t.ask);
    const panel = (s, col) => `<div class="trp"><div style="min-width:0"><div class="trn"><i style="background:${col}"></i><b>${esc(TR.nm(s))}</b>${m === s ? "<span>· mão de 11</span>" : ""}</div><div class="trv">${t[s]}</div></div>
      <div class="trpm"><button class="trplus" data-a="trPt" data-s="${s}" data-d="+" aria-label="Somar ${v} para ${esc(TR.nm(s))}">+<small>${v}</small></button><button class="trminus" data-a="trPt" data-s="${s}" data-d="-" aria-label="Tirar 1 de ${esc(TR.nm(s))}">−</button></div>
      ${TR.sticks(t[s])}
      <button class="trtb" data-a="trAsk" data-s="${s}" ${canTr ? "" : "disabled"}>${m === "ferro" ? "Mão de ferro: sem truco" : m ? "Mão de 11: sem truco" : t.r >= 4 ? "Já vale 12" : `${esc(TR.nm(s))} ${TR.vb(TR.nm(s), "pede", "pedimos", "pedem")} ${TR.NAMES[t.r]}!`}</button></div>`;
    let al = "";
    if (t.ask) {
      const p = t.ask, q = TR.oth(p);
      al = `<div class="tral"><b>${esc(TR.nm(p))} ${TR.vb(TR.nm(p), "pediu", "pedimos", "pediram")} ${TR.NAMES[t.r]}!</b><span style="font-size:14px">Vale ${lad[t.r + 1]}. Resposta de ${esc(TR.nm(q))}:</span>
        <div class="bt"><button data-a="trAcc">${esc(TR.nm(q))} ${TR.vb(TR.nm(q), "aceitou", "aceitamos", "aceitaram")}</button><button class="o" data-a="trRun">${esc(TR.nm(q))} ${TR.vb(TR.nm(q), "correu", "corremos", "correram")} (+${v} ${esc(TR.nm(p))})</button>
        ${lad[t.r + 2] ? `<button class="up" data-a="trRaise">${esc(TR.nm(q))} ${TR.vb(TR.nm(q), "pediu", "pedimos", "pediram")} ${TR.NAMES[t.r + 1]}! (vale ${lad[t.r + 2]})</button>` : ""}<button class="cx" data-a="trCancel">Cancelar pedido</button></div></div>`;
    } else if (m === "ferro") al = `<div class="tral"><b>Mão de ferro</b><span style="font-size:14px">As duas duplas com 11. Cartas viradas, vale ${lad[0]}, sem truco.</span></div>`;
    else if (m && !t.m11) {
      const o = TR.oth(m);
      al = `<div class="tral"><b>Mão de 11 · ${esc(TR.nm(m))}</b><span style="font-size:14px">Olhem as cartas. Sem truco nesta mão.</span>
        <div class="bt"><button data-a="trM11" data-v="play">${esc(TR.nm(m))} ${TR.vb(TR.nm(m), "joga", "jogamos", "jogam")} (vale ${lad[1]})</button><button class="o" data-a="trM11" data-v="run">${esc(TR.nm(m))} ${TR.vb(TR.nm(m), "corre", "corremos", "correm")} (+${lad[0]} ${esc(TR.nm(o))})</button></div></div>`;
    }
    const ladH = `<div class="trlad">${lad.map((x, i) => `<span class="${i === t.r ? "on" : ""}">${x}</span>`).join("")}</div>`;
    const tools = `<div class="trtools"><button data-a="trUndo">${ic("undo")} Desfazer</button><button data-a="trReset">${ic("trash")} Zerar</button><button data-a="trMenu">${ic("gear")} Ajustes</button></div>`;
    return `${css}<main class="tr"><div class="trw game">
      <div class="ptonly trhead">${TR.fan()}${TR.clock()}</div>
      ${panel("us", "#F2C84B")}
      <div class="ptonly trbar">Esta mão vale ${ladH}</div>
      <div class="lsonly trside">${TR.fan("sm")}${TR.clock()}<span style="font-size:12px;color:#9CC6AF">Mão vale</span>${ladH}${tools}</div>
      ${panel("th", "#C8381F")}
      ${al ? `<div class="tralw">${al}</div>` : ""}
      <div class="ptonly">${tools}</div>
      ${t.bo !== 1 ? `<div class="trgames">${TR.boNm()} · Jogos: ${esc(t.a)} ${t.w.us} × ${t.w.th} ${esc(t.b)}</div>` : ""}
    </div></main>`;
  },
  after() {
    const t = TR.st(); SCREEN.keepOn();
    const a = $("#trA"), b = $("#trB");
    if (a) a.oninput = () => { t.a = a.value.trim() || "Nós"; TR.save(); };
    if (b) b.oninput = () => { t.b = b.value.trim() || "Eles"; TR.save(); };
  },
};
setInterval(() => { if (A.route !== "truco") return; const t = TR.st(); const g = t.g0 || t.t0; if (!g || t.done) return; document.querySelectorAll("[data-trclock]").forEach((el) => { const sv = el.querySelector("svg")?.outerHTML || ""; el.innerHTML = sv + " " + TR.dur(Date.now() - g); }); }, 1000);
if (!window.__trRot) { window.__trRot = true; matchMedia("(orientation:landscape)").addEventListener?.("change", () => A.route === "truco" && rerender()); }

ACT.goTruco = () => { TR.st(); go("truco"); };
ACT.trSet = (d) => { const t = TR.st(); t[d.k] = d.k === "bo" ? +d.v : d.v; if (d.k === "bo") t.boc = false; TR.save(); rerender(); };
ACT.trBoPick = () => { const t = TR.st(); if (!t.boc) { t.boc = true; t.bo = t.bon || 7; } TR.save(); rerender(); };
ACT.trBoN = (d) => { const t = TR.st(); t.bo = t.bon = Math.max(2, Math.min(99, t.bo + +d.d)); TR.save(); rerender(); };
ACT.trStart = () => { FX.unlock?.(); const t = TR.st(); Object.assign(t, { setup: false, us: 0, th: 0, r: 0, ask: null, m11: false, w: { us: 0, th: 0 }, h: [], done: null, end: null, nrec: null, t0: Date.now(), g0: Date.now(), doneAt: null }); TR.save(); rerender(); };
function trCheckWin(s) {
  const t = TR.st();
  if (t[s] >= 12) { t[s] = 12; t.w[s]++; t.done = s; t.doneAt = Date.now(); FX.play("set"); if (TR.over()) TRN.add(t.bo === 1 ? s : TR.lead()); }
}
/* partida livre: a pessoa encerra; vence quem tiver mais jogos (o jogo em andamento não conta) */
ACT.trEnd = () => { const t = TR.st(); closeSheet(); if (t.bo !== 0 || t.end || !(t.w.us + t.w.th)) return; TR.snap(); if (!t.done) t.doneAt = Date.now(); t.ask = null; t.end = t.done = TR.lead(); FX.play("set"); TRN.add(t.end); TR.save(); rerender(); };
ACT.trPt = (d) => {
  const t = TR.st(); TR.snap();
  if (d.d === "+") { t[d.s] = Math.min(12, t[d.s] + TR.val()); t.r = 0; t.ask = null; t.m11 = false; FX.play(d.s === "us" ? "us" : "them"); trCheckWin(d.s); }
  else { t[d.s] = Math.max(0, t[d.s] - 1); FX.play("undo"); }
  TR.save(); rerender();
};
ACT.trAsk = (d) => { const t = TR.st(); TR.snap(); t.ask = d.s; FX.play("neutral"); TR.save(); rerender(); };
ACT.trCancel = () => { const t = TR.st(); TR.snap(); t.ask = null; TR.save(); rerender(); };
ACT.trAcc = () => { const t = TR.st(); TR.snap(); t.r = Math.min(4, t.r + 1); t.ask = null; TR.save(); rerender(); };
ACT.trRaise = () => { const t = TR.st(); TR.snap(); t.r = Math.min(4, t.r + 1); t.ask = TR.oth(t.ask); FX.play("neutral"); TR.save(); rerender(); };
ACT.trRun = () => { const t = TR.st(); const p = t.ask; TR.snap(); t[p] = Math.min(12, t[p] + TR.val()); t.r = 0; t.ask = null; FX.play(p === "us" ? "us" : "them"); trCheckWin(p); TR.save(); rerender(); };
ACT.trM11 = (d) => {
  const t = TR.st(); const m = TR.mao(); if (!m || m === "ferro") return; TR.snap();
  if (d.v === "play") { t.r = 1; t.m11 = true; }
  else { const o = TR.oth(m); t[o] = Math.min(12, t[o] + TR.lad()[0]); t.r = 0; FX.play(o === "us" ? "us" : "them"); trCheckWin(o); }
  TR.save(); rerender();
};
ACT.trUndo = () => { const t = TR.st(); const x = t.h.pop(); if (!x) { toast("Nada para desfazer"); return; } const [us, th, r, ask, w, done, end = null] = JSON.parse(x); Object.assign(t, { us, th, r, ask, w, done, end, m11: false }); if (!done) t.doneAt = null; if (!done || !TR.over()) TRN.undo(); FX.play("undo"); TR.save(); rerender(); };
ACT.trReset = async () => { if (!(await ask("Zerar o placar do truco?", "Os pontos deste jogo voltam para 0.", "Zerar", true))) return; const t = TR.st(); TR.snap(); Object.assign(t, { us: 0, th: 0, r: 0, ask: null, m11: false, done: null, g0: Date.now(), doneAt: null }); TR.save(); rerender(); };
ACT.trNext = () => { const t = TR.st(); const over = TR.over(); t.nrec = null; t.end = null; Object.assign(t, { us: 0, th: 0, r: 0, ask: null, m11: false, done: null, h: [], g0: Date.now(), doneAt: null }); if (over) { t.w = { us: 0, th: 0 }; t.t0 = Date.now(); } TR.save(); rerender(); };
ACT.trMenu = () => {
  const t = TR.st();
  sheet(`<h3>Ajustes do truco</h3>
    <div class="row"><span class="grow">Regra: <b>${t.mode === "paulista" ? "Paulista" : "Mineiro"}</b> · ${TR.boNm().toLowerCase()}</span></div>
    ${t.bo === 0 && t.w.us + t.w.th ? `<button class="btn wide" data-a="trEnd">${ic("check")} Encerrar a partida livre</button>` : ""}
    <button class="btn wide" data-a="trNight">${ic("list")} Noite de truco: partidas de cada dupla</button>
    <button class="btn wide" data-a="trNew">${ic("refresh")} Nova partida (trocar duplas ou regra)</button>
    <button class="btn wide" data-a="trSound">${ic("mic")} Som ao marcar: ${A.settings.sounds ? "ligado" : "desligado"}</button>
    <button class="btn wide" data-a="trExit">${ic("x")} Sair do truco</button>`);
};
ACT.trNew = () => { closeSheet(); const t = TR.st(); t.setup = true; TR.save(); rerender(); };
ACT.trSound = () => { A.settings.sounds = !A.settings.sounds; saveSettings(); closeSheet(); ACT.trMenu(); };
ACT.trExit = () => { closeSheet(); SCREEN.release(); go("inicio"); };
