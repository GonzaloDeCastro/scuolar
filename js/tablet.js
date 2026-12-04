// ESPLORATORI DI SICILIA - il tablet di una squadra.
// Si collega alla lavagna (index.html) con PeerJS: manda la direzione, i pulsanti, le risposte e i gesti.
'use strict';

const $ = id => document.getElementById(id);
const show = id => { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); };
const vibrate = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* nada */ } };

// identidad del celular: sirve para volver a entrar con el mismo personaje si se corta
let cid = localStorage.getItem('paseo-cid');
if (!cid) { cid = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('paseo-cid', cid); }
const profile = (() => { try { return JSON.parse(localStorage.getItem('paseo-perfil')) || {}; } catch (e) { return {}; } })();
let starter = PASEO.STARTERS.includes(profile.starter) ? profile.starter : 10;

let code = (new URLSearchParams(location.search).get('stanza') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
let peer = null, conn = null, joined = false, wasIn = false, wantJoin = false, retryTimer = null;

// ------------------------------------------------------------ conexión
function setNet(msg) { $('net').textContent = msg; $('net').style.display = msg ? 'block' : 'none'; }

function connect() {
    clearTimeout(retryTimer);
    if (typeof Peer === 'undefined') { $('loadingText').textContent = 'Non riesco a collegarmi. C\'è internet?'; show('s-cargando'); return; }
    if (!joined) { $('loadingText').textContent = 'Cerco la stanza ' + code + '…'; show('s-cargando'); }
    if (!peer || peer.destroyed) {
        peer = new Peer({ debug: 1 });
        peer.on('open', openConn);
        peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
        peer.on('error', e => {
            if (e.type === 'peer-unavailable') {
                if (joined) { setNet('Lavagna non trovata. Riprovo…'); retry(3000); }
                else { $('codeError').textContent = 'Non trovo la stanza ' + code + '. La lavagna è accesa?'; showCode(); }
                return;
            }
            setNet('Problema di connessione. Riprovo…');
            if (peer) { peer.destroy(); peer = null; }
            retry(3000);
        });
    } else if (peer.open) {
        openConn();
    }
}
function retry(ms) { clearTimeout(retryTimer); retryTimer = setTimeout(connect, ms); }

function openConn() {
    if (conn) { try { conn.close(); } catch (e) { /* nada */ } }
    const c = conn = peer.connect(PASEO.PREFIX + code, { reliable: true, serialization: 'json' });
    const timeout = setTimeout(() => { if (!c.open && conn === c) { setNet('La lavagna non risponde. Riprovo…'); retry(1000); } }, 9000);
    c.on('open', () => {
        clearTimeout(timeout);
        setNet('');
        c.send({ t: 'hi', cid });
    });
    c.on('data', onMessage);
    c.on('close', () => {
        if (conn !== c) return;
        if (joined) { setNet('Connessione persa. Riprovo…'); retry(1500); }
    });
    c.on('error', () => {});
}

function send(msg) { if (conn && conn.open) { try { conn.send(msg); } catch (e) { /* se cortó */ } } }

function onMessage(d) {
    if (!d || typeof d !== 'object') return;
    switch (d.t) {
    case 'room':
        // si ya estaba jugando (o pidió entrar), entra directo con su perfil
        if (d.known || ((wantJoin || wasIn) && d.free > 0 && profile.name)) { join(); return; }
        if (d.free <= 0) { show('s-lleno'); return; }
        $('freeText').textContent = d.free === 1 ? 'Resta 1 posto' : `Restano ${d.free} posti`;
        showProfile();
        break;
    case 'welcome':
        joined = true; wasIn = true;
        PASEO_ME.slot = d.slot;
        setupPad(d);
        showMission(d.missione);
        scheda = null; show('s-mando');
        keepAwake();
        break;
    case 'full': joined = false; show('s-lleno'); break;
    case 'msg': message(d.who, d.text); vibrate(30); break;
    case 'missione': showMission(d.missione); break;
    case 'scheda': openScheda(d); break;
    case 'svelata': svelata(d); break;
    case 'fine': if (scheda && scheda.tappa) closeScheda(false); break;
    case 'ruolo': $('meSeen').textContent = d.guida ? '🧭 Ora guida: ' + d.guida : ''; break;
    case 'esito': esito(d); break;
    case 'closed':
        setNet('La lavagna si è chiusa. Aspetto che torni…');
        retry(4000);
        break;
    }
}
function join() {
    wantJoin = false;
    send({ t: 'join', cid, name: profile.name || '', starter, members: profile.members || [] });
}
setInterval(() => { if (joined) send({ t: 'ping' }); }, 2000);

// ------------------------------------------------------------ pantallas de entrada
function showCode() {
    $('codeInput').value = code;
    show('s-codigo');
}
$('codeGo').onclick = () => {
    const v = $('codeInput').value.toUpperCase().replace(/[^A-Z]/g, '');
    if (v.length !== 4) { $('codeError').textContent = 'Il codice ha 4 lettere.'; return; }
    code = v; $('codeError').textContent = '';
    history.replaceState(null, '', '?stanza=' + code);
    connect();
};
$('codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('codeGo').onclick(); });

function petCanvas(id) {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    cv.getContext('2d').drawImage(followerSprite(id, 0, 0), 0, 0);
    return cv;
}
function showProfile() {
    $('nameInput').value = profile.name || '';
    const box = $('pets');
    box.innerHTML = '';
    for (const id of PASEO.STARTERS) {
        const b = document.createElement('button');
        b.className = 'pet' + (id === starter ? ' sel' : '');
        b.appendChild(petCanvas(id));
        b.appendChild(document.createTextNode(PASEO.STARTER_NAMES[id]));
        b.onclick = () => { starter = id; box.querySelectorAll('.pet').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); vibrate(15); };
        box.appendChild(b);
    }
    const mb = $('membri'); mb.innerHTML = '';
    for (let i = 0; i < 6; i++) {
        const inp = document.createElement('input');
        inp.type = 'text'; inp.maxLength = 12; inp.autocomplete = 'off'; inp.placeholder = 'Nome ' + (i + 1);
        inp.value = (profile.members || [])[i] || '';
        mb.appendChild(inp);
    }
    show('s-perfil');
}
$('joinGo').onclick = () => {
    const name = $('nameInput').value.replace(/\s+/g, ' ').trim().slice(0, 12);
    if (!name) { $('nameInput').focus(); $('nameInput').placeholder = 'Scrivete un nome!'; return; }
    profile.name = name; profile.starter = starter;
    profile.members = [...document.querySelectorAll('#membri input')].map(i => i.value.replace(/\s+/g, ' ').trim().slice(0, 12)).filter(Boolean);
    localStorage.setItem('paseo-perfil', JSON.stringify(profile));
    if (conn && conn.open) join();
    else { wantJoin = true; connect(); }
};
$('fullRetry').onclick = () => { wantJoin = !!profile.name; connect(); };

// ------------------------------------------------------------ mando
const PASEO_ME = { slot: 0 };
function setupPad(d) {
    const col = PASEO.COLORS[d.slot];
    $('top').style.setProperty('--c', col.css);
    $('meColor').style.setProperty('--c', col.css);
    $('meColor').textContent = 'Squadra ' + col.name;
    $('meName').textContent = d.name;
    $('meSeen').textContent = d.ruolo ? '🧭 Ora guida: ' + d.ruolo : '';
    document.documentElement.style.setProperty('--c', col.css);
    const c = $('meCanvas').getContext('2d');
    c.clearRect(0, 0, 64, 80);
    c.drawImage(charSprite('p' + d.slot, 0, 0), 0, 0);
}

let msgTimer = null;
function message(who, text) {
    const m = $('msg');
    m.innerHTML = '';
    if (who) { const e = document.createElement('em'); e.textContent = who; m.appendChild(e); }
    const s = document.createElement('span'); s.textContent = text; m.appendChild(s);
    m.classList.add('new');
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => m.classList.remove('new'), 900);
}

