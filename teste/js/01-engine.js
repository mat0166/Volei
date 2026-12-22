/* ===================== MOTOR DO JOGO =====================
   Tudo é evento. O estado (placar, saque, rodízio, escalação,
   substituições, tempos) é sempre RECALCULADO a partir da lista
   de eventos. Desfazer = remover o último grupo de eventos.
   ========================================================== */
const E = (() => {
  const ROLES = ["S", "O1", "M1", "OP", "O2", "M2"]; // P1..P6 quando o levantador está em P1
  const ROLE_NAME = { S: "Levantador", O1: "Ponteiro 1", M1: "Central 1", OP: "Oposto", O2: "Ponteiro 2", M2: "Central 2", L: "Líbero" };
  const ROLE_SHORT = { S: "LEV", O1: "PON", M1: "CEN", OP: "OPO", O2: "PON", M2: "CEN", L: "LIB" };
  const KIND = { S: "S", O1: "OH", O2: "OH", M1: "MB", M2: "MB", OP: "OP", L: "L" };
  const POS_LABEL = { S: "Levantador", OH: "Ponteiro", MB: "Central", OP: "Oposto", L: "Líbero" };
  const SKILLS = ["Ataque", "Saque", "Passe", "Levantamento", "Defesa", "Bloqueio", "Toque"];
  const GRADED = { Passe: 1, Levantamento: 1 };
  const mod6 = (n) => ((n % 6) + 6) % 6;
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  const other = (s) => (s === "us" ? "them" : "us");
  const clone = (o) => JSON.parse(JSON.stringify(o ?? null));

  const setterPos = (start, rot) => mod6((start || 1) - 1 - rot) + 1;
  function rolesAt(start, rot) {
    const k = setterPos(start, rot) - 1;
    return Array.from({ length: 6 }, (_, p) => ROLES[mod6(p - k)]);
  }
  const isBack = (pos) => pos === 1 || pos === 5 || pos === 6;

  /** Quem ocupa cada posição P1..P6 (índice 0..5), aplicando o líbero. */
  function courtOf(lu, rot, serving, cfg) {
    const roles = rolesAt(lu.start, rot);
    const hasL = !!lu.L && cfg.liberoAuto !== false;
    const single = !!lu.single;
    const central = lu.M1 || lu.M2;
    return roles.map((role, i) => {
      const pos = i + 1;
      const mid = role === "M1" || role === "M2";
      let pid = single && mid ? central : lu[role];
      let lib = false;
      if (mid && isBack(pos) && hasL) {
        const middleServes = single ? !!lu.midServes : lu.midServes !== false;
        const keepMiddle = pos === 1 && serving && middleServes;
        if (!keepMiddle) { pid = lu.L; lib = true; }
      } else if (single && mid && isBack(pos) && !hasL) {
        pid = null; // sem líbero no 5x1 adaptado: posição vazia
      }
      return { pos, role, pid: pid || null, lib, kind: lib ? "L" : KIND[role] };
    });
  }

  function setTarget(cfg, idx) {
    const bo = cfg.bestOf;
    if (bo > 1 && idx === bo - 1) return cfg.deciderTarget || 15;
    return cfg.target || 25;
  }
  const setsNeeded = (cfg) => (cfg.bestOf > 0 ? Math.ceil(cfg.bestOf / 2) : Infinity);

  /** Ponto gerado por uma ação. */
  function pointOf(ev) {
    if (ev.t === "pt") return ev.to;
    if (ev.t !== "act") return null;
    if (ev.r === "p") return ev.side;
    if (ev.r === "e") return other(ev.side);
    return null;
  }

  /* ------------------------------ replay ------------------------------ */
  function replay(m) {
    const cfg = m.config;
    const st = {
      sets: [], cur: -1, serving: cfg.firstServe || "us", rot: { us: 0, them: 0 },
      lu: { us: clone(m.lineup.us), them: clone(m.lineup.them) },
      subs: [], tos: [], finished: false, rallies: [], rally: null,
      nextServe: cfg.firstServe || "us", waitingSet: true, lastPointEv: null,
    };
    const startSet = (serve, lus) => {
      st.cur += 1;
      st.serving = serve;
      st.rot = { us: 0, them: 0 };
      if (lus?.us) st.lu.us = clone(lus.us);
      if (lus?.them) st.lu.them = clone(lus.them);
      st.sets.push({ us: 0, them: 0, done: false, win: null, serve0: serve, lu: { us: clone(st.lu.us), them: clone(st.lu.them) } });
      st.subs.push({ us: 0, them: 0 });
      st.tos.push({ us: 0, them: 0 });
      st.waitingSet = false;
      openRally();
    };
    const safeCourt = (s) => { try { return courtOf(st.lu[s], st.rot[s], st.serving === s, cfg).map((x) => x.pid || null); } catch { return []; } };
    const openRally = () => {
      st.rally = {
        i: st.rallies.length, set: st.cur, server: st.serving, evs: [],
        sp: { us: setterPos(st.lu.us.start, st.rot.us), them: setterPos(st.lu.them.start, st.rot.them) },
        court: { us: safeCourt("us"), them: safeCourt("them") },
        before: { us: st.sets[st.cur].us, them: st.sets[st.cur].them },
      };
    };
    /* troca ou ajuste antes da bola em jogo: o rali aberto passa a valer com quem está mesmo em quadra */
    const syncCourt = () => { if (st.rally && !st.rally.evs.some((e) => e.t === "act")) st.rally.court = { us: safeCourt("us"), them: safeCourt("them") }; };
    const ensureSet = () => {
      if (st.finished) return false;
      if (st.cur < 0 || st.sets[st.cur].done) startSet(st.nextServe);
      return true;
    };
    const closeSet = (s, win) => {
      s.done = true; s.win = win;
      const w = { us: st.sets.filter((x) => x.win === "us").length, them: st.sets.filter((x) => x.win === "them").length };
      if (w.us >= setsNeeded(cfg) || w.them >= setsNeeded(cfg)) st.finished = true;
      st.nextServe = other(s.serve0);
      st.waitingSet = !st.finished;
      st.rally = null;
    };
    const point = (to, ev) => {
      const s = st.sets[st.cur];
      if (!s || s.done) return;
      const r = st.rally;
      r.win = to; r.endEv = ev.id; r.t1 = ev.ts;
      if (st.serving !== to) st.rot[to] += 1;
      s[to] += 1;
      r.after = { us: s.us, them: s.them };
      st.rallies.push(r);
      st.serving = to;
      st.lastPointEv = ev.id;
      const tgt = setTarget(cfg, st.cur);
      const hi = Math.max(s.us, s.them), diff = Math.abs(s.us - s.them);
      const cap = cfg.rule === "cap" ? tgt + (cfg.capPlus || 3) : Infinity;
      if ((hi >= tgt && diff >= 2) || hi >= cap) closeSet(s, s.us > s.them ? "us" : "them");
      else openRally();
    };
    const findRole = (lu, pid) => ROLES.find((r) => lu[r] === pid) || (lu.L === pid ? "L" : null);

    for (const ev of m.events) {
      if (ev.t === "setStart") {
        const s = st.sets[st.cur];
        if (s && !s.done && s.us + s.them === 0 && !st.rallies.some((r) => r.set === st.cur)) {
          st.sets.pop(); st.subs.pop(); st.tos.pop(); st.cur -= 1;
        }
        if (st.finished) continue;
        if (st.cur >= 0 && !st.sets[st.cur].done) continue; // set em andamento: ignora
        startSet(ev.serve || st.nextServe, ev.lu);
        continue;
      }
      if (ev.t === "end") { st.finished = true; st.rally = null; continue; }
      if (!ensureSet()) continue;
      const side = ev.side;
      switch (ev.t) {
        case "act":
        case "pt": {
          st.rally.evs.push(ev);
          const to = pointOf(ev);
          if (to) point(to, ev);
          break;
        }
        case "note":
          st.rally?.evs.push(ev);
          break;
        case "fix": {
          const s = st.sets[st.cur];
          s.us = Math.max(0, ev.us | 0); s.them = Math.max(0, ev.them | 0);
          if (ev.serve) st.serving = ev.serve;
          if (st.rally) { st.rally.before = { us: s.us, them: s.them }; st.rally.server = st.serving; }
          break;
        }
        case "sub": {
          const lu = st.lu[side];
          const role = findRole(lu, ev.out);
          if (!role) break;
          lu[role] = ev.in;
          if (!ev.adj) st.subs[st.cur][side] += 1;
          st.rally?.evs.push(ev);
          syncCourt();
          break;
        }
        case "swap": {
          const lu = st.lu[side];
          const ra = findRole(lu, ev.a), rb = findRole(lu, ev.b);
          if (ra && rb) { lu[ra] = ev.b; lu[rb] = ev.a; }
          st.rally?.evs.push(ev);
          syncCourt();
          break;
        }
        case "rot": { // ajuste manual do rodízio (sem ponto)
          st.rot[side] += ev.n || 1;
          if (st.rally) st.rally.sp[side] = setterPos(st.lu[side].start, st.rot[side]);
          syncCourt();
          break;
        }
        case "serve": // corrigir quem está sacando
          st.serving = ev.side;
          if (st.rally && !st.rally.evs.length) st.rally.server = ev.side;
          syncCourt();
          break;
        case "to":
          st.tos[st.cur][side] += 1;
          st.rally?.evs.push(ev);
          break;
        case "endSet": {
          const s = st.sets[st.cur];
          if (s && !s.done) closeSet(s, s.us === s.them ? null : s.us > s.them ? "us" : "them");
          break;
        }
      }
    }
    if (st.cur < 0) { st.sets.push({ us: 0, them: 0, done: false, win: null, serve0: st.nextServe, lu: clone(st.lu) }); st.cur = 0; st.subs.push({ us: 0, them: 0 }); st.tos.push({ us: 0, them: 0 }); st.serving = st.nextServe; st.waitingSet = true; st.rally = { i: 0, set: 0, server: st.serving, evs: [], sp: { us: st.lu.us.start, them: st.lu.them.start }, before: { us: 0, them: 0 } }; }
    st.won = { us: st.sets.filter((x) => x.win === "us").length, them: st.sets.filter((x) => x.win === "them").length };
    st.court = {
      us: courtOf(st.lu.us, st.rot.us, st.serving === "us", cfg),
      them: courtOf(st.lu.them, st.rot.them, st.serving === "them", cfg),
    };
    st.set = st.sets[st.cur];
    st.target = setTarget(cfg, st.cur);
    return st;
  }

  /* ------------------------- formações 5x1 -------------------------
     Coordenadas da NOSSA meia-quadra: x 0 (esquerda) → 9 (direita),
     y 0 (rede) → 9 (linha de fundo), olhando a rede de trás do time.
     Recepção: uma formação por rotação (posição do levantador),
     validada contra a regra de sobreposição.                        */
  const REC = {
    1: [[8.3, 8.0], [7.0, 5.4], [4.5, 1.0], [1.5, 1.0], [1.6, 5.6], [4.5, 6.1]],
    6: [[7.3, 6.0], [7.7, 1.0], [4.5, 1.0], [1.4, 5.1], [3.9, 6.2], [5.6, 3.0]],
    5: [[7.6, 6.0], [8.1, 1.0], [2.8, 5.1], [0.8, 0.8], [1.2, 2.6], [5.1, 6.2]],
    4: [[8.4, 8.0], [7.1, 5.1], [3.6, 1.0], [2.0, 0.8], [1.8, 5.6], [4.6, 6.1]],
    3: [[7.3, 6.0], [7.9, 1.0], [5.0, 0.8], [1.5, 5.1], [3.6, 6.1], [5.4, 7.9]],
    2: [[7.6, 6.0], [8.0, 0.8], [2.6, 5.1], [1.0, 1.0], [0.9, 7.9], [5.0, 6.1]],
  };
  const BASEPOS = [[7.5, 7.6], [7.5, 1.6], [4.5, 1.6], [1.5, 1.6], [1.5, 6.8], [4.5, 7.2]];
  const SERVER_SPOT = [7.6, 9.75];

  /** Verifica sobreposição (falta de posição) para coords por posição. */
  function overlapFaults(c) {
    const P = (n) => c[n - 1];
    const f = [];
    if (!(P(4)[0] < P(3)[0])) f.push("P4 deve estar à esquerda de P3");
    if (!(P(3)[0] < P(2)[0])) f.push("P3 deve estar à esquerda de P2");
    if (!(P(5)[0] < P(6)[0])) f.push("P5 deve estar à esquerda de P6");
    if (!(P(6)[0] < P(1)[0])) f.push("P6 deve estar à esquerda de P1");
    if (!(P(4)[1] < P(5)[1])) f.push("P4 deve estar à frente de P5");
    if (!(P(3)[1] < P(6)[1])) f.push("P3 deve estar à frente de P6");
    if (!(P(2)[1] < P(1)[1])) f.push("P2 deve estar à frente de P1");
    return f;
  }

  /** Coordenadas de cada slot na fase pedida. phase: saque | recepcao | defesa | ataque */
  function formation(slots, phase, serving, sp) {
    if (phase === "recepcao") return slots.map((s, i) => REC[sp][i]);
    if (phase === "saque") return slots.map((s, i) => (i === 0 && serving ? SERVER_SPOT : BASEPOS[i]));
    const setterFront = slots.some((s) => s.role === "S" && !isBack(s.pos));
    return slots.map((s) => {
      const back = isBack(s.pos);
      const k = s.kind;
      if (phase === "defesa") {
        if (!back) return k === "OH" ? [1.3, 1.3] : k === "MB" ? [4.5, 1.1] : [7.7, 1.3];
        return k === "OH" ? [4.5, 7.6] : k === "L" || k === "MB" ? [1.5, 6.4] : [7.6, 6.4];
      }
      // ataque / transição: levantador na rede (infiltra se vem do fundo)
      if (s.role === "S") return [6.1, 0.9];
      if (!back) return k === "OH" ? [0.7, 3.3] : k === "MB" ? [4.2, 2.7] : [8.4, 3.2];
      return k === "OH" ? [4.6, 5.7] : k === "L" || k === "MB" ? [2.0, 7.2] : setterFront ? [7.6, 6.6] : [7.4, 6.8];
    });
  }

  /* --------------------------- estatísticas --------------------------- */
  const emptyLine = () => ({ p: 0, j: 0, e: 0, t: 0, A: 0, B: 0, C: 0, sub: {} });
  function playerLines(m, side, setFilter) {
    const team = m.teams[side];
    const map = {};
    for (const p of team.players) map[p.id] = { id: p.id, name: p.name, num: p.num, pos: p.pos, sk: Object.fromEntries(SKILLS.map((s) => [s, emptyLine()])), p: 0, e: 0, t: 0 };
    let set = -1;
    const st = replayCached(m);
    const evSet = eventSets(m);
    for (const ev of m.events) {
      if (ev.t !== "act" || ev.side !== side || !ev.pid) continue;
      set = evSet[ev.id];
      if (setFilter != null && set !== setFilter) continue;
      const pl = map[ev.pid];
      if (!pl) continue;
      const L = pl.sk[ev.sk];
      if (!L) continue;
      L[ev.r] += 1; L.t += 1; pl.t += 1;
      if (ev.r === "p") pl.p += 1;
      if (ev.r === "e" && ["Ataque", "Saque", "Bloqueio"].includes(ev.sk)) pl.e += 1;
      if (GRADED[ev.sk] && ev.r !== "e") L[ev.gr || "B"] += 1;
      if (ev.d) L.sub[ev.d] = (L.sub[ev.d] || 0) + 1;
    }
    void st;
    return Object.values(map);
  }
  const _cache = new WeakMap();
  function replayCached(m) {
    const k = m.events;
    let c = _cache.get(k);
    if (!c || c.len !== k.length || c.cfg !== m.config) { c = { len: k.length, cfg: m.config, st: replay(m) }; _cache.set(k, c); }
    return c.st;
  }
  function eventSets(m) {
    // set de cada evento (pelo replay)
    const out = {};
    const st = replayCached(m);
    for (const r of st.rallies) for (const e of r.evs) out[e.id] = r.set;
    if (st.rally) for (const e of st.rally.evs) out[e.id] = st.rally.set;
    return out;
  }
  function teamLine(lines) {
    const t = Object.fromEntries(SKILLS.map((s) => [s, emptyLine()]));
    for (const pl of lines) for (const s of SKILLS) {
      const a = pl.sk[s], b = t[s];
      for (const k of ["p", "j", "e", "t", "A", "B", "C"]) b[k] += a[k];
      for (const d in a.sub) b.sub[d] = (b.sub[d] || 0) + a.sub[d];
    }
    return t;
  }
  function origins(m, side) {
    const st = replayCached(m);
    const o = { Ataque: 0, Saque: 0, Bloqueio: 0, "Erro do adversário": 0, Outros: 0 };
    for (const r of st.rallies) {
      if (r.win !== side) continue;
      const ev = r.evs.find((e) => e.id === r.endEv);
      if (!ev) { o.Outros++; continue; }
      if (ev.t === "act" && ev.side === side && ev.r === "p") o[ev.sk === "Ataque" || ev.sk === "Saque" || ev.sk === "Bloqueio" ? ev.sk : "Outros"]++;
      else if (ev.t === "act" && ev.side !== side && ev.r === "e") o["Erro do adversário"]++;
      else if (ev.t === "pt" && ev.why) o[ev.why] !== undefined ? o[ev.why]++ : o.Outros++;
      else o.Outros++;
    }
    return o;
  }
  function phases(rallies, side) {
    const r = { k1: 0, k1w: 0, k2: 0, k2w: 0 };
    for (const x of rallies) {
      if (x.server === side) { r.k2++; if (x.win === side) r.k2w++; }
      else { r.k1++; if (x.win === side) r.k1w++; }
    }
    return r;
  }
  /** Side-out conforme a qualidade do passe (A/B/C/Erro/sem registro). */
  function sideoutByPass(rallies, side) {
    const out = { A: [0, 0], B: [0, 0], C: [0, 0], Erro: [0, 0], "Sem nota": [0, 0] };
    for (const x of rallies) {
      if (x.server === side) continue;
      const ps = x.evs.find((e) => e.t === "act" && e.side === side && e.sk === "Passe");
      const k = !ps ? "Sem nota" : ps.r === "e" ? "Erro" : ps.gr || "B";
      out[k][1]++;
      if (x.win === side) out[k][0]++;
    }
    return out;
  }
  /** Pontos ganhos/perdidos por rotação (posição do levantador no início do rali). */
  function byRotation(rallies, side) {
    const out = {};
    for (const n of [1, 6, 5, 4, 3, 2]) out[n] = { w: 0, l: 0, so: [0, 0], bp: [0, 0] };
    for (const x of rallies) {
      const o = out[x.sp[side]];
      if (!o) continue;
      const won = x.win === side;
      won ? o.w++ : o.l++;
      if (x.server === side) { o.bp[1]++; if (won) o.bp[0]++; } else { o.so[1]++; if (won) o.so[0]++; }
    }
    return out;
  }
  /** Erros que deram ponto ao adversário: não forçados (do próprio time) x forçados (pela jogada do adversário). */
  function errorTypes(rallies, side) {
    const o = { nf: {}, f: {}, nfT: 0, fT: 0 };
    for (const r of rallies) {
      if (r.win === side) continue;
      const ev = r.evs.find((e) => e.id === r.endEv);
      if (!ev || ev.t !== "act" || ev.side !== side || ev.r !== "e") continue;
      let k, forced;
      if (ev.sk === "Ataque" && ev.d === "bloqueado") { k = "Ataque bloqueado"; forced = true; }
      else if (ev.sk === "Passe") { k = "Erro de recepção"; forced = true; }
      else if (ev.sk === "Defesa") { k = "Erro de defesa"; forced = true; }
      else if (ev.sk === "Saque") { k = "Erro de saque"; forced = false; }
      else if (ev.sk === "Ataque") { k = ev.d === "rede" ? "Ataque na rede" : "Ataque fora"; forced = false; }
      else if (ev.d === "falta") { k = "Faltas (rede, invasão, dois toques)"; forced = false; }
      else { k = "Outros erros (" + ev.sk.toLowerCase() + ")"; forced = false; }
      const b = forced ? o.f : o.nf; b[k] = (b[k] || 0) + 1; forced ? o.fT++ : o.nfT++;
    }
    return o;
  }
  /** Ações por posição de quadra (P1..P6) no momento do rali: ataque, recepção e saque. */
  function zones(rallies, side) {
    const z = {}; for (let p = 1; p <= 6; p++) z[p] = { atk: { p: 0, e: 0, j: 0, t: 0 }, pas: { A: 0, B: 0, C: 0, e: 0, t: 0 } };
    for (const r of rallies) {
      const ct = r.court?.[side]; if (!ct?.length) continue;
      for (const ev of r.evs) {
        if (ev.t !== "act" || ev.side !== side || !ev.pid) continue;
        const pos = ct.indexOf(ev.pid) + 1; if (pos < 1) continue;
        if (ev.sk === "Ataque") { const a = z[pos].atk; a[ev.r] = (a[ev.r] || 0) + 1; a.t++; }
        if (ev.sk === "Passe") { const a = z[pos].pas; a.t++; if (ev.r === "e") a.e++; else a[ev.gr || "B"]++; }
      }
    }
    return z;
  }
  /** Por onde o atacante bateu, pela função e posição dele no rali. */
  function spotOf(r, e) {
    if (e.d === "segunda") return "segunda";
    const i = (r.court?.[e.side] || []).indexOf(e.pid);
    if (i < 0) return null;
    const role = rolesAt(r.sp[e.side], 0)[i];
    if (role === "S") return "segunda";
    if (isBack(i + 1) || e.d === "pipe") return "fundo";
    return role === "M1" || role === "M2" ? "meio" : role === "OP" ? "saida" : "entrada";
  }
  /** Distribuição do levantamento: para onde foi cada ataque, por rotação e pela bola que chegou. */
  function setDist(rallies, side) {
    const zero = () => ({ entrada: 0, meio: 0, saida: 0, fundo: 0, segunda: 0, t: 0 });
    const o = { all: zero(), rot: {}, ball: {}, eff: {} };
    for (const r of rallies) {
      let ball = r.server === side ? "Contra-ataque" : "Sem nota";
      for (const e of r.evs) {
        if (e.t !== "act" || e.side !== side) continue;
        if (e.sk === "Passe" && e.r !== "e") { if (ball !== "Contra-ataque") ball = "Passe " + (e.gr || "B"); continue; }
        if (e.sk !== "Ataque") continue;
        const k = spotOf(r, e);
        if (k) {
          for (const b of [o.all, (o.rot[r.sp[side]] ||= zero()), (o.ball[ball] ||= zero())]) { b[k]++; b.t++; }
          const f = (o.eff[k] ||= { p: 0, e: 0, t: 0 }); f.t++; if (e.r === "p") f.p++; if (e.r === "e") f.e++;
        }
        ball = "Contra-ataque";
      }
    }
    return o;
  }
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const net = (L) => (L.t ? Math.round(((L.p - L.e) / L.t) * 100) : 0);
  const passIndex = (L) => { const n = L.A + L.B + L.C + L.e; return n ? Math.round(((L.A * 3 + L.B * 2 + L.C) / (n * 3)) * 100) : 0; };

  function highlights(lines) {
    const best = (f, min = 0) => { let b = null, bs = min; for (const x of lines) { const v = f(x); if (v > bs) { bs = v; b = x; } } return b; };
    const out = [];
    const top = best((x) => x.p);
    if (top) out.push(["Maior pontuador", top, `${top.p} pontos · saldo ${top.p - top.e >= 0 ? "+" : ""}${top.p - top.e}`]);
    const atk = best((x) => (x.sk.Ataque.t >= 3 ? net(x.sk.Ataque) + 0.01 * x.sk.Ataque.t : -999), -998);
    if (atk) out.push(["Melhor atacante", atk, `${atk.sk.Ataque.p}/${atk.sk.Ataque.t} · eficiência ${net(atk.sk.Ataque)}%`]);
    const srv = best((x) => (x.sk.Saque.t >= 3 ? net(x.sk.Saque) + 0.01 * x.sk.Saque.t : -999), -998);
    if (srv) out.push(["Melhor sacador", srv, `${srv.sk.Saque.p} aces · ${srv.sk.Saque.e} erros em ${srv.sk.Saque.t} saques · eficiência ${net(srv.sk.Saque)}%`]);
    const blk = best((x) => x.sk.Bloqueio.p);
    if (blk) out.push(["Melhor bloqueador", blk, `${blk.sk.Bloqueio.p} pontos de bloqueio`]);
    const pas = best((x) => (x.sk.Passe.A + x.sk.Passe.B + x.sk.Passe.C + x.sk.Passe.e >= 3 ? passIndex(x.sk.Passe) + 0.01 : 0));
    if (pas) out.push(["Melhor passador", pas, `índice ${passIndex(pas.sk.Passe)} · ${pas.sk.Passe.A} passes A`]);
    return out;
  }

  /* ------------------------------ helpers ------------------------------ */
  function newLineup() { return { S: null, O1: null, M1: null, OP: null, O2: null, M2: null, L: null, start: 1, single: false, midServes: true }; }
  function lineupComplete(lu) {
    const need = lu.single ? ["S", "O1", "M1", "OP", "O2"] : ROLES;
    const ok = need.every((r) => lu[r]);
    const ids = ROLES.map((r) => lu[r]).filter(Boolean);
    const dup = new Set(ids).size !== ids.length || (lu.L && ids.includes(lu.L));
    return { ok: ok && !dup && (!lu.single || !!lu.L), dup };
  }
  function autoLineup(players) {
    const lu = newLineup();
    const by = (k) => players.filter((p) => p.pos === k);
    const take = (arr) => arr.shift()?.id || null;
    const S = by("S"), OH = by("OH"), MB = by("MB"), OP = by("OP"), L = by("L");
    lu.S = take(S); lu.OP = take(OP) || take(S); lu.O1 = take(OH); lu.O2 = take(OH); lu.M1 = take(MB); lu.M2 = take(MB); lu.L = take(L);
    const rest = players.filter((p) => !Object.values(lu).includes(p.id));
    for (const r of ROLES) if (!lu[r]) lu[r] = take(rest);
    if (!lu.M2 && lu.M1 && lu.L) lu.single = true;
    return lu;
  }

  return {
    ROLES, ROLE_NAME, ROLE_SHORT, KIND, POS_LABEL, SKILLS, GRADED, uid, other, clone, mod6,
    setterPos, rolesAt, courtOf, isBack, setTarget, setsNeeded, pointOf, replay, replayCached, eventSets,
    REC, BASEPOS, SERVER_SPOT, formation, overlapFaults,
    playerLines, teamLine, origins, phases, sideoutByPass, byRotation, highlights, pct, net, passIndex, errorTypes, zones, setDist,
    newLineup, lineupComplete, autoLineup,
  };
})();


