// ESPLORATORI DI SICILIA - la LIM (lavagna) della classe.
// Mostra la mappa della Sicilia e un QR; fino a 4 squadre lo inquadrano col tablet e muovono il loro esploratore.
// Arrivati in un luogo, la LIM mostra la scheda e la squadra risponde sul tablet: nessun limite di tempo.
'use strict';

const S = window.SICILIA;
const W = 1280, H = 720;
const canvas = document.getElementById('lavagna');
const ctx = canvas.getContext('2d');
const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
const EMOJI_FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
const GW = S.gw, GH = S.gh;
const DIR_DX = [0, 0, -1, 1], DIR_DY = [1, -1, 0, 0];
const rand = n => Math.floor(Math.random() * n);

// ------------------------------------------------------------ geografia
const proj = (lon, lat) => ({ x: (lon - S.lon0) * S.kx, y: (S.lat1 - lat) * S.ky });   // in caselle
const provAt = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH) ? -1 : (S.grid[y][x] === '.' ? -1 : +S.grid[y][x]);
const land = (x, y) => provAt(x, y) >= 0;
const center = (x, y) => ({ x: x * T + T / 2, y: y * T + T / 2 });
function nearestLand(x, y) {
    if (land(x, y)) return [x, y];
    for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && land(x + dx, y + dy)) return [x + dx, y + dy];
    }
    return [x, y];
}
const LUOGO = {};
for (const l of LUOGHI) {
    const p = proj(l.lon, l.lat);
    l.fx = p.x; l.fy = p.y;
    [l.tx, l.ty] = nearestLand(Math.floor(p.x), Math.floor(p.y));
    LUOGO[l.id] = l;
}
// partenza: Enna, "l'ombelico della Sicilia"
const START = [LUOGO.enna.tx + 1, LUOGO.enna.ty + 1];

// anelli delle province in caselle; i lati si dividono in costa e confini interni
const RINGS = S.provinces.map(p => p.rings.map(r => { const a = []; for (let i = 0; i < r.length; i += 2) a.push([r[i], r[i + 1]]); return a; }));
const ALL_RINGS = [];
RINGS.forEach((rs, pi) => rs.forEach(r => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    ALL_RINGS.push({ r, pi, x0, y0, x1, y1 });
}));
function inLand(x, y) {
    for (const o of ALL_RINGS) {
        if (x < o.x0 || x > o.x1 || y < o.y0 || y > o.y1) continue;
        let c = false;
        const r = o.r;
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
            const [xi, yi] = r[i], [xj, yj] = r[j];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
        }
        if (c) return true;
    }
    return false;
}
const coastPath = new Path2D(), borderPath = new Path2D(), landPath = new Path2D();
const provPaths = RINGS.map(rs => {
    const p = new Path2D();
    for (const r of rs) { r.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); }
    landPath.addPath(p);
    return p;
});
for (const { r } of ALL_RINGS) {
    for (let i = 0; i < r.length; i++) {
        const [ax, ay] = r[i], [bx, by] = r[(i + 1) % r.length];
        const mx = (ax + bx) / 2, my = (ay + by) / 2, L = Math.hypot(bx - ax, by - ay) || 1;
        const nx = -(by - ay) / L * 0.3, ny = (bx - ax) / L * 0.3;
        const inner = inLand(mx + nx, my + ny) && inLand(mx - nx, my - ny);
        const path = inner ? borderPath : coastPath;
        path.moveTo(ax, ay); path.lineTo(bx, by);
    }
}
const provCentroid = RINGS.map(rs => {
    let best = rs[0], ba = 0;
    for (const r of rs) { let a = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; } if (Math.abs(a) > ba) { ba = Math.abs(a); best = r; } }
    let sx = 0, sy = 0; for (const [x, y] of best) { sx += x; sy += y; }
    return { x: sx / best.length, y: sy / best.length };
});
// correzioni a mano per le etichette (il baricentro dei confini cade a volte sul capoluogo)
const PROV_LABEL_SHIFT = { 0: [0.5, 2.5], 1: [-1, 2], 2: [-3, 1], 3: [0, -1.5], 4: [0.5, 2.5], 5: [0, -2.5], 6: [1, 1.5], 7: [1, -1], 8: [0, 2] };
const PROV_TINT = ['#c9dc8a', '#d8d48a', '#b9d68e', '#e2d08c', '#dccb86', '#d4cf84', '#d9d892', '#cfd890', '#c2d58c'];

// ------------------------------------------------------------ stato
const players = [];
for (let i = 0; i < PASEO.MAX; i++) players.push(null);
const STATE_KEY = 'esploratori-sicilia-stato';
let stato = (() => { try { return JSON.parse(localStorage.getItem(STATE_KEY)) || null; } catch (e) { return null; } })() || { missione: null, timbri: {} };
const salvaStato = () => { try { localStorage.setItem(STATE_KEY, JSON.stringify(stato)); } catch (e) { /* niente */ } };
let frameCount = 0;
let cam = { x: center(START[0], START[1]).x, y: center(START[0], START[1]).y };
let banner = null, bannerT = 0, groupProv = -2;
let netStatus = 'Apro la stanza…', netOk = false;
let soundHint = true;
let schede = [];                 // schede aperte sulla LIM: { luogo, p, stato: 'domanda'|'giusto'|'chiusa', t }
let confetti = [];
let overlay = stato.missione ? null : 'missioni';     // 'missioni' | 'compiuta' | 'reset' | null
let viaggio = null;              // traghetto in corso { dest, t, by }
let hover = -1;

const missione = () => MISSIONI.find(m => m.id === stato.missione) || null;
const missioneLuoghi = () => { const m = missione(); return m ? (m.luoghi || LUOGHI.map(l => l.id)) : []; };
const timbrato = id => !!stato.timbri[id];

function newPlayer(slot, cid, name, starter, conn) {
    const [tx, ty] = freeStart();
    return {
        slot, cid, name, starter, conn, spec: 'p' + slot,
        tx, ty, dogTx: tx, dogTy: ty, dogFromX: tx, dogFromY: ty,
        pos: center(tx, ty), dogPos: center(tx, ty),
        dir: 0, dogDir: 1, frame: 0, dogFrame: 0,
        moving: false, moveT: 0, stepLen: 16, dx: 0, dy: 0, turnDelay: 0, leashT: 0,
        want: -1, run: false, connected: true, lastSeen: performance.now(),
        bubble: null, joinFx: 40, near: null, busy: false, stamps: 0,
    };
}
function freeStart() {
    const others = players.filter(Boolean);
    const a = others[0] || { tx: START[0], ty: START[1] };
    for (let r = 0; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const x = a.tx + dx, y = a.ty + dy;
        if (land(x, y) && !others.some(o => o.tx === x && o.ty === y)) return [x, y];
    }
    return [a.tx, a.ty];
}

// ------------------------------------------------------------ rete (PeerJS)
let peer = null;
let code = sessionStorage.getItem('esploratori-codice') || makeCode();
function makeCode() { let s = ''; for (let i = 0; i < 4; i++) s += PASEO.CODE_CHARS[rand(PASEO.CODE_CHARS.length)]; return s; }
function joinUrl() { const u = new URL('tablet.html', location.href); u.search = '?stanza=' + code; u.hash = ''; return u.href; }

function openRoom() {
    if (typeof Peer === 'undefined') { netStatus = 'Non riesco a collegarmi: c\'è internet?'; return; }
    sessionStorage.setItem('esploratori-codice', code);
    netStatus = 'Apro la stanza…'; netOk = false;
    peer = new Peer(PASEO.PREFIX + code, { debug: 1 });
    peer.on('open', () => { netOk = true; netStatus = ''; buildQr(); });
    peer.on('connection', conn => {
        conn.on('data', d => onMessage(conn, d));
        conn.on('close', () => { const p = players.find(q => q && q.conn === conn); if (p) p.connected = false; });
        conn.on('error', () => {});
    });
    peer.on('disconnected', () => { netOk = false; netStatus = 'Riconnessione…'; setTimeout(() => { if (peer && !peer.destroyed) peer.reconnect(); }, 1500); });
    peer.on('error', e => {
        if (e.type === 'unavailable-id') { peer.destroy(); code = makeCode(); openRoom(); return; }
        if (e.type === 'peer-unavailable') return;
        netOk = false;
        netStatus = 'Problema di connessione (' + e.type + '). Riprovo…';
        if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) setTimeout(() => { if (peer) peer.destroy(); openRoom(); }, 3000);
    });
}
function send(p, msg) { if (p && p.conn && p.conn.open) { try { p.conn.send(msg); } catch (e) { /* caduta */ } } }
const sendAll = msg => players.forEach(p => p && send(p, msg));
const sqName = p => 'Squadra ' + PASEO.COLORS[p.slot].name;

const savedRoster = (() => { try { return JSON.parse(sessionStorage.getItem('esploratori-squadre')) || []; } catch (e) { return []; } })();
setInterval(() => {
    const list = players.filter(Boolean).map(p => ({ cid: p.cid, slot: p.slot, tx: p.tx, ty: p.ty, stamps: p.stamps }));
    for (const r of savedRoster) if (!list.some(l => l.cid === r.cid || l.slot === r.slot)) list.push(r);
    try { sessionStorage.setItem('esploratori-squadre', JSON.stringify(list.slice(0, 8))); } catch (e) { /* niente */ }
}, 1000);
setInterval(() => {
    const now = performance.now();
    for (const p of players) {
        if (!p) continue;
        if (p.connected && now - p.lastSeen > 7000) { p.connected = false; p.want = -1; }
        if (!p.connected && now - p.lastSeen > 180000) removePlayer(p);
    }
}, 1000);