// missione della classe
function showMission(m) {
    const box = $('mis');
    if (!m) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    box.innerHTML = '';
    const t = document.createElement('div');
    t.textContent = `${m.icona} ${m.titolo} · ${m.fatti}/${m.totale}`;
    const bar = document.createElement('div'); bar.className = 'bar';
    const i = document.createElement('i'); i.style.width = (100 * m.fatti / Math.max(1, m.totale)) + '%';
    bar.appendChild(i); box.appendChild(t); box.appendChild(bar);
}

// scheda di un luogo: si legge con calma, nessun limite di tempo
let scheda = null;
function openScheda(d) {
    scheda = d;
    setDir(-1);
    $('scNome').textContent = d.nome;
    $('scTimbro').textContent = d.timbrato ? '⭐' : (d.missione ? '🎯' : '');
    $('scTesto').textContent = d.testo;
    $('scDomanda').textContent = d.domanda ? '❓ ' + d.domanda : '';
    $('scDomanda').style.display = d.domanda ? 'block' : 'none';
    $('scAiuto').textContent = ''; $('scAiuto').className = '';
    const ru = $('scRuoli');
    if (d.tappa) {
        ru.style.display = 'block';
        ru.innerHTML = '';
        const a = document.createElement('div'); a.textContent = '📍 ' + d.arrivata + ' è arrivata qui!';
        const b = document.createElement('div'); b.append('📖 Legge ad alta voce: '); const bb = document.createElement('b'); bb.textContent = d.legge; b.append(bb);
        const c2 = document.createElement('div'); c2.append('💡 Tocca la risposta: '); const cb = document.createElement('b'); cb.textContent = d.esperto; c2.append(cb, ' (decidete insieme!)');
        ru.append(a, b, c2);
    } else ru.style.display = 'none';
    $('scChiudi').style.display = d.tappa ? 'none' : 'block';
    const box = $('scRisposte'); box.innerHTML = '';
    (d.risposte || []).forEach((r, k) => {
        const b = document.createElement('button');
        b.textContent = r;
        b.onclick = () => { if (b.classList.contains('no') || scheda.done) return; send({ t: 'risposta', id: d.id, k }); vibrate(15); };
        box.appendChild(b);
    });
    const tr = $('scTraghetti'); tr.innerHTML = '';
    (d.traghetti || []).forEach(t => {
        const b = document.createElement('button');
        b.textContent = '⛴ Traghetto per ' + t.nome;
        b.onclick = () => { send({ t: 'traghetto', dest: t.id }); closeScheda(false); };
        tr.appendChild(b);
    });
    show('s-scheda');
    $('s-scheda').scrollTop = 0;
    vibrate([30, 40, 30]);
    if (d.ok) { scheda.done = true; $('scAiuto').className = 'bene'; $('scAiuto').textContent = '🎉 Avete già risposto: aspettate le altre squadre…'; }
}
function svelata(d) {
    if (!scheda || scheda.id !== d.id) return;
    scheda.done = true;
    [...$('scRisposte').querySelectorAll('button')].forEach(b => { if (b.textContent === d.giusta) b.classList.add('si'); });
    $('scAiuto').className = 'bene';
    $('scAiuto').textContent = '✅ Tutte le squadre hanno risposto! ' + (d.nuovo ? '⭐ Timbro per tutta la classe!' : '');
    $('scChiudi').style.display = 'block';
    vibrate([40, 60, 40, 60, 80]);
}
function esito(d) {
    if (!scheda) return;
    const btns = $('scRisposte').querySelectorAll('button');
    if (d.ok) {
        scheda.done = true;
        btns[d.k].classList.add('si');
        $('scAiuto').className = 'bene';
        $('scAiuto').textContent = '🎉 Giusto! Ora aspettate le altre squadre…';
        vibrate([40, 60, 40, 60, 80]);
    } else {
        btns[d.k].classList.add('no');
        $('scAiuto').className = 'male';
        $('scAiuto').textContent = '🤔 Non è questa. ' + d.aiuto + ' Riprovate!';
        vibrate(60);
    }
}
function closeScheda(notify = true) {
    if (notify) send({ t: 'chiudi' });
    scheda = null;
    show('s-mando');
}
$('scChiudi').onclick = () => closeScheda(true);

