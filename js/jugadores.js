// ESPLORATORI DI SICILIA - dati condivisi tra la LIM (sicilia.js) e i tablet delle squadre (control.js).
'use strict';

const PASEO = {
    MAX: 6,
    PREFIX: 'esploratori-sicilia-',            // id della stanza sul server di PeerJS
    CODE_CHARS: 'ACDEFHJKMNPRTUVWXY',         // senza lettere che si confondono (B/8, O/0, I/1...)
    EMOTES: ['👋', '❤️', '😂', '😮', '👍', 'Andiamo!'],
    STARTERS: [10, 11, 12],                   // cane, gatto, pappagallo
    STARTER_NAMES: { 10: 'Cane', 11: 'Gatto', 12: 'Pappagallo' },
    // un colore per squadra
    COLORS: [
        { name: 'Rossa', css: '#e0443c' },
        { name: 'Blu', css: '#3f8fe0' },
        { name: 'Verde', css: '#3fa84a' },
        { name: 'Gialla', css: '#f0b020' },
        { name: 'Viola', css: '#9a5ad0' },
        { name: 'Arancione', css: '#f07a2a' },
    ],
};

// esploratori: zaino, giacca e cappello del colore della squadra
CHAR_SPECS.p0 = { skin: '#f0be96', skinS: '#c88c68', hat: 'gorra', hatC: '#b02a2a', hatL: '#e0443c', gar: 'vest', g: '#e0443c', gS: '#a82a28', stripe: '#faf0dc', pants: '#42527a', boots: '#3c281e', hair: '#32221a' };
CHAR_SPECS.p1 = { skin: '#e2a47c', skinS: '#b8785a', hat: 'gorra', hatC: '#2a5fa8', hatL: '#6eb4fa', gar: 'vest', g: '#3f8fe0', gS: '#2468a8', stripe: '#faf0dc', pants: '#3c3c4a', boots: '#2a1e1a', hair: '#2a1a14', extra: 'braid' };
CHAR_SPECS.p2 = { skin: '#c88c64', skinS: '#a06848', hat: 'sombrero', hatC: '#e8d4a0', hatL: '#3fa84a', gar: 'vest', g: '#3fa84a', gS: '#2e7a34', stripe: '#faf0dc', pants: '#5a4632', boots: '#281c18', hair: '#1e1414' };
CHAR_SPECS.p3 = { skin: '#f4caa8', skinS: '#cc9a7a', hat: 'none', hatC: '#e8d4a0', hatL: '#b08a50', gar: 'vest', g: '#f0b020', gS: '#c08410', stripe: '#faf0dc', pants: '#4a5a7a', boots: '#3c281e', hair: '#8a5a2a', extra: 'bun' };
CHAR_SPECS.p4 = { skin: '#d8a07a', skinS: '#b07a58', hat: 'chullo', hatC: '#7a3ab0', hatL: '#b07ae0', gar: 'vest', g: '#9a5ad0', gS: '#6a3aa0', stripe: '#faf0dc', pants: '#3c3c4a', boots: '#2a1e1a', hair: '#2a1a14' };
CHAR_SPECS.p5 = { skin: '#f0c4a0', skinS: '#c8967c', hat: 'gorra', hatC: '#c85a1a', hatL: '#f8a050', gar: 'vest', g: '#f07a2a', gS: '#c05a18', stripe: '#faf0dc', pants: '#42527a', boots: '#3c281e', hair: '#c87a3a', glasses: true };