function onMessage(conn, d) {
    if (!d || typeof d !== 'object') return;
    let p = players.find(q => q && q.conn === conn);
    if (p) { p.lastSeen = performance.now(); p.connected = true; }
    switch (d.t) {
    case 'hi': {
        const known = players.find(q => q && q.cid === d.cid);
        conn.send({ t: 'room', known: !!known, free: players.filter(q => !q).length });
        break;
    }
    case 'join': {
        const name = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 14);
        const starter = PASEO.STARTERS.includes(d.starter) ? d.starter : 10;
        const old = players.find(q => q && q.cid === d.cid);
        if (old) {
            if (old.conn && old.conn !== conn) { try { old.conn.close(); } catch (e) { /* niente */ } }
            Object.assign(old, { conn, connected: true, lastSeen: performance.now(), name: name || old.name, starter, want: -1, busy: false });
            p = old;
        } else {
            const prev = savedRoster.find(r => r.cid === d.cid);
            const slot = prev && !players[prev.slot] ? prev.slot : players.indexOf(null);
            if (slot < 0) { conn.send({ t: 'full' }); return; }
            p = players[slot] = newPlayer(slot, d.cid, name, starter, conn);
            if (!p.name) p.name = sqName(p);
            if (prev) {
                p.stamps = prev.stamps || 0;
                if (land(prev.tx, prev.ty) && leashOk(p, prev.tx, prev.ty)) {
                    p.tx = p.dogTx = p.dogFromX = prev.tx; p.ty = p.dogTy = p.dogFromY = prev.ty;
                    p.pos = center(p.tx, p.ty); p.dogPos = center(p.tx, p.ty);
                }
            }
            Snd.sfx('caught');
            say(p, 'Ciao!', 120);
        }
        conn.send({ t: 'welcome', slot: p.slot, color: PASEO.COLORS[p.slot].name, name: p.name, starter: p.starter, stamps: p.stamps, missione: missioneInfo() });
        break;
    }
    case 'dir': if (p && !p.busy) p.want = (d.d >= 0 && d.d <= 3) ? d.d : -1; break;
    case 'run': if (p) p.run = !!d.on; break;
    case 'a': if (p) { const l = nearestPlace(p, 1.6); if (l) openCard(p, l); else say(p, 'Ehi!', 60); } break;
    case 'emote': if (p && d.e >= 0 && d.e < PASEO.EMOTES.length) { say(p, PASEO.EMOTES[d.e], 110); Snd.sfx('cursor'); } break;
    case 'risposta': if (p) answer(p, d.id, d.k); break;
    case 'chiudi': if (p) closeCard(p); break;
    case 'traghetto': if (p) startFerry(p, d.dest); break;
    case 'bye': if (p) removePlayer(p); break;
    }
}
function removePlayer(p) {
    if (p.conn) { try { p.conn.close(); } catch (e) { /* niente */ } }
    players[p.slot] = null;
    schede = schede.filter(s => s.p !== p);
    Snd.sfx('back');
}
function missioneInfo() {
    const m = missione();
    if (!m) return null;
    const ids = missioneLuoghi();
    return { titolo: m.titolo, icona: m.icona, fatti: ids.filter(timbrato).length, totale: ids.length };
}

// ------------------------------------------------------------ schede e domande
function shuffle(a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = rand(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }

function openCard(p, l) {
    p.busy = true; p.want = -1;
    p.near = l.id;
    const order = shuffle([0, 1, 2]);
    p.card = { id: l.id, order };
    schede = schede.filter(s => s.p !== p);
    schede.push({ luogo: l, p, stato: 'domanda', t: 0 });
    Snd.sfx('ok');
    say(p, '📍', 90);
    send(p, {
        t: 'scheda', id: l.id, nome: l.nome, testo: l.testo, domanda: l.domanda,
        risposte: order.map(i => l.risposte[i]), timbrato: timbrato(l.id),
        traghetti: (l.traghetto || []).map(id => ({ id, nome: LUOGO[id].nome })),
        missione: missioneLuoghi().includes(l.id),
    });
}
function answer(p, id, k) {
    if (!p.card || p.card.id !== id) return;
    const l = LUOGO[id];
    const ok = p.card.order[k] === 0;
    if (!ok) { Snd.sfx('bump'); send(p, { t: 'esito', ok: false, k, aiuto: l.aiuto }); return; }
    const nuovo = !timbrato(id);
    if (nuovo) {
        stato.timbri[id] = { squadra: PASEO.COLORS[p.slot].name, quando: Date.now() };
        salvaStato();
        p.stamps++;
    }
    const sc = schede.find(s => s.p === p && s.luogo === l);
    if (sc) { sc.stato = 'giusto'; sc.t = 0; sc.nuovo = nuovo; }
    Snd.sfx(nuovo ? 'win' : 'caught');
    burst(l, PASEO.COLORS[p.slot].css, nuovo ? 70 : 30);
    say(p, nuovo ? 'Timbro!' : 'Giusto!', 120);
    send(p, { t: 'esito', ok: true, k, nuovo, stamps: p.stamps });
    sendAll({ t: 'missione', missione: missioneInfo() });
    // missione compiuta?
    const ids = missioneLuoghi();
    if (nuovo && ids.includes(id) && ids.every(timbrato) && missione() && missione().luoghi) {
        setTimeout(() => { overlay = 'compiuta'; Snd.sfx('win'); for (let i = 0; i < 4; i++) setTimeout(() => burstScreen(), i * 400); sendAll({ t: 'msg', who: '', text: '🏆 Missione compiuta! Guardate la lavagna.' }); }, 1800);
    }
}
function closeCard(p) {
    p.busy = false; p.card = null;
    const sc = schede.find(s => s.p === p);
    if (sc && sc.stato === 'domanda') { sc.stato = 'chiusa'; sc.t = 0; }
}

// ------------------------------------------------------------ traghetto: tutto il gruppo sale a bordo
function startFerry(p, destId) {
    const from = p.card ? LUOGO[p.card.id] : null;
    const dest = LUOGO[destId];
    if (!dest || viaggio || !from || !(from.traghetto || []).includes(destId)) return;
    closeCard(p);
    viaggio = { dest, from, t: 0, by: p };
    Snd.sfx('door');
    sendAll({ t: 'msg', who: '⛴ Traghetto', text: `${sqName(p)} vi porta tutti a ${dest.nome}!` });
}
function arriveFerry() {
    const d = viaggio.dest;
    const spots = [];
    for (let r = 0; r < 4 && spots.length < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const x = d.tx + dx, y = d.ty + dy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && land(x, y) && spots.length < 4) spots.push([x, y]);
    }
    if (!spots.length) spots.push([d.tx, d.ty]);
    players.forEach((p, i) => {
        if (!p) return;
        const [x, y] = spots[i % spots.length];
        Object.assign(p, { tx: x, ty: y, dogTx: x, dogTy: y, dogFromX: x, dogFromY: y, moving: false, pos: center(x, y), dogPos: center(x, y), near: null });
    });
    cam = center(d.tx, d.ty);
    groupProv = -2;
    // la squadra che ha preso il traghetto scopre subito il luogo d'arrivo
    const by = viaggio.by;
    if (by && players[by.slot] === by) setTimeout(() => openCard(by, d), 1300);
}

// ------------------------------------------------------------ movimento
const say = (p, text, t = 150) => { p.bubble = { text, t, max: t }; };
const SPAN_X = Math.floor(W / T) - 4, SPAN_Y = Math.floor(H / T) - 3;
function leashOk(p, nx, ny) {
    const span = (x, y) => {
        let x0 = x, x1 = x, y0 = y, y1 = y;
        for (const o of players) {
            if (!o || o === p || !o.connected) continue;
            x0 = Math.min(x0, o.tx); x1 = Math.max(x1, o.tx); y0 = Math.min(y0, o.ty); y1 = Math.max(y1, o.ty);
        }
        return [x1 - x0, y1 - y0];
    };
    const [ax, ay] = span(nx, ny), [bx, by] = span(p.tx, p.ty);
    return (ax <= SPAN_X || ax <= bx) && (ay <= SPAN_Y || ay <= by);
}
function nearestPlace(p, maxD) {
    let best = null, bd = maxD;
    for (const l of LUOGHI) {
        const d = Math.hypot(l.tx - p.tx, l.ty - p.ty);
        if (d <= bd) { bd = d; best = l; }
    }
    return best;
}

