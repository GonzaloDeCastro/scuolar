// PAMPA SALVAJE - MODO PASEO (pantalla grande).
// Muestra el mapa y un QR; hasta 4 personas lo escanean y manejan a su guardián desde el celular (control.html).
// La conexión es directa entre navegadores (WebRTC con PeerJS): esta página es la "sala".
'use strict';

const M = window.MUNDO;
const W = 1280, H = 720;
const canvas = document.getElementById('pantalla');
const ctx = canvas.getContext('2d');
const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
const EMOJI_FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

// ------------------------------------------------------------ datos del mundo (iguales al juego)
const NORTE = 0, PAMPA = 1, PATAGONIA = 2, COSTA = 3, ANDES = 4;
const ZONE_NAMES = ['NORTE · Chaco y NOA', 'PAMPA HÚMEDA', 'PATAGONIA', 'COSTA ATLÁNTICA', 'CORDILLERA DE LOS ANDES'];
const SPECIES = ['Hornero', 'Carpincho', 'Ñandú', 'Guanaco', 'Yaguareté', 'Zorro pampeano', 'Pingüino', 'Cóndor', 'Vizcacha', 'Tero'];
const FEM = { 8: true };
const ENCOUNTERS = [[0, 1, 4, 9, 4], [0, 2, 5, 8, 9], [2, 3, 5, 8, 3], [6, 9, 6, 1, 6], [3, 7, 7, 3, 8]];
const NPCS = [
    { name: 'Don Segundo', spr: 'npc0', lines: ['¡Qué lindo verlos pasear en grupo!', 'En el pasto alto se esconden los bichos.', '¡No se separen, que el campo es grande!'] },
    { name: 'Guardaparque Lila', spr: 'npc1', lines: ['¡Hola, guardianes! Cuiden la fauna.', 'Miren sin molestar: así los animales vuelven.', 'Un grupo atento ve más bichos.'] },
    { name: 'Pescador Beto', spr: 'npc2', lines: ['En la costa hay pingüinos. ¡Pican!', 'Cuatro pares de ojos ven más que uno.', '¿Cóndores? Solo en los Andes.'] },
    { name: 'Gaucho Tomás', spr: 'npc3', lines: ['¡Linda tropilla se armaron!', 'Algún día les gano a todos juntos.', 'El zorro pampeano anda de noche...'] },
    { name: 'Profe Ana', spr: 'npc4', lines: ['Hay 10 animales en el campo. ¿Los vieron?', 'Cada zona tiene su fauna. ¡Exploren!', 'El ñandú corre a 60 km/h.'] },
    { name: 'Wara', spr: 'npc5', lines: ['Los Andes: aire finito y vistas de cine.', 'Arriba vuelan los cóndores.', '¡Abríguense, que acá refresca!'] },
];
const DIR_DX = [0, 0, -1, 1], DIR_DY = [1, -1, 0, 0];
const OPPOSITE = [1, 0, 3, 2];
const rand = n => Math.floor(Math.random() * n);
const START = [[32, 30], [33, 30], [31, 30], [34, 30]];

const npcAt = (x, y) => { for (let i = 0; i < NPCS.length; i++) if (M.npc_tx[i] === x && M.npc_ty[i] === y) return i; return -1; };
const tileAt = (x, y) => (x < 0 || y < 0 || x >= M.width || y >= M.height) ? T_ROCA : M.tiles[y * M.width + x];
const walkable = (x, y) => { const t = tileAt(x, y); return t !== T_AGUA && t !== T_ARBOL && t !== T_ROCA && t !== T_CASA && t !== T_VET && npcAt(x, y) < 0; };
const tallGrass = t => t === T_ALTO || t === T_ESTEPA;
const provinceAt = (x, y) => M.province_of[y * M.width + x];
const provinceName = i => M.provinces[i] ? M.provinces[i].name : M.province_names[i];
function zoneAt(x, y) {
    if (x <= 9) return ANDES;
    if (x >= 54) return COSTA;
    if (y < 22) return NORTE;
    if (y < 44) return PAMPA;
    return PATAGONIA;
}
const tileCenter = (x, y) => ({ x: x * T + T / 2, y: y * T + T / 2 });

// El grupo tiene que entrar en la pantalla: nadie se aleja más que esto de los demás (en casilleros)
const SPAN_X = Math.floor(W / T) - 4, SPAN_Y = Math.floor(H / T) - 3;

// ------------------------------------------------------------ estado
const players = [];            // un lugar por jugador (0..3), null si está libre
for (let i = 0; i < PASEO.MAX; i++) players.push(null);
const npcDir = M.npc_dir.slice();
const npcBubble = [];          // { text, t } por NPC
const rustle = new Map();
let frameCount = 0;
let cam = { x: tileCenter(32, 30).x, y: tileCenter(32, 30).y };
let banner = null, bannerT = 0, groupZone = -1, groupProv = -1;
let netStatus = 'Conectando la sala…', netOk = false;
let soundHint = true;