// emotes
PASEO.EMOTES.forEach((e, i) => {
    const b = document.createElement('button');
    b.textContent = e;
    b.onclick = () => { send({ t: 'emote', e: i }); vibrate(15); };
    $('emotes').appendChild(b);
});

// círculo de dirección: 4 direcciones según el ángulo del dedo (0 abajo, 1 arriba, 2 izquierda, 3 derecha)
const pad = $('pad'), knob = $('knob');
const arrows = { 0: pad.querySelector('.d'), 1: pad.querySelector('.u'), 2: pad.querySelector('.l'), 3: pad.querySelector('.r') };
let padPointer = null, curDir = -1;
function setDir(d) {
    if (d === curDir) return;
    curDir = d;
    for (const k in arrows) arrows[k].classList.toggle('on', +k === d);
    send({ t: 'dir', d });
    if (d >= 0) vibrate(10);
}
function padMove(e) {
    const r = pad.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    const rad = r.width / 2, dist = Math.hypot(x, y);
    const k = Math.min(1, dist / (rad * 0.7));
    knob.style.transform = `translate(${x / (dist || 1) * k * rad * 0.45}px, ${y / (dist || 1) * k * rad * 0.45}px)`;
    if (dist < rad * 0.16) { setDir(-1); return; }
    if (Math.abs(x) > Math.abs(y)) setDir(x < 0 ? 2 : 3);
    else setDir(y < 0 ? 1 : 0);
}
function padEnd(e) {
    if (e.pointerId !== padPointer) return;
    padPointer = null;
    knob.style.transform = '';
    setDir(-1);
}
pad.addEventListener('pointerdown', e => { e.preventDefault(); padPointer = e.pointerId; pad.setPointerCapture(e.pointerId); padMove(e); });
pad.addEventListener('pointermove', e => { if (e.pointerId === padPointer) padMove(e); });
pad.addEventListener('pointerup', padEnd);
pad.addEventListener('pointercancel', padEnd);
pad.addEventListener('lostpointercapture', padEnd);

