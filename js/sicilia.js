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
const KMF = 3.2 / S.kmTile;          // quanto è più grande la mappa rispetto alla prima versione (3,2 km per casella)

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
for (const k in PROV_LABEL_SHIFT) PROV_LABEL_SHIFT[k] = PROV_LABEL_SHIFT[k].map(v => v * KMF);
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
let tappa = null;                // domanda per tutta la classe: { luogo, by, order, ok: {slot: true}, stato: 'domanda'|'svelata', t }
let info = null;                 // scheda solo da leggere (luogo già visitato): { luogo, p, t }
let tappe = 0;                   // quante tappe ha fatto la classe (per far girare i ruoli)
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
        bubble: null, joinFx: 40, near: null, busy: false, members: [],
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
    const list = players.filter(Boolean).map(p => ({ cid: p.cid, slot: p.slot, tx: p.tx, ty: p.ty }));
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
        const members = (Array.isArray(d.members) ? d.members : []).map(m => String(m || '').replace(/\s+/g, ' ').trim().slice(0, 12)).filter(Boolean).slice(0, 6);
        const starter = PASEO.STARTERS.includes(d.starter) ? d.starter : 10;
        const old = players.find(q => q && q.cid === d.cid);
        if (old) {
            if (old.conn && old.conn !== conn) { try { old.conn.close(); } catch (e) { /* niente */ } }
            Object.assign(old, { conn, connected: true, lastSeen: performance.now(), name: name || old.name, starter, want: -1, busy: false, members });
            p = old;
        } else {
            const prev = savedRoster.find(r => r.cid === d.cid);
            const slot = prev && !players[prev.slot] ? prev.slot : players.indexOf(null);
            if (slot < 0) { conn.send({ t: 'full' }); return; }
            p = players[slot] = newPlayer(slot, d.cid, name, starter, conn);
            if (!p.name) p.name = sqName(p);
            p.members = members;
            if (prev) {
                if (land(prev.tx, prev.ty) && leashOk(p, prev.tx, prev.ty)) {
                    p.tx = p.dogTx = p.dogFromX = prev.tx; p.ty = p.dogTy = p.dogFromY = prev.ty;
                    p.pos = center(p.tx, p.ty); p.dogPos = center(p.tx, p.ty);
                }
            }
            Snd.sfx('caught');
            say(p, 'Ciao!', 120);
        }
        conn.send({ t: 'welcome', slot: p.slot, color: PASEO.COLORS[p.slot].name, name: p.name, starter: p.starter, missione: missioneInfo(), ruolo: ruoli(p).guida });
        if (tappa && tappa.stato === 'domanda') sendTappa(p);
        break;
    }
    case 'dir': if (p && !p.busy) p.want = (d.d >= 0 && d.d <= 3) ? d.d : -1; break;
    case 'run': if (p) p.run = !!d.on; break;
    case 'a': if (p && !tappa) { const l = nearestPlace(p, 1.6); if (l) arrive(p, l, true); else say(p, 'Ehi!', 60); } break;
    case 'emote': if (p && d.e >= 0 && d.e < PASEO.EMOTES.length) { say(p, PASEO.EMOTES[d.e], 110); Snd.sfx('cursor'); } break;
    case 'risposta': if (p) answer(p, d.id, d.k); break;
    case 'chiudi': if (p) p.busy = false; break;
    case 'traghetto': if (p) startFerry(p, d.dest); break;
    case 'bye': if (p) removePlayer(p); break;
    }
}
function removePlayer(p) {
    if (p.conn) { try { p.conn.close(); } catch (e) { /* niente */ } }
    players[p.slot] = null;
    if (info && info.p === p) info = null;
    checkTappa();
    Snd.sfx('back');
}
function missioneInfo() {
    const m = missione();
    if (!m) return null;
    const ids = missioneLuoghi();
    return { titolo: m.titolo, icona: m.icona, fatti: ids.filter(timbrato).length, totale: ids.length };
}