function newPlayer(slot, cid, name, starter, conn) {
    const [tx, ty] = freeStart(slot);
    return {
        slot, cid, name, starter, conn,
        spec: 'p' + slot,
        tx, ty, dogTx: tx, dogTy: ty + 1, dogFromX: tx, dogFromY: ty + 1,
        pos: tileCenter(tx, ty), dogPos: tileCenter(tx, ty + 1),
        dir: 0, dogDir: 1, frame: 0, dogFrame: 0,
        moving: false, moveT: 0, stepLen: 16, dx: 0, dy: 0, turnDelay: 0, bump: 0, leashT: 0,
        want: -1, run: false,
        connected: true, lastSeen: performance.now(),
        bubble: null, sight: null, seen: [],
        joinFx: 40,
    };
}
// lugar de salida: el del grupo si ya hay gente (al lado del primero), si no la plaza del pueblo
function freeStart(slot) {
    const others = players.filter(Boolean);
    if (others.length === 0) return START[slot];
    const a = others[0];
    for (let r = 1; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const x = a.tx + dx, y = a.ty + dy;
        if (walkable(x, y) && walkable(x, y + 1) && !others.some(o => o.tx === x && o.ty === y)) return [x, y];
    }
    return [a.tx, a.ty];
}

// ------------------------------------------------------------ red (PeerJS)
let peer = null;
let code = sessionStorage.getItem('paseo-codigo') || makeCode();
function makeCode() {
    let s = '';
    for (let i = 0; i < 4; i++) s += PASEO.CODE_CHARS[rand(PASEO.CODE_CHARS.length)];
    return s;
}
function joinUrl() {
    const u = new URL('control.html', location.href);
    u.search = '?sala=' + code;
    u.hash = '';
    return u.href;
}

function openRoom() {
    if (typeof Peer === 'undefined') { netStatus = 'No se pudo cargar la conexión (¿hay internet?)'; return; }
    sessionStorage.setItem('paseo-codigo', code);
    netStatus = 'Conectando la sala…'; netOk = false;
    peer = new Peer(PASEO.PREFIX + code, { debug: 1 });
    peer.on('open', () => { netOk = true; netStatus = ''; buildQr(); });
    peer.on('connection', conn => {
        conn.on('data', d => onMessage(conn, d));
        conn.on('close', () => { const p = players.find(q => q && q.conn === conn); if (p) p.connected = false; });
        conn.on('error', () => {});
    });
    peer.on('disconnected', () => { netOk = false; netStatus = 'Reconectando la sala…'; setTimeout(() => { if (peer && !peer.destroyed) peer.reconnect(); }, 1500); });
    peer.on('error', e => {
        if (e.type === 'unavailable-id') {          // el código ya está en uso: elegimos otro
            peer.destroy(); code = makeCode(); openRoom(); return;
        }
        if (e.type === 'peer-unavailable') return;   // un celular que ya se fue
        netOk = false;
        netStatus = 'Problema de conexión (' + e.type + '). Reintentando…';
        if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' || e.type === 'socket-closed') {
            setTimeout(() => { if (peer) peer.destroy(); openRoom(); }, 3000);
        }
    });
}

function send(p, msg) {
    if (p && p.conn && p.conn.open) { try { p.conn.send(msg); } catch (e) { /* se cortó */ } }
}
function roomInfo() { return { free: players.filter(p => !p).length }; }