function stepPlayer(p) {
    if (p.leashT > 0) p.leashT--;
    if (p.joinFx > 0) p.joinFx--;
    if (p.bubble && --p.bubble.t <= 0) p.bubble = null;
    if (viaggio) return;
    if (!p.moving) {
        const want = p.connected && !p.busy ? p.want : -1;
        if (want >= 0) {
            if (want !== p.dir) { p.dir = want; p.turnDelay = 4; p.frame = 0; }
            else if (p.turnDelay > 0) p.turnDelay--;
            else {
                p.dx = DIR_DX[p.dir]; p.dy = DIR_DY[p.dir];
                const nx = p.tx + p.dx, ny = p.ty + p.dy;
                if (land(nx, ny) && leashOk(p, nx, ny)) {
                    p.moving = true; p.moveT = 0; p.stepLen = p.run ? 8 : 14;
                    p.dogFromX = p.dogTx; p.dogFromY = p.dogTy;
                    const ddx = p.tx - p.dogTx, ddy = p.ty - p.dogTy;
                    if (ddy > 0) p.dogDir = 0; else if (ddy < 0) p.dogDir = 1; else if (ddx < 0) p.dogDir = 2; else if (ddx > 0) p.dogDir = 3;
                } else if (land(nx, ny)) {
                    if (p.leashT === 0) { say(p, 'Aspettatemi!', 90); send(p, { t: 'msg', who: '', text: 'Non allontanatevi: aspettate il resto della classe.' }); p.leashT = 120; }
                } else if (p.leashT === 0) {
                    send(p, { t: 'msg', who: '', text: 'Lì c\'è il mare! Per le isole serve il traghetto (cercate un porto ⛴).' });
                    p.leashT = 150; Snd.sfx('bump');
                }
            }
        }
    }
    if (p.moving) {
        p.moveT++;
        const c = center(p.tx, p.ty), sp = T / p.stepLen;
        p.pos = { x: c.x + p.dx * sp * p.moveT, y: c.y + p.dy * sp * p.moveT };
        const phase = Math.min(3, Math.floor(p.moveT * 4 / p.stepLen));
        p.frame = phase; p.dogFrame = phase;
        const from = center(p.dogFromX, p.dogFromY), to = center(p.tx, p.ty);
        p.dogPos = { x: from.x + (to.x - from.x) * p.moveT / p.stepLen, y: from.y + (to.y - from.y) * p.moveT / p.stepLen };
        if (p.moveT === p.stepLen) {
            p.dogTx = p.tx; p.dogTy = p.ty;
            p.tx += p.dx; p.ty += p.dy;
            p.moving = false; p.pos = center(p.tx, p.ty); p.frame = 0; p.dogFrame = 0;
            const l = nearestPlace(p, 1.6);
            if (l && l.id !== p.near) openCard(p, l);
            else if (!l) p.near = null;
        }
    }
}

function update() {
    frameCount++;
    for (const p of players) if (p) stepPlayer(p);
    if (viaggio) {
        viaggio.t++;
        if (viaggio.t === 70) arriveFerry();
        if (viaggio.t >= 140) viaggio = null;
    }
    for (const s of schede) s.t++;
    schede = schede.filter(s => !((s.stato === 'giusto' && s.t > 420) || (s.stato === 'chiusa' && s.t > 200)));
    for (const c of confetti) { c.x += c.vx; c.y += c.vy; c.vy += 0.12; c.vx *= 0.99; c.r += c.vr; c.life--; }
    confetti = confetti.filter(c => c.life > 0);

    const act = players.filter(Boolean);
    if (act.length) {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const p of act) { x0 = Math.min(x0, p.pos.x); x1 = Math.max(x1, p.pos.x); y0 = Math.min(y0, p.pos.y); y1 = Math.max(y1, p.pos.y); }
        const tx = (x0 + x1) / 2, ty = (y0 + y1) / 2;
        cam.x += (tx - cam.x) * 0.08; cam.y += (ty - cam.y) * 0.08;
        const pv = provAt(Math.floor(tx / T), Math.floor(ty / T));
        if (pv >= 0 && pv !== groupProv) {
            banner = { l1: 'Provincia di ' + S.provinces[pv].name, l2: '' }; bannerT = 170;
            groupProv = pv;
        }
    }
    if (bannerT > 0 && --bannerT === 0) banner = null;
}

function burst(l, col, n) {
    const c = center(l.tx, l.ty);
    for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 5;
        confetti.push({ world: true, x: c.x, y: c.y - 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
            col: [col, '#ffd84a', '#ffffff', '#ff7a4a'][i % 4], life: 70 + rand(40) });
    }
}
function burstScreen() {
    for (let i = 0; i < 90; i++) {
        confetti.push({ world: false, x: W / 2 + (Math.random() - 0.5) * 300, y: H / 2 - 100, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 10 - 2,
            r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, col: ['#e0443c', '#3f8fe0', '#3fa84a', '#f0b020', '#ffffff'][i % 5], life: 110 + rand(50) });
    }
}

// ------------------------------------------------------------ disegno della mappa (a blocchi, in memoria)
const CH = 512;
const chunkCache = new Map();
const DECOR = [];          // decorazioni statiche in caselle: { k, x, y, s }
(function buildDecor() {
    const r = rngFrom(7);
    const along = (pts, step, fn) => {
        for (let i = 0; i < pts.length - 1; i++) {
            const a = proj(pts[i][0], pts[i][1]), b = proj(pts[i + 1][0], pts[i + 1][1]);
            const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / step));
            for (let k = 0; k < n; k++) fn(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n);
        }
    };
    for (const rl of RILIEVI) {
        if (rl.tipo === 'monti') along(rl.pts, 0.9, (x, y) => { DECOR.push({ k: 'peak', x: x + (r() - 0.5) * 0.8, y: y + (r() - 0.5) * 0.8, s: 0.55 + r() * 0.3 }); });
        else if (rl.tipo === 'colline') along(rl.pts, 0.8, (x, y) => { DECOR.push({ k: 'hill', x: x + (r() - 0.5) * 0.8, y: y + (r() - 0.5) * 0.8, s: 0.7 + r() * 0.4 }); });
        else for (const [lo, la] of rl.pts) {
            const c = proj(lo, la);
            for (let i = 0; i < 7; i++) {
                const x = c.x + (r() - 0.5) * 2.4, y = c.y + (r() - 0.5) * 1.6;
                if (inLand(x, y)) DECOR.push({ k: rl.tipo, x, y, s: 0.8 + r() * 0.4 });
            }
        }
    }
    // alberi sparsi e paesini qua e là, per dare vita alla campagna
    for (let i = 0; i < 260; i++) {
        const x = r() * GW, y = r() * GH;
        if (inLand(x, y) && inLand(x + 0.4, y) && inLand(x - 0.4, y)) DECOR.push({ k: r() < 0.82 ? 'tree' : 'village', x, y, s: 0.7 + r() * 0.5 });
    }
    DECOR.sort((a, b) => a.y - b.y);
})();
const ETNA = proj(14.995, 37.751);

let treeArt = null, peakArt = null;
function decorArt() {
    if (treeArt) return;
    treeArt = [makeTree(0), makeTree(1)];
    peakArt = [makePeak(true), makePeak(false)];
}
function drawDecor(c, d) {
    const { x, y, s } = d;
    if (d.k === 'peak') {
        const pk = peakArt[(Math.round(x * 7 + y * 3)) % 2 === 0 ? 0 : 1];
        const k = s * 1.4 / T;
        c.drawImage(pk.img, x - pk.ax * k, y - pk.ay * k, pk.img.width * k, pk.img.height * k);
    } else if (d.k === 'hill') {
        c.save(); c.translate(x, y); c.scale(s, s);
        c.beginPath(); c.ellipse(0, 0, 0.9, 0.55, 0, Math.PI, 0); c.closePath();
        c.fillStyle = '#8fb860'; c.fill(); c.lineWidth = 0.06; c.strokeStyle = '#5a7a3c'; c.stroke();
        c.beginPath(); c.ellipse(-0.25, -0.2, 0.3, 0.14, -0.3, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fill();
        c.restore();
    } else if (d.k === 'bosco' || d.k === 'tree') {
        const tr = treeArt[(Math.round(x * 13 + y * 7)) % 6 === 0 ? 1 : 0];
        const k = (d.k === 'tree' ? 0.42 : 0.55) * s / T;
        c.drawImage(tr.img, x - tr.ax * k, y - tr.ay * k, tr.img.width * k, tr.img.height * k);
    } else if (d.k === 'agrumi') {
        for (let i = 0; i < 3; i++) {
            const ax = x + (i - 1) * 0.34, ay = y + (i % 2) * 0.12;
            c.beginPath(); c.arc(ax, ay, 0.17 * s, 0, Math.PI * 2); c.fillStyle = '#3f7f34'; c.fill(); c.lineWidth = 0.04; c.strokeStyle = '#26501e'; c.stroke();
            for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(ax + Math.cos(k * 2.1) * 0.08, ay + Math.sin(k * 2.1) * 0.08, 0.035, 0, Math.PI * 2); c.fillStyle = '#ff8a1e'; c.fill(); }
        }
    } else if (d.k === 'vigne') {
        c.strokeStyle = '#6a8a3a'; c.lineWidth = 0.07; c.lineCap = 'round';
        for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - 0.5, y + i * 0.2); c.lineTo(x + 0.5, y + i * 0.2 - 0.1); c.stroke(); }
        c.fillStyle = '#7a3a8a';
        for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x - 0.4 + i * 0.16, y + (i % 3) * 0.2 - 0.02, 0.035, 0, Math.PI * 2); c.fill(); }
    } else if (d.k === 'grano') {
        c.save(); c.translate(x, y);
        c.beginPath(); c.ellipse(0, 0, 0.8 * s, 0.45 * s, -0.2, 0, Math.PI * 2); c.fillStyle = 'rgba(236,196,92,0.75)'; c.fill();
        c.strokeStyle = 'rgba(190,140,50,0.55)'; c.lineWidth = 0.04;
        for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(-0.6 * s, i * 0.14); c.lineTo(0.6 * s, i * 0.14 - 0.15); c.stroke(); }
        c.restore();
    } else if (d.k === 'village') {
        for (let i = 0; i < 3; i++) {
            const hx = x + (i - 1) * 0.22, hy = y + (i === 1 ? -0.08 : 0);
            c.fillStyle = '#f4ead8'; c.fillRect(hx - 0.09, hy - 0.1, 0.18, 0.14);
            c.beginPath(); c.moveTo(hx - 0.12, hy - 0.1); c.lineTo(hx, hy - 0.22); c.lineTo(hx + 0.12, hy - 0.1); c.closePath(); c.fillStyle = '#c8603a'; c.fill();
            c.lineWidth = 0.03; c.strokeStyle = OL; c.strokeRect(hx - 0.09, hy - 0.1, 0.18, 0.14);
        }
    }
}
function drawEtnaCone(c) {
    const { x, y } = ETNA;
    c.save(); c.translate(x, y + 0.6);
    c.beginPath(); c.ellipse(0, 0.3, 2.6, 0.7, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(60,40,30,0.25)'; c.fill();
    c.beginPath(); c.moveTo(-2.5, 0.3); c.quadraticCurveTo(-0.9, -0.8, -0.35, -2.1); c.lineTo(0.35, -2.1); c.quadraticCurveTo(0.9, -0.8, 2.5, 0.3); c.closePath();
    const g = c.createLinearGradient(0, -2.1, 0, 0.3); g.addColorStop(0, '#5a4a48'); g.addColorStop(1, '#7a6a52');
    c.fillStyle = g; c.fill(); c.lineWidth = 0.07; c.strokeStyle = OL; c.stroke();
    // neve in cima e colate di lava
    c.beginPath(); c.moveTo(-0.62, -1.55); c.quadraticCurveTo(-0.45, -1.85, -0.35, -2.1); c.lineTo(0.35, -2.1); c.quadraticCurveTo(0.45, -1.85, 0.62, -1.55);
    c.lineTo(0.35, -1.42); c.lineTo(0.1, -1.6); c.lineTo(-0.15, -1.4); c.lineTo(-0.4, -1.58); c.closePath(); c.fillStyle = '#f4f6fa'; c.fill();
    c.strokeStyle = '#ff6a2a'; c.lineWidth = 0.09; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0.1, -2.05); c.quadraticCurveTo(0.45, -1.2, 0.3, -0.4); c.stroke();
    c.beginPath(); c.moveTo(-0.15, -2.05); c.quadraticCurveTo(-0.6, -1.1, -1.0, -0.2); c.stroke();
    c.strokeStyle = '#ffd84a'; c.lineWidth = 0.035;
    c.beginPath(); c.moveTo(0.1, -2.05); c.quadraticCurveTo(0.45, -1.2, 0.3, -0.4); c.stroke();
    c.beginPath(); c.ellipse(0, -2.1, 0.36, 0.1, 0, 0, Math.PI * 2); c.fillStyle = '#3a2a28'; c.fill();
    c.restore();
}