// ------------------------------------------------------------ tappe: la domanda arriva a TUTTE le squadre
function shuffle(a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = rand(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }

// ruoli che girano a ogni tappa: chi guida, chi legge ad alta voce, chi tocca la risposta
function ruoli(p) {
    const m = p.members;
    if (!m.length) return { guida: '', lettore: '', esperto: '' };
    const k = (tappe + p.slot) % m.length;
    return { guida: m[k], lettore: m[(k + 1) % m.length], esperto: m[(k + 2) % m.length] };
}
const attive = () => players.filter(p => p && p.connected);

// una squadra arriva in un luogo: se non ha ancora il timbro, parte la tappa per tutta la classe
function arrive(p, l, forced = false) {
    p.near = l.id;
    if (tappa || viaggio) return;
    if (!timbrato(l.id)) startTappa(p, l);
    else if (forced || (l.traghetto || []).length) showInfo(p, l);
}
function startTappa(p, l) {
    tappe++;
    tappa = { luogo: l, by: p, order: shuffle([0, 1, 2]), ok: {}, tries: {}, stato: 'domanda', t: 0 };
    for (const q of players) if (q) { q.want = -1; q.busy = true; }
    Snd.sfx('encounter');
    say(p, '📍', 90);
    for (const q of players) if (q) sendTappa(q);
}
function sendTappa(q) {
    const l = tappa.luogo, r = ruoli(q), rb = ruoli(tappa.by);
    send(q, {
        t: 'scheda', id: l.id, nome: l.nome, testo: l.testo, domanda: l.domanda,
        risposte: tappa.order.map(i => l.risposte[i]), tappa: true,
        arrivata: sqName(tappa.by), legge: rb.lettore ? rb.lettore + ' (' + sqName(tappa.by) + ')' : 'qualcuno della ' + sqName(tappa.by), esperto: r.esperto || 'chi volete voi', ok: !!tappa.ok[q.slot],
        missione: missioneLuoghi().includes(l.id),
    });
}
function showInfo(p, l) {
    info = { luogo: l, p, t: 0 };
    p.busy = true; p.want = -1;
    Snd.sfx('ok');
    send(p, {
        t: 'scheda', id: l.id, nome: l.nome, testo: l.testo, info: true, timbrato: true,
        traghetti: (l.traghetto || []).map(id => ({ id, nome: LUOGO[id].nome })),
    });
}
function answer(p, id, k) {
    if (!tappa || tappa.stato !== 'domanda' || tappa.luogo.id !== id || tappa.ok[p.slot]) return;
    const l = tappa.luogo;
    tappa.tries[p.slot] = (tappa.tries[p.slot] || 0) + 1;
    if (tappa.order[k] !== 0) { Snd.sfx('bump'); send(p, { t: 'esito', ok: false, k, aiuto: l.aiuto }); return; }
    tappa.ok[p.slot] = true;
    Snd.sfx('caught');
    say(p, '✓', 100);
    send(p, { t: 'esito', ok: true, k });
    checkTappa();
}
// quando tutte le squadre collegate hanno risposto giusto, si svela
function checkTappa() {
    if (!tappa || tappa.stato !== 'domanda') return;
    const a = attive();
    if (a.length && a.every(p => tappa.ok[p.slot])) setTimeout(() => reveal(), 1200);
}
function reveal() {
    if (!tappa || tappa.stato !== 'domanda') return;
    const l = tappa.luogo;
    tappa.stato = 'svelata'; tappa.t = 0;
    const nuovo = !timbrato(l.id);
    if (nuovo) { stato.timbri[l.id] = { squadra: PASEO.COLORS[tappa.by.slot].name, quando: Date.now() }; salvaStato(); }
    Snd.sfx('win');
    burst(l, PASEO.COLORS[tappa.by.slot].css, 90);
    sendAll({ t: 'svelata', id: l.id, giusta: l.risposte[0], nuovo });
    sendAll({ t: 'missione', missione: missioneInfo() });
    const ids = missioneLuoghi();
    if (nuovo && ids.includes(l.id) && ids.every(timbrato) && missione() && missione().luoghi) {
        setTimeout(() => { overlay = 'compiuta'; Snd.sfx('win'); for (let i = 0; i < 4; i++) setTimeout(() => burstScreen(), i * 400); sendAll({ t: 'msg', who: '', text: '🏆 Missione compiuta! Guardate la lavagna.' }); }, 2500);
    }
}
function endTappa() {
    const l = tappa.luogo, by = tappa.by;
    tappa = null;
    for (const q of players) if (q) { q.busy = false; }
    sendAll({ t: 'fine', ruolo: null });
    for (const q of players) if (q) send(q, { t: 'ruolo', guida: ruoli(q).guida });
    // se dal luogo si prende il traghetto, la squadra arrivata può sceglierlo
    if (by && players[by.slot] === by && (l.traghetto || []).length) showInfo(by, l);
}

// ------------------------------------------------------------ traghetto: tutto il gruppo sale a bordo
function startFerry(p, destId) {
    const from = info && info.p === p ? info.luogo : null;
    const dest = LUOGO[destId];
    if (!dest || viaggio || tappa || !from || !(from.traghetto || []).includes(destId)) return;
    info = null; p.busy = false;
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
    if (by && players[by.slot] === by) setTimeout(() => { if (!tappa) arrive(by, d, true); }, 1300);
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
    if (!p.moving && tappa) return;
    if (!p.moving) {
        const want = p.connected && !p.busy ? p.want : -1;
        if (want >= 0) {
            if (want !== p.dir) { p.dir = want; p.turnDelay = 4; p.frame = 0; }
            else if (p.turnDelay > 0) p.turnDelay--;
            else {
                p.dx = DIR_DX[p.dir]; p.dy = DIR_DY[p.dir];
                const nx = p.tx + p.dx, ny = p.ty + p.dy;
                if (land(nx, ny) && leashOk(p, nx, ny)) {
                    p.moving = true; p.moveT = 0; p.stepLen = p.run ? 6 : 11;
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
            if (l && l.id !== p.near) arrive(p, l);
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
    if (tappa) { tappa.t++; if (tappa.stato === 'svelata' && tappa.t > 330) endTappa(); }
    if (info) { info.t++; if (info.t > 600 || !info.p.busy) info = null; }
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
            for (let i = 0; i < 11; i++) {
                const x = c.x + (r() - 0.5) * 2.4 * KMF, y = c.y + (r() - 0.5) * 1.6 * KMF;
                if (inLand(x, y)) DECOR.push({ k: rl.tipo, x, y, s: 0.8 + r() * 0.4 });
            }
        }
    }
    // alberi sparsi e paesini qua e là, per dare vita alla campagna
    for (let i = 0; i < Math.round(260 * KMF * KMF); i++) {
        const x = r() * GW, y = r() * GH;
        if (inLand(x, y) && inLand(x + 0.4, y) && inLand(x - 0.4, y)) DECOR.push({ k: r() < 0.82 ? 'tree' : 'village', x, y, s: 0.7 + r() * 0.5 });
    }
    DECOR.sort((a, b) => a.y - b.y);
})();
const ETNA = proj(14.995, 37.751), ETNA_K = 1.7;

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
    c.save(); c.translate(x, y + 0.6); c.scale(ETNA_K, ETNA_K);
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
    if (ETNA.x > x0 - 5 && ETNA.x < x1 + 5 && ETNA.y > y0 - 2 && ETNA.y < y1 + 5) drawEtnaCone(c);
    // nomi delle province e dei mari, grandi e tenui
    c.textAlign = 'center'; c.textBaseline = 'middle';
    S.provinces.forEach((p, i) => {
        const cc = provCentroid[i], sh = PROV_LABEL_SHIFT[i] || [0, 0];
        c.font = `900 ${0.62 * KMF}px ${FONT}`;
        c.fillStyle = 'rgba(90,60,30,0.28)';
        c.fillText(p.name.toUpperCase(), cc.x + sh[0], cc.y + sh[1]);
    });
    c.font = `italic 900 ${0.75 * KMF}px ${FONT}`;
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

// ------------------------------------------------------------ monumenti (disegnati in monumenti.js, qui messi in memoria)
const monCache = new Map();
function monSprite(id) {
    if (monCache.has(id)) return monCache.get(id);
    const cv = mkCanvas(MON_W, MON_H), c = cv.getContext('2d');
    c.translate(MON_BX, MON_BY); c.lineJoin = 'round'; c.lineCap = 'round';
    (MONUMENTI[id] || (() => {}))(c);
    monCache.set(id, cv);
    return cv;
}
const MON_K = 0.82;     // grandezza dei monumenti sulla mappa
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

    const vis = (x, y, m = 200) => x + ox > -m && x + ox < W + m && y + oy > -m && y + oy < H + m;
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
                ctx.beginPath(); ctx.ellipse(c.x, c.y + 22, 74 + pulse * 8, 22 + pulse * 3, 0, 0, Math.PI * 2);
                ctx.lineWidth = 5; ctx.strokeStyle = '#ffd84a'; ctx.stroke(); ctx.restore();
            }
            if (l.id !== 'etna') ctx.drawImage(monSprite(l.id), c.x - MON_BX * MON_K, c.y + 22 - MON_BY * MON_K, MON_W * MON_K, MON_H * MON_K);
            if (timbrato(l.id)) {
                const col = (PASEO.COLORS.find(k => k.name === stato.timbri[l.id].squadra) || {}).css;
                drawStamp(c.x + 62, c.y - 80, col);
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
    const e = { x: ETNA.x * T, y: (ETNA.y + 0.6 - 2.1 * ETNA_K) * T };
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
        if (l.id === 'etna') continue;
        if (l.capoluogo) outlined(l.nome.toUpperCase(), c.x, c.y + 48, 22, '#ffffff');
        else outlined(l.nome, c.x, c.y + 46, 18, '#fff4d8', 'center', 'bold');
    }
    if (vis(ETNA.x * T, ETNA.y * T, 200)) outlined('ETNA', ETNA.x * T, (ETNA.y + 1.6) * T, 24, '#ffd8b0');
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
    c.fillStyle = '#5a4a48'; c.beginPath(); c.moveTo((ETNA.x - 2.4) * MM.s, (ETNA.y + 1.3) * MM.s); c.lineTo(ETNA.x * MM.s, (ETNA.y - 2.4) * MM.s); c.lineTo((ETNA.x + 2.4) * MM.s, (ETNA.y + 1.3) * MM.s); c.fill();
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
        panel(16, y, 260, 60, 'rgba(24,28,52,0.86)', col, 14);
        ctx.save(); ctx.globalAlpha = p.connected ? 1 : 0.5;
        ctx.drawImage(charSprite(p.spec, 0, 0), 20, y - 10, 50, 63);
        ctx.drawImage(followerSprite(p.starter, 0, 0), 66, y + 16, 38, 38);
        text(p.name, 108, y + 29, 19, '#fff');
        let st = ruoli(p).guida ? '🧭 guida ' + ruoli(p).guida : '🧭 in cammino';
        if (tappa && tappa.stato === 'domanda') st = tappa.ok[p.slot] ? '✅ ha risposto' : '📖 ci sta pensando…';
        if (!p.connected) st = 'senza segnale…';
        text(st, 108, y + 50, 14, p.connected ? '#c8d0e8' : '#ff9a8a', 'left', 'bold', true, `${FONT}, ${EMOJI_FONT}`);
        ctx.restore();
        y += 66;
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
let avantiBtn = null;
function drawTappa() {
    avantiBtn = null;
    if (!tappa) return;
    const l = tappa.luogo, by = tappa.by, col = PASEO.COLORS[by.slot].css;
    const appear = Math.min(1, tappa.t / 16);
    const w = 820, x = (W - w) / 2 - 70;
    const lines = wrap(l.testo, w - 250, 19);
    const h = 132 + lines.length * 26 + 96;
    const y = H - h - 14 + (1 - appear) * 60;
    ctx.save(); ctx.globalAlpha = appear;
    panel(x, y, w, h, 'rgba(250,244,226,0.98)', col, 20);
    rrect(ctx, x + 5, y + 5, w - 10, 48, 15); ctx.fillStyle = col; ctx.fill();
    text('📍 ' + sqName(by) + ' è arrivata a', x + 22, y + 37, 18, '#fff', 'left', 'bold', true, `${FONT}, ${EMOJI_FONT}`);
    ctx.font = `bold 18px ${FONT}`; const tw = ctx.measureText('📍 ' + sqName(by) + ' è arrivata a').width;
    text(l.nome, x + 34 + tw, y + 39, 26, '#fff', 'left', '900', true);
    if (l.id !== 'etna') ctx.drawImage(monSprite(l.id), x + 14, y + 62, 210, 200);
    else { ctx.save(); ctx.translate(x + 120, y + 240); ctx.scale(1.4, 1.4); volcano(ctx, 70, 100, '#6a5a58', '#3a302e'); ctx.restore(); }
    lines.forEach((ln, i) => text(ln, x + 236, y + 84 + i * 26, 19, '#3a2a20', 'left', 'bold', false));
    let fy = y + 84 + lines.length * 26 + 8;
    rrect(ctx, x + 230, fy, w - 250, 40, 12); ctx.fillStyle = '#fff2c8'; ctx.fill();
    text('❓ ' + l.domanda, x + 244, fy + 27, 18, '#2b1d2a', 'left', '900', false, `${FONT}, ${EMOJI_FONT}`);
    fy += 66;
    if (tappa.stato === 'domanda') {
        const lr = ruoli(by).lettore;
        text('📖 Legge ad alta voce: ' + (lr || 'qualcuno della ' + sqName(by)) + ' · poi ogni squadra risponde sul tablet', x + 236, fy, 16, '#8c5c38', 'left', 'bold', false, `${FONT}, ${EMOJI_FONT}`);
        // stato delle squadre: un pallino per squadra, pieno con ✓ quando ha risposto
        let cx = x + 236, n = 0;
        text('Risposte:', cx, fy + 31, 15, '#8c5c38', 'left', 'bold', false); cx += 82;
        for (const p of players) {
            if (!p) continue;
            const ok = !!tappa.ok[p.slot], c2 = PASEO.COLORS[p.slot].css;
            ctx.beginPath(); ctx.arc(cx + 14, fy + 25, 14, 0, Math.PI * 2); ctx.fillStyle = ok ? c2 : '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = c2; ctx.stroke();
            text(ok ? '✓' : '…', cx + 14, fy + 31, 16, ok ? '#fff' : c2, 'center', '900', false);
            cx += 36; if (ok) n++;
        }
        text(n + ' su ' + players.filter(Boolean).length, cx + 6, fy + 31, 15, '#8c5c38', 'left', 'bold', false);
        avantiBtn = { x: x + w - 150, y: fy + 6, w: 130, h: 34 };
        panel(avantiBtn.x, avantiBtn.y, avantiBtn.w, avantiBtn.h, hover === 6 ? '#e0a020' : '#fff', '#8c5c38', 10);
        text('Svela ▶', avantiBtn.x + 65, avantiBtn.y + 23, 16, hover === 6 ? '#fff' : '#8c5c38', 'center', '900', false);
    } else {
        text('✅ Risposta giusta: ' + l.risposte[0], x + 236, fy + 4, 20, '#2e8a34', 'left', '900', false, `${FONT}, ${EMOJI_FONT}`);
        text('⭐ Timbro conquistato da tutta la classe!', x + 236, fy + 32, 17, '#a07010', 'left', 'bold', false, `${FONT}, ${EMOJI_FONT}`);
    }
    if (timbrato(l.id)) drawStamp(x + w - 32, y + 28, col);
    ctx.restore();
}
function drawInfo() {
    if (!info || tappa) return;
    const l = info.luogo, p = info.p, col = PASEO.COLORS[p.slot].css;
    const appear = Math.min(1, info.t / 14);
    const w = 560, x = 16, lines = wrap(l.testo, w - 170, 16);
    const h = 70 + lines.length * 21 + 20, y = H - h - 16 + (1 - appear) * 40;
    ctx.save(); ctx.globalAlpha = appear;
    panel(x, y, w, h, 'rgba(250,244,226,0.96)', col, 16);
    text(l.nome + '  ⭐', x + 22, y + 34, 22, '#2b1d2a', 'left', '900', false, `${FONT}, ${EMOJI_FONT}`);
    if (l.id !== 'etna') ctx.drawImage(monSprite(l.id), x + 8, y + 40, 150, 142);
    lines.forEach((ln, i) => text(ln, x + 160, y + 62 + i * 21, 16, '#3a2a20', 'left', 'bold', false));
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
        const yes = { x: x + 60, y: y + 140, w: 200, h: 52, id: 4, act: () => { stato.timbri = {}; salvaStato(); overlay = 'missioni'; } };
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
    if (!none) { drawHud(); drawInfo(); drawTappa(); }
    drawMissionBar();
    drawBanner();
    if (!overlay) drawQrPanel(none);
    for (const c of confetti) if (!c.world) drawConfetto(c);
    drawFerry();
    drawOverlay();
    if (netStatus && !none && !overlay) { panel(W / 2 - 260, H - 64, 520, 48, 'rgba(120,30,30,0.92)', '#ffb0a0', 12); text(netStatus, W / 2, H - 33, 18, '#fff', 'center'); }
    if (soundHint && !overlay && !tappa && !info) text('Clic: musica  ·  N: silenzio  ·  F: schermo intero  ·  M: missioni', 16, H - 14, 14, 'rgba(255,255,255,0.8)');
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
    hover = b ? b.id : (!overlay && inside(pt, missionBtn) ? 1 : (!overlay && inside(pt, avantiBtn) ? 6 : -1));
    canvas.style.cursor = hover >= 0 ? 'pointer' : 'default';
});
canvas.addEventListener('pointerdown', e => {
    startMusic();
    const pt = toCanvas(e);
    const b = overlayBtns.find(o => inside(pt, o));
    if (b) { Snd.sfx('ok'); b.act(); hover = -1; return; }
    if (!overlay && inside(pt, missionBtn)) { Snd.sfx('ok'); overlay = 'missioni'; }
    else if (!overlay && inside(pt, avantiBtn)) { reveal(); }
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