function onMessage(conn, d) {
    if (!d || typeof d !== 'object') return;
    let p = players.find(q => q && q.conn === conn);
    if (p) { p.lastSeen = performance.now(); if (!p.connected) p.connected = true; }
    switch (d.t) {
    case 'hi': {        // el celular pregunta si hay lugar (o si ya estaba jugando)
        const known = players.find(q => q && q.cid === d.cid);
        conn.send({ t: 'room', known: !!known, free: roomInfo().free });
        break;
    }
    case 'join': {
        const name = String(d.name || 'Guardián').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Guardián';
        const starter = PASEO.STARTERS.includes(d.starter) ? d.starter : 10;
        const old = players.find(q => q && q.cid === d.cid);
        if (old) {                                   // volvió a entrar: mismo lugar, mismo personaje
            if (old.conn && old.conn !== conn) { try { old.conn.close(); } catch (e) { /* nada */ } }
            old.conn = conn; old.connected = true; old.lastSeen = performance.now();
            old.name = name; old.starter = starter; old.want = -1;
            p = old;
        } else {
            // si la pantalla se recargó, cada uno recupera su lugar, su color y lo que vio
            const prev = savedRoster.find(r => r.cid === d.cid);
            let slot = prev && !players[prev.slot] ? prev.slot : players.indexOf(null);
            if (slot < 0) { conn.send({ t: 'full' }); return; }
            p = players[slot] = newPlayer(slot, d.cid, name, starter, conn);
            if (prev) {
                p.seen = prev.seen || [];
                if (walkable(prev.tx, prev.ty) && leashOk(p, prev.tx, prev.ty)) {
                    p.tx = prev.tx; p.ty = prev.ty; p.pos = tileCenter(p.tx, p.ty);
                    p.dogTx = p.dogFromX = p.tx; p.dogTy = p.dogFromY = p.ty; p.dogPos = tileCenter(p.tx, p.ty);
                }
            }
            Snd.sfx('caught');
            say(p, '¡Hola!', 120);
        }
        conn.send({ t: 'welcome', slot: p.slot, color: PASEO.COLORS[p.slot].name, name: p.name, starter: p.starter, seen: p.seen.length });
        break;
    }
    case 'dir': if (p) p.want = (d.d >= 0 && d.d <= 3) ? d.d : -1; break;
    case 'run': if (p) p.run = !!d.on; break;
    case 'a': if (p) pressA(p); break;
    case 'emote':
        if (p && d.e >= 0 && d.e < PASEO.EMOTES.length) { say(p, PASEO.EMOTES[d.e], 110); Snd.sfx('cursor'); }
        break;
    case 'bye':
        if (p) removePlayer(p);
        break;
    }
}
function removePlayer(p) {
    if (p.conn) { try { p.conn.close(); } catch (e) { /* nada */ } }
    players[p.slot] = null;
    Snd.sfx('back');
}
// lista de jugadores guardada en la pestaña, para recuperarla si se recarga la pantalla
const savedRoster = (() => { try { return JSON.parse(sessionStorage.getItem('paseo-jugadores')) || []; } catch (e) { return []; } })();
setInterval(() => {
    const list = players.filter(Boolean).map(p => ({ cid: p.cid, slot: p.slot, tx: p.tx, ty: p.ty, seen: p.seen }));
    for (const r of savedRoster) if (!list.some(l => l.cid === r.cid || l.slot === r.slot)) list.push(r);
    try { sessionStorage.setItem('paseo-jugadores', JSON.stringify(list.slice(0, 8))); } catch (e) { /* nada */ }
}, 1000);

// cada segundo: quien no manda señales por un rato queda "desconectado"; a los 2 minutos se libera el lugar
setInterval(() => {
    const now = performance.now();
    for (const p of players) {
        if (!p) continue;
        if (p.connected && now - p.lastSeen > 7000) { p.connected = false; p.want = -1; }
        if (!p.connected && now - p.lastSeen > 120000) removePlayer(p);
    }
}, 1000);

// ------------------------------------------------------------ juego
const say = (p, text, t = 150) => { p.bubble = { text, t, max: t }; };

function pressA(p) {
    if (p.moving) return;
    const fx = p.tx + DIR_DX[p.dir], fy = p.ty + DIR_DY[p.dir];
    const n = npcAt(fx, fy);
    if (n >= 0) {
        const npc = NPCS[n];
        npc.k = ((npc.k === undefined ? -1 : npc.k) + 1) % npc.lines.length;
        npcDir[n] = OPPOSITE[p.dir];
        npcBubble[n] = { text: npc.lines[npc.k], t: 240, max: 240 };
        send(p, { t: 'msg', who: npc.name, text: npc.lines[npc.k] });
        Snd.sfx('ok');
        return;
    }
    // si no hay nadie enfrente, saluda
    say(p, '¡Eh!', 60);
}

// ¿Puede dar ese paso sin que el grupo deje de entrar en la pantalla? Acercarse siempre se puede.
function leashOk(p, nx, ny) {
    const span = (x, y) => {
        let x0 = x, x1 = x, y0 = y, y1 = y;
        for (const o of players) {
            if (!o || o === p || !o.connected) continue;     // los desconectados no frenan al resto
            x0 = Math.min(x0, o.tx); x1 = Math.max(x1, o.tx); y0 = Math.min(y0, o.ty); y1 = Math.max(y1, o.ty);
        }
        return [x1 - x0, y1 - y0];
    };
    const [ax, ay] = span(nx, ny), [bx, by] = span(p.tx, p.ty);
    return (ax <= SPAN_X || ax <= bx) && (ay <= SPAN_Y || ay <= by);
}