function renderChunk(cx, cy) {
    decorArt();
    const cv = mkCanvas(CH, CH), c = cv.getContext('2d');
    c.translate(-cx * CH, -cy * CH);
    // mare
    c.fillStyle = '#3d8fd4'; c.fillRect(cx * CH, cy * CH, CH, CH);
    const r = rngFrom(cx * 131 + cy * 17 + 3);
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 2; c.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
        const x = cx * CH + r() * CH, y = cy * CH + r() * CH;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8, y - 5, x + 16, y); c.quadraticCurveTo(x + 24, y + 5, x + 32, y); c.stroke();
    }
    c.save();
    c.scale(T, T);
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.strokeStyle = 'rgba(120,200,240,0.55)'; c.lineWidth = 1.3; c.stroke(coastPath);
    c.strokeStyle = '#8ad0ee'; c.lineWidth = 0.6; c.stroke(coastPath);
    c.strokeStyle = '#efdca4'; c.lineWidth = 0.3; c.stroke(coastPath);
    provPaths.forEach((p, i) => { c.fillStyle = PROV_TINT[i]; c.fill(p); c.strokeStyle = PROV_TINT[i]; c.lineWidth = 0.08; c.stroke(p); });
    // macchie e fili d'erba
    // macchie ed erba: generate per casella (stesso seme in ogni blocco), così i bordi dei blocchi non si vedono
    c.save(); c.clip(landPath);
    c.strokeStyle = 'rgba(70,110,40,0.35)'; c.lineWidth = 0.03;
    const tx0 = Math.floor(cx * CH / T) - 1, tx1 = Math.ceil((cx + 1) * CH / T) + 1, ty0 = Math.floor(cy * CH / T) - 1, ty1 = Math.ceil((cy + 1) * CH / T) + 1;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        const q = rngFrom(tx * 7919 + ty * 104729 + 11);
        for (let i = 0; i < 2; i++) {
            c.fillStyle = (i + tx + ty) % 3 ? 'rgba(90,130,50,0.16)' : 'rgba(255,240,180,0.22)';
            c.beginPath(); c.ellipse(tx + q(), ty + q(), 0.25 + q() * 0.5, 0.12 + q() * 0.2, q() * 3, 0, Math.PI * 2); c.fill();
        }
        c.beginPath();
        for (let i = 0; i < 2; i++) { const x = tx + q(), y = ty + q(); c.moveTo(x, y); c.lineTo(x - 0.04, y - 0.12); c.moveTo(x + 0.06, y); c.lineTo(x + 0.09, y - 0.1); }
        c.stroke();
    }
    c.restore();
    c.strokeStyle = 'rgba(40,30,20,0.55)'; c.lineWidth = 0.05; c.stroke(coastPath);
    // fiumi
    for (const f of FIUMI) {
        const pts = f.pts.map(([lo, la]) => proj(lo, la));
        c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
        c.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
        c.strokeStyle = '#2f6fa8'; c.lineWidth = 0.22; c.stroke();
        c.strokeStyle = '#6ab8ea'; c.lineWidth = 0.13; c.stroke();
    }
    // confini delle province
    c.setLineDash([0.25, 0.18]); c.strokeStyle = 'rgba(110,70,40,0.75)'; c.lineWidth = 0.07; c.stroke(borderPath); c.setLineDash([]);
    // decorazioni (anche quelle a cavallo dei blocchi)
    const x0 = cx * CH / T - 2, x1 = (cx + 1) * CH / T + 2, y0 = cy * CH / T - 1, y1 = (cy + 1) * CH / T + 3;
    for (const d of DECOR) if (d.x > x0 && d.x < x1 && d.y > y0 && d.y < y1) drawDecor(c, d);
    if (ETNA.x > x0 - 2 && ETNA.x < x1 + 2 && ETNA.y > y0 - 2 && ETNA.y < y1 + 2) drawEtnaCone(c);
    // nomi delle province e dei mari, grandi e tenui
    c.textAlign = 'center'; c.textBaseline = 'middle';
    S.provinces.forEach((p, i) => {
        const cc = provCentroid[i], sh = PROV_LABEL_SHIFT[i] || [0, 0];
        c.font = `900 0.62px ${FONT}`;
        c.fillStyle = 'rgba(90,60,30,0.28)';
        c.fillText(p.name.toUpperCase(), cc.x + sh[0], cc.y + sh[1]);
    });
    c.font = `italic 900 0.75px ${FONT}`;
    for (const m of MARI) {
        const p = proj(m.lon, m.lat);
        c.fillStyle = 'rgba(255,255,255,0.45)';
        c.fillText(m.nome.split('').join(' '), p.x, p.y);
    }
    c.restore();
    return cv;
}
function getChunk(cx, cy) {
    const key = cx + ',' + cy;
    let cv = chunkCache.get(key);
    if (!cv) {
        cv = renderChunk(cx, cy);
        chunkCache.set(key, cv);
        if (chunkCache.size > 60) chunkCache.delete(chunkCache.keys().next().value);
    } else { chunkCache.delete(key); chunkCache.set(key, cv); }
    return cv;
}

