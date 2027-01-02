// The original SPW roster: looks, stats, move sets, personality.


export const ROSTER = [
  {
    id: 'steele', name: 'TITAN TOMMY STEELE', short: 'STEELE', nick: 'The Iron Idol', from: 'Pittsburgh, Pennsylvania', ht: `6'0"`, wt: 286, align: 'hero',
    color: '#ffc61a', color2: '#d81e2c', style: 'All-American Powerhouse',
    stats: { power: 8, speed: 6, stamina: 9, tech: 6, hype: 8 }, scale: 1.05,
    casual: ['m_cheer3', 'm_elbow', 'm_agree'],
    moves: { light: ['bodyslam', 'armdrag', 'kneelift'], heavy: ['suplex', 'backbreaker', 'powerbomb'], finisher: 'powerslam', finisherName: 'STEEL CURTAIN', ground: 'elbowdrop', running: 'clothesline', dive: 'divingelbow', heavyStrike: 'haymaker' },
    promo: ["Forty thousand people in this building and every one of 'em forged in steel, brother... so what's that make YOU?", 'I eat iron, I sleep iron, and tonight I am dropping the Steel Curtain on your whole career!'],
    theme: { key: 40, bpm: 126, mode: 'major', feel: 'anthem' },
    look: {
      build: { bulk: 1.17, chest: 1.03, waist: .98, arms: 1.06, legs: 1.02 },
      skin: '#e09a62', skinLine: '#7a2c14', girth: 1.10, shoulder: 1.08, waist: 1.0, pecs: 1.12, legs: 1.04, pads: { elbow: 1, knee: 1, wrist: 1 }, boots: { top: -.12, cuff: 0 },
      hair: { kind: 'mullet', color: '#f2c84a' }, beard: { kind: 'horseshoe', color: '#e8b83c' }, headScale: 1.05, head: { jaw: 1.16 },
      face: { iris: '#2f7fd0', brow: '#b98526', angry: -.004 }, hand: null,
      gear(p, back) {
        const R = '#d81e2c', Y = '#ffc61a', W = '#fff6e0';
        // trunks
        p.poly([[-.3, 1.045], [.3, 1.045], [.3, .86], [.215, .865], [.02, .765], [-.02, .765], [-.215, .865], [-.3, .86]], R);
        p.line([[-.3, .862], [-.215, .866], [-.02, .768], [.02, .768], [.215, .866], [.3, .862]], Y, .014); p.band(1.05, 1.018, Y, .3);
        if (back) p.text('STEELE', 0, .935, .085, W, 'Anton', '#7a0c14'); else p.star(0, .925, .062, Y).star(0, .925, .036, R).star(0, .925, .02, W);
        p.limb('fore', (q) => { q.band(.055, -.055, Y); q.band(.048, .032, R); q.band(-.032, -.048, R); q.band(-.2, -.3, W); q.band(-.205, -.217, R); });
        p.limb('shin', (q) => { q.band(.075, -.055, Y); q.star(0, .012, .036, R); q.band(-.115, -.6, R); q.band(-.115, -.142, Y); if (!back) { for (let i = 0; i < 6; i++) q.line([[-.018, -.17 - i * .036], [.018, -.185 - i * .036]], W, .006), q.line([[.018, -.17 - i * .036], [-.018, -.185 - i * .036]], W, .006); } else q.star(0, -.25, .034, Y); q.band(-.475, -.6, '#201018'); });
      },
    },
  },
  {
    id: 'voltage', model: 'thunderbolt', name: 'VOLTAGE', short: 'VOLTAGE', nick: 'The Human Overload', from: 'Parts Unplugged', ht: `5'10"`, wt: 268, align: 'hero',
    color: '#ff6a1f', color2: '#1fb070', style: 'High-Octane Berserker',
    stats: { power: 9, speed: 8, stamina: 7, tech: 4, hype: 10 }, scale: 1.02,
    casual: ['m_cheer1', 'm_spinjump', 'm_kicks'],
    moves: { light: ['headbutt', 'bodyslam', 'hiptoss'], heavy: ['powerslam', 'suplex', 'airplane'], finisher: 'gorillapress', finisherName: 'TOTAL BLACKOUT', ground: 'splash', running: 'shoulderblock', dive: 'divingsplash', heavyStrike: 'doubleaxe' },
    promo: ['TEN THOUSAND VOLTS! Running through these VEINS! And you, little fuse... YOU ARE ABOUT TO BLOW!', "Unplug the phones! Unplug the lights! You CANNOT unplug... VOLTAGE!"],
    theme: { key: 45, bpm: 158, mode: 'minor', feel: 'speed' },
    look: {
      build: { bulk: 1.20, chest: 1.05, waist: .98, arms: 1.10, legs: 1.02 },
      skin: '#c47e4c', skinLine: '#5e2010', girth: 1.13, shoulder: 1.1, waist: .94, pecs: 1.15, legs: 1.02, pads: { wrist: 1 }, boots: { top: -.05 },
      hair: { kind: 'mohawk', color: '#ff2fa0', tail: '#19e6d2' }, headScale: 1.04, head: { jaw: 1.1, brow: 1.2 }, tassels: ['#ff2fa0', '#19e6d2', '#ffe93b'],
      face: {
        iris: '#1fb8a8', brow: '#3a1420', angry: -.01, browW: .012,
        under(p) { p.bolt(-.036, .088, .062, '#0f0a18', 1); p.bolt(-.036, .088, .054, '#19e6d2', 1); p.bolt(.036, .088, .062, '#0f0a18', -1); p.bolt(.036, .088, .054, '#ff2fa0', -1); p.poly([[-.02, .19], [0, .125], [.02, .19]], '#ffe93b'); },
        backPaint(p) { p.fill('#c47e4c'); },
      },
      gear(p, back) {
        const T = '#19e6d2', P = '#ff2fa0', K = '#120a20', Y = '#ffe93b';
        p.poly([[-.3, 1.035], [.3, 1.035], [.3, .87], [.2, .85], [.02, .77], [-.02, .77], [-.2, .85], [-.3, .87]], P);
        p.band(1.04, 1.012, Y, .3); p.poly([[-.3, .93], [-.15, .99], [-.05, .90], [.05, .99], [.15, .90], [.3, .97], [.3, .86], [.2, .848], [.02, .768], [-.02, .768], [-.2, .848], [-.3, .86]], T);
        if (back) p.text('ZAP!', 0, .925, .10, Y, 'Bowlby One', K); else p.bolt(0, .905, .075, K).bolt(0, .905, .06, Y);
        if (!back) { p.bolt(.09, 1.40, .10, K, -1).bolt(.09, 1.40, .085, T, -1); }
        p.limb('arm', (q) => { q.band(-.075, -.10, P); q.band(-.10, -.115, Y); });
        p.limb('fore', (q) => { q.band(-.14, -.3, T); q.band(-.14, -.158, P); });
        p.limb('shin', (q, s) => { q.band(-.035, -.6, s > 0 ? T : P); q.band(-.035, -.062, Y); q.poly([[-.1, -.12], [.0, -.2], [.1, -.12], [.1, -.17], [0, -.25], [-.1, -.17]], s > 0 ? P : T); q.poly([[-.1, -.22], [.0, -.3], [.1, -.22], [.1, -.27], [0, -.35], [-.1, -.27]], K); q.band(-.475, -.6, K); });
      },
    },
  },
  {
    id: 'graves', name: 'MORTIMER GRAVES', short: 'GRAVES', nick: 'Your Final Appointment', from: 'Hollow Creek', ht: `6'7"`, wt: 312, align: 'villain',
    color: '#9be04a', color2: '#5b5470', style: 'Unstoppable Ghoul',
    stats: { power: 8, speed: 4, stamina: 9, tech: 5, hype: 6 }, scale: 1.12,
    casual: ['tauntThroat', 'm_agree', 'm_cheer2'],
    moves: { light: ['headbutt', 'bodyslam', 'kneelift'], heavy: ['piledriver', 'backbreaker', 'suplex'], finisher: 'chokeslam', finisherName: 'SIX FEET DOWN', ground: 'legdrop', running: 'bigboot', dive: 'divingelbow', heavyStrike: 'throatthrust' },
    promo: ['I have already... dug the hole. I have already... carved the stone. All that is missing... is you.', 'Every bell tolls for someone. Tonight... it tolls three times.'],
    theme: { key: 38, bpm: 76, mode: 'phrygian', feel: 'doom' },
    look: {
      build: { bulk: 1.13, chest: 1.02, waist: 1.02, arms: 1.02, legs: 1.02 },
      skin: '#c3c9b0', skinLine: '#3a3450', girth: 1.03, shoulder: 1.08, waist: .98, legs: 1.0, pads: { wrist: 1 }, boots: { top: -.08 },
      hair: { kind: 'long', color: '#1b1622' }, beard: { kind: 'goatee', color: '#17121e' }, headScale: 1.0, head: { jaw: 1.02, cheek: 1.3, brow: 1.3 }, hat: 1, cape: { color: '#1c1a26', lining: '#3b6a22', len: 1.05 },
      face: { iris: '#9be04a', white: '#e4f0c8', socket: '#2a2036', brow: '#17121e', angry: -.008, blush: 0, lip: '#5d5a66' }, glove: '#3a3448',
      gear(p, back) {
        const K = '#1d1a28', G = '#9be04a', S = '#4b4560';
        p.band(1.06, 0, K, .32); p.poly([[-.25, 1.06], [-.19, 1.06], [-.11, 1.6], [-.17, 1.6]], K); p.poly([[.25, 1.06], [.19, 1.06], [.11, 1.6], [.17, 1.6]], K);
        p.band(1.065, 1.03, S, .32); p.ell(0, 1.048, .034, .026, G).ell(0, 1.048, .022, .016, K);
        p.limb('thigh', (q, s) => { for (let i = 0; i < 7; i++) { q.line([[s * .045, -.03 - i * .06], [s * .085, -.05 - i * .06]], S, .016); } if (!back) { q.poly([[-.035, -.36], [-.035, -.20], [0, -.165], [.035, -.20], [.035, -.36]], '#8d8aa0'); q.text('R.I.P.', 0, -.255, .034, K, 'Anton'); q.line([[-.06, -.365], [.06, -.365]], G, .010); } });
        if (back) p.text('GRAVES', 0, .945, .085, G, 'Anton', '#0c0a12');
        p.limb('fore', (q) => { q.band(-.05, -.3, '#3a3448'); q.band(-.05, -.066, G); });
        p.limb('shin', (q) => { q.band(-.07, -.6, '#2b2637'); q.band(-.07, -.09, '#6e6886'); for (const y of [-.16, -.24, -.32]) { q.band(y, y - .016, '#6e6886'); q.ell(.03, y - .008, .011, .011, G); } q.band(-.475, -.6, '#0c0a10'); });
      },
    },
  },
  {
    id: 'kodiak', name: 'KING KODIAK', short: 'KODIAK', nick: 'The Frozen Mountain', from: 'Glacier Bay, Alaska', ht: `6'3"`, wt: 468, align: 'villain',
    color: '#5cc3ff', color2: '#7a4a22', style: 'Super-Heavyweight Monster',
    stats: { power: 10, speed: 4, stamina: 9, tech: 4, hype: 6 }, scale: 1.09,
    casual: ['m_cheer1', 'm_elbow', 'tauntRoar'],
    moves: { light: ['bodyslam', 'headbutt', 'hiptoss'], heavy: ['backbreaker', 'powerslam', 'chokeslam'], finisher: 'powerbomb', finisherName: 'HIBERNATION', ground: 'splash', running: 'shoulderblock', dive: 'divingsplash', heavyStrike: 'doubleaxe' },
    promo: ['Kodiak not sleep through winter. Kodiak IS winter.', 'Little men come to mountain. Mountain falls on little men. Always same story.'],
    theme: { key: 36, bpm: 92, mode: 'minor', feel: 'stomp' },
    look: {
      build: { bulk: 1.20, chest: 1.0, waist: 1.02, arms: 1.06, legs: 1.02 },
      skin: '#d99c78', skinLine: '#6b2a1c', girth: 1.22, belly: .13, shoulder: 1.16, waist: 1.12, pecs: 1.0, legs: 1.16, def: .55, hairy: '#4a2a14', pads: { wrist: 1 }, boots: { top: -.12, cuff: 1, r: 1.12 },
      hair: { kind: 'shaggy', color: '#5b3216' }, beard: { kind: 'full', color: '#6b3c1a' }, headScale: 1.12, head: { jaw: 1.15, nose: 1.25, brow: 1.3 }, fur: 1,
      face: { iris: '#4a6b8a', brow: '#4a2812', browW: .015, angry: -.01, blush: .4 },
      gear(p, back) {
        const N = '#14406e', I = '#5cc3ff', F = '#6b4020', W = '#eaf8ff';
        p.band(1.2, .6, N, .45); p.poly(back ? [[.36, 1.2], [-.36, 1.2], [-.12, 1.62], [-.24, 1.62]].map((q) => [-q[0], q[1]]) : [[-.36, 1.2], [.36, 1.2], [.24, 1.62], [.10, 1.62]], N);
        p.poly([[-.36, 1.19], [.36, 1.19], [.36, 1.22], [-.36, 1.22]], N);
        if (!back) { p.line([[-.4, 1.17], [-.1, 1.21], [.09, 1.60]], I, .016); p.poly([[-.11, 1.0], [-.03, 1.13], [0, 1.09], [.04, 1.17], [.12, 1.0]], I).poly([[-.055, 1.09], [-.03, 1.13], [0, 1.09], [.04, 1.17], [.075, 1.09], [.045, 1.105], [.02, 1.085], [-.01, 1.075], [-.035, 1.095]], W); }
        else { p.line([[.4, 1.17], [.1, 1.21], [-.09, 1.60]].map((q) => [-q[0], q[1]]), I, .016); p.text('KODIAK', 0, 1.02, .078, W, 'Bowlby One', '#0a2038'); }
        p.limb('thigh', (q) => { q.band(-.22, -.44, p.skin); q.band(-.205, -.225, I); });
        p.limb('fore', (q) => { q.band(-.15, -.3, F); q.band(-.15, -.165, '#3a200e'); });
        p.limb('shin', (q) => { q.band(-.085, -.17, '#8a5a30'); q.band(-.17, -.6, F); const c = q.c; c.strokeStyle = 'rgba(40,20,8,.55)'; c.lineWidth = .005; for (let i = 0; i < 90; i++) { const x = (Math.random() - .5) * .18, y = -.09 - Math.random() * .32; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - .5) * .012, y - .03); c.stroke(); } for (const y of [-.23, -.32]) q.line([[-.1, y], [0, y - .03], [.1, y]], '#d8c39a', .010); q.band(-.475, -.6, '#22140a'); });
      },
    },
  },
  {
    id: 'gideon', name: 'GORGEOUS GIDEON GOLD', short: 'GIDEON', nick: '24-Karat Perfection', from: 'Beverly Hills, California', ht: `5'11"`, wt: 238, align: 'villain',
    color: '#ff7ac0', color2: '#e8b83a', style: 'Conceited Showboat',
    stats: { power: 6, speed: 7, stamina: 6, tech: 8, hype: 10 }, scale: 1.02,
    casual: ['m_groove', 'm_cheer2', 'm_call'],
    moves: { light: ['armdrag', 'kneelift', 'hiptoss'], heavy: ['suplex', 'germansuplex', 'piledriver'], finisher: 'ddt', finisherName: 'THE GOLD STANDARD', ground: 'elbowdrop', running: 'dropkick', dive: 'divingelbow', heavyStrike: 'superkick' },
    promo: ["Darling, get a good look. This is the closest you'll ever come to anything this expensive.", "My barber costs more than your house. My finishing move? Oh, that's complimentary."],
    theme: { key: 43, bpm: 112, mode: 'major', feel: 'strut' },
    look: {
      build: { bulk: 1.12, chest: 1.02, waist: .99, arms: 1.03, legs: 1.02 },
      skin: '#eab07e', skinLine: '#94461f', girth: 1.0, shoulder: 1.02, waist: .92, pecs: 1.02, legs: .98, pads: { knee: 1, elbow: 1 }, boots: { top: -.1 },
      hair: { kind: 'curls', color: '#fff0b0' }, headScale: 1.02, head: { jaw: 1.0, nose: .92 }, cape: { color: '#ff5fb2', lining: '#f3c84a', len: .95 }, shades: '#ffd34a',
      face: { iris: '#38a06c', brow: '#c89a48', smirk: 1, angry: .004, blush: .32, browY: .115 },
      gear(p, back) {
        const P = '#ff5fb2', G = '#f3c84a', W = '#fff4fb', D = '#b02a74';
        p.band(1.045, .3, P, .32); p.band(1.05, 1.02, G, .32);
        p.limb('thigh', (q, s) => { q.band(.1, -.5, P); q.poly([[s * .0, .02], [s * .13, .05], [s * .13, -.44], [s * .035, -.44]], G); q.line([[s * .0, .02], [s * .035, -.44]], W, .008); for (let i = 0; i < 5; i++) q.star(s * .078, -.05 - i * .085, .024, P, 4, .3); if (!back) q.star(-s * .03, -.2, .03, W, 4, .25); });
        if (back) { p.text('24K', 0, .935, .115, G, 'Dela Gothic One', D); } else { p.curve([[-.05, .97], [0, .99, .05, .97], [.035, .935], [0, .895], [-.035, .935]], G); p.line([[-.05, .97], [0, .945], [.05, .97]], W, .005); }
        p.limb('fore', (q) => { q.band(.056, -.054, G); q.band(-.2, -.3, W); q.band(-.2, -.212, P); });
        p.limb('shin', (q) => { q.band(.08, -.055, G); q.star(0, .012, .034, W, 4, .28); q.band(-.055, -.12, P); q.band(-.095, -.6, W); q.band(-.095, -.122, G); if (!back) for (let i = 0; i < 6; i++) q.line([[-.018, -.15 - i * .036], [.018, -.165 - i * .036]], P, .006), q.line([[.018, -.15 - i * .036], [-.018, -.165 - i * .036]], P, .006); q.band(-.475, -.6, G); });
      },
    },
  },
  {
    id: 'cometa', name: 'EL COMETA', short: 'COMETA', nick: 'La Estrella Fugaz', from: 'Guadalajara, Mexico', ht: `5'6"`, wt: 196, align: 'hero',
    color: '#ff6a1a', color2: '#2a4be0', style: 'Masked High-Flyer',
    stats: { power: 5, speed: 10, stamina: 6, tech: 8, hype: 8 }, scale: .97,
    casual: ['m_backflip', 'm_cheer3', 'm_spinjump'],
    moves: { light: ['armdrag', 'hiptoss', 'kneelift'], heavy: ['ddt', 'suplex', 'germansuplex'], finisher: 'cutter', finisherName: 'COLA DE COMETA', ground: 'splash', running: 'dropkick', dive: 'moonsault', heavyStrike: 'spinkick' },
    promo: ['¡Mira arriba! Look up, amigo! By the time you see the comet... it has already landed!', 'They ask why I wear the mask. So you will not see me smile on the way down!'],
    theme: { key: 40, bpm: 148, mode: 'phrygianDom', feel: 'surf' },
    look: {
      build: { bulk: 1.05, chest: 1.02, waist: .97, arms: 1.02, legs: 1.04 },
      skin: '#b87444', skinLine: '#4f1f10', girth: .92, shoulder: 1.0, waist: .92, pecs: .95, legs: 1.0, pads: { wrist: 1 }, boots: { top: -.07 },
      hair: { kind: 'none' }, headScale: 1.05, head: { mask: 1 }, cape: { color: '#ff6a1a', lining: '#ffd21f', len: .8 },
      face: {
        mask: 1, noBrow: 1, iris: '#2a1408',
        under(p) {
          p.fill('#ff5a12'); p.poly([[-.15, .26], [.15, .26], [.05, .16], [0, .20], [-.05, .16]], '#2a4be0'); p.star(0, .165, .034, '#ffd21f');
          for (const s of [1, -1]) { p.curve([[s * .008, .078], [s * .02, .125, s * .075, .13], [s * .12, .16], [s * .10, .08], [s * .05, .045, s * .008, .078]], '#ffd21f'); p.curve([[s * .013, .079], [s * .026, .112, s * .064, .103], [s * .06, .062, s * .013, .079]], '#1a0c10'); p.curve([[s * .13, .03], [s * .07, .035], [s * .045, -.02], [s * .13, -.05]], '#2a4be0'); }
          p.ell(0, -.008, .044, .03, '#ffd21f').ell(0, -.008, .036, .023, '#b87444');
        },
        backPaint(p) { p.fill('#ff5a12'); p.band(.27, .15, '#2a4be0', .2); p.poly([[-.05, .15], [0, .02], [.05, .15]], '#2a4be0'); for (let i = 0; i < 5; i++) p.line([[-.02, .12 - i * .03], [.02, .105 - i * .03]], '#ffd21f', .006); },
      },
      gear(p, back) {
        const O = '#ff5a12', B = '#2a4be0', Y = '#ffd21f', W = '#fff6e0';
        p.band(1.045, .3, B, .32); p.band(1.05, 1.02, Y, .32);
        if (!back) { p.star(0, .955, .05, Y); } else p.text('COMETA', 0, .945, .08, Y, 'Racing Sans One', '#12206a');
        p.limb('thigh', (q, s) => { q.band(.05, -.5, B); q.curve([[s * -.09, -.06], [s * .0, -.2, s * .1, -.12], [s * .12, -.42], [s * .02, -.34, s * -.05, -.42], [s * -.02, -.28, s * -.09, -.06]], O); q.curve([[s * -.06, -.1], [s * .01, -.24, s * .1, -.2], [s * .1, -.36], [s * .02, -.3, s * -.02, -.36], [s * -.01, -.26, s * -.06, -.1]], Y); q.star(s * .05, -.09, .032, W); });
        p.limb('fore', (q) => { q.band(-.05, -.3, O); q.poly([[-.1, -.05], [0, -.11], [.1, -.05]], Y); });
        p.limb('shin', (q) => { q.band(.05, -.1, B); q.band(-.058, -.6, O); q.poly([[-.1, -.058], [0, -.15], [.1, -.058]], Y); q.star(0, -.23, .03, W); q.band(-.475, -.6, Y); });
      },
    },
  },
  {
    id: 'arashi', name: 'KAITO ARASHI', short: 'ARASHI', nick: 'The Osaka Storm', from: 'Osaka, Japan', ht: `5'9"`, wt: 232, align: 'hero',
    color: '#f0f4ff', color2: '#d4142a', style: 'Strong-Style Technician',
    stats: { power: 6, speed: 7, stamina: 6, tech: 9, hype: 5 }, scale: 1.00,
    casual: ['m_elbow', 'm_kicks', 'm_agree'],
    moves: { light: ['armdrag', 'kneelift', 'bodyslam'], heavy: ['suplex', 'powerbomb', 'ddt'], finisher: 'germansuplex', finisherName: 'TYPHOON SUPLEX', ground: 'stompbig', running: 'dropkick', dive: 'divingsplash', heavyStrike: 'spinkick' },
    promo: ['A storm does not hate the house it takes. It only passes through. Tonight, I pass through you.', 'You study my moves. Good. Study them from the mat.'],
    theme: { key: 45, bpm: 138, mode: 'japan', feel: 'drive' },
    look: {
      build: { bulk: 1.18, chest: 1.0, waist: 1.04, arms: 1.03, legs: 1.05 },
      skin: '#e2ab78', skinLine: '#7e3a1c', girth: 1.0, shoulder: 1.03, waist: .95, pecs: 1.0, legs: 1.06, pads: { knee: 1 }, boots: { top: -.09 },
      hair: { kind: 'topknot', color: '#1a1a24' }, headScale: 1.02, head: { jaw: 1.04, nose: .95 },
      face: { iris: '#3a2214', brow: '#14141c', browW: .011, angry: -.006, beardPaint(p) { p.soft(0, -.03, .03, .02, '#1a1a24', .4); }, over(p) { p.band(.152, .126, '#f0f4ff', .2); p.ell(0, .139, .011, .011, '#d4142a'); }, backPaint(p) { p.fill('#1a1a24'); p.band(.152, .126, '#f0f4ff', .2); } },
      gear(p, back) {
        const K = '#15151f', W = '#f0f4ff', R = '#d4142a';
        p.band(1.045, .3, K, .32); p.band(1.05, 1.022, R, .32);
        p.limb('thigh', (q, s) => { q.band(.05, -.5, K); q.curve([[s * .12, .04], [s * .02, -.1, s * .05, -.22], [s * .075, -.34, s * .01, -.44], [s * .13, -.44]], W); q.curve([[s * .12, -.02], [s * .06, -.12, s * .078, -.22], [s * .10, -.34, s * .05, -.44], [s * .13, -.44]], R); });
        if (back) { p.text('嵐', 0, .935, .12, W, 'sans-serif', R); p.text('嵐', 0, 1.40, .0001, W); } else { p.ell(0, .945, .038, .038, R); }
        p.limb('fore', (q) => { q.band(-.17, -.3, W); q.band(-.185, -.197, R); });
        p.limb('shin', (q) => { q.band(.08, -.055, K); q.band(.02, .004, R); q.band(-.055, -.1, K); q.band(-.085, -.6, W); q.band(-.085, -.105, R); if (!back) q.line([[-.03, -.13], [.03, -.3], [-.02, -.42]], R, .014); q.band(-.475, -.6, R); });
      },
    },
  },
  {
    id: 'val', name: 'VAL HALLA', short: 'VAL HALLA', nick: 'The Shield-Maiden', from: 'Reykjavik, Iceland', ht: `5'9"`, wt: 204, align: 'hero',
    color: '#ffb347', color2: '#0f7f86', style: 'Viking Power Fighter',
    stats: { power: 7, speed: 7, stamina: 8, tech: 7, hype: 7 }, scale: 1.00,
    casual: ['m_cheer3', 'm_cheer1', 'm_kicks'],
    moves: { light: ['hiptoss', 'headbutt', 'bodyslam'], heavy: ['backbreaker', 'germansuplex', 'chokeslam'], finisher: 'airplane', finisherName: 'RAGNAROK SPIN', ground: 'legdrop', running: 'shoulderblock', dive: 'divingelbow', heavyStrike: 'haymaker' },
    promo: ["The ravens told me your name this morning. They were laughing.", "I've rowed through worse storms than you before breakfast."],
    theme: { key: 41, bpm: 120, mode: 'dorian', feel: 'march' },
    look: {
      build: { bulk: 1.13, chest: 1.02, waist: 1.0, arms: 1.10, legs: 1.03 },
      skin: '#f0bd94', skinLine: '#a04a2c', girth: .92, shoulder: .92, waist: .88, hip: 1.04, fem: 1, legs: 1.0, def: .6, pads: { knee: 1, wrist: 1 }, boots: { top: -.12, cuff: 1 },
      hair: { kind: 'braids', color: '#d9622b' }, headScale: 1.0, head: { jaw: .88, nose: .84, brow: .7, fem: 1 }, fur: 2, braids: '#d9622b', cape: { color: '#0f5a62', lining: '#c98a3c', len: .85 },
      face: { iris: '#2f9a6a', brow: '#a8481e', browW: .0075, lash: 1, lip: '#c44a44', angry: -.004, blush: .3, browY: .113, under(p) { for (const s of [1, -1]) { p.line([[s * .03, .052], [s * .082, .062]], '#0f7f86', .008); p.line([[s * .034, .036], [s * .076, .044]], '#0f7f86', .006); } } },
      gear(p, back) {
        const T = '#0f7f86', G = '#e0a040', D = '#0a4a50', L = '#5a3420';
        p.band(1.42, .84, T, .4); p.poly([[-.4, .86], [-.2, .85], [-.03, .77], [.03, .77], [.2, .85], [.4, .86], [.4, .84], [-.4, .84]], T); p.poly([[-.2, .85], [-.03, .765], [.03, .765], [.2, .85], [.2, .87], [-.2, .87]], T);
        p.poly([[-.19, 1.41], [-.10, 1.41], [-.095, 1.58], [-.155, 1.58]], T).poly([[.19, 1.41], [.10, 1.41], [.095, 1.58], [.155, 1.58]], T);
        p.line([[-.4, 1.425], [-.10, 1.425], [0, back ? 1.36 : 1.40, .10, 1.425], [.4, 1.425]], G, .012); p.line([[-.4, .862], [-.2, .852], [-.03, .768], [.03, .768], [.2, .852], [.4, .862]], G, .013);
        p.band(1.075, 1.0, L, .4); p.band(1.075, 1.064, G, .4); p.band(1.011, 1.0, G, .4);
        if (!back) { p.ell(0, 1.038, .042, .042, G).ell(0, 1.038, .03, .03, D); p.star(0, 1.038, .026, G, 3, .35); p.poly([[-.055, 1.26], [0, 1.09], [.055, 1.26], [0, 1.225]], D); p.line([[-.055, 1.26], [0, 1.09], [.055, 1.26]], G, .007); }
        else { p.text('VAL', 0, 1.24, .10, G, 'Dela Gothic One', D); p.star(0, .93, .035, G, 3, .35); }
        p.limb('arm', (q) => { q.band(-.17, -.20, G); q.line([[-.06, -.185], [.06, -.185]], D, .006); });
        p.limb('fore', (q) => { q.band(-.09, -.3, L); q.band(-.09, -.104, G); q.band(-.2, -.214, G); });
        p.limb('shin', (q) => { q.band(.08, -.055, L); q.poly([[-.03, .04], [.03, .04], [0, -.04]], G); q.band(-.085, -.165, '#d8c8ae'); q.band(-.165, -.6, L); for (const y of [-.24, -.33]) q.line([[-.1, y], [0, y - .035], [.1, y]], G, .009); q.band(-.475, -.6, '#2a160c'); });
      },
    },
  },
  {
    id: 'jax', model: 'jungle', name: 'JUNGLE JAX', short: 'JAX', nick: 'The Midnight Roar', from: 'Parts Overgrown', ht: `5'11"`, wt: 281, align: 'hero',
    color: '#f0a01e', color2: '#1f9a5a', style: 'Wild-Hearted Brawler',
    stats: { power: 8, speed: 7, stamina: 8, tech: 5, hype: 9 }, scale: 1.03,
    casual: ['m_cheer1', 'm_backflip', 'tauntRoar'],
    moves: { light: ['headbutt', 'hiptoss', 'bodyslam'], heavy: ['powerslam', 'chokeslam', 'suplex'], finisher: 'backbreaker', finisherName: 'THE VINE SNAPPER', ground: 'splash', running: 'clothesline', dive: 'divingsplash', heavyStrike: 'doubleaxe' },
    promo: ['You hear me before you see me! And by the time you see me... it is far too late to RUN!', 'Four corners! Three ropes! And one way out! Tonight, the jungle comes to YOU!'],
    theme: { key: 40, bpm: 124, mode: 'minor', feel: 'stomp' },
    look: { // worn only if the model cannot load
      build: { bulk: 1.18, chest: 1.05, waist: .98, arms: 1.08, legs: 1.04 },
      skin: '#c98a66', skinLine: '#5e2410', girth: 1.12, shoulder: 1.08, waist: .96, pecs: 1.1, legs: 1.04, pads: { wrist: 1 }, boots: { top: -.12 },
      hair: { kind: 'long', color: '#1a1412' }, beard: { kind: 'full', color: '#1a1412' }, headScale: 1.05, head: { jaw: 1.1, brow: 1.25 },
      face: { iris: '#5a3a20', brow: '#1a1412', browW: .014, angry: -.01 },
      gear(p, back) {
        const Y = '#e8a83a', K = '#2a1a10';
        p.poly([[-.3, 1.045], [.3, 1.045], [.3, .86], [.215, .865], [.02, .765], [-.02, .765], [-.215, .865], [-.3, .86]], Y);
        for (let i = 0; i < 34; i++) { const x = -.27 + (i * .137) % .54, y = 1.03 - (i * .047) % .17; p.ell(x, y, .014, .011, K).ell(x, y, .006, .005, Y); }
        p.limb('fore', (q) => q.band(-.14, -.3, '#d8d0c0')); p.limb('shin', (q) => { q.band(.075, -.055, K); q.band(-.2, -.6, '#d8d0c0'); });
      },
    },
  },
  {
    id: 'dash', model: 'star', name: 'DASH HOLLYWOOD', short: 'DASH', nick: 'The Leading Man', from: 'Every Billboard in Hollywood', ht: `6'0"`, wt: 241, align: 'villain',
    color: '#b45cff', color2: '#ff2fa8', style: 'Insufferable Superstar',
    stats: { power: 6, speed: 8, stamina: 6, tech: 7, hype: 10 }, scale: 1.03,
    casual: ['m_groove', 'm_call', 'm_backflip'],
    moves: { light: ['kneelift', 'armdrag', 'hiptoss'], heavy: ['cutter', 'backbreaker', 'ddt'], finisher: 'piledriver', finisherName: "THAT'S A WRAP", ground: 'elbowdrop', running: 'bigboot', dive: 'divingelbow', heavyStrike: 'haymaker' },
    promo: ["You're welcome! For what? For ME! I do my own stunts, I write my own reviews, and baby, they are ALL five stars!", 'Listen up, nobodies! There are no second takes with Dash Hollywood. I walk in, I look incredible, and THAT is a wrap!'],
    theme: { key: 42, bpm: 128, mode: 'mixo', feel: 'glam' },
    look: { // worn only if the model cannot load
      build: { bulk: 1.12, chest: 1.03, waist: .97, arms: 1.05, legs: 1.0 },
      skin: '#e0a074', skinLine: '#8a4420', girth: 1.0, shoulder: 1.05, waist: .92, pecs: 1.04, legs: .98, pads: { knee: 1, wrist: 1 }, boots: { top: -.1 },
      hair: { kind: 'long', color: '#d9b56a' }, headScale: 1.02, head: { jaw: 1.08, nose: .95 }, cape: { color: '#ff2fa8', lining: '#18c4cc', len: .8 }, shades: '#1a1420',
      face: { iris: '#3a8ac0', brow: '#a07a3a', smirk: 1, angry: .002 },
      gear(p, back) {
        const V = '#6a22b8', P = '#ff2fa8', T = '#18b8c0', G = '#f0cf7a', W = '#fff6fb';
        p.band(1.045, .3, V, .32); p.band(1.05, 1.03, G, .32);
        p.limb('thigh', (q, s) => { q.band(.1, -.5, V); q.poly([[s * .0, .04], [s * .13, .06], [s * .05, -.2], [s * .13, -.2], [s * .0, -.46], [s * .03, -.24], [-s * .04, -.22]], back ? T : P); if (!back) q.star(-s * .04, -.32, .04, W, 5, .45); });
        p.limb('fore', (q) => { q.band(-.14, -.3, W); q.band(-.18, -.25, P); }); p.limb('shin', (q) => { q.band(.08, -.055, G); q.star(0, .012, .034, W, 5, .45); q.band(-.055, -.12, T); q.band(-.095, -.6, W); q.band(-.095, -.122, G); q.band(-.5, -.6, P); });
      },
    },
  },
  // ---- put together in the character builder: `built` is the settings that builder.html copies
  {
    id: 'frankie', name: 'FRANKIE FLAMINGO', short: 'FLAMINGO', nick: 'The Prettiest Bird in the Ring', from: 'Miami Beach, Florida', ht: `6'1"`, wt: 298, align: 'villain',
    color: '#ff5fc0', color2: '#6a3ad8', style: 'Flamboyant Bruiser',
    stats: { power: 8, speed: 6, stamina: 7, tech: 6, hype: 10 }, scale: 1.02, mug: 'glee',
    casual: ['m_groove', 'm_cheer2', 'm_call'],
    moves: { light: ['bodyslam', 'kneelift', 'armdrag'], heavy: ['suplex', 'chokeslam', 'piledriver'], finisher: 'airplane', finisherName: 'FLAMINGO SPIN', ground: 'elbowdrop', running: 'clothesline', dive: 'divingelbow', heavyStrike: 'superkick' },
    promo: ['Feast your eyes, people! Feathers by Paris, muscles by Miami, and this beautiful smile? All mine, baby!', 'You know why a flamingo stands on one leg? Because the other one is busy kicking YOUR face!'],
    theme: { key: 43, bpm: 122, mode: 'mixo', feel: 'strut' }, look: {},
    built: { height: .5, muscle: .78, fat: .36, cut: .5, face: { euro: .6, square: .5 }, skin: '#d69a74', trunks: '#c81d2a', trim: '#ffc61a', boots: '#17131a', hair: 'mohawk', beard: 'stache', hairColor: '#d8b04a', eyes: '#3f7fb0', gear: ['bands', 'boa'] },
  },
  {
    id: 'brisket', name: 'BIG BILL BRISKET', short: 'BRISKET', nick: 'The Smokehouse Special', from: 'Amarillo, Texas', ht: `6'5"`, wt: 447, align: 'hero',
    color: '#ff8a2a', color2: '#1c56d8', style: 'Belly-First Brawler',
    stats: { power: 10, speed: 4, stamina: 9, tech: 4, hype: 8 }, scale: 1.104, mug: 'tough',
    casual: ['m_cheer1', 'm_backflip', 'm_agree'],
    moves: { light: ['bodyslam', 'headbutt', 'hiptoss'], heavy: ['powerslam', 'backbreaker', 'suplex'], finisher: 'powerbomb', finisherName: 'THE LUNCH RUSH', ground: 'splash', running: 'shoulderblock', dive: 'divingsplash', heavyStrike: 'doubleaxe' },
    promo: ['Son, I been smoked low and slow for thirty years. You? You are a side dish!', 'This belly cost me a fortune in barbecue, and tonight, you get it for FREE!'],
    theme: { key: 40, bpm: 104, mode: 'mixo', feel: 'stomp' }, look: {},
    built: { height: .8, muscle: .35, fat: .95, cut: .5, face: { round: .6, square: .4, euro: .5 }, skin: '#e0a682', trunks: '#1c56d8', trim: '#fff6e0', boots: '#5a3420', hair: 'bald', beard: 'beard', hairColor: '#8a4420', eyes: '#4c8a5a', gear: [] },
  },
];
export const byId = Object.fromEntries(ROSTER.map((r) => [r.id, r]));