function stepPlayer(p) {
    if (p.bump > 0) p.bump--;
    if (p.leashT > 0) p.leashT--;
    if (p.joinFx > 0) p.joinFx--;
    if (p.bubble && --p.bubble.t <= 0) p.bubble = null;
    if (p.sight && --p.sight.t <= 0) p.sight = null;

    // si quedó muy lejos (alguien se desconectó lejos y volvió), lo acercamos al grupo
    if (!p.moving) {
        const want = p.connected ? p.want : -1;
        if (want >= 0) {
            if (want !== p.dir) {
                p.dir = want; p.turnDelay = 4; p.frame = 0;
            } else if (p.turnDelay > 0) {
                p.turnDelay--;
            } else {
                p.dx = DIR_DX[p.dir]; p.dy = DIR_DY[p.dir];
                const nx = p.tx + p.dx, ny = p.ty + p.dy;
                if (walkable(nx, ny) && leashOk(p, nx, ny)) {
                    p.moving = true; p.moveT = 0;
                    p.stepLen = p.run ? 8 : 16;
                    p.dogFromX = p.dogTx; p.dogFromY = p.dogTy;
                    const ddx = p.tx - p.dogTx, ddy = p.ty - p.dogTy;
                    if (ddy > 0) p.dogDir = 0; else if (ddy < 0) p.dogDir = 1;
                    else if (ddx < 0) p.dogDir = 2; else if (ddx > 0) p.dogDir = 3;
                } else if (walkable(nx, ny)) {
                    if (p.leashT === 0) {
                        say(p, '¡Espérenme!', 90);
                        send(p, { t: 'msg', who: '', text: 'No te alejes: esperá al grupo.' });
                        p.leashT = 120;
                    }
                } else if (p.bump === 0) {
                    Snd.sfx('bump'); p.bump = 18;
                }
            }
        }
    }
    if (p.moving) {
        p.moveT++;
        const c = tileCenter(p.tx, p.ty), sp = T / p.stepLen;
        p.pos = { x: c.x + p.dx * sp * p.moveT, y: c.y + p.dy * sp * p.moveT };
        const phase = Math.min(3, Math.floor(p.moveT * 4 / p.stepLen));
        p.frame = phase; p.dogFrame = phase;
        const from = tileCenter(p.dogFromX, p.dogFromY), to = tileCenter(p.tx, p.ty);
        p.dogPos = { x: from.x + (to.x - from.x) * p.moveT / p.stepLen, y: from.y + (to.y - from.y) * p.moveT / p.stepLen };
        if (p.moveT === p.stepLen) {
            p.dogTx = p.tx; p.dogTy = p.ty;
            p.tx += p.dx; p.ty += p.dy;
            p.moving = false;
            p.pos = tileCenter(p.tx, p.ty);
            p.frame = 0; p.dogFrame = 0;
            const here = tileAt(p.tx, p.ty);
            if (tallGrass(here)) {
                rustle.set(p.ty * M.width + p.tx, 14);
                if (rand(100) < 9) sighting(p);
            }
        }
    }
}

// avistaje: un animal asoma del pasto y se va (la captura llega en la etapa 2)
function sighting(p) {
    const id = ENCOUNTERS[zoneAt(p.tx, p.ty)][rand(5)];
    let sx = p.tx, sy = p.ty;
    for (const d of [3, 2, 0, 1]) {
        const x = p.tx + DIR_DX[d] * 2, y = p.ty + DIR_DY[d] * 2;
        if (x >= 0 && y >= 0 && x < M.width && y < M.height && tileAt(x, y) !== T_AGUA && tileAt(x, y) !== T_ROCA) { sx = x; sy = y; break; }
    }
    p.sight = { id, x: sx, y: sy, t: 150 };
    const first = !p.seen.includes(id);
    if (first) p.seen.push(id);
    Snd.sfx('encounter');
    const name = SPECIES[id];
    say(p, '¡' + (FEM[id] ? 'Una ' : 'Un ') + name.toLowerCase() + '!', 130);
    send(p, { t: 'msg', who: '', text: (first ? '¡Nuevo! ' : '') + '¡Viste ' + (FEM[id] ? 'una ' : 'un ') + name.toLowerCase() + '!', seen: p.seen.length });
}

