/* ===================== VOZ: INTERPRETADOR =====================
   Entende frases de vôlei em português do Brasil, com jargão,
   números falados, apelidos, iniciais e narração encadeada.
   ============================================================== */
const V = (() => {
  const strip = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const UNITS = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, meia: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezasseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
  const TENS = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
  const NUM_CTX = /^(camisa|numero|n|no|num|nr|jogador|atleta|placar|aos|ao|a|x|por)$/;

  function norm(raw) {
    let t = strip(String(raw).toLowerCase())
      .replace(/n[ºo°]\s*(\d)/g, "numero $1")
      .replace(/(\d)\s*[x×]\s*(\d)/g, "$1 a $2")
      .replace(/[^a-z0-9 ]+/g, " ")
      .replace(/\s+/g, " ").trim();
    // números por extenso → dígitos ("vinte e um" → 21; "meia" só depois de camisa/número)
    const w = t.split(" ");
    const out = [];
    for (let i = 0; i < w.length; i++) {
      const x = w[i];
      if (TENS[x] !== undefined) {
        let n = TENS[x];
        if (w[i + 1] === "e" && UNITS[w[i + 2]] !== undefined && UNITS[w[i + 2]] < 10) { n += UNITS[w[i + 2]]; i += 2; }
        out.push(String(n)); continue;
      }
      if (x === "dois" && /^toque/.test(w[i + 1] || "")) { out.push(x); continue; }
      if (UNITS[x] !== undefined) {
        const prev = out[out.length - 1] || "";
        const ambiguous = x === "um" || x === "uma" || x === "meia";
        if (!ambiguous || NUM_CTX.test(prev) || /^\d+$/.test(prev) === false && w.length === 1) { out.push(String(UNITS[x])); continue; }
      }
      out.push(x);
    }
    return out.join(" ");
  }

  /** Fonética simplificada do português (para nomes). */
  function phon(word) {
    let w = strip(word.toLowerCase()).replace(/[^a-z]/g, "");
    w = w.replace(/^h/, "").replace(/ph/g, "f").replace(/th/g, "t").replace(/ch|sh/g, "x").replace(/lh/g, "li").replace(/nh/g, "ni")
      .replace(/qu([ei])/g, "k$1").replace(/gu([ei])/g, "g$1").replace(/c([ei])/g, "s$1").replace(/ç/g, "s").replace(/c/g, "k").replace(/q/g, "k")
      .replace(/ss/g, "s").replace(/([aeiou])s([aeiou])/g, "$1z$2").replace(/w/g, "v").replace(/y/g, "i").replace(/k+/g, "k")
      .replace(/(.)\1+/g, "$1").replace(/[aeiou]+$/, (m) => m[0]).replace(/m$/, "n").replace(/l$/, "u");
    return w;
  }
  function lev(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  function jw(a, b) {
    if (a === b) return 1;
    const md = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
    const am = [], bm = new Array(b.length).fill(false);
    let mt = 0;
    for (let i = 0; i < a.length; i++) for (let j = Math.max(0, i - md); j < Math.min(b.length, i + md + 1); j++) if (!bm[j] && a[i] === b[j]) { am[i] = true; bm[j] = true; mt++; break; }
    if (!mt) return 0;
    let k = 0, tr = 0;
    for (let i = 0; i < a.length; i++) if (am[i]) { while (!bm[k]) k++; if (a[i] !== b[k]) tr++; k++; }
    const j = (mt / a.length + mt / b.length + (mt - tr / 2) / mt) / 3;
    let p = 0; while (p < 4 && a[p] && a[p] === b[p]) p++;
    return j + p * 0.1 * (1 - j);
  }
  function sim(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    const pa = phon(a), pb = phon(b);
    const s1 = jw(a, b), s2 = pa && pb ? (pa === pb ? 0.97 : jw(pa, pb) * 0.96) : 0;
    const s3 = 1 - lev(a, b) / Math.max(a.length, b.length);
    return Math.max(s1 * 0.97, s2, s3);
  }

  /* ----------------------------- léxico ----------------------------- */
  const L = [];
  const add = (tags, ...phrases) => phrases.forEach((p) => L.push([p, tags]));
  // ataque
  add({ sk: "Ataque" }, "ataque", "ataca", "atacou", "atacar", "atacando", "atacante", "cortada", "cortou", "corta", "bateu", "bate", "pancada", "paulada", "porrada", "chicotada", "tapa", "finalizou", "finalizacao", "bola de ataque");
  add({ sk: "Ataque", r: "p" }, "matou", "matou a bola", "cravou", "enterrou", "pregou", "explodiu", "ataque ponto", "ponto de ataque", "kill", "chapou", "colocou no chao", "no chao");
  add({ sk: "Ataque", d: "largada" }, "largada", "largou", "deixadinha", "deu uma largada", "colocada", "colocou");
  add({ sk: "Ataque", r: "p", d: "explorou" }, "explorou", "explorou o bloqueio", "usou o bloqueio", "explorando o bloqueio", "na mao do bloqueio e fora", "explorou bloqueio");
  add({ sk: "Ataque", d: "diagonal" }, "diagonal", "na diagonal");
  add({ sk: "Ataque", d: "paralela" }, "paralela", "na paralela", "corredor");
  add({ sk: "Ataque", d: "pipe" }, "pipe", "paipe", "païpe", "bola de fundo", "ataque de fundo", "fundo de quadra");
  add({ sk: "Ataque", d: "rapida" }, "china", "chutada", "bola de tempo", "tempo frente", "tempo costas", "bola rapida", "meio rapido", "bola de meio", "ataque de meio", "uma", "bola um");
  add({ sk: "Ataque", d: "segunda" }, "de segunda", "bola de segunda", "segunda bola", "atacou de segunda", "matou de segunda");
  add({ sk: "Ataque", r: "e", d: "bloqueado" }, "foi bloqueado", "foi bloqueada", "tomou toco", "tomou um toco", "levou toco", "levou um toco", "tomou bloqueio", "bloquearam", "toco nele", "toco nela", "pararam no bloqueio", "parou no bloqueio", "ataque bloqueado", "bloqueado");
  add({ r: "e", d: "rede" }, "na rede", "rede", "bateu na rede", "parou na rede", "no filo");
  add({ r: "e", d: "fora" }, "fora", "pra fora", "para fora", "na antena", "antena", "out", "foi fora", "saiu", "longa", "passou da linha");
  // saque
  add({ sk: "Saque" }, "saque", "sacou", "saca", "sacando", "servico", "sacador", "sacada");
  add({ sk: "Saque", r: "p" }, "ace", "eis", "ase", "aice", "ace direto", "ponto de saque", "saque direto", "saque ponto", "ace nele", "ace nela");
  add({ sk: "Saque", d: "viagem" }, "viagem", "saque viagem", "saque viagem ao fundo", "viagem ao fundo");
  add({ sk: "Saque", d: "flutuante" }, "flutuante", "saque flutuante", "saque tatico", "saque por baixo", "jornada", "saque jornada");
  add({ sk: "Saque", r: "e" }, "errou o saque", "erro de saque", "saque errado", "saque fora", "saque na rede", "perdeu o saque", "saque longo", "errou saque", "saque na antena", "queimou o saque", "pisou no saque");
  add({ sk: "Saque", r: "j" }, "saque entrou", "saque em jogo", "passou o saque", "saque bom", "saque passou");
  // passe / recepção
  add({ sk: "Passe" }, "passe", "recepcao", "recebeu", "recebe", "recepcionou", "passou", "passando", "deu o passe");
  add({ sk: "Passe", g: "A" }, "passe na mao", "na mao", "passe perfeito", "na cabeca do levantador", "passe redondo", "passe excelente", "passe otimo", "passe a");
  add({ sk: "Passe", g: "B" }, "passe bom", "passe razoavel", "passe medio", "passe ok", "passe b");
  add({ sk: "Passe", g: "C" }, "passe ruim", "passe quebrado", "quebrou o passe", "passe longe", "passe afastado", "passe torto", "passe de graca", "passe fora da rede", "passe c", "passe baixo");
  add({ sk: "Passe", r: "e" }, "errou o passe", "passe errado", "erro de passe", "tomou ace", "levou ace", "tomou um ace", "levou um ace", "furou o passe", "errou a recepcao");
  // levantamento
  add({ sk: "Levantamento" }, "levantamento", "levantou", "levantada", "levanta", "levantando", "distribuiu", "levantador", "levantadora");
  add({ sk: "Levantamento", g: "A" }, "levantamento perfeito", "levantamento a", "levantou perfeito", "bola perfeita");
  add({ sk: "Levantamento", g: "C" }, "levantamento ruim", "levantamento c", "levantou mal", "bola ruim");
  add({ sk: "Levantamento", r: "e", d: "falta" }, "dois toques", "duplo toque", "conducao", "carregada", "carregou", "erro de levantamento", "errou o levantamento");
  // defesa
  add({ sk: "Defesa", r: "j" }, "defesa", "defendeu", "defende", "defendendo", "peixinho", "salvou", "salvamento", "segurou", "pegou", "levantou a bola", "tirou", "buscou", "recuperou", "cobertura", "cobriu");
  add({ sk: "Defesa", r: "e" }, "nao defendeu", "errou a defesa", "furou", "deixou cair", "erro de defesa", "passou entre");
  add({ sk: "Defesa", d: "manchete" }, "manchete");
  // bloqueio
  add({ sk: "Bloqueio" }, "bloqueio", "bloqueou", "toco", "deu toco", "deu um toco", "fechou", "fechou o bloqueio", "bloqueio ponto", "ponto de bloqueio", "tocou", "stuff");
  add({ sk: "Bloqueio", r: "j", d: "amorteceu" }, "amorteceu", "amortecimento", "bloqueio amorteceu", "amorteceu no bloqueio", "tocou no bloqueio", "bloqueio defensivo", "bloqueio passou");
  add({ r: "e", d: "falta" }, "invadiu", "invasao", "toque na rede", "tocou na rede", "pisou", "pisou na linha", "pe na linha", "falta de rede", "rede no bloqueio");
  // toque
  add({ sk: "Toque" }, "toque", "toque de bola", "toque por cima", "toque de graca", "freeball", "free ball", "bola de graca");
  // resultados
  add({ r: "p" }, "ponto", "pontuou", "fez ponto", "fez o ponto", "marcou", "certo", "acertou", "pontaco", "golaco", "bola no chao", "ponto pra ele", "ponto pra ela");
  add({ r: "e" }, "erro", "errou", "falhou", "errado", "errada", "vacilou", "isolou");
  add({ r: "j" }, "em jogo", "jogo", "continua", "segue", "segue o jogo", "bola em jogo", "entrou", "defenderam", "manteve", "mantem", "seguiu", "rolou", "nao pontuou");
  // lados
  add({ side: "us" }, "nosso", "nossa", "nos", "pra nos", "para nos", "nosso time", "meu time", "do nosso lado", "time da casa", "a gente", "pra gente");
  add({ side: "them" }, "deles", "eles", "adversario", "adversaria", "do adversario", "do adversaria", "time adversario", "pra eles", "para eles", "outro time", "visitante", "do outro lado", "rival");

  // índice: frase → tags, ordenado por tamanho (maior primeiro)
  let LEX = [];
  function buildLex(custom) {
    LEX = L.concat((custom || []).filter((c) => c.phrase && c.tags).map((c) => [norm(c.phrase), c.tags]))
      .map(([p, t]) => [p.split(" "), t, p])
      .sort((a, b) => b[0].length - a[0].length);
  }
  buildLex();

  const LETTER = { a: "a", o: "o", oh: "o", ze: "z", z: "z", be: "b", b: "b", ce: "c", c: "c", de: "d", d: "d", e: "e", efe: "f", f: "f", ge: "g", g: "g", gue: "g", aga: "h", h: "h", i: "i", jota: "j", j: "j", ka: "k", k: "k", ele: "l", l: "l", eme: "m", m: "m", ene: "n", n: "n", pe: "p", p: "p", que: "q", q: "q", erre: "r", r: "r", esse: "s", s: "s", te: "t", t: "t", u: "u", ve: "v", v: "v", xis: "x", x: "x", ipsilon: "y", y: "y" };
  const GRADE_TOK = { a: "A", b: "B", be: "B", c: "C", ce: "C", se: "C" };
  const FILLER = new Set(["o", "a", "os", "as", "do", "da", "de", "no", "na", "um", "uma", "foi", "e", "que", "pra", "para", "com", "ele", "ela", "ai", "la", "aqui", "agora", "entao", "tipo", "bola", "mais", "muito", "bem", "esse", "essa", "isso"]);

  /* --------------------------- jogadores --------------------------- */
  function playerKeys(p) {
    const name = norm(p.name || "");
    const parts = name.split(" ").filter(Boolean);
    const keys = [];
    if (parts[0]) keys.push({ w: [parts[0]], init: parts[1]?.[0] || (p.init ? strip(p.init.toLowerCase())[0] : null), kind: "first" });
    if (parts.length > 1) keys.push({ w: parts, kind: "full" });
    if (parts.length > 1 && parts[parts.length - 1].length > 2) keys.push({ w: [parts[parts.length - 1]], kind: "last" });
    for (const n of p.nick || []) { const nn = norm(n); if (nn) keys.push({ w: nn.split(" "), kind: "nick" }); }
    return keys;
  }

  /** Encontra menções a jogadores no array de tokens. */
  function findPlayers(tokens, players, ctx) {
    const hits = [];
    const used = new Set();
    // números ("camisa 7", "7")
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (!/^\d{1,2}$/.test(t)) continue;
      const prev = tokens[i - 1];
      if (prev === "placar" || prev === "aos" || prev === "ao" || tokens[i + 1] === "a" && /^\d+$/.test(tokens[i + 2] || "")) continue;
      if (prev === "a" && /^\d+$/.test(tokens[i - 2] || "")) continue;
      const cands = players.filter((p) => String(p.num || "") === t);
      if (cands.length) {
        const p = pickBest(cands, ctx);
        hits.push({ i, len: 1, p, s: cands.length > 1 ? 0.6 : 1, amb: cands.length > 1 });
        used.add(i);
      }
    }
    // nomes / apelidos / iniciais
    for (let i = 0; i < tokens.length; i++) {
      if (used.has(i)) continue;
      const t = tokens[i];
      if (t.length < 2 || FILLER.has(t) || /^\d+$/.test(t)) continue;
      let best = null;
      for (const p of players) {
        for (const k of playerKeys(p)) {
          const win = tokens.slice(i, i + k.w.length);
          if (win.length !== k.w.length) continue;
          const s = k.w.length === 1 ? sim(win[0], k.w[0]) : win.reduce((a, w, j) => a + sim(w, k.w[j]), 0) / k.w.length;
          const thr = k.w[0].length <= 3 ? 0.95 : 0.84;
          if (s < thr) continue;
          let score = s + (k.kind === "full" ? 0.05 : 0) + (k.kind === "nick" ? 0.03 : 0);
          let len = k.w.length;
          // inicial falada depois do primeiro nome ("Matheus ó", "Matheus zê")
          const nx = tokens[i + len];
          const L2 = nx && LETTER[nx];
          if (k.kind === "first" && L2) {
            if (k.init === L2) { score += 0.2; len += 1; }
            else if (k.init) score -= 0.15;
          }
          if (!best || score > best.s + 1e-6) best = { i, len, p, s: score, ties: [p] };
          else if (Math.abs(score - best.s) < 1e-6 && best.p.id !== p.id) best.ties.push(p);
        }
      }
      if (best) {
        if (best.ties.length > 1) { best.p = pickBest(best.ties, ctx); best.amb = true; best.s -= 0.25; }
        hits.push(best);
        for (let j = i; j < i + best.len; j++) used.add(j);
        i += best.len - 1;
      }
    }
    return hits.sort((a, b) => a.i - b.i);
  }
  function pickBest(cands, ctx) {
    const on = new Set(ctx.onCourt || []);
    return cands.find((p) => p.id === ctx.selected) || cands.find((p) => on.has(p.id)) || cands[0];
  }

  /** Marca conceitos do léxico. Retorna array de {i,len,tags}. */
  function findConcepts(tokens, skip) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      if (skip.has(i)) continue;
      let hit = null;
      for (const [w, tags] of LEX) {
        if (w.length > tokens.length - i) continue;
        let okk = true;
        for (let j = 0; j < w.length; j++) if (tokens[i + j] !== w[j] || skip.has(i + j)) { okk = false; break; }
        if (okk) { hit = { i, len: w.length, tags }; break; }
      }
      if (!hit && tokens[i].length >= 5) {
        // tolerância a pequenas falhas de transcrição em palavras longas
        let b = null;
        for (const [w, tags] of LEX) if (w.length === 1 && w[0].length >= 5) { const s = jw(tokens[i], w[0]); if (s >= 0.92 && (!b || s > b.s)) b = { s, tags }; }
        if (b) hit = { i, len: 1, tags: b.tags };
      }
      if (hit) { out.push(hit); i += hit.len - 1; }
    }
    return out;
  }

  /* ---------------------------- comandos ---------------------------- */
  const RX = {
    undo: /^(desfaz|desfazer|desfaca|errei|anula|anular|volta|voltar|volta lance|cancela|cancelar|apaga|apagar|corrige)( (isso|o ultimo|ultimo|a ultima|lance|ponto))?$/,
    yes: /^(confirma|confirmo|confirmar|confirmado|sim|isso|pode|positivo|isso mesmo|certo|correto)$/,
    no: /^(nao|negativo|errado nao|deixa|esquece)$/,
    endMatch: /\b((encerra|encerrar|finaliza|finalizar|termina|terminar|fecha|fechar|acaba|acabar) (o |a )?(partida|jogo)|fim (de|do|da) (jogo|partida)|(jogo|partida) (acabou|acabo|terminou|encerrou)|acabou (o |a )?(jogo|partida))\b/,
    endSet: /\b(fim (de|do) set|(encerra|encerrar|finaliza|finalizar|fecha|fechar|termina|terminar|acaba|acabar) (o |a )?set|(set) (acabou|terminou|encerrou)|acabou (o )?set)\b/,
    inv: /\b(inversao|inverte|inverter|faz a inversao)\b/,
    score: /\bplacar (\d{1,2}) a (\d{1,2})\b/,
    query: /^(consulta|pergunta|quanto (ta|esta|e)|como (ta|esta)|quem (ta|esta|e o|e a)? ?sacando|quem saca|qual (o|e o) placar|me fala|fala)\b/,
    alert: /\b(avisa|avise|aviso|alerta|alertar|lembra|lembre)\b/,
    rot: /\b(roda|rodar|gira|girar|rodizio|rodiziar)\b( (nosso|nos|o nosso|deles|adversario))?$/,
    timeout: /\b(pedido de tempo|pede tempo|pediu tempo|tempo tecnico|tempo nosso|tempo deles|tempo adversario|tempo do adversario|tempo pra eles|tempo pra nos|tempo)\b/,
    sub: /\b(entra|entrou|sai|saiu|no lugar d[eoa]|troca|trocar|substitui|substituicao|substituir|pelo|pela)\b/,
  };

  function interpret(raw, ctx) {
    const text = norm(raw);
    if (!text) return { kind: "none", reason: "Não entendi", text };
    const players = ctx.players || [];
    if (RX.yes.test(text)) return exec({ type: "yes" }, "Confirmado", text);
    if (RX.no.test(text)) return exec({ type: "no" }, "Cancelado", text);
    if (RX.undo.test(text)) return exec({ type: "undo" }, "Desfazer último lance", text);

    // consultas
    if (RX.query.test(text)) return { kind: "exec", cmd: queryCmd(text, players, ctx), summary: "Consulta", text, conf: 0.9 };
    // avisos ("avisa aos 20")
    if (RX.alert.test(text)) {
      if (/\b(cancela|cancelar|tira|desliga|sem)\b/.test(text)) return exec({ type: "alert", target: null }, "Aviso cancelado", text);
      const m = text.match(/\b(\d{1,2})\b/);
      if (m) return exec({ type: "alert", target: +m[1] }, `Aviso aos ${m[1]}`, text);
    }
    if (RX.endMatch.test(text)) return { kind: "confirm", cmd: { type: "endMatch" }, summary: "Encerrar a partida", text, conf: 0.9 };
    if (RX.endSet.test(text)) return { kind: "confirm", cmd: { type: "endSet" }, summary: "Encerrar o set", text, conf: 0.9 };
    const sc = text.match(RX.score);
    if (sc) return { kind: "confirm", cmd: { type: "score", us: +sc[1], them: +sc[2] }, summary: `Ajustar placar para ${sc[1]} a ${sc[2]}`, text, conf: 0.9 };
    if (RX.inv.test(text)) return exec({ type: "inv", side: /deles|adversario/.test(text) ? "them" : "us" }, "Inversão do 5x1", text);

    const tokens = text.split(" ");
    const hits = findPlayers(tokens, players, ctx);

    // substituição: precisa de dois jogadores
    if (RX.sub.test(text) && hits.length >= 2) {
      const r = subCmd(text, tokens, hits, ctx);
      if (r) return r;
    }
    // rodar rodízio manualmente
    if (RX.rot.test(text) && !hits.length) return { kind: "confirm", cmd: { type: "rot", side: /deles|adversario/.test(text) ? "them" : "us" }, summary: "Girar o rodízio", text, conf: 0.8 };
    // pedido de tempo ("tempo" sozinho ou com lado; "bola de tempo" é ataque)
    if (RX.timeout.test(text) && !hits.length && !/\b(bola de tempo|tempo frente|tempo costas|ataque|atacou)\b/.test(text)) {
      if (/^(consulta )?tempo de jogo/.test(text)) return { kind: "exec", cmd: { type: "query", q: "tempo" }, summary: "Consulta", text, conf: 0.9 };
      return exec({ type: "timeout", side: /deles|adversario|eles|pra eles/.test(text) ? "them" : "us" }, "Pedido de tempo", text);
    }

    // ações de jogo (uma ou várias na mesma fala)
    const skip = new Set();
    for (const h of hits) for (let j = h.i; j < h.i + h.len; j++) skip.add(j);
    const concepts = findConcepts(tokens, skip);
    const segs = segment(tokens, hits, concepts);
    if (!segs.length) return { kind: "none", reason: "Não reconheci a jogada", text };
    const cmds = [];
    let minConf = 1;
    let pending = null;
    segs.forEach((sg, idx) => {
      const last = idx === segs.length - 1;
      const r = segCmd(sg, ctx, last, segs.length > 1, text);
      if (!r) return;
      if (r.pending) { pending = r; return; }
      cmds.push(r.cmd);
      minConf = Math.min(minConf, r.conf);
    });
    if (!cmds.length && pending) return { kind: "pending", player: pending.player, skill: pending.skill, side: pending.side, summary: `${label(pending.player)} · ${pending.skill}… diga o resultado`, text };
    if (!cmds.length) return { kind: "none", reason: "Faltou o jogador ou a jogada", text };
    const summary = cmds.map(describe).join(" → ");
    const kind = minConf >= 0.75 ? "exec" : minConf >= 0.5 ? "confirm" : "none";
    if (kind === "none") return { kind, reason: "Pouca certeza", text, summary };
    return { kind, cmds, cmd: cmds[0], summary, text, conf: minConf };
  }
  const exec = (cmd, summary, text) => ({ kind: "exec", cmd, cmds: [cmd], summary, text, conf: 1 });

  /** Divide a fala em trechos: cada jogador começa um trecho novo. */
  function segment(tokens, hits, concepts) {
    const items = [
      ...hits.map((h) => ({ i: h.i, type: "p", h })),
      ...concepts.map((c) => ({ i: c.i, type: "c", c })),
    ].sort((a, b) => a.i - b.i);
    const segs = [];
    let cur = null;
    for (const it of items) {
      if (it.type === "p") {
        if (cur && !cur.player) { cur.player = it.h; continue; } // "ataque Matheus ponto" → mesmo trecho
        cur = { player: it.h, tags: [] }; segs.push(cur);
      } else {
        if (!cur) { cur = { player: null, tags: [] }; segs.push(cur); }
        // novo fundamento num trecho que já tem fundamento e resultado → começa outro trecho sem jogador
        const hasSk = cur.tags.some((t) => t.sk), hasR = cur.tags.some((t) => t.r);
        if (it.c.tags.sk && hasSk && hasR && !it.c.tags.r) { cur = { player: null, tags: [] }; segs.push(cur); }
        cur.tags.push(it.c.tags);
      }
    }
    return segs;
  }

  function segCmd(sg, ctx, last, chained, text) {
    const t = {};
    for (const x of sg.tags) {
      if (x.sk && !t.sk) t.sk = x.sk;
      if (x.sk && t.sk !== x.sk && x.r && !t.r && x.sk === "Ataque" && x.d === "bloqueado") { t.sk = "Ataque"; }
      if (x.r && !t.r) t.r = x.r;
      if (x.g) t.g = x.g;
      if (x.d && !t.d) t.d = x.d;
      if (x.side) t.side = x.side;
    }
    // "foi bloqueado"/"tomou toco" sempre vira erro de ataque de quem atacou
    if (sg.tags.some((x) => x.d === "bloqueado")) { t.sk = "Ataque"; t.r = "e"; t.d = "bloqueado"; }
    if (t.sk === "Defesa" && t.d === "manchete") { t.sk = ctx.serving === "them" && !ctx.rallyHasPass ? "Passe" : "Defesa"; delete t.d; }
    // nota falada solta ("Matheus passe B")
    if (!t.g && (t.sk === "Passe" || t.sk === "Levantamento")) {
      const m = text.match(new RegExp("\\b(passe|recepcao|levantamento|levantou|nota|manchete)( foi)? (a|b|be|c|ce|se)\\b"));
      if (m) t.g = GRADE_TOK[m[3]];
    }
    const p = sg.player?.p || null;
    let conf = sg.player ? Math.min(1, sg.player.s) : 1;
    let side = t.side === "them" && ctx.themPlayers?.length && !p ? "them" : "us";

    // ponto/erro sem jogador → ponto rápido
    if (!p) {
      if (!t.sk && (t.r === "p" || t.r === "e")) {
        // "erro deles" = ponto nosso; "ponto deles" = ponto deles
        const to = t.r === "p" ? (t.side || "us") : t.side === "them" ? "us" : "them";
        const why = t.r === "e" && t.side === "them" ? "Erro do adversário" : null;
        return { cmd: { type: "point", to, why }, conf: 0.95 };
      }
      if (t.side && !t.sk && !t.r && /^(ponto )?(nosso|nossa|deles|adversario|pra nos|pra eles|virada|nos|eles)$/.test(text)) return { cmd: { type: "point", to: t.side }, conf: 0.9 };
      if (/^virada$/.test(text)) return { cmd: { type: "point", to: "us" }, conf: 0.9 };
      // fundamento sem jogador: saque → sacador; ponto de bloqueio/ataque sem nome → ponto rápido classificado
      if (t.sk === "Saque" && ctx.serverId && ctx.serving === "us") {
        const sp = (ctx.players || []).find((x) => x.id === ctx.serverId);
        if (sp) return { cmd: { type: "stat", side: "us", player: sp, sk: "Saque", r: t.r || "j", d: t.d }, conf: 0.85 };
      }
      if (t.sk && (t.r === "p" || (t.sk === "Bloqueio" && !t.r))) return { cmd: { type: "point", to: t.side === "them" ? "them" : "us", why: t.sk }, conf: 0.85 };
      if (t.sk && t.r === "e") return { cmd: { type: "point", to: t.side === "them" ? "us" : "them", why: t.side === "them" ? "Erro do adversário" : null }, conf: 0.8 };
      if (ctx.memory && t.r) { // completa ação pendente ("Matheus ataque" … "ponto")
        const mp = (ctx.players || []).find((x) => x.id === ctx.memory.pid);
        if (mp) return { cmd: { type: "stat", side: "us", player: mp, sk: ctx.memory.sk, r: t.r, g: t.g, d: t.d }, conf: 0.9 };
      }
      return null;
    }
    if (sg.player.amb) conf = Math.min(conf, 0.6);
    // jogador sem fundamento
    if (!t.sk) {
      if (t.d === "falta") t.sk = "Bloqueio";
      else if (ctx.memory?.pid === p.id && ctx.memory.sk) t.sk = ctx.memory.sk;
      else if (t.r === "p" || t.d === "largada" || t.d === "fora" || t.d === "rede") {
        t.sk = p.id === ctx.serverId && ctx.serving === "us" && !ctx.rallyStarted ? "Saque" : "Ataque";
        if (t.r === "p" || t.d === "fora" || t.d === "rede") conf = Math.min(conf, t.d ? 0.8 : 0.7);
      } else if (t.r === "e") { t.sk = p.id === ctx.serverId && ctx.serving === "us" && !ctx.rallyStarted ? "Saque" : "Ataque"; conf = Math.min(conf, 0.6); }
      else if (t.g && ctx.serving === "them" && !ctx.rallyHasPass) t.sk = "Passe";
      else return { pending: true, player: p, skill: null, side };
    }
    if (t.d === "fora" || t.d === "rede") t.r = t.r === "j" ? "j" : "e";
    if (!t.r) {
      if (t.sk === "Ataque") { if (!last) t.r = "j"; else if (t.d === "largada") return { pending: true, player: p, skill: t.sk, side }; else return { pending: true, player: p, skill: t.sk, side }; }
      else if (t.sk === "Bloqueio") t.r = chained && !last ? "j" : "p";
      else t.r = "j";
    }
    // no meio de uma narração, bloqueio que "pontua" vira amortecido
    if (chained && !last && t.sk === "Bloqueio" && t.r === "p") { t.r = "j"; t.d = "amorteceu"; }
    if ((t.sk === "Passe" || t.sk === "Levantamento") && t.r !== "e" && !t.g) t.g = "B";
    if (t.sk === "Passe" || t.sk === "Levantamento") { if (t.r === "p") t.r = "j"; }
    return { cmd: { type: "stat", side, player: p, sk: t.sk, r: t.r, g: t.g, d: t.d }, conf };
  }

  function subCmd(text, tokens, hits, ctx) {
    const on = new Set(ctx.onCourt || []);
    let inP = null, outP = null;
    const idx = (re) => { const m = tokens.findIndex((t) => re.test(t)); return m; };
    const iEntra = idx(/^(entra|entrou)$/), iSai = idx(/^(sai|saiu)$/);
    const lugar = text.match(/no lugar d[eoa]/);
    const troca = /^(troca|trocar|substitui|substituir)$/.test(tokens[0]) || /\b(troca|substitui)\b/.test(text);
    const nearest = (i) => hits.reduce((b, h) => (h.i > i && (!b || h.i < b.i) ? h : b), null);
    if (iEntra >= 0 && iSai >= 0) { inP = nearest(iEntra)?.p; outP = nearest(iSai)?.p; }
    else if (lugar) { inP = hits[0].p; outP = hits[1].p; }
    else if (troca) { // "troca Y por X": sai Y, entra X
      outP = hits[0].p; inP = hits[1].p;
    } else if (iEntra >= 0) { inP = nearest(iEntra)?.p; outP = hits.find((h) => h.p.id !== inP?.id)?.p; }
    if (!inP || !outP || inP.id === outP.id) return null;
    // se o "que sai" não está em quadra e o "que entra" está, inverte
    if (!on.has(outP.id) && on.has(inP.id)) [inP, outP] = [outP, inP];
    const conf = on.has(outP.id) && !on.has(inP.id) ? 0.95 : 0.6;
    return { kind: conf >= 0.75 ? "exec" : "confirm", cmd: { type: "sub", inP, outP }, cmds: [{ type: "sub", inP, outP }], summary: `Entra ${label(inP)}, sai ${label(outP)}`, text, conf };
  }

  function queryCmd(text, players, ctx) {
    const q = text.replace(/^(consulta|pergunta)\s*/, "");
    const hits = findPlayers(q.split(" "), players, ctx);
    if (hits.length) return { type: "query", q: "atleta", player: hits[0].p };
    if (/sacando|saca|sacador/.test(q)) return { type: "query", q: "sacador" };
    if (/\bsets?\b|parcial/.test(q)) return { type: "query", q: "sets" };
    if (/rotacao|rodizio|quadra|posic/.test(q)) return { type: "query", q: "rotacao" };
    if (/tempo|duracao|relogio/.test(q)) return { type: "query", q: "tempo" };
    if (/(mais pontos|artilheir|quem (mais )?pontu|destaque)/.test(q)) return { type: "query", q: "artilheiro" };
    if (/passe|recepcao/.test(q)) return { type: "query", q: "passe" };
    if (/saque/.test(q)) return { type: "query", q: "saque" };
    if (/ataque/.test(q)) return { type: "query", q: "ataque" };
    if (/erro/.test(q)) return { type: "query", q: "erros" };
    if (/side ?out|virada|k1|k 1/.test(q)) return { type: "query", q: "sideout" };
    if (/ultim/.test(q)) return { type: "query", q: "ultimo" };
    return { type: "query", q: "placar" };
  }

  const label = (p) => (p ? (p.num ? `#${p.num} ${p.name}` : p.name) : "?");
  const RES = { p: "ponto", j: "em jogo", e: "erro" };
  const DET = { bloqueado: "bloqueado", fora: "fora", rede: "na rede", largada: "largada", explorou: "explorou o bloqueio", amorteceu: "amorteceu", pipe: "pipe", diagonal: "diagonal", paralela: "paralela", segunda: "de segunda", rapida: "bola rápida", falta: "falta", viagem: "viagem", flutuante: "flutuante" };
  function describe(c) {
    switch (c.type) {
      case "stat": {
        const res = c.sk === "Saque" && c.r === "p" ? "ace" : c.sk === "Bloqueio" && c.r === "p" ? "ponto" : RES[c.r];
        return `${label(c.player)} · ${c.sk}${c.g ? " " + c.g : ""}${c.d && DET[c.d] ? " (" + DET[c.d] + ")" : ""} · ${res}`;
      }
      case "point": return c.to === "us" ? "Ponto nosso" + (c.why ? ` (${c.why})` : "") : "Ponto deles" + (c.why ? ` (${c.why})` : "");
      case "sub": return `Entra ${label(c.inP)}, sai ${label(c.outP)}`;
      case "timeout": return c.side === "us" ? "Tempo nosso" : "Tempo deles";
      default: return c.type;
    }
  }

  /** Escolhe a melhor entre as alternativas que o reconhecedor devolve. */
  function interpretBest(alts, ctx) {
    let best = null;
    const rank = { exec: 3, confirm: 2, pending: 1, none: 0 };
    for (const a of alts) {
      const r = interpret(a, ctx);
      if (!best || rank[r.kind] > rank[best.kind] || (rank[r.kind] === rank[best.kind] && (r.conf || 0) > (best.conf || 0))) best = r;
      if (best.kind === "exec" && best.conf >= 0.95) break;
    }
    return best;
  }

  return { norm, phon, sim, interpret, interpretBest, describe, label, buildLex, LETTER };
})();