export const REFEREE = {
  id: 'ref', name: 'REFEREE', short: 'REF', scale: .98, color: '#ffffff', color2: '#111111',
  look: {
      build: { bulk: 1.04 },
    skin: '#e0a57a', girth: .84, shoulder: .92, waist: .95, legs: .95, anatomy: false, boots: { top: -.3, r: .95 }, hair: { kind: 'short', color: '#4a2f1c' }, headScale: 1.0, head: { jaw: .95 },
    face: { iris: '#4a3220', brow: '#3a2414', beardPaint(p) { p.curve([[-.028, .012], [0, .022, .028, .012], [0, .006, -.028, .012]], '#3a2414'); } },
    gear(p, back) {
      p.band(1.62, 1.0, '#f6f8ff', .3); for (let x = -.30; x < .3; x += .062) { p.c.fillStyle = '#14141c'; p.c.fillRect(x, .98, .031, .62); }
      p.limb('arm', (q) => { q.band(.12, -.17, '#f6f8ff'); for (let x = -.093; x < .09; x += .062) { q.c.fillStyle = '#14141c'; q.c.fillRect(x, -.17, .031, .24); } q.band(-.17, -.4, p.skin); });
      p.band(1.03, 0, '#17171f', .32); p.band(1.04, 1.012, '#3a2a1c', .32); if (!back) { p.poly([[-.045, 1.575], [0, 1.555], [-.045, 1.535]], '#0c0c12').poly([[.045, 1.575], [0, 1.555], [.045, 1.535]], '#0c0c12'); p.ell(0, 1.026, .017, .012, '#e8c050'); }
      p.limb('shin', (q) => q.band(-.36, -.6, '#0a0a0e'));
    },
  },
};