function update() {
    frameCount++;
    for (const p of players) if (p) stepPlayer(p);
    for (let i = 0; i < npcBubble.length; i++) {
        const b = npcBubble[i];
        if (b && --b.t <= 0) { npcBubble[i] = null; npcDir[i] = M.npc_dir[i]; }
    }
    for (const [k, v] of rustle) { if (v <= 1) rustle.delete(k); else rustle.set(k, v - 1); }

    // cámara: sigue al centro del grupo, suave
    const act = players.filter(Boolean);
    if (act.length) {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const p of act) { x0 = Math.min(x0, p.pos.x); x1 = Math.max(x1, p.pos.x); y0 = Math.min(y0, p.pos.y); y1 = Math.max(y1, p.pos.y); }
        const tx = (x0 + x1) / 2, ty = (y0 + y1) / 2;
        cam.x += (tx - cam.x) * 0.08; cam.y += (ty - cam.y) * 0.08;
        // cartel de provincia: según dónde está el centro del grupo
        const gx = Math.floor(tx / T), gy = Math.floor(ty / T);
        const z = zoneAt(gx, gy), pv = provinceAt(gx, gy);
        if (z !== groupZone || pv !== groupProv) {
            groupZone = z; groupProv = pv;
            banner = { l1: provinceName(pv), l2: ZONE_NAMES[z] }; bannerT = 170;
        }
    }
    if (bannerT > 0 && --bannerT === 0) banner = null;
}

// ------------------------------------------------------------ arte (igual al juego)
const groundCache = new Map();
let groundImg = null, altoFront, estepaFront, trees, peaks, buildingArt;
function initArt() {
    const family = { [T_AGUA]: 'w', [T_ROCA]: 'r', [T_CAMINO]: 'c' };
    const same = (t, x, y) => {
        if (x < 0 || y < 0 || x >= M.width || y >= M.height) return true;
        const f = family[t];
        return f !== undefined && family[tileAt(x, y)] === f;
    };
    groundImg = new Array(M.width * M.height);
    for (let y = 0; y < M.height; y++) for (let x = 0; x < M.width; x++) {
        let t = tileAt(x, y);
        const south = y >= 44;
        if (t >= T_CASA || t === T_ARBOL) t = south ? T_ARENA : T_PASTO;
        const nb = [same(t, x, y - 1), same(t, x + 1, y), same(t, x, y + 1), same(t, x - 1, y)];
        const v = (x * 7 + y * 13) % 2;
        const nbKey = (t === T_AGUA || t === T_ROCA || t === T_CAMINO) ? nb.map(b => +b).join('') : '';
        const key = `${t}:${v}:${nbKey}:${t === T_CAMINO && south ? 's' : ''}`;
        let cv = groundCache.get(key);
        if (!cv) {
            cv = mkCanvas(T, T);
            const c = cv.getContext('2d');
            const r = rngFrom(t * 1000 + v * 17 + nb.reduce((a, b, i) => a + (b ? 1 << i : 0), 0) * 3);
            if (t === T_PASTO) paintGrassBase(c, r, v === 1);
            else if (t === T_ALTO) paintTallGrass(c, r, 0, false);
            else if (t === T_AGUA) paintWater(c, r, nb);
            else if (t === T_CAMINO) paintPath(c, r, nb, south);
            else if (t === T_ROCA) paintRock(c, r, nb);
            else if (t === T_ARENA) paintSandBase(c, r);
            else if (t === T_ESTEPA) paintSteppeTufts(c, r, 0, false);
            groundCache.set(key, cv);
        }
        groundImg[y * M.width + x] = cv;
    }
    altoFront = [-3, 0, 3].map(s => { const cv = mkCanvas(T, T); paintTallGrass(cv.getContext('2d'), rngFrom(1), s, true); return cv; });
    estepaFront = [-3, 0, 3].map(s => { const cv = mkCanvas(T, T); paintSteppeTufts(cv.getContext('2d'), rngFrom(1), s, true); return cv; });
    trees = [makeTree(0), makeTree(1)];
    peaks = [makePeak(true), makePeak(false)];
    buildingArt = { house0: makeHouse(0), house1: makeHouse(1), house2: makeHouse(2), vet: makeVet() };
}

function text(s, x, y, size = 26, color = '#fff', align = 'left', weight = 'bold', shadow = true, font = FONT) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    if (shadow) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(s, x + 2, y + 2); }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
}
function panel(x, y, w, h, fill = 'rgba(24,28,52,0.94)', edge = '#e8e8f4', r = 14) {
    ctx.save();
    rrect(ctx, x, y, w, h, r);
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = edge; ctx.stroke();
    rrect(ctx, x + 6, y + 6, w - 12, h - 12, Math.max(2, r - 5));
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.stroke();
    ctx.restore();
}
const isEmoji = s => /\p{Extended_Pictographic}/u.test(s);