// ------------------------------------------------------------ icone dei luoghi (in pixel, base al centro in basso)
const iconCache = new Map();
function placeIcon(kind) {
    if (iconCache.has(kind)) return iconCache.get(kind);
    const cv = mkCanvas(110, 100), c = cv.getContext('2d');
    c.translate(55, 88);
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.globalAlpha = 0.25; ell(c, 0, 0, 38, 9, '#000', 0, 0); c.globalAlpha = 1;
    const house = (x, y, w, h, roof) => {
        c.fillStyle = '#f6ecd8'; c.fillRect(x, y - h, w, h); c.lineWidth = 2.5; c.strokeStyle = OL; c.strokeRect(x, y - h, w, h);
        poly(c, [[x - 3, y - h], [x + w / 2, y - h - w * 0.45], [x + w + 3, y - h]], roof, 2.5);
        c.fillStyle = '#5a7ab0'; c.fillRect(x + w / 2 - 3, y - h / 2 - 3, 6, 6);
    };
    switch (kind) {
    case 'capoluogo':
        house(-34, -2, 20, 18, '#c8603a'); house(14, -2, 20, 20, '#b85232');
        c.fillStyle = '#f2e4c4'; c.fillRect(-14, -34, 28, 32); c.lineWidth = 2.5; c.strokeStyle = OL; c.strokeRect(-14, -34, 28, 32);
        c.beginPath(); c.arc(0, -34, 13, Math.PI, 0); c.closePath(); c.fillStyle = '#d4a03a'; c.fill(); c.stroke();
        line(c, [[0, -47], [0, -56]], OL, 3); line(c, [[-4, -52], [4, -52]], OL, 3);
        c.fillStyle = '#7a4a2a'; c.fillRect(-5, -14, 10, 12);
        break;
    case 'tempio': case 'teatro':
        if (kind === 'tempio') {
            poly(c, [[-40, -4], [40, -4], [40, 2], [-40, 2]], '#e8d8b0', 2.5);
            for (let i = 0; i < 6; i++) { c.fillStyle = '#f4e8c8'; c.fillRect(-34 + i * 13, -36, 7, 32); c.lineWidth = 2; c.strokeStyle = OL; c.strokeRect(-34 + i * 13, -36, 7, 32); }
            poly(c, [[-40, -36], [40, -36], [40, -42], [-40, -42]], '#e8d8b0', 2.5);
            poly(c, [[-42, -42], [0, -60], [42, -42]], '#d8c498', 2.5);
        } else {
            for (let i = 0; i < 4; i++) {
                c.beginPath(); c.ellipse(0, -6 - i * 6, 42 - i * 4, 22 - i * 3, 0, Math.PI, 0);
                c.lineWidth = 6; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3.5; c.strokeStyle = i % 2 ? '#e8d8b0' : '#d8c498'; c.stroke();
            }
            poly(c, [[-30, -2], [30, -2], [30, 2], [-30, 2]], '#c8b088', 2);
            for (let i = 0; i < 3; i++) { c.fillStyle = '#f4e8c8'; c.fillRect(-20 + i * 18, -18, 5, 16); c.lineWidth = 1.5; c.strokeStyle = OL; c.strokeRect(-20 + i * 18, -18, 5, 16); }
        }
        break;
    case 'porto':
        c.beginPath(); c.ellipse(0, -6, 40, 10, 0, 0, Math.PI * 2); c.fillStyle = '#5aaee8'; c.fill();
        poly(c, [[-26, -12], [22, -12], [16, -2], [-20, -2]], '#ffffff', 2.5);
        c.fillStyle = '#e0443c'; c.fillRect(-24, -12, 46, 3);
        line(c, [[-2, -12], [-2, -48]], OL, 3);
        poly(c, [[0, -46], [22, -18], [0, -18]], '#fff8e0', 2);
        poly(c, [[-4, -44], [-22, -20], [-4, -20]], '#f0e4c0', 2);
        break;
    case 'faro':
        c.beginPath(); c.ellipse(0, -2, 30, 8, 0, 0, Math.PI * 2); c.fillStyle = '#9a8a78'; c.fill(); c.lineWidth = 2; c.strokeStyle = OL; c.stroke();
        poly(c, [[-10, -4], [10, -4], [6, -52], [-6, -52]], '#ffffff', 2.5);
        c.fillStyle = '#e0443c'; c.fillRect(-9, -20, 18, 8); c.fillRect(-7.5, -38, 15, 8);
        c.fillStyle = '#ffe680'; c.fillRect(-7, -62, 14, 10); c.lineWidth = 2.5; c.strokeStyle = OL; c.strokeRect(-7, -62, 14, 10);
        poly(c, [[-10, -62], [0, -72], [10, -62]], '#e0443c', 2.5);
        break;
    case 'chiesa':
        c.fillStyle = '#ecd8a8'; c.fillRect(-22, -36, 44, 34); c.lineWidth = 2.5; c.strokeStyle = OL; c.strokeRect(-22, -36, 44, 34);
        for (const k of [-1, 1]) {
            c.fillStyle = '#e4cc98'; c.fillRect(k * 22 - (k > 0 ? 0 : 14), -56, 14, 54); c.strokeRect(k * 22 - (k > 0 ? 0 : 14), -56, 14, 54);
            poly(c, [[k * 22 - (k > 0 ? 0 : 14) - 2, -56], [k * 22 + (k > 0 ? 7 : -7), -66], [k * 22 + (k > 0 ? 16 : -16), -56]], '#c8603a', 2);
        }
        c.beginPath(); c.arc(0, -16, 8, Math.PI, 0); c.lineTo(8, -2); c.lineTo(-8, -2); c.closePath(); c.fillStyle = '#6a3a22'; c.fill(); c.stroke();
        c.beginPath(); c.arc(0, -28, 5, 0, Math.PI * 2); c.fillStyle = '#f0c040'; c.fill(); c.stroke();
        break;
    case 'mosaico':
        c.fillStyle = '#f2e4c4'; c.fillRect(-36, -30, 72, 28); c.lineWidth = 2.5; c.strokeStyle = OL; c.strokeRect(-36, -30, 72, 28);
        poly(c, [[-40, -30], [0, -44], [40, -30]], '#c8603a', 2.5);
        { const cols = ['#e0443c', '#3f8fe0', '#f0b020', '#3fa84a']; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { c.fillStyle = cols[(i + j) % 4]; c.fillRect(-26 + i * 14, -24 + j * 10, 9, 7); } }
        break;
    case 'vulcano':
        poly(c, [[-38, 0], [-10, -46], [10, -46], [38, 0]], '#6a5a52', 2.5);
        poly(c, [[-10, -46], [10, -46], [5, -40], [-5, -40]], '#3a2a28', 0);
        line(c, [[2, -44], [10, -20], [6, -4]], '#ff6a2a', 4);
        break;
    case 'monte':
        poly(c, [[-40, 0], [-8, -54], [24, 0]], '#7a8a6a', 2.5);
        poly(c, [[-8, -54], [-18, -38], [-12, -40], [-6, -34], [0, -40]], '#ffffff', 0);
        poly(c, [[-4, 0], [18, -34], [42, 0]], '#8a9a72', 2.5);
        break;
    case 'bosco':
        for (const [x, y, r] of [[-22, -10, 14], [20, -10, 14], [0, -16, 18]]) {
            line(c, [[x, y + 8], [x, y + 14]], '#6a4a2a', 5);
            ell(c, x, y - r * 0.4, r, r * 1.1, '#3f8a3c', 0, 2.5);
            ell(c, x - r * 0.3, y - r * 0.7, r * 0.35, r * 0.3, '#6abf5a', 0, 0);
        }
        break;
    case 'mulino':
        for (let i = 0; i < 3; i++) poly(c, [[16 + i * 8, -2], [22 + i * 8, -14], [28 + i * 8, -2]], '#ffffff', 2);
        poly(c, [[-26, -2], [-6, -2], [-10, -36], [-22, -36]], '#f2e4c4', 2.5);
        poly(c, [[-24, -36], [-16, -46], [-8, -36]], '#c8603a', 2.5);
        for (let k = 0; k < 4; k++) {
            const a = k * Math.PI / 2 + 0.4;
            line(c, [[-16, -38], [-16 + Math.cos(a) * 24, -38 + Math.sin(a) * 24]], OL, 5);
            line(c, [[-16, -38], [-16 + Math.cos(a) * 22, -38 + Math.sin(a) * 22]], '#f8f4ea', 2.5);
        }
        break;
    case 'agrumi':
        for (const [x, y] of [[-20, -8], [18, -8], [0, -14]]) {
            line(c, [[x, y + 6], [x, y + 10]], '#6a4a2a', 5);
            ell(c, x, y - 10, 15, 14, '#3f7f34', 0, 2.5);
            for (let k = 0; k < 4; k++) ell(c, x + Math.cos(k * 1.7) * 8, y - 10 + Math.sin(k * 1.7) * 7, 3.5, 3.5, '#ff8a1e', 0, 1.5);
        }
        break;
    case 'lago':
        c.beginPath(); c.ellipse(0, -10, 38, 14, 0, 0, Math.PI * 2); c.fillStyle = '#5aaee8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OL; c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-14, -12); c.lineTo(-4, -12); c.moveTo(6, -6); c.lineTo(16, -6); c.stroke();
        for (const x of [-34, 30]) { line(c, [[x, -10], [x, -30]], '#4a8a3a', 2.5); ell(c, x, -30, 2.5, 6, '#8a5a2a', 0, 1); }
        break;
    }
    iconCache.set(kind, cv);
    return cv;
}
// timbro dorato su un luogo già conquistato
function drawStamp(x, y, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25);
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fillStyle = '#ffd84a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.lineWidth = 1.5; ctx.strokeStyle = col || '#c08410'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-1.5, 4); ctx.lineTo(5.5, -4.5); ctx.lineWidth = 3; ctx.strokeStyle = '#2b1d2a'; ctx.stroke();
    ctx.restore();
}

// ------------------------------------------------------------ disegno: utilità
function text(s, x, y, size = 26, color = '#fff', align = 'left', weight = 'bold', shadow = true, font = FONT) {
    ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    if (shadow) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(s, x + 2, y + 2); }
    ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function outlined(s, x, y, size, color, align = 'center', weight = '900') {
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 4.5); ctx.strokeStyle = 'rgba(43,29,42,0.9)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function panel(x, y, w, h, fill = 'rgba(24,28,52,0.94)', edge = '#e8e8f4', r = 14) {
    ctx.save(); rrect(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = edge; ctx.stroke();
    rrect(ctx, x + 6, y + 6, w - 12, h - 12, Math.max(2, r - 5)); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.stroke(); ctx.restore();
}
function wrap(s, maxW, size, weight = 'bold') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const words = s.split(' '), lines = [];
    let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    return lines;
}
const isEmoji = s => /\p{Extended_Pictographic}/u.test(s);
function bubble(s, x, y, alpha, edge = '#2b1d2a') {
    const emoji = isEmoji(s) && s.length <= 3;
    const size = emoji ? 34 : 20;
    ctx.font = `bold ${size}px ${emoji ? EMOJI_FONT : FONT}`;
    const w = Math.max(48, ctx.measureText(s).width + 28), h = emoji ? 52 : 40;
    const bx = Math.round(x - w / 2), by = Math.round(y - h);
    ctx.save(); ctx.globalAlpha = alpha;
    rrect(ctx, bx, by, w, h, 14); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = edge; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 9, by + h - 1.5); ctx.lineTo(x, by + h + 12); ctx.lineTo(x + 9, by + h - 1.5); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.stroke();
    ctx.fillRect(x - 8, by + h - 4, 16, 4);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#2b1d2a'; ctx.fillText(s, x, by + h / 2 + (emoji ? 2 : 1));
    ctx.restore();
}
const fadeOf = b => Math.min(1, b.t / 12, (b.max - b.t) / 6 + 0.2);

