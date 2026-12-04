// ESPLORATORI DI SICILIA - i monumenti dei luoghi, disegnati uno per uno (luce da in alto a sinistra, contorno scuro).
// Ogni disegno ha l'origine al centro della base: x da -95 a 95, y da -165 a 12.
'use strict';

const MON_W = 200, MON_H = 190, MON_BX = 100, MON_BY = 170;
const PIETRA = ['#f0d8a0', '#d8b878', '#b89458'];     // pietra dorata: luce, base, ombra
const LAVA = ['#6a6470', '#4e4854', '#36323c'];
const BIANCO = ['#fbf6ea', '#e8dfcc', '#c8bca4'];

function monShadow(c, w, h = 12) { c.save(); c.globalAlpha = 0.22; ell(c, 0, 2, w, h, '#000', 0, 0); c.restore(); }
function mound(c, w, h, col = '#8fc062', dark = '#6a9a48') {
    c.beginPath(); c.ellipse(0, 4, w, h, 0, Math.PI, 0); c.closePath();
    c.fillStyle = lin(c, 0, 4 - h, 0, 4, [col, dark]); c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
}
function sea(c, w, y = 0) {
    c.beginPath(); c.ellipse(0, y + 4, w, 14, 0, 0, Math.PI * 2);
    c.fillStyle = lin(c, 0, y - 10, 0, y + 18, ['#7cc8f0', '#3d8fd4']); c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2;
    for (const [x, yy] of [[-w * 0.5, 2], [w * 0.2, 8], [w * 0.55, 0]]) { c.beginPath(); c.moveTo(x - 8, y + yy); c.lineTo(x + 8, y + yy); c.stroke(); }
}
// blocco con faccia illuminata e lato in ombra
function box(c, x, y, w, h, [li, ba, sh], side = 0) {
    c.fillStyle = ba; c.fillRect(x, y - h, w, h);
    c.fillStyle = li; c.fillRect(x, y - h, Math.max(3, w * 0.18), h);
    if (side) { c.fillStyle = sh; c.fillRect(x + w, y - h + side * 0.3, side, h - side * 0.3); }
    c.lineWidth = 3; c.strokeStyle = OL; c.strokeRect(x, y - h, w + side, h);
}
function win(c, x, y, w, h, arch = true, col = '#3a4a6a') {
    c.beginPath();
    if (arch) { c.moveTo(x, y); c.lineTo(x, y - h + w / 2); c.arc(x + w / 2, y - h + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y); }
    else c.rect(x, y - h, w, h);
    c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OL; c.stroke();
}
function column(c, x, top, bot, w, [li, ba, sh], fluted = true) {
    c.fillStyle = ba; c.fillRect(x - w / 2, top, w, bot - top);
    c.fillStyle = li; c.fillRect(x - w / 2, top, w * 0.35, bot - top);
    c.fillStyle = sh; c.fillRect(x + w / 2 - w * 0.25, top, w * 0.25, bot - top);
    if (fluted) { c.strokeStyle = 'rgba(80,50,20,0.25)'; c.lineWidth = 1; for (let k = 1; k < 3; k++) { c.beginPath(); c.moveTo(x - w / 2 + k * w / 3, top + 3); c.lineTo(x - w / 2 + k * w / 3, bot - 2); c.stroke(); } }
    c.lineWidth = 2.2; c.strokeStyle = OL; c.strokeRect(x - w / 2, top, w, bot - top);
    c.fillStyle = ba; c.fillRect(x - w / 2 - 3, top - 5, w + 6, 5); c.strokeRect(x - w / 2 - 3, top - 5, w + 6, 5);
}
function steps(c, w, n, h, col) {
    for (let i = 0; i < n; i++) { const ww = w - i * 8; box(c, -ww / 2, -i * h, ww, h, col); }
    return -n * h;
}
function pediment(c, x0, x1, y, h, col) {
    poly(c, [[x0, y], [(x0 + x1) / 2, y - h], [x1, y]], col[1], 3);
    poly(c, [[x0 + 8, y - 3], [(x0 + x1) / 2, y - h + 7], [(x0 + x1) / 2, y - 3]], col[0], 0);
}
function tree(c, x, y, r, col = '#4f9a3e', dark = '#2f6a2a', blossom = null) {
    line(c, [[x, y], [x, y - r * 1.1]], '#6a4a2a', 5);
    ell(c, x, y - r * 1.5, r, r * 0.9, col, 0, 2.5);
    ell(c, x - r * 0.35, y - r * 1.75, r * 0.45, r * 0.35, 'rgba(255,255,255,0.25)', 0, 0);
    if (blossom) for (let k = 0; k < 7; k++) ell(c, x + Math.cos(k * 2.4) * r * 0.6, y - r * 1.5 + Math.sin(k * 2.4) * r * 0.5, 2.6, 2.6, blossom, 0, 0);
    c.globalAlpha = 0.3; ell(c, x + r * 0.3, y - r * 1.3, r * 0.6, r * 0.5, dark, 0, 0); c.globalAlpha = 1;
}
function palm(c, x, y, h) {
    c.beginPath(); c.moveTo(x - 3, y); c.quadraticCurveTo(x - 6, y - h * 0.5, x + 2, y - h); c.lineTo(x + 6, y - h); c.quadraticCurveTo(x + 2, y - h * 0.5, x + 4, y);
    c.closePath(); c.fillStyle = '#8a6a44'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OL; c.stroke();
    for (let k = 0; k < 6; k++) {
        const a = -Math.PI / 2 + (k - 2.5) * 0.55;
        c.beginPath(); c.moveTo(x + 4, y - h); c.quadraticCurveTo(x + 4 + Math.cos(a) * 22, y - h + Math.sin(a) * 22 - 6, x + 4 + Math.cos(a) * 34, y - h + Math.sin(a) * 26 + 8);
        c.lineWidth = 6; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3.5; c.strokeStyle = '#4f9a3e'; c.stroke();
    }
}
function boat(c, x, y, w, hull = '#3f8fe0', stripe = '#ffffff') {
    poly(c, [[x - w / 2, y - 12], [x + w / 2, y - 14], [x + w / 2 - 8, y], [x - w / 2 + 6, y]], hull, 2.5);
    c.fillStyle = stripe; c.fillRect(x - w / 2 + 4, y - 11, w - 10, 3);
    box(c, x - w * 0.15, y - 12, w * 0.3, 10, BIANCO);
}
function flag(c, x, y) {
    line(c, [[x, y], [x, y - 26]], OL, 2.5);
    c.fillStyle = '#3fa84a'; c.fillRect(x, y - 26, 6, 10); c.fillStyle = '#fff'; c.fillRect(x + 6, y - 26, 6, 10); c.fillStyle = '#e0443c'; c.fillRect(x + 12, y - 26, 6, 10);
    c.lineWidth = 1.5; c.strokeStyle = OL; c.strokeRect(x, y - 26, 18, 10);
}
function battlements(c, x, y, w, col) {
    const n = Math.max(2, Math.round(w / 10));
    for (let i = 0; i < n; i++) if (i % 2 === 0) box(c, x + i * w / n, y, w / n, 7, col);
}
function dome(c, x, y, r, col, dark) {
    c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.closePath();
    c.fillStyle = lin(c, x - r, y - r, x + r, y, [col, dark]); c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
    c.beginPath(); c.arc(x - r * 0.3, y - r * 0.45, r * 0.28, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fill();
}
function houses(c, list) {
    for (const [x, y, w, h, roof] of list) {
        box(c, x, y, w, h, BIANCO, 4);
        poly(c, [[x - 3, y - h], [x + w / 2 + 2, y - h - w * 0.32], [x + w + 7, y - h]], roof || '#c8603a', 2.5);
        win(c, x + w * 0.3, y - h * 0.3, Math.max(5, w * 0.22), h * 0.38, false, '#5a7ab0');
    }
}
function volcano(c, w, h, col, dark) {
    c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(-w * 0.35, -h * 0.4, -w * 0.16, -h); c.lineTo(w * 0.16, -h); c.quadraticCurveTo(w * 0.35, -h * 0.4, w, 0); c.closePath();
    c.fillStyle = lin(c, -w, -h, w, 0, [col, dark]); c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
    c.beginPath(); c.ellipse(0, -h, w * 0.16, 5, 0, 0, Math.PI * 2); c.fillStyle = '#3a2a28'; c.fill(); c.lineWidth = 2; c.stroke();
}
function lighthouse(c, x, h) {
    poly(c, [[x - 14, 0], [x + 14, 0], [x + 9, -h], [x - 9, -h]], '#ffffff', 3);
    c.fillStyle = '#e0443c';
    for (let k = 0; k < 3; k++) { const y0 = -h * (0.2 + k * 0.27), y1 = y0 - h * 0.13; const a = 14 - (5 * -y0 / h), b = 14 - (5 * -y1 / h); c.beginPath(); c.moveTo(x - a, y0); c.lineTo(x + a, y0); c.lineTo(x + b, y1); c.lineTo(x - b, y1); c.closePath(); c.fill(); }
    c.lineWidth = 3; c.strokeStyle = OL; c.beginPath(); c.moveTo(x - 14, 0); c.lineTo(x - 9, -h); c.lineTo(x + 9, -h); c.lineTo(x + 14, 0); c.stroke();
    box(c, x - 13, -h, 26, 5, BIANCO);
    c.fillStyle = '#ffe680'; c.fillRect(x - 8, -h - 18, 16, 13); c.lineWidth = 2.5; c.strokeRect(x - 8, -h - 18, 16, 13);
    poly(c, [[x - 11, -h - 18], [x, -h - 30], [x + 11, -h - 18]], '#e0443c', 2.5);
    c.save(); c.globalAlpha = 0.35; c.fillStyle = '#fff4a0';
    c.beginPath(); c.moveTo(x, -h - 12); c.lineTo(x + 60, -h - 26); c.lineTo(x + 60, -h + 2); c.closePath(); c.fill(); c.restore();
}

const MONUMENTI = {
    // ---- capoluoghi
    palermo(c) {      // San Giovanni degli Eremiti: cupole rosse arabo-normanne
        monShadow(c, 88); mound(c, 92, 20);
        palm(c, -70, -2, 70);
        box(c, -50, -8, 100, 50, PIETRA, 8); box(c, -20, -58, 40, 26, PIETRA, 6);
        for (const x of [-38, -14, 10, 34]) win(c, x, -16, 10, 22);
        dome(c, -26, -58, 17, '#e0603a', '#a83a22'); dome(c, 26, -58, 17, '#e0603a', '#a83a22'); dome(c, 0, -84, 19, '#e8683e', '#a83a22');
        box(c, 54, -8, 22, 74, PIETRA, 5); dome(c, 65, -82, 12, '#e0603a', '#a83a22');
        palm(c, 82, -2, 56);
    },
    catania(c) {      // u Liotru: l'elefante di pietra lavica con l'obelisco
        monShadow(c, 80);
        box(c, -62, 0, 124, 14, BIANCO, 6); box(c, -48, -14, 96, 10, BIANCO, 5);
        c.beginPath(); c.ellipse(0, -2, 58, 8, 0, 0, Math.PI); c.fillStyle = '#7cc8f0'; c.fill();
        box(c, -26, -24, 52, 22, BIANCO, 4);
        // elefante
        const e = LAVA;
        for (const x of [-26, -12, 10, 22]) { c.fillStyle = e[1]; c.fillRect(x - 5, -64, 11, 22); c.lineWidth = 2.5; c.strokeStyle = OL; c.strokeRect(x - 5, -64, 11, 22); }
        ell(c, -2, -72, 36, 20, e[1], 0, 3); ell(c, -12, -80, 16, 7, e[0], 0, 0);
        ell(c, -38, -78, 15, 15, e[1], 0, 3);
        c.beginPath(); c.moveTo(-50, -74); c.quadraticCurveTo(-60, -58, -52, -46); c.lineWidth = 9; c.strokeStyle = OL; c.stroke(); c.lineWidth = 5.5; c.strokeStyle = e[1]; c.stroke();
        ell(c, -32, -80, 7, 10, e[2], 0.2, 2); ell(c, -44, -82, 2, 2, '#f4ead8', 0, 0);
        line(c, [[-48, -68], [-56, -64]], '#f4ead8', 3);
        // gualdrappa e obelisco
        poly(c, [[-14, -88], [14, -88], [16, -64], [-16, -64]], '#f0f0f0', 2.5); c.fillStyle = '#e0443c'; c.fillRect(-14, -70, 28, 4);
        poly(c, [[-7, -90], [7, -90], [4, -150], [-4, -150]], '#e8dcc0', 3);
        poly(c, [[-4, -150], [4, -150], [0, -160]], '#d8c8a0', 2.5);
        c.fillStyle = '#8a6a44'; for (let k = 0; k < 4; k++) c.fillRect(-2, -138 + k * 12, 4, 5);
        ell(c, 0, -163, 4, 4, '#f0c040', 0, 2);
    },
    messina(c) {      // la stele della Madonnina sul porto e lo Stretto
        sea(c, 92, 0);
        boat(c, 52, -2, 56, '#e0443c', '#ffffff');
        box(c, -44, -4, 40, 16, BIANCO, 4);
        column(c, -24, -118, -20, 14, BIANCO, false);
        box(c, -36, -20, 24, 10, BIANCO);
        poly(c, [[-30, -118], [-18, -118], [-20, -140], [-28, -140]], '#f0c040', 2.5);
        ell(c, -24, -146, 6, 6, '#f0c040', 0, 2.5);
        c.save(); c.globalAlpha = 0.5; c.strokeStyle = '#fff4a0'; c.lineWidth = 2; c.beginPath(); c.arc(-24, -146, 11, 0, Math.PI * 2); c.stroke(); c.restore();
        c.font = 'bold 13px sans-serif'; c.fillStyle = 'rgba(255,255,255,0.9)'; c.textAlign = 'center'; c.fillText('Calabria →', 60, -40);
    },
    agrigento(c) {    // la città sulla collina con la cattedrale
        monShadow(c, 90); mound(c, 94, 70, '#a8c870', '#7aa04a');
        houses(c, [[-80, -4, 26, 20], [-52, -14, 24, 22, '#b85232'], [32, -12, 24, 20], [58, -2, 26, 18, '#b85232'], [-30, -36, 22, 18], [16, -34, 22, 18, '#b85232']]);
        box(c, -24, -52, 48, 34, PIETRA, 6); box(c, 22, -52, 18, 58, PIETRA, 4);
        poly(c, [[-27, -86], [0, -100], [27, -86]], '#c8603a', 3);
        win(c, -8, -58, 16, 22); win(c, 26, -96, 9, 14);
    },
    caltanissetta(c) { // il castelletto della miniera di zolfo
        monShadow(c, 86); mound(c, 90, 22, '#c8b878', '#a8945a');
        c.beginPath(); c.ellipse(52, 0, 34, 22, 0, Math.PI, 0); c.closePath(); c.fillStyle = lin(c, 30, -22, 70, 0, ['#fff080', '#e0c020']); c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        for (let k = 0; k < 5; k++) ell(c, 36 + k * 8, -8 - (k % 2) * 6, 3, 3, '#fff8b0', 0, 0);
        c.lineWidth = 4; c.strokeStyle = '#4a3a30';
        c.beginPath(); c.moveTo(-60, 0); c.lineTo(-30, -120); c.lineTo(0, 0); c.moveTo(-52, -32); c.lineTo(-8, -32); c.moveTo(-44, -64); c.lineTo(-16, -64); c.moveTo(-38, -92); c.lineTo(-22, -92);
        c.moveTo(-52, -32); c.lineTo(-16, -64); c.moveTo(-8, -32); c.lineTo(-44, -64); c.stroke();
        c.beginPath(); c.arc(-30, -120, 11, 0, Math.PI * 2); c.lineWidth = 5; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#8a7a6a'; c.stroke();
        box(c, -22, 0, 30, 22, BIANCO);
        poly(c, [[8, -6], [30, -6], [28, 2], [10, 2]], '#8a5a34', 2.5); ell(c, 13, 4, 4, 4, '#4a3a30', 0, 2); ell(c, 26, 4, 4, 4, '#4a3a30', 0, 2);
        c.beginPath(); c.ellipse(19, -8, 9, 5, 0, Math.PI, 0); c.fillStyle = '#f8e040'; c.fill();
    },
    enna(c) {         // il Castello di Lombardia sul monte
        monShadow(c, 90); mound(c, 94, 64, '#9ab868', '#6a8a48');
        const S = ['#d8c8a8', '#bca888', '#98866a'];
        box(c, -70, -40, 140, 34, S, 6); battlements(c, -70, -74, 140, S);
        box(c, -84, -40, 30, 60, S, 5); battlements(c, -84, -100, 30, S);
        box(c, 58, -40, 26, 52, S, 5); battlements(c, 58, -92, 26, S);
        box(c, -16, -74, 34, 62, S, 5); battlements(c, -16, -136, 34, S);
        win(c, -6, -100, 12, 18); win(c, -74, -70, 9, 14); win(c, 66, -66, 9, 14);
        flag(c, 2, -143);
    },
    ragusa(c) {       // Ragusa Ibla e la cupola del Duomo di San Giorgio
        monShadow(c, 90); mound(c, 94, 64, '#a8c070', '#7a9a50');
        houses(c, [[-86, -4, 28, 22], [-56, -12, 26, 20, '#b85232'], [36, -10, 26, 22], [64, -2, 24, 18, '#b85232'], [-40, -38, 24, 18], [22, -36, 22, 20, '#b85232']]);
        box(c, -22, -52, 44, 40, PIETRA, 6);
        for (const x of [-16, -4, 8]) column(c, x + 4, -88, -54, 6, PIETRA, false);
        box(c, -12, -92, 24, 22, PIETRA, 4);
        dome(c, 0, -114, 18, '#7ab8a8', '#3a7a70');
        line(c, [[0, -132], [0, -146]], OL, 3); ell(c, 0, -148, 3, 3, '#f0c040', 0, 1.5);
    },
    siracusa(c) {     // il Teatro greco scavato nella roccia, con i papiri del Ciane
        monShadow(c, 92);
        for (let i = 0; i < 6; i++) {
            c.beginPath(); c.ellipse(0, -4 - i * 9, 86 - i * 8, 30 - i * 3, 0, Math.PI, 0);
            c.lineWidth = 9; c.strokeStyle = OL; c.stroke(); c.lineWidth = 6; c.strokeStyle = i % 2 ? PIETRA[0] : PIETRA[1]; c.stroke();
        }
        c.beginPath(); c.ellipse(0, -2, 34, 10, 0, 0, Math.PI * 2); c.fillStyle = '#e8d4a8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OL; c.stroke();
        for (const x of [-82, 74]) {
            for (let k = 0; k < 4; k++) line(c, [[x, 0], [x + (k - 1.5) * 9, -46 - k % 2 * 8]], '#4f8a3a', 3);
            for (let k = 0; k < 4; k++) { const tx = x + (k - 1.5) * 9, ty = -46 - k % 2 * 8; for (let j = 0; j < 5; j++) line(c, [[tx, ty], [tx + Math.cos(j * 1.25) * 9, ty + Math.sin(j * 1.25) * 6 - 3]], '#7ac050', 1.8); }
        }
    },
    trapani(c) {      // la Torre di Ligny in fondo alla falce, e il porto
        sea(c, 94, 0);
        poly(c, [[-80, 2], [-50, -10], [10, -12], [30, -4], [20, 4], [-70, 6]], '#d8c8a0', 3);
        const S = ['#e8d8b8', '#cbb894', '#a89470'];
        box(c, -36, -10, 46, 58, S, 6); battlements(c, -36, -68, 46, S);
        win(c, -18, -30, 10, 16); win(c, -18, -52, 8, 10);
        boat(c, 58, -2, 46, '#3f8fe0');
        flag(c, -14, -76);
    },
    // ---- i tre capi
    peloro(c) { sea(c, 90, 0); poly(c, [[-70, 4], [-40, -14], [30, -16], [64, 4]], '#b8a888', 3); lighthouse(c, -6, 96); },
    passero(c) { sea(c, 90, 0); poly(c, [[-66, 4], [-30, -18], [40, -14], [70, 4]], '#a89878', 3); box(c, 22, -14, 30, 30, BIANCO, 4); battlements(c, 22, -44, 30, BIANCO); lighthouse(c, -18, 84); },
    lilibeo(c) { sea(c, 90, 0); poly(c, [[-70, 4], [-30, -14], [30, -12], [66, 4]], '#c8b890', 3); lighthouse(c, 0, 90); boat(c, -56, -2, 40, '#e0443c'); },
    // ---- templi, teatri e mosaici
    templi(c) {       // il Tempio della Concordia tra i mandorli in fiore
        monShadow(c, 94);
        const top = steps(c, 156, 3, 6, PIETRA);
        for (let i = 0; i < 6; i++) column(c, -60 + i * 24, top - 62, top, 13, PIETRA);
        box(c, -70, top - 62, 140, 14, PIETRA);
        for (let i = 0; i < 9; i++) { c.fillStyle = PIETRA[2]; c.fillRect(-66 + i * 16, top - 74, 6, 10); }
        box(c, -72, top - 76, 144, 6, PIETRA);
        pediment(c, -74, 74, top - 76, 30, PIETRA);
        tree(c, -86, 0, 18, '#e8b0c8', '#c07898', '#ffffff');
        tree(c, 86, 0, 16, '#f0c0d4', '#c07898', '#ffffff');
    },
    selinunte(c) {    // colonne in piedi e rocchi caduti
        monShadow(c, 94);
        const top = steps(c, 120, 2, 7, PIETRA);
        for (let i = 0; i < 3; i++) column(c, -36 + i * 30, top - 96, top, 17, PIETRA);
        box(c, -48, top - 96, 82, 14, PIETRA);
        for (const [x, y, r] of [[56, -6, 12], [76, -4, 11], [-68, -6, 12], [-84, -4, 10]]) { ell(c, x, y, r * 0.7, r, PIETRA[1], 0, 2.5); ell(c, x - 2, y, r * 0.35, r * 0.7, PIETRA[0], 0, 0); }
        line(c, [[46, -14], [92, -2]], OL, 1);
    },
    segesta(c) {      // il tempio mai finito, senza tetto, sul colle
        monShadow(c, 94); mound(c, 96, 26, '#a8c070', '#7a9a50');
        const top = steps(c, 150, 2, 6, PIETRA) - 18;
        for (let i = 0; i < 6; i++) column(c, -60 + i * 24, top - 60, top + 6, 13, PIETRA, false);
        box(c, -70, top - 60, 140, 12, PIETRA);
        c.beginPath(); c.moveTo(-72, top - 72); c.lineTo(0, top - 100); c.lineTo(72, top - 72); c.lineTo(58, top - 72); c.lineTo(0, top - 92); c.lineTo(-58, top - 72); c.closePath();
        c.fillStyle = PIETRA[1]; c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        box(c, -72, top - 72, 144, 6, PIETRA);
    },
    taormina(c) {     // il teatro antico con la scena in mattoni e l'Etna dietro
        c.save(); c.translate(56, -60); c.scale(0.5, 0.5); volcano(c, 70, 70, '#8a7a72', '#5a4a48'); c.restore();
        ell(c, 56, -100, 6, 4, '#ffffff', 0, 0);
        monShadow(c, 94);
        for (let i = 0; i < 4; i++) {
            c.beginPath(); c.ellipse(0, -4 - i * 8, 88 - i * 8, 24 - i * 3, 0, Math.PI, 0);
            c.lineWidth = 8; c.strokeStyle = OL; c.stroke(); c.lineWidth = 5; c.strokeStyle = i % 2 ? '#d8a080' : '#c88a68'; c.stroke();
        }
        const R = ['#e0906a', '#c8724e', '#a05a3a'];
        box(c, -60, -4, 120, 50, R, 6);
        for (const x of [-46, -16, 14, 44]) win(c, x - 7, -12, 14, 30, true, '#f6e4c0');
        for (const x of [-30, 0, 30]) column(c, x, -70, -4, 7, BIANCO);
        box(c, -60, -54, 120, 8, R);
    },
    casale(c) {       // la villa romana: peristilio e mosaici
        monShadow(c, 94);
        c.beginPath(); c.moveTo(-86, 0); c.lineTo(86, 0); c.lineTo(64, -36); c.lineTo(-64, -36); c.closePath(); c.fillStyle = '#e8dcc0'; c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        const cols = ['#e0443c', '#3f8fe0', '#f0b020', '#3fa84a', '#8a4aa0'];
        for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { c.fillStyle = cols[(i * 2 + j) % 5]; const x = -66 + i * 15 + j * 4, y = -8 - j * 10; c.fillRect(x, y, 9, 6); }
        c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(-70, -36, 140, 4);
        for (let i = 0; i < 7; i++) column(c, -60 + i * 20, -76, -36, 7, BIANCO, false);
        poly(c, [[-74, -76], [74, -76], [62, -96], [-62, -96]], '#c8603a', 3);
        for (let i = 0; i < 9; i++) line(c, [[-60 + i * 15, -78], [-52 + i * 13, -94]], '#a84a2a', 1.5);
    },
    noto(c) {         // la cattedrale barocca con la grande scalinata
        monShadow(c, 94);
        for (let i = 0; i < 5; i++) box(c, -80 + i * 10, -i * 5, 160 - i * 20, 5, PIETRA);
        box(c, -56, -25, 112, 56, PIETRA, 6);
        for (const x of [-42, -16, 16, 42]) column(c, x, -76, -25, 8, PIETRA, false);
        win(c, -9, -25, 18, 34, true, '#6a3a22');
        box(c, -76, -25, 22, 76, PIETRA, 4); box(c, 54, -25, 22, 76, PIETRA, 4);
        for (const x of [-65, 65]) { dome(c, x, -101, 11, '#d8b878', '#a88a50'); win(c, x - 4, -60, 8, 16, true); }
        pediment(c, -58, 58, -81, 18, PIETRA);
        box(c, -18, -99, 36, 18, PIETRA);
        dome(c, 0, -117, 22, '#c8d8e0', '#8aa0b0');
        line(c, [[0, -139], [0, -152]], OL, 3); line(c, [[-5, -147], [5, -147]], OL, 3);
    },
    // ---- arabi e normanni
    monreale(c) {     // il Duomo con le due torri e i mosaici d'oro
        monShadow(c, 94);
        box(c, -48, 0, 96, 66, PIETRA, 6);
        poly(c, [[-51, -66], [0, -88], [51, -66]], '#c8603a', 3);
        c.fillStyle = '#f0c040'; c.fillRect(-26, -58, 52, 18); c.lineWidth = 2; c.strokeStyle = OL; c.strokeRect(-26, -58, 52, 18);
        for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#e0a020' : '#ffe680'; c.fillRect(-24 + k * 8.4, -56, 6, 14); }
        for (const x of [-34, -12, 10]) win(c, x, 0, 20, 30, true, '#6a3a22');
        box(c, -82, 0, 30, 104, PIETRA, 5); box(c, 52, 0, 30, 82, PIETRA, 5);
        battlements(c, -82, -104, 30, PIETRA); battlements(c, 52, -82, 30, PIETRA);
        for (const [x, y] of [[-72, -40], [-72, -76], [62, -40], [62, -64]]) win(c, x, y, 10, 18);
    },
    cefalu(c) {       // il Duomo normanno sotto la Rocca
        c.beginPath(); c.moveTo(-96, 0); c.quadraticCurveTo(-60, -150, 10, -140); c.quadraticCurveTo(70, -130, 96, 0); c.closePath();
        c.fillStyle = lin(c, -80, -150, 80, 0, ['#c8b898', '#8a7a62']); c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        c.fillStyle = 'rgba(90,140,60,0.6)'; for (const [x, y] of [[-50, -70], [40, -90], [60, -40], [-70, -30]]) { c.beginPath(); c.ellipse(x, y, 14, 8, 0, 0, Math.PI * 2); c.fill(); }
        monShadow(c, 80);
        box(c, -36, 0, 72, 56, PIETRA, 6);
        for (const x of [-26, -8, 10]) win(c, x, -4, 14, 22, true, '#6a3a22');
        poly(c, [[-38, -56], [0, -72], [38, -56]], '#c8603a', 3);
        for (const x of [-66, 36]) {
            box(c, x, 0, 30, 98, PIETRA, 5);
            win(c, x + 10, -60, 10, 16); win(c, x + 10, -30, 10, 16);
            poly(c, [[x - 2, -98], [x + 15, -124], [x + 37, -98]], '#a8784a', 3);
        }
    },
    mazara(c) {       // il porto peschereccio e la cupola araba
        sea(c, 94, 0);
        houses(c, [[-84, -8, 26, 22], [44, -8, 24, 20, '#b85232']]);
        box(c, -52, -8, 40, 30, BIANCO, 4); dome(c, -32, -38, 16, '#f4ead8', '#c8bca4');
        boat(c, 14, -2, 64, '#2a6ac0', '#f0b020');
        line(c, [[8, -26], [8, -64]], OL, 3); line(c, [[8, -64], [40, -26]], OL, 1.5); line(c, [[8, -56], [-14, -26]], OL, 1.5);
        flag(c, 8, -64);
    },
    // ---- vulcani e montagne
    etna() { /* l'Etna è già disegnato grande sulla mappa */ },
    madonie(c) {
        monShadow(c, 92);
        poly(c, [[-92, 0], [-30, -110], [30, 0]], '#8a9a78', 3); poly(c, [[-30, -110], [-44, -84], [-36, -86], [-28, -78], [-20, -88], [-14, -82]], '#ffffff', 0);
        poly(c, [[-10, 0], [40, -84], [92, 0]], '#9aa884', 3); poly(c, [[40, -84], [30, -66], [38, -68], [44, -62], [52, -70]], '#ffffff', 0);
        for (const x of [-64, -40, 54, 76]) tree(c, x, 2, 11, '#3f8a3c');
    },
    nebrodi(c) {      // boschi di faggi e il cavallo sanfratellano
        monShadow(c, 92);
        for (const [x, s] of [[-70, 18], [-36, 22], [6, 20], [44, 23], [78, 17]]) tree(c, x, -6, s, '#4a9a3e');
        // cavallo nero
        const hx = 6, hy = -2;
        for (const x of [-16, -8, 14, 22]) { line(c, [[hx + x, hy - 22], [hx + x, hy]], OL, 7); line(c, [[hx + x, hy - 22], [hx + x, hy - 2]], '#2a2228', 4); }
        ell(c, hx + 3, hy - 30, 26, 13, '#2a2228', 0, 3); ell(c, hx - 6, hy - 36, 10, 4, '#4a424a', 0, 0);
        poly(c, [[hx + 24, hy - 36], [hx + 36, hy - 58], [hx + 46, hy - 54], [hx + 32, hy - 30]], '#2a2228', 3);
        ell(c, hx + 44, hy - 54, 9, 6, '#2a2228', 0.4, 3);
        line(c, [[hx + 28, hy - 50], [hx + 36, hy - 60]], '#5a4a40', 3);
        line(c, [[hx - 22, hy - 32], [hx - 32, hy - 14]], '#2a2228', 4);
    },
    stromboli(c) {    // il "faro del Mediterraneo"
        sea(c, 92, 0);
        volcano(c, 74, 120, '#6a5a58', '#3a302e');
        for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.28, r = 22 + (k % 3) * 10; ell(c, Math.cos(a) * r, -120 + Math.sin(a) * r, 3.5, 3.5, k % 2 ? '#ffb030' : '#ff5a20', 0, 0); }
        line(c, [[4, -118], [16, -70], [10, -30]], '#ff6a2a', 4);
        ell(c, 6, -150, 18, 10, 'rgba(200,190,180,0.8)', 0, 0);
    },
    vulcano(c) {      // fumarole di zolfo
        sea(c, 92, 0);
        volcano(c, 82, 80, '#9a8a6a', '#6a5a48');
        c.beginPath(); c.ellipse(-8, -70, 16, 5, 0, 0, Math.PI * 2); c.fillStyle = '#f8e040'; c.fill();
        for (let k = 0; k < 3; k++) ell(c, -14 + k * 12, -98 - k * 10, 10 + k * 3, 7 + k * 2, 'rgba(250,250,220,0.85)', 0, 0);
        for (const x of [-46, 36]) ell(c, x, -26, 6, 3, '#f8e040', 0, 1.5);
    },
    lipari(c) {       // il castello sulla rocca e l'aliscafo
        sea(c, 94, 0);
        poly(c, [[-80, 4], [-60, -34], [40, -38], [70, 4]], '#6a5a52', 3);
        const S = ['#e8d8b8', '#cbb894', '#a89470'];
        box(c, -50, -34, 80, 34, S, 6); battlements(c, -50, -68, 80, S);
        box(c, -12, -68, 28, 34, S, 4); poly(c, [[-14, -102], [2, -118], [18, -102]], '#c8603a', 2.5);
        boat(c, 60, -2, 50, '#ffffff', '#3f8fe0');
        for (const x of [-70, -60]) ell(c, x, -4, 7, 5, '#1c1820', 0, 2);
    },
    milazzo(c) {      // il castello sul promontorio e il traghetto
        sea(c, 94, 0);
        poly(c, [[-90, 4], [-70, -30], [-10, -36], [10, 4]], '#9aa878', 3);
        const S = ['#d8c8a8', '#bca888', '#98866a'];
        box(c, -72, -30, 56, 30, S, 5); battlements(c, -72, -60, 56, S);
        box(c, -56, -60, 22, 30, S, 4); battlements(c, -56, -90, 22, S);
        boat(c, 48, -2, 72, '#ffffff', '#e0443c'); box(c, 36, -24, 26, 12, BIANCO);
        line(c, [[60, -36], [60, -50]], OL, 3); ell(c, 64, -56, 6, 4, 'rgba(220,220,220,0.8)', 0, 0);
    },
    // ---- natura e lavoro
    saline(c) {       // vasche, mulino a vento e cumuli di sale coperti di tegole
        c.beginPath(); c.moveTo(-94, 4); c.lineTo(94, 4); c.lineTo(76, -28); c.lineTo(-76, -28); c.closePath(); c.fillStyle = '#b8a888'; c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        for (let i = 0; i < 4; i++) { c.fillStyle = ['#e8b8c8', '#a8d8f0', '#f0c8d8', '#b8e0f0'][i]; c.fillRect(-80 + i * 40, -22, 34, 20); c.lineWidth = 1.5; c.strokeStyle = '#8a7a62'; c.strokeRect(-80 + i * 40, -22, 34, 20); }
        for (const x of [40, 66]) { poly(c, [[x - 16, -24], [x, -46], [x + 16, -24]], '#ffffff', 2.5); poly(c, [[x - 6, -38], [x, -46], [x + 6, -38]], '#c8603a', 0); }
        box(c, -48, -26, 30, 60, BIANCO, 4); poly(c, [[-51, -86], [-33, -100], [-15, -86]], '#c8603a', 2.5);
        for (let k = 0; k < 4; k++) {
            const a = k * Math.PI / 2 + 0.5;
            line(c, [[-33, -88], [-33 + Math.cos(a) * 40, -88 + Math.sin(a) * 40]], OL, 6);
            poly(c, [[-33 + Math.cos(a) * 10, -88 + Math.sin(a) * 10], [-33 + Math.cos(a) * 38 + Math.cos(a + 1.57) * 9, -88 + Math.sin(a) * 38 + Math.sin(a + 1.57) * 9], [-33 + Math.cos(a) * 38, -88 + Math.sin(a) * 38]], '#f8f4ea', 2);
        }
        // fenicotteri
        for (const x of [-6, 8]) { line(c, [[x, -6], [x, -18]], '#e07890', 2); ell(c, x, -21, 6, 4, '#f4a0b4', 0, 1.5); line(c, [[x + 4, -22], [x + 7, -32]], '#f4a0b4', 2.5); }
    },
    piana(c) {        // gli aranceti
        monShadow(c, 92);
        for (const [x, y, r] of [[-62, 0, 20], [-20, -8, 22], [24, 0, 21], [64, -8, 19], [0, 8, 17]]) {
            line(c, [[x, y], [x, y - r * 0.9]], '#6a4a2a', 6);
            ell(c, x, y - r * 1.4, r, r * 0.9, '#3f7f34', 0, 3);
            ell(c, x - r * 0.3, y - r * 1.7, r * 0.4, r * 0.3, 'rgba(255,255,255,0.2)', 0, 0);
            for (let k = 0; k < 6; k++) ell(c, x + Math.cos(k * 1.9) * r * 0.6, y - r * 1.4 + Math.sin(k * 1.9) * r * 0.5, 4, 4, k % 3 ? '#ff8a1e' : '#e0402a', 0, 1.5);
        }
        box(c, 40, 10, 30, 16, ['#e0b070', '#c8925a', '#a07040'], 4);
        for (let k = 0; k < 3; k++) ell(c, 46 + k * 9, -8, 4, 4, '#ff8a1e', 0, 1.5);
    },
    pergusa(c) {      // il lago del mito di Persefone
        monShadow(c, 92);
        c.beginPath(); c.ellipse(0, -10, 84, 30, 0, 0, Math.PI * 2); c.fillStyle = '#8ac060'; c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        c.beginPath(); c.ellipse(0, -12, 64, 20, 0, 0, Math.PI * 2); c.fillStyle = lin(c, 0, -32, 0, 8, ['#8ad0f0', '#3d8fd4']); c.fill(); c.lineWidth = 2.5; c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; for (const [x, y] of [[-20, -16], [14, -8], [30, -18]]) { c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.stroke(); }
        for (const x of [-78, -70, 70, 78]) { line(c, [[x, -10], [x, -40]], '#4a8a3a', 2.5); ell(c, x, -42, 2.5, 7, '#8a5a2a', 0, 1); }
        for (const [x, y, col] of [[-40, 6, '#ff6a8a'], [-30, 10, '#ffd84a'], [40, 8, '#ffffff'], [50, 4, '#ff6a8a']]) ell(c, x, y, 4, 4, col, 0, 1.5);
    },
    favignana(c) {    // l'antica tonnara Florio
        sea(c, 94, 0);
        const S = ['#e8d0a0', '#d0b080', '#a88a5a'];
        box(c, -84, -4, 110, 46, S, 6);
        for (let i = 0; i < 4; i++) win(c, -76 + i * 26, -8, 16, 30, true, '#5a3a22');
        poly(c, [[-88, -50], [-30, -68], [32, -50]], '#c8603a', 3);
        box(c, -20, -50, 22, 46, S, 4);
        boat(c, 58, -2, 60, '#2a6ac0', '#ffffff');
        // tonno
        c.save(); c.translate(56, -40); ell(c, 0, 0, 20, 8, '#5a7aa0', 0, 2.5); poly(c, [[18, 0], [30, -8], [30, 8]], '#5a7aa0', 2.5); ell(c, -12, -2, 1.8, 1.8, '#1c1420', 0, 0); c.restore();
    },
};