// globo de diálogo con piquito hacia abajo, centrado en (x, y)
function bubble(s, x, y, alpha, edge = '#2b1d2a') {
    const emoji = isEmoji(s) && s.length <= 3;
    const size = emoji ? 34 : 20;
    ctx.font = `bold ${size}px ${emoji ? EMOJI_FONT : FONT}`;
    const w = Math.max(48, ctx.measureText(s).width + 28), h = emoji ? 52 : 40;
    const bx = Math.round(x - w / 2), by = Math.round(y - h);
    ctx.save();
    ctx.globalAlpha = alpha;
    rrect(ctx, bx, by, w, h, 14);
    ctx.fillStyle = '#fffaf0'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = edge; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 9, by + h - 1.5); ctx.lineTo(x, by + h + 12); ctx.lineTo(x + 9, by + h - 1.5);
    ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.stroke();
    ctx.fillRect(x - 8, by + h - 4, 16, 4);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2b1d2a';
    ctx.fillText(s, x, by + h / 2 + (emoji ? 2 : 1));
    ctx.restore();
}
const fadeOf = b => Math.min(1, b.t / 12, (b.max - b.t) / 6 + 0.2);

function drawWorld() {
    const camX = Math.max(W / 2, Math.min(M.width * T - W / 2, cam.x));
    const camY = Math.max(H / 2, Math.min(M.height * T - H / 2, cam.y));
    const ox = Math.round(W / 2 - camX), oy = Math.round(H / 2 - camY);
    const x0 = Math.max(0, Math.floor(-ox / T) - 1), x1 = Math.min(M.width - 1, Math.floor((W - ox) / T) + 1);
    const y0 = Math.max(0, Math.floor(-oy / T) - 1), y1 = Math.min(M.height - 1, Math.floor((H - oy) / T) + 2);

    ctx.save();
    ctx.translate(ox, oy);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ctx.drawImage(groundImg[y * M.width + x], x * T, y * T);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (tileAt(x, y) !== T_AGUA) continue;
        for (let k = 0; k < 2; k++) {
            const h = (x * 73 + y * 151 + k * 37) % 97;
            const ph = ((frameCount + h * 7) % 120) / 120;
            const a = Math.sin(ph * Math.PI);
            if (a < 0.2) continue;
            const gx = x * T + 14 + (h * 5) % 34 + ph * 8, gy = y * T + 16 + (h * 3) % 32;
            ctx.globalAlpha = a * 0.8;
            ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 10, gy); ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;

    const objs = [];
    for (let y = y0; y <= y1 + 1 && y < M.height; y++) for (let x = x0; x <= x1; x++) {
        const t = tileAt(x, y);
        if (t === T_ARBOL) { const tr = trees[(x * 5 + y * 3) % 3 === 0 ? 1 : 0]; objs.push({ y: y * T + T - 8, img: tr.img, x: x * T + T / 2 - tr.ax, top: y * T + T - 8 - tr.ay }); }
        else if (t === T_ROCA && (x * 7 + y * 13) % 2 === 1 && tileAt(x, y + 1) === T_ROCA) {
            const pk = peaks[(x + y) % 3 === 0 ? 1 : 0];
            objs.push({ y: y * T + T - 2, img: pk.img, x: x * T + T / 2 - pk.ax, top: y * T + T - 2 - pk.ay });
        }
    }
    M.buildings.forEach(([kind, variant, bx, by]) => {
        if (bx > x1 + 2 || bx + 5 < x0 || by > y1 + 2 || by + 3 < y0) return;
        const art = kind === 'vet' ? buildingArt.vet : buildingArt['house' + variant];
        objs.push({ y: (by + 3) * T - 1, img: art.img, x: bx * T + art.ox, top: by * T + art.oy });
    });
    for (let i = 0; i < NPCS.length; i++) {
        const c = tileCenter(M.npc_tx[i], M.npc_ty[i]);
        objs.push({ y: c.y + 26, img: charSprite(NPCS[i].spr, npcDir[i], 0), cx: c.x, cy: c.y });
    }
    for (const p of players) {
        if (!p) continue;
        const ghost = p.connected ? 1 : 0.45;
        objs.push({ y: p.dogPos.y + 26, img: followerSprite(p.starter, p.dogDir, p.dogFrame), cx: p.dogPos.x, cy: p.dogPos.y, dog: true, alpha: ghost });
        objs.push({ y: p.pos.y + 26.5, img: charSprite(p.spec, p.dir, p.frame), cx: p.pos.x, cy: p.pos.y, player: p, alpha: ghost });
        if (p.sight) {
            const c = tileCenter(p.sight.x, p.sight.y);
            objs.push({ y: c.y + 26, sight: p.sight, cx: c.x, cy: c.y });
        }
    }
    objs.sort((a, b) => a.y - b.y);
    for (const o of objs) {
        if (o.sight) { drawSighting(o.sight, o.cx, o.cy); continue; }
        if (o.cx !== undefined) {
            if (o.player) {        // anillo de color bajo los pies
                ctx.save(); ctx.globalAlpha = 0.85 * o.alpha;
                ctx.beginPath(); ctx.ellipse(o.cx, o.cy + 22, 22, 8, 0, 0, Math.PI * 2);
                ctx.lineWidth = 4; ctx.strokeStyle = PASEO.COLORS[o.player.slot].css; ctx.stroke();
                ctx.restore();
            }
            ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
            if (o.dog) ctx.drawImage(o.img, Math.round(o.cx - 32), Math.round(o.cy + 26 - 58));
            else ctx.drawImage(o.img, Math.round(o.cx - 32), Math.round(o.cy + 26 - 74));
            ctx.globalAlpha = 1;
            const tx = Math.floor(o.cx / T), ty = Math.floor(o.cy / T);
            const t = tileAt(tx, ty);
            if (tallGrass(t)) {
                const rs = rustle.get(ty * M.width + tx) || 0;
                const set = t === T_ALTO ? altoFront : estepaFront;
                ctx.drawImage(set[rs > 0 ? (Math.floor(rs / 2) % 2 ? 0 : 2) : 1], tx * T, ty * T);
            }
        } else {
            ctx.drawImage(o.img, o.x, o.top);
        }
    }

    // nombres y globos (arriba de todo)
    for (const p of players) {
        if (!p) continue;
        const col = PASEO.COLORS[p.slot].css;
        const nx = p.pos.x, ny = p.pos.y - 58;
        ctx.save();
        ctx.globalAlpha = p.connected ? 1 : 0.6;
        ctx.font = `bold 17px ${FONT}`;
        const label = p.connected ? p.name : p.name + ' (sin señal)';
        const w = ctx.measureText(label).width + 18;
        rrect(ctx, nx - w / 2, ny - 20, w, 24, 12);
        ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OL; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
        ctx.fillText(label, nx, ny - 7.5);
        ctx.restore();
        if (p.joinFx > 0) {
            ctx.save(); ctx.globalAlpha = p.joinFx / 40;
            ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y, 20 + (40 - p.joinFx) * 2.2, 0, Math.PI * 2);
            ctx.lineWidth = 5; ctx.strokeStyle = col; ctx.stroke(); ctx.restore();
        }
        if (p.bubble) bubble(p.bubble.text, nx, ny - 28, fadeOf(p.bubble), col);
    }
    for (let i = 0; i < NPCS.length; i++) {
        const b = npcBubble[i];
        if (!b) continue;
        const c = tileCenter(M.npc_tx[i], M.npc_ty[i]);
        ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
        bubble(b.text, c.x, c.y - 62, fadeOf(b));
        text(NPCS[i].name, c.x, c.y - 46 - 62 + 4, 15, '#ffe680', 'center');
    }
    ctx.restore();
}