// ------------------------------------------------------------ disegno del mondo
let view = { ox: 0, oy: 0 };
function drawWorld() {
    const camX = Math.max(W / 2, Math.min(GW * T - W / 2, cam.x));
    const camY = Math.max(H / 2, Math.min(GH * T - H / 2, cam.y));
    const ox = Math.round(W / 2 - camX), oy = Math.round(H / 2 - camY);
    view = { ox, oy };
    ctx.save(); ctx.translate(ox, oy);
    const cx0 = Math.floor(-ox / CH), cx1 = Math.floor((W - ox) / CH), cy0 = Math.floor(-oy / CH), cy1 = Math.floor((H - oy) / CH);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) ctx.drawImage(getChunk(cx, cy), cx * CH, cy * CH);

    const vis = (x, y, m = 120) => x + ox > -m && x + ox < W + m && y + oy > -m && y + oy < H + m;
    const targets = new Set(missioneLuoghi());
    const objs = [];
    for (const l of LUOGHI) {
        const c = center(l.tx, l.ty);
        if (vis(c.x, c.y)) objs.push({ y: c.y + 20, luogo: l, x: c.x });
    }
    for (const p of players) {
        if (!p) continue;
        const a = p.connected ? 1 : 0.45;
        objs.push({ y: p.dogPos.y + 26, img: followerSprite(p.starter, p.dogDir, p.dogFrame), cx: p.dogPos.x, cy: p.dogPos.y, dog: true, alpha: a });
        objs.push({ y: p.pos.y + 26.5, img: charSprite(p.spec, p.dir, p.frame), cx: p.pos.x, cy: p.pos.y, player: p, alpha: a });
    }
    objs.sort((a, b) => a.y - b.y);
    for (const o of objs) {
        if (o.luogo) {
            const l = o.luogo, c = center(l.tx, l.ty);
            if (targets.has(l.id) && !timbrato(l.id) && missione() && missione().luoghi) {
                const pulse = 0.5 + 0.5 * Math.sin(frameCount / 12);
                ctx.save(); ctx.globalAlpha = 0.35 + pulse * 0.35;
                ctx.beginPath(); ctx.ellipse(c.x, c.y + 18, 46 + pulse * 6, 15 + pulse * 2, 0, 0, Math.PI * 2);
                ctx.lineWidth = 5; ctx.strokeStyle = '#ffd84a'; ctx.stroke(); ctx.restore();
            }
            ctx.drawImage(placeIcon(l.icona), c.x - 55, c.y + 20 - 88);
            if (timbrato(l.id)) {
                const col = (PASEO.COLORS.find(k => k.name === stato.timbri[l.id].squadra) || {}).css;
                drawStamp(c.x + 34, c.y - 44, col);
            }
            continue;
        }
        ctx.globalAlpha = o.alpha;
        if (o.player) {
            ctx.beginPath(); ctx.ellipse(o.cx, o.cy + 22, 22, 8, 0, 0, Math.PI * 2);
            ctx.lineWidth = 4; ctx.strokeStyle = PASEO.COLORS[o.player.slot].css; ctx.stroke();
            ctx.drawImage(o.img, Math.round(o.cx - 32), Math.round(o.cy + 26 - 74));
        } else ctx.drawImage(o.img, Math.round(o.cx - 32), Math.round(o.cy + 26 - 58));
        ctx.globalAlpha = 1;
    }
    // fumo dell'Etna
    const e = { x: ETNA.x * T, y: (ETNA.y + 0.6 - 2.1) * T };
    if (vis(e.x, e.y, 300)) {
        for (let i = 0; i < 7; i++) {
            const ph = ((frameCount * 0.6 + i * 40) % 280) / 280;
            ctx.globalAlpha = (1 - ph) * 0.55;
            ell(ctx, e.x + Math.sin(ph * 5 + i) * 14 + ph * 60, e.y - ph * 160, 14 + ph * 40, 12 + ph * 30, ph < 0.15 ? '#a09088' : '#d8d4d0', 0, 0);
        }
        ctx.globalAlpha = 1;
    }
    // nomi dei luoghi
    for (const l of LUOGHI) {
        const c = center(l.tx, l.ty);
        if (!vis(c.x, c.y)) continue;
        if (l.capoluogo) outlined(l.nome.toUpperCase(), c.x, c.y + 44, 19, '#ffffff');
        else outlined(l.nome, c.x, c.y + 42, 16, '#fff4d8', 'center', 'bold');
    }
    if (vis(ETNA.x * T, ETNA.y * T, 200)) outlined('ETNA', ETNA.x * T, (ETNA.y + 1.4) * T, 22, '#ffd8b0');
    // squadre: nomi e fumetti
    for (const p of players) {
        if (!p) continue;
        const col = PASEO.COLORS[p.slot].css;
        const nx = p.pos.x, ny = p.pos.y - 58;
        ctx.save(); ctx.globalAlpha = p.connected ? 1 : 0.6;
        ctx.font = `bold 17px ${FONT}`;
        const label = p.connected ? p.name : p.name + ' (senza segnale)';
        const w = ctx.measureText(label).width + 18;
        rrect(ctx, nx - w / 2, ny - 20, w, 24, 12); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OL; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(label, nx, ny - 7.5);
        ctx.restore();
        if (p.joinFx > 0) { ctx.save(); ctx.globalAlpha = p.joinFx / 40; ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y, 20 + (40 - p.joinFx) * 2.2, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = col; ctx.stroke(); ctx.restore(); }
        if (p.bubble) bubble(p.bubble.text, nx, ny - 28, fadeOf(p.bubble), col);
    }
    for (const c of confetti) if (c.world) drawConfetto(c);
    ctx.restore();
}
function drawConfetto(c) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.globalAlpha = Math.min(1, c.life / 30);
    ctx.fillStyle = c.col; ctx.fillRect(-5, -3, 10, 6); ctx.restore();
}

