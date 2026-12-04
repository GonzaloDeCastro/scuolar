// PAMPA SALVAJE - modo paseo: datos compartidos entre la pantalla grande (paseo.js) y el celular (control.js).
'use strict';

const PASEO = {
    MAX: 4,
    PREFIX: 'pampa-salvaje-paseo-',          // id de la sala en el servidor de PeerJS
    CODE_CHARS: 'ACDEFHJKMNPRTUVWXY',         // sin letras que se confunden (B/8, O/0, I/1...)
    EMOTES: ['👋', '❤️', '😂', '😮', '👍', '¡Vamos!'],
    STARTERS: [10, 11, 12],                   // perro, gato, cotorra (mismos ids que el juego)
    STARTER_NAMES: { 10: 'Perro', 11: 'Gato', 12: 'Cotorra' },
    // un color por lugar: poncho, gorro y piel distintos para reconocerse de lejos
    COLORS: [
        { name: 'Rojo', css: '#e0443c' },
        { name: 'Celeste', css: '#3f9be0' },
        { name: 'Verde', css: '#46b04a' },
        { name: 'Amarillo', css: '#f2b628' },
    ],
};

CHAR_SPECS.p0 = Object.assign({}, CHAR_SPECS.player);
CHAR_SPECS.p1 = { skin: '#e2a47c', skinS: '#b8785a', hat: 'gorra', hatC: '#2a5fa8', hatL: '#6eb4fa', gar: 'poncho', g: '#3f9be0', gS: '#2468a8', stripe: '#faf0dc', pants: '#3c3c4a', boots: '#2a1e1a', hair: '#2a1a14' };
CHAR_SPECS.p2 = { skin: '#c88c64', skinS: '#a06848', hat: 'chullo', hatC: '#c83c3c', hatL: '#f08a50', gar: 'poncho', g: '#46b04a', gS: '#2e7a34', stripe: '#fad23c', pants: '#5a4632', boots: '#281c18', hair: '#1e1414' };
CHAR_SPECS.p3 = { skin: '#f4caa8', skinS: '#cc9a7a', hat: 'sombrero', hatC: '#e8d4a0', hatL: '#b08a50', gar: 'poncho', g: '#f2b628', gS: '#c08410', stripe: '#7a3a20', pants: '#4a5a7a', boots: '#3c281e', hair: '#8a5a2a', extra: 'braid' };