// el animal asoma, mira y se esconde
function drawSighting(s, x, y) {
    const k = s.t > 130 ? (150 - s.t) / 20 : s.t < 25 ? s.t / 25 : 1;
    const hop = Math.abs(Math.sin(frameCount / 7)) * 6 * k;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 1.4);
    ctx.globalAlpha *= 0.25; ell(ctx, x, y + 24, 30 * k, 7 * k, '#000', 0, 0);
    ctx.globalAlpha = Math.min(1, k * 1.4);
    drawCreature(ctx, s.id, x, y + 24 - hop, { sx: 0.3 * k, sy: 0.3 * k, flip: true });
    if (s.t > 60) text('!', x + 28, y - 34, 34, '#ffd84a', 'center');
    ctx.restore();
}

// ------------------------------------------------------------ QR
let qrImg = null;
function buildQr() {
    if (typeof qrcode === 'undefined') { qrImg = null; return; }
    const q = qrcode(0, 'M');
    q.addData(joinUrl());
    q.make();
    const n = q.getModuleCount(), cell = 6, quiet = 3;
    const size = (n + quiet * 2) * cell;
    const cv = mkCanvas(size, size), c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, size, size);
    c.fillStyle = '#10141e';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect((k + quiet) * cell, (r + quiet) * cell, cell, cell);
    qrImg = cv;
}