// A: hablar (un toque). B: correr (mantener)
const btnA = $('btnA'), btnB = $('btnB');
btnA.addEventListener('pointerdown', e => { e.preventDefault(); btnA.classList.add('on'); send({ t: 'a' }); vibrate(20); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btnA.addEventListener(ev, () => btnA.classList.remove('on'));
btnB.addEventListener('pointerdown', e => { e.preventDefault(); btnB.setPointerCapture(e.pointerId); btnB.classList.add('on'); send({ t: 'run', on: true }); vibrate(10); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btnB.addEventListener(ev, () => { if (btnB.classList.contains('on')) { btnB.classList.remove('on'); send({ t: 'run', on: false }); } });

// teclado (para probar desde la compu)
const KEYDIR = { ArrowDown: 0, ArrowUp: 1, ArrowLeft: 2, ArrowRight: 3 };
const downKeys = [];
addEventListener('keydown', e => {
    if (!joined || e.repeat || scheda) return;
    if (e.key in KEYDIR) { downKeys.push(KEYDIR[e.key]); setDir(KEYDIR[e.key]); e.preventDefault(); }
    else if (e.key === 'x' || e.key === ' ') send({ t: 'a' });
    else if (e.key === 'z') send({ t: 'run', on: true });
});
addEventListener('keyup', e => {
    if (!joined) return;
    if (e.key in KEYDIR) { const i = downKeys.lastIndexOf(KEYDIR[e.key]); if (i >= 0) downKeys.splice(i, 1); setDir(downKeys.length ? downKeys[downKeys.length - 1] : -1); }
    else if (e.key === 'z') send({ t: 'run', on: false });
});

addEventListener('contextmenu', e => e.preventDefault());
// si el celular se bloquea o cambia de app, soltamos todo
document.addEventListener('visibilitychange', () => {
    if (document.hidden) { setDir(-1); send({ t: 'run', on: false }); }
    else { keepAwake(); if (joined && !(conn && conn.open)) connect(); }
});

// que la pantalla no se apague mientras jugás
let wakeLock = null;
async function keepAwake() {
    try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) { /* no se pudo */ }
}

// ------------------------------------------------------------ arranque
if (code.length === 4) connect(); else showCode();