// ------------------------------------------------------------ minimappa
const MM = { w: 270, h: 0, s: 0 };
MM.s = MM.w / GW; MM.h = Math.round(GH * MM.s);
let mmImg = null;
function buildMinimap() {
    const cv = mkCanvas(MM.w, MM.h), c = cv.getContext('2d');
    c.fillStyle = '#3d8fd4'; c.fillRect(0, 0, MM.w, MM.h);
    c.save(); c.scale(MM.s, MM.s);
    c.lineJoin = 'round';
    provPaths.forEach((p, i) => { c.fillStyle = PROV_TINT[i]; c.fill(p); });
    c.strokeStyle = 'rgba(110,70,40,0.6)'; c.lineWidth = 0.35; c.stroke(borderPath);
    c.strokeStyle = 'rgba(40,30,20,0.7)'; c.lineWidth = 0.3; c.stroke(coastPath);
    c.restore();
    c.fillStyle = '#5a4a48'; c.beginPath(); c.moveTo((ETNA.x - 1.5) * MM.s, (ETNA.y + 0.8) * MM.s); c.lineTo(ETNA.x * MM.s, (ETNA.y - 1.5) * MM.s); c.lineTo((ETNA.x + 1.5) * MM.s, (ETNA.y + 0.8) * MM.s); c.fill();
    for (const l of LUOGHI) if (l.capoluogo) { c.fillStyle = '#2b1d2a'; c.beginPath(); c.arc((l.tx + 0.5) * MM.s, (l.ty + 0.5) * MM.s, 2.6, 0, Math.PI * 2); c.fill(); }
    mmImg = cv;
}
function drawMinimap() {
    if (!mmImg) buildMinimap();
    const x = W - MM.w - 16, y = H - MM.h - 16;
    panel(x - 8, y - 8, MM.w + 16, MM.h + 16, 'rgba(24,28,52,0.9)', '#e8e8f4', 12);
    ctx.drawImage(mmImg, x, y);
    // obiettivi della missione
    const m = missione();
    if (m && m.luoghi) for (const id of m.luoghi) {
        const l = LUOGO[id], px = x + (l.tx + 0.5) * MM.s, py = y + (l.ty + 0.5) * MM.s;
        if (timbrato(id)) { ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = OL; ctx.stroke(); }
        else { const k = 4 + 2 * Math.sin(frameCount / 10); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(px, py, k, 0, Math.PI * 2); ctx.stroke(); }
    }
    // inquadratura della lavagna
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.strokeRect(x + (-view.ox / T) * MM.s, y + (-view.oy / T) * MM.s, (W / T) * MM.s, (H / T) * MM.s);
    for (const p of players) {
        if (!p) continue;
        ctx.beginPath(); ctx.arc(x + (p.pos.x / T) * MM.s, y + (p.pos.y / T) * MM.s, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = PASEO.COLORS[p.slot].css; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
    text('SICILIA', x + 6, y + 18, 14, 'rgba(255,255,255,0.9)');
}

// ------------------------------------------------------------ QR
let qrImg = null;
function buildQr() {
    if (typeof qrcode === 'undefined') { qrImg = null; return; }
    const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make();
    const n = q.getModuleCount(), cell = 6, quiet = 3, size = (n + quiet * 2) * cell;
    const cv = mkCanvas(size, size), c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, size, size); c.fillStyle = '#10141e';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect((k + quiet) * cell, (r + quiet) * cell, cell, cell);
    qrImg = cv;
}
function drawQrPanel(big) {
    const free = players.filter(p => !p).length;
    if (free === 0) return;
    if (big) {
        const w = 540, h = 570, x = (W - w) / 2, y = (H - h) / 2 + 12;
        panel(x, y, w, h, 'rgba(250,244,226,0.97)', '#8c5c38', 22);
        text('ESPLORATORI DI SICILIA', W / 2, y + 54, 34, '#c8403a', 'center', '900', false);
        text('Ogni squadra inquadri il codice con il tablet', W / 2, y + 90, 20, '#3a2a20', 'center', 'bold', false);
        if (qrImg) ctx.drawImage(qrImg, W / 2 - 160, y + 108, 320, 320);
        else { panel(W / 2 - 160, y + 108, 320, 320, '#fff', '#d8c8a8', 8); text(netStatus || 'Preparo…', W / 2, y + 276, 18, '#8c5c38', 'center', 'bold', false); }
        text('oppure aprite la pagina del tablet e scrivete il codice', W / 2, y + 462, 16, '#8c5c38', 'center', 'bold', false);
        text(code, W / 2, y + 516, 46, '#2b1d2a', 'center', '900', false);
        text(`Fino a ${PASEO.MAX} squadre`, x + w - 22, y + h - 14, 14, '#a08060', 'right', 'bold', false);
    } else {
        const w = 180, h = 236, x = W - w - 16, y = 16;
        panel(x, y, w, h, 'rgba(250,244,226,0.95)', '#8c5c38', 16);
        text('Unitevi!', x + w / 2, y + 34, 22, '#c8403a', 'center', '900', false);
        if (qrImg) ctx.drawImage(qrImg, x + 16, y + 44, 148, 148);
        text(code, x + w / 2, y + 222, 24, '#2b1d2a', 'center', '900', false);
    }
}

// ------------------------------------------------------------ interfaccia
function drawHud() {
    let y = 16;
    for (const p of players) {
        if (!p) continue;
        const col = PASEO.COLORS[p.slot].css;
        panel(16, y, 250, 60, 'rgba(24,28,52,0.86)', col, 14);
        ctx.save(); ctx.globalAlpha = p.connected ? 1 : 0.5;
        ctx.drawImage(charSprite(p.spec, 0, 0), 20, y - 10, 50, 63);
        ctx.drawImage(followerSprite(p.starter, 0, 0), 66, y + 16, 38, 38);
        text(p.name, 108, y + 29, 19, '#fff');
        text(p.connected ? (p.busy ? '📖 sta leggendo…' : `⭐ ${p.stamps} timbri`) : 'senza segnale…', 108, y + 50, 14, p.connected ? '#c8d0e8' : '#ff9a8a', 'left', 'bold', true, `${FONT}, ${EMOJI_FONT}`);
        ctx.restore();
        y += 68;
    }
}
let missionBtn = null;
function drawMissionBar() {
    const m = missione();
    if (!m) return;
    const ids = missioneLuoghi(), done = ids.filter(timbrato).length;
    const w = 520, x = W / 2 - w / 2, y = 12;
    const chips = m.luoghi ? ids : [];
    const h = chips.length ? 96 : 62;
    panel(x, y, w, h, 'rgba(250,244,226,0.95)', '#8c5c38', 14);
    text(m.icona, x + 18, y + 40, 26, '#000', 'left', 'normal', false, EMOJI_FONT);
    text(m.titolo, x + 56, y + 32, 21, '#2b1d2a', 'left', '900', false);
    text(`${done}/${ids.length} timbri`, x + w - 18, y + 32, 18, '#8c5c38', 'right', 'bold', false);
    rrect(ctx, x + 56, y + 40, w - 74, 10, 5); ctx.fillStyle = '#e0d0b0'; ctx.fill();
    if (done) { rrect(ctx, x + 56, y + 40, (w - 74) * done / ids.length, 10, 5); ctx.fillStyle = '#e0a020'; ctx.fill(); }
    if (chips.length) {
        let cx = x + 18, cy = y + 64;
        ctx.font = `bold 13px ${FONT}`;
        const widths = chips.map(id => ctx.measureText(LUOGO[id].nome).width + 26);
        const total = widths.reduce((a, b) => a + b + 6, 0);
        const k = Math.min(1, (w - 36) / total);
        chips.forEach((id, i) => {
            const cw = widths[i] * k, ok = timbrato(id);
            rrect(ctx, cx, cy, cw, 22, 11); ctx.fillStyle = ok ? '#ffd84a' : '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = ok ? '#a07010' : '#c8b898'; ctx.stroke();
            ctx.save(); ctx.beginPath(); ctx.rect(cx, cy, cw, 22); ctx.clip();
            text((ok ? '✓ ' : '') + LUOGO[id].nome, cx + cw / 2, cy + 16, 13 * Math.max(0.8, k), ok ? '#6a4a10' : '#6a5a48', 'center', 'bold', false);
            ctx.restore();
            cx += cw + 6 * k;
        });
    }
    // pulsante per cambiare missione (per l'insegnante)
    missionBtn = { x: x + w + 8, y, w: 44, h: 44 };
    panel(missionBtn.x, y, 44, 44, hover === 1 ? 'rgba(200,64,58,0.95)' : 'rgba(250,244,226,0.95)', '#8c5c38', 12);
    text('☰', missionBtn.x + 22, y + 31, 22, hover === 1 ? '#fff' : '#8c5c38', 'center', 'bold', false, EMOJI_FONT);
}
function drawBanner() {
    if (!banner) return;
    const slide = Math.min(1, (170 - bannerT) / 12) * Math.min(1, bannerT / 14);
    const m = missione(), y0 = (m && m.luoghi) ? 118 : 84;
    ctx.save(); ctx.globalAlpha = slide;
    const w = 380, x = W / 2 - w / 2;
    panel(x, y0, w, 50, 'rgba(92,56,36,0.95)', '#f0dcb0', 12);
    text(banner.l1, W / 2, y0 + 34, 24, '#fff4dc', 'center');
    ctx.restore();
}
function drawCards() {
    const s = schede[schede.length - 1];
    if (!s) return;
    const l = s.luogo, p = s.p, col = PASEO.COLORS[p.slot].css;
    const appear = Math.min(1, s.t / 14);
    const w = 600, x = 16, lines = wrap(l.testo, w - 160, 17);
    const h = 92 + lines.length * 23 + 40, y = H - h - 16 + (1 - appear) * 40;
    ctx.save(); ctx.globalAlpha = s.stato === 'chiusa' ? Math.max(0, 1 - s.t / 200) : appear;
    panel(x, y, w, h, 'rgba(250,244,226,0.97)', col, 18);
    rrect(ctx, x + 4, y + 4, w - 8, 40, 14); ctx.fillStyle = col; ctx.fill();
    text(`${sqName(p)} è arrivata a`, x + 20, y + 30, 16, '#fff', 'left', 'bold', true);
    ctx.font = `bold 16px ${FONT}`;
    const tw = ctx.measureText(`${sqName(p)} è arrivata a`).width;
    text(l.nome, x + 28 + tw, y + 31, 22, '#fff', 'left', '900', true);
    ctx.drawImage(placeIcon(l.icona), x + 16, y + 56, 110, 100);
    lines.forEach((ln, i) => text(ln, x + 140, y + 74 + i * 23, 17, '#3a2a20', 'left', 'bold', false));
    const fy = y + h - 20;
    if (s.stato === 'giusto') text(s.nuovo ? '⭐ Risposta giusta: timbro conquistato!' : '✓ Risposta giusta!', x + 140, fy, 19, '#2e8a34', 'left', '900', false, `${FONT}, ${EMOJI_FONT}`);
    else if (s.stato === 'domanda') text('📱 Leggete la domanda sul tablet: prendetevi tutto il tempo!', x + 140, fy, 16, '#8c5c38', 'left', 'bold', false, `${FONT}, ${EMOJI_FONT}`);
    if (timbrato(l.id)) drawStamp(x + w - 30, y + 24, (PASEO.COLORS.find(k => k.name === stato.timbri[l.id].squadra) || {}).css);
    ctx.restore();
}

// schermate sopra la mappa: scelta della missione, missione compiuta, azzeramento
let overlayBtns = [];
function drawOverlay() {
    overlayBtns = [];
    if (!overlay) return;
    ctx.fillStyle = 'rgba(16,20,30,0.72)'; ctx.fillRect(0, 0, W, H);
    if (overlay === 'missioni') {
        const w = 1000, h = 600, x = (W - w) / 2, y = (H - h) / 2;
        panel(x, y, w, h, 'rgba(250,244,226,0.98)', '#8c5c38', 24);
        text('ESPLORATORI DI SICILIA', W / 2, y + 56, 38, '#c8403a', 'center', '900', false);
        text('Scegliete la missione della classe (si può cambiare quando volete)', W / 2, y + 90, 19, '#5a4a38', 'center', 'bold', false);
        MISSIONI.forEach((m, i) => {
            const col = i % 2, row = Math.floor(i / 2);
            const bx = x + 40 + col * 470, by = y + 118 + row * 98, bw = 450, bh = 86;
            const ids = m.luoghi || LUOGHI.map(l => l.id), done = ids.filter(timbrato).length;
            const sel = stato.missione === m.id, hv = hover === 100 + i;
            panel(bx, by, bw, bh, hv ? 'rgba(255,236,200,1)' : sel ? 'rgba(255,246,220,1)' : '#fff', sel ? '#c8403a' : hv ? '#e0a020' : '#d8c8a8', 14);
            text(m.icona, bx + 20, by + 54, 34, '#000', 'left', 'normal', false, EMOJI_FONT);
            text(m.titolo, bx + 74, by + 36, 21, '#2b1d2a', 'left', '900', false);
            const il = wrap(m.intro, bw - 150, 14);
            il.slice(0, 2).forEach((ln, k) => text(ln, bx + 74, by + 58 + k * 17, 14, '#6a5a48', 'left', 'bold', false));
            text(`${done}/${ids.length}`, bx + bw - 16, by + 36, 17, done === ids.length ? '#2e8a34' : '#a08060', 'right', '900', false);
            overlayBtns.push({ x: bx, y: by, w: bw, h: bh, id: 100 + i, act: () => { stato.missione = m.id; salvaStato(); overlay = null; sendAll({ t: 'missione', missione: missioneInfo() }); sendAll({ t: 'msg', who: m.icona + ' Nuova missione', text: m.titolo + ': ' + m.intro }); } });
        });
        const by = y + h - 50;
        text('Timbri della classe: ' + Object.keys(stato.timbri).length + '/' + LUOGHI.length, x + 40, by + 26, 16, '#8c5c38', 'left', 'bold', false);
        text('Confini delle province: ISTAT / openpolis (CC BY 4.0)', W / 2, by + 26, 12, '#a89878', 'center', 'bold', false);
        const rb = { x: x + w - 230, y: by, w: 190, h: 36, id: 2, act: () => { overlay = 'reset'; } };
        panel(rb.x, rb.y, rb.w, rb.h, hover === 2 ? '#f4d4c8' : '#fff', '#c8b898', 10);
        text('Ricomincia da zero', rb.x + rb.w / 2, rb.y + 24, 15, '#a04030', 'center', 'bold', false);
        overlayBtns.push(rb);
    } else if (overlay === 'compiuta') {
        const m = missione();
        const w = 640, h = 360, x = (W - w) / 2, y = (H - h) / 2;
        panel(x, y, w, h, 'rgba(250,244,226,0.98)', '#e0a020', 24);
        text('🏆', W / 2, y + 96, 70, '#000', 'center', 'normal', false, EMOJI_FONT);
        text('MISSIONE COMPIUTA!', W / 2, y + 160, 40, '#c8403a', 'center', '900', false);
        text(m ? m.titolo : '', W / 2, y + 200, 24, '#2b1d2a', 'center', 'bold', false);
        text('Bravissimi, tutta la classe! 🎉', W / 2, y + 240, 20, '#5a4a38', 'center', 'bold', false, `${FONT}, ${EMOJI_FONT}`);
        const b = { x: W / 2 - 150, y: y + 276, w: 300, h: 54, id: 3, act: () => { overlay = 'missioni'; } };
        panel(b.x, b.y, b.w, b.h, hover === 3 ? '#e0443c' : '#c8403a', '#2b1d2a', 14);
        text('Scegli la prossima missione', W / 2, b.y + 35, 19, '#fff', 'center', '900', false);
        overlayBtns.push(b);
    } else if (overlay === 'reset') {
        const w = 560, h = 230, x = (W - w) / 2, y = (H - h) / 2;
        panel(x, y, w, h, 'rgba(250,244,226,0.98)', '#c8403a', 20);
        text('Cancellare tutti i timbri della classe?', W / 2, y + 70, 22, '#2b1d2a', 'center', '900', false);
        text('Le missioni ricominciano da capo.', W / 2, y + 104, 17, '#6a5a48', 'center', 'bold', false);
        const yes = { x: x + 60, y: y + 140, w: 200, h: 52, id: 4, act: () => { stato.timbri = {}; salvaStato(); players.forEach(p => p && (p.stamps = 0)); overlay = 'missioni'; } };
        const no = { x: x + w - 260, y: y + 140, w: 200, h: 52, id: 5, act: () => { overlay = 'missioni'; } };
        panel(yes.x, yes.y, yes.w, yes.h, hover === 4 ? '#e0443c' : '#c8403a', '#2b1d2a', 12); text('Sì, cancella', yes.x + 100, yes.y + 33, 18, '#fff', 'center', '900', false);
        panel(no.x, no.y, no.w, no.h, hover === 5 ? '#e8e0d0' : '#fff', '#8c5c38', 12); text('No, torna indietro', no.x + 100, no.y + 33, 18, '#5a4a38', 'center', 'bold', false);
        overlayBtns.push(yes, no);
    }
}
function drawFerry() {
    if (!viaggio) return;
    const t = viaggio.t, a = t < 70 ? t / 70 : (140 - t) / 70;
    ctx.fillStyle = `rgba(40,110,180,${Math.min(1, a * 1.3)})`; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.5);
    const bx = W / 2 - 300 + (t / 140) * 600, by = H / 2 + Math.sin(t / 8) * 6;
    poly(ctx, [[bx - 90, by - 20], [bx + 90, by - 20], [bx + 70, by + 20], [bx - 80, by + 20]], '#ffffff', 4);
    ctx.fillStyle = '#e0443c'; ctx.fillRect(bx - 86, by - 20, 172, 8);
    poly(ctx, [[bx - 40, by - 20], [bx + 40, by - 20], [bx + 30, by - 52], [bx - 30, by - 52]], '#f4ead8', 4);
    for (let i = 0; i < 3; i++) { ctx.fillStyle = '#5a7ab0'; ctx.fillRect(bx - 22 + i * 16, by - 44, 10, 10); }
    text('⛴ Tutti a bordo! Si va a ' + viaggio.dest.nome, W / 2, H / 2 + 110, 32, '#fff', 'center', '900', true, `${FONT}, ${EMOJI_FONT}`);
    ctx.restore();
}