function drawQrPanel(big) {
    const free = players.filter(p => !p).length;
    if (free === 0) return;
    if (big) {
        const w = 520, h = 560, x = (W - w) / 2, y = (H - h) / 2 + 10;
        panel(x, y, w, h, 'rgba(250,244,226,0.97)', '#8c5c38', 22);
        text('MODO PASEO', W / 2, y + 58, 40, '#ce343c', 'center', '900', false);
        text('Escaneá con el celular para sumarte', W / 2, y + 94, 21, '#3a2a20', 'center', 'bold', false);
        if (qrImg) ctx.drawImage(qrImg, W / 2 - 160, y + 112, 320, 320);
        else { panel(W / 2 - 160, y + 112, 320, 320, '#fff', '#d8c8a8', 8); text(netStatus || 'Preparando…', W / 2, y + 280, 18, '#8c5c38', 'center', 'bold', false); }
        text('o entrá a la página del control y poné el código', W / 2, y + 466, 17, '#8c5c38', 'center', 'bold', false);
        text(code, W / 2, y + 520, 46, '#2b1d2a', 'center', '900', false);
        text(`Hasta ${PASEO.MAX} jugadores`, x + w - 22, y + h - 14, 15, '#a08060', 'right', 'bold', false);
    } else {
        const w = 196, h = 252, x = W - w - 16, y = 16;
        panel(x, y, w, h, 'rgba(250,244,226,0.95)', '#8c5c38', 16);
        text('¡Sumate!', x + w / 2, y + 36, 24, '#ce343c', 'center', '900', false);
        if (qrImg) ctx.drawImage(qrImg, x + 18, y + 48, 160, 160);
        text(code, x + w / 2, y + 236, 26, '#2b1d2a', 'center', '900', false);
        text(`${free} lugar${free === 1 ? '' : 'es'}`, x + w - 14, y + 34, 13, '#a08060', 'right', 'bold', false);
    }
}

function drawHud() {
    let y = 16;
    for (const p of players) {
        if (!p) continue;
        const col = PASEO.COLORS[p.slot].css;
        panel(16, y, 268, 62, 'rgba(24,28,52,0.86)', col, 14);
        ctx.save(); ctx.globalAlpha = p.connected ? 1 : 0.5;
        ctx.drawImage(charSprite(p.spec, 0, 0), 20, y - 10, 52, 65);
        drawCreatureMini(p.starter, 88, y + 54);
        text(p.name, 116, y + 30, 21, '#fff');
        text(p.connected ? `👁 ${p.seen.length}/10 animales vistos` : 'sin señal…', 116, y + 52, 14, p.connected ? '#c8d0e8' : '#ff9a8a', 'left', 'bold', true, `${FONT}`);
        ctx.restore();
        y += 70;
    }
}
function drawCreatureMini(id, x, y) {
    ctx.drawImage(followerSprite(id, 0, 0), x - 20, y - 38, 40, 40);
}

function drawBanner() {
    if (!banner) return;
    const t = bannerT;
    const slide = Math.min(1, (170 - t) / 12) * Math.min(1, t / 14);
    const w = 440, x = W / 2 - w / 2, y = H - 120 + (1 - slide) * 140;
    panel(x, y, w, 92, 'rgba(92,56,36,0.95)', '#f0dcb0', 12);
    text(banner.l1, W / 2, y + 42, 30, '#fff4dc', 'center');
    text(banner.l2, W / 2, y + 74, 19, '#f0c878', 'center');
}

function render() {
    ctx.fillStyle = '#10141e'; ctx.fillRect(0, 0, W, H);
    drawWorld();
    const none = players.every(p => !p);
    if (none) { ctx.fillStyle = 'rgba(16,20,30,0.45)'; ctx.fillRect(0, 0, W, H); }
    else { drawHud(); drawBanner(); }
    drawQrPanel(none);
    if (netStatus && !none) {
        panel(W / 2 - 260, H - 64, 520, 48, 'rgba(120,30,30,0.92)', '#ffb0a0', 12);
        text(netStatus, W / 2, H - 33, 18, '#fff', 'center');
    }
    if (soundHint) text('Clic: música  ·  N: silencio  ·  F: pantalla completa', 16, H - 14, 15, 'rgba(255,255,255,0.75)');
    if (Snd.muted) text('🔇', W - 18, H - 14, 22, '#fff', 'right', 'bold', true, EMOJI_FONT);
}

// ------------------------------------------------------------ arranque
let scale = 1;
function resize() {
    const k = Math.min(innerWidth / W, innerHeight / H);
    canvas.style.width = Math.floor(W * k) + 'px';
    canvas.style.height = Math.floor(H * k) + 'px';
    scale = Math.min(2, Math.max(1, k * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
}
addEventListener('resize', resize);

function startMusic() {
    Snd.init();
    if (soundHint) { soundHint = false; Snd.play('chacarera', 0.5); }
}
addEventListener('pointerdown', startMusic);
addEventListener('keydown', e => {
    if (e.code === 'KeyN') { Snd.init(); Snd.toggleMute(); return; }
    if (e.code === 'KeyF') {
        if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
        return;
    }
    startMusic();
});
addEventListener('beforeunload', () => { for (const p of players) if (p) send(p, { t: 'closed' }); });

function start() {
    resize();
    initArt();
    openRoom();
    let last = performance.now(), acc = 0;
    const STEP = 1000 / 60;
    const loop = now => {
        acc = Math.min(acc + now - last, 200);
        last = now;
        while (acc >= STEP) { update(); acc -= STEP; }
        requestAnimationFrame(loop);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        render();
    };
    requestAnimationFrame(loop);
}
start();