function render() {
    ctx.fillStyle = '#10141e'; ctx.fillRect(0, 0, W, H);
    drawWorld();
    const none = players.every(p => !p);
    if (none && !overlay) { ctx.fillStyle = 'rgba(16,20,30,0.4)'; ctx.fillRect(0, 0, W, H); }
    drawMinimap();
    if (!none) { drawHud(); drawCards(); }
    drawMissionBar();
    drawBanner();
    if (!overlay) drawQrPanel(none);
    for (const c of confetti) if (!c.world) drawConfetto(c);
    drawFerry();
    drawOverlay();
    if (netStatus && !none && !overlay) { panel(W / 2 - 260, H - 64, 520, 48, 'rgba(120,30,30,0.92)', '#ffb0a0', 12); text(netStatus, W / 2, H - 33, 18, '#fff', 'center'); }
    if (soundHint && !overlay && !schede.length) text('Clic: musica  ·  N: silenzio  ·  F: schermo intero  ·  M: missioni', 16, H - 14, 14, 'rgba(255,255,255,0.8)');
    if (Snd.muted) text('🔇', W - 300, H - 14, 22, '#fff', 'right', 'bold', true, EMOJI_FONT);
}

// ------------------------------------------------------------ avvio
let scale = 1;
function resize() {
    const k = Math.min(innerWidth / W, innerHeight / H);
    canvas.style.width = Math.floor(W * k) + 'px';
    canvas.style.height = Math.floor(H * k) + 'px';
    scale = Math.min(2, Math.max(1, k * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
}
addEventListener('resize', resize);
function toCanvas(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
const inside = (pt, b) => b && pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h;
canvas.addEventListener('pointermove', e => {
    const pt = toCanvas(e);
    const b = overlayBtns.find(o => inside(pt, o));
    hover = b ? b.id : (!overlay && inside(pt, missionBtn) ? 1 : -1);
    canvas.style.cursor = hover >= 0 ? 'pointer' : 'default';
});
canvas.addEventListener('pointerdown', e => {
    startMusic();
    const pt = toCanvas(e);
    const b = overlayBtns.find(o => inside(pt, o));
    if (b) { Snd.sfx('ok'); b.act(); hover = -1; return; }
    if (!overlay && inside(pt, missionBtn)) { Snd.sfx('ok'); overlay = 'missioni'; }
});
function startMusic() { Snd.init(); if (soundHint) { soundHint = false; Snd.play('tarantella', 0.4); } }
addEventListener('keydown', e => {
    if (e.code === 'KeyN') { Snd.init(); Snd.toggleMute(); return; }
    if (e.code === 'KeyF') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); return; }
    if (e.code === 'KeyM') { overlay = overlay ? null : 'missioni'; if (!stato.missione) overlay = 'missioni'; return; }
    if (e.code === 'Escape' && overlay && stato.missione) { overlay = null; return; }
    startMusic();
});
addEventListener('beforeunload', () => sendAll({ t: 'closed' }));

function start() {
    resize();
    openRoom();
    let last = performance.now(), acc = 0;
    const STEP = 1000 / 60;
    const loop = now => {
        acc = Math.min(acc + now - last, 200); last = now;
        while (acc >= STEP) { update(); acc -= STEP; }
        requestAnimationFrame(loop);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        render();
    };
    requestAnimationFrame(loop);
}
start();
