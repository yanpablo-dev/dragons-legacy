/* =========================================================================
 * Dados: inimigos comuns (4 níveis de força) e chefes.
 * hp/dmg são valores de nível 1; escalam com o nível da região.
 * weak/resist: multiplicadores de dano por elemento.
 * ai: crawler (investida), melee (golpe), brute (golpe pesado + tremor),
 *     flyer (voo e mergulho), caster (magias à distância), ranged (arremesso).
 * ========================================================================= */
(function () {
  DL.ENEMIES = {
    // ---------- FRACOS ----------
    aranha: { name: 'Aranha', tier: 1, sprite: 'aranha', ai: 'crawler', hp: 26, dmg: 7, spd: 55, w: 16, h: 10, xp: 9, gold: [1, 3], poise: 0,
      weak: { fogo: 1.5 }, resist: {}, atk: { range: 46, windup: 0.4, dur: 0.35, recover: 0.7, lungeX: 190, lungeY: -110, status: { type: 'poison', dur: 3, chance: 0.25, pow: 2 } }, sfx: 'squeak' },
    cobra: { name: 'Cobra Venenosa', tier: 1, sprite: 'cobra', ai: 'crawler', hp: 24, dmg: 8, spd: 45, w: 18, h: 9, xp: 9, gold: [1, 3], poise: 0,
      weak: { terra: 1.5 }, resist: { ar: 0.8 }, atk: { range: 34, windup: 0.5, dur: 0.25, recover: 0.8, lungeX: 150, lungeY: 0, status: { type: 'poison', dur: 4, chance: 0.6, pow: 2.5 } }, sfx: 'squeak' },
    goblin: { name: 'Goblin', tier: 1, sprite: 'goblin', ai: 'melee', hp: 32, dmg: 8, spd: 62, w: 12, h: 20, xp: 11, gold: [2, 5], poise: 0,
      weak: { luz: 1.3 }, resist: {}, atk: { range: 22, windup: 0.4, dur: 0.2, recover: 0.6, box: [0, -18, 20, 16], knock: 120 }, sfx: 'growl' },
    esqueleto: { name: 'Esqueleto', tier: 1, sprite: 'esqueleto', ai: 'melee', hp: 36, dmg: 9, spd: 48, w: 12, h: 26, xp: 12, gold: [2, 5], poise: 0,
      weak: { luz: 1.8, terra: 1.3 }, resist: { trevas: 0.3, raio: 0.8 }, atk: { range: 26, windup: 0.5, dur: 0.22, recover: 0.7, box: [0, -26, 24, 24], knock: 140 }, sfx: 'hit' },
    morcego: { name: 'Morcego Maligno', tier: 1, sprite: 'morcego', ai: 'flyer', hp: 18, dmg: 7, spd: 70, w: 14, h: 10, xp: 8, gold: [1, 2], poise: 0, flying: true,
      weak: { luz: 1.5, ar: 1.5 }, resist: { trevas: 0.5 }, atk: { range: 90, windup: 0.45, dur: 0.6, recover: 1.0, dive: 230 }, sfx: 'squeak' },

    // ---------- INTERMEDIÁRIOS ----------
    troll: { name: 'Troll', tier: 2, sprite: 'troll', ai: 'brute', hp: 95, dmg: 16, spd: 40, w: 22, h: 36, xp: 30, gold: [6, 12], poise: 2,
      weak: { fogo: 1.6 }, resist: { terra: 0.7 }, atk: { range: 34, windup: 0.7, dur: 0.25, recover: 0.9, box: [-4, -40, 42, 42], knock: 260, quake: true }, sfx: 'growl' },
    orc: { name: 'Orc Guerreiro', tier: 2, sprite: 'orc', ai: 'melee', hp: 70, dmg: 13, spd: 55, w: 15, h: 28, xp: 24, gold: [5, 10], poise: 1,
      weak: { raio: 1.3 }, resist: {}, atk: { range: 30, windup: 0.5, dur: 0.22, recover: 0.6, box: [0, -30, 30, 30], knock: 180, combo: 2 }, sfx: 'growl' },
    lobo: { name: 'Lobo das Sombras', tier: 2, sprite: 'lobo', ai: 'crawler', hp: 55, dmg: 12, spd: 95, w: 26, h: 14, xp: 20, gold: [3, 8], poise: 0,
      weak: { luz: 1.7 }, resist: { trevas: 0.4 }, atk: { range: 70, windup: 0.35, dur: 0.4, recover: 0.6, lungeX: 280, lungeY: -140 }, sfx: 'growl', el: 'trevas' },
    aranha_gigante: { name: 'Aranha Gigante', tier: 2, sprite: 'aranha_gigante', ai: 'crawler', hp: 80, dmg: 13, spd: 50, w: 32, h: 18, xp: 26, gold: [5, 10], poise: 1,
      weak: { fogo: 1.6 }, resist: {}, atk: { range: 60, windup: 0.5, dur: 0.4, recover: 0.8, lungeX: 220, lungeY: -120, status: { type: 'poison', dur: 4, chance: 0.4, pow: 4 }, proj: { kind: 'web', spd: 200, every: 3 } }, sfx: 'squeak' },
    serpente: { name: 'Serpente Gigante', tier: 2, sprite: 'serpente', ai: 'ranged', hp: 75, dmg: 12, spd: 40, w: 36, h: 18, xp: 25, gold: [5, 10], poise: 1,
      weak: { terra: 1.5, raio: 1.3 }, resist: {}, atk: { range: 140, windup: 0.6, dur: 0.3, recover: 1.2, proj: { kind: 'venom', spd: 210, status: { type: 'poison', dur: 4, chance: 0.8, pow: 4 } } }, sfx: 'squeak' },

    // ---------- FORTES ----------
    ciclope: { name: 'Ciclope', tier: 3, sprite: 'ciclope', ai: 'brute', hp: 170, dmg: 22, spd: 42, w: 26, h: 44, xp: 60, gold: [10, 22], poise: 3,
      weak: { ar: 1.4 }, resist: { terra: 0.6 }, atk: { range: 40, windup: 0.75, dur: 0.25, recover: 1.0, box: [-4, -48, 50, 50], knock: 300, quake: true, proj: { kind: 'boulder', spd: 220, every: 2.5 } }, sfx: 'growl' },
    troll_gigante: { name: 'Troll Gigante', tier: 3, sprite: 'troll_gigante', ai: 'brute', hp: 220, dmg: 24, spd: 36, w: 30, h: 50, xp: 70, gold: [12, 25], poise: 4,
      weak: { fogo: 1.6 }, resist: { terra: 0.6, ar: 0.7 }, atk: { range: 44, windup: 0.85, dur: 0.3, recover: 1.0, box: [-6, -56, 56, 58], knock: 340, quake: true }, sfx: 'growl' },
    mago_mal: { name: 'Mago do Mal', tier: 3, sprite: 'mago_mal', ai: 'caster', hp: 80, dmg: 18, spd: 45, w: 12, h: 26, xp: 50, gold: [10, 20], poise: 0,
      weak: { luz: 1.7 }, resist: { trevas: 0.3 }, atk: { range: 170, windup: 0.7, dur: 0.3, recover: 1.2, proj: { kind: 'darkbolt', spd: 190, el: 'trevas' }, summon: 'esqueleto', teleport: true }, sfx: 'dark', el: 'trevas' },
    cavaleiro_trevas: { name: 'Cavaleiro das Trevas', tier: 3, sprite: 'cavaleiro_trevas', ai: 'melee', hp: 150, dmg: 21, spd: 52, w: 15, h: 30, xp: 58, gold: [12, 24], poise: 3, shield: true,
      weak: { luz: 1.6 }, resist: { trevas: 0.4, fogo: 0.8 }, atk: { range: 34, windup: 0.55, dur: 0.24, recover: 0.6, box: [0, -36, 40, 36], knock: 240, combo: 3 }, sfx: 'growl', el: 'trevas' },
    dragao_menor: { name: 'Dragão Menor', tier: 3, sprite: 'dragao_menor', ai: 'flyer', hp: 120, dmg: 18, spd: 60, w: 34, h: 24, xp: 55, gold: [10, 22], poise: 2, flying: true,
      weak: { terra: 1.3 }, resist: { fogo: 0.2 }, atk: { range: 150, windup: 0.6, dur: 0.6, recover: 1.4, proj: { kind: 'fireball', spd: 200, el: 'fogo' }, dive: 180 }, sfx: 'roar', el: 'fogo' },
    golem: { name: 'Golem de Pedra', tier: 3, sprite: 'golem', ai: 'brute', hp: 260, dmg: 23, spd: 30, w: 30, h: 42, xp: 65, gold: [12, 24], poise: 5,
      weak: { raio: 1.5, ar: 1.2 }, resist: { terra: 0.3, fogo: 0.7 }, atk: { range: 40, windup: 0.9, dur: 0.3, recover: 1.1, box: [-6, -48, 54, 50], knock: 320, quake: true }, sfx: 'earth' },

    // ---------- VARIANTES REGIONAIS ----------
    golem_lava: { name: 'Elemental de Lava', tier: 3, sprite: 'golem_lava', ai: 'brute', hp: 230, dmg: 24, spd: 34, w: 30, h: 42, xp: 66, gold: [12, 24], poise: 4, el: 'fogo',
      weak: { terra: 1.4, ar: 1.3 }, resist: { fogo: 0, luz: 0.8 }, atk: { range: 40, windup: 0.8, dur: 0.3, recover: 1.0, box: [-6, -48, 54, 50], knock: 300, quake: true, status: { type: 'burn', dur: 3, chance: 0.6, pow: 5 } }, sfx: 'fire' },
    dragao_menor_gelo: { name: 'Dragão de Gelo Menor', tier: 3, sprite: 'dragao_menor_gelo', ai: 'flyer', hp: 125, dmg: 18, spd: 60, w: 34, h: 24, xp: 56, gold: [10, 22], poise: 2, flying: true,
      weak: { fogo: 1.6 }, resist: { ar: 0.5 }, atk: { range: 150, windup: 0.6, dur: 0.6, recover: 1.4, proj: { kind: 'icebolt', spd: 200, status: { type: 'slow', dur: 2.5, chance: 1, pow: 0.5 } }, dive: 180 }, sfx: 'roar' },
    lobo_gelo: { name: 'Lobo do Gelo', tier: 2, sprite: 'lobo_gelo', ai: 'crawler', hp: 70, dmg: 14, spd: 100, w: 26, h: 14, xp: 24, gold: [4, 9], poise: 0,
      weak: { fogo: 1.7 }, resist: { ar: 0.6 }, atk: { range: 70, windup: 0.35, dur: 0.4, recover: 0.6, lungeX: 280, lungeY: -140, status: { type: 'slow', dur: 2, chance: 0.5, pow: 0.6 } }, sfx: 'growl' },
    golem_gelo: { name: 'Golem de Gelo', tier: 3, sprite: 'golem_gelo', ai: 'brute', hp: 250, dmg: 22, spd: 30, w: 30, h: 42, xp: 64, gold: [12, 24], poise: 5,
      weak: { fogo: 1.7, raio: 1.2 }, resist: { ar: 0.5, terra: 0.7 }, atk: { range: 40, windup: 0.9, dur: 0.3, recover: 1.1, box: [-6, -48, 54, 50], knock: 300, quake: true, status: { type: 'slow', dur: 2, chance: 0.7, pow: 0.5 } }, sfx: 'earth' },
    morcego_gelo: { name: 'Morcego Glacial', tier: 2, sprite: 'morcego_gelo', ai: 'flyer', hp: 40, dmg: 11, spd: 80, w: 14, h: 10, xp: 18, gold: [2, 5], poise: 0, flying: true,
      weak: { fogo: 1.6 }, resist: {}, atk: { range: 90, windup: 0.4, dur: 0.6, recover: 0.9, dive: 240, status: { type: 'slow', dur: 1.5, chance: 0.5, pow: 0.6 } }, sfx: 'squeak' },
    dragao_menor_trevas: { name: 'Dragão Sombrio', tier: 4, sprite: 'dragao_menor_trevas', ai: 'flyer', hp: 170, dmg: 24, spd: 66, w: 36, h: 26, xp: 90, gold: [18, 34], poise: 3, flying: true, el: 'trevas',
      weak: { luz: 1.7 }, resist: { trevas: 0.2, fogo: 0.6 }, atk: { range: 160, windup: 0.55, dur: 0.6, recover: 1.2, proj: { kind: 'darkbolt', spd: 220, el: 'trevas' }, dive: 200 }, sfx: 'roar' },
    golem_ancestral: { name: 'Golem Ancestral', tier: 4, sprite: 'golem_ancestral', ai: 'brute', hp: 330, dmg: 28, spd: 34, w: 36, h: 52, xp: 110, gold: [20, 36], poise: 6, el: 'trevas',
      weak: { luz: 1.5, raio: 1.3 }, resist: { terra: 0.3, trevas: 0.3 }, atk: { range: 46, windup: 0.85, dur: 0.3, recover: 1.0, box: [-8, -58, 62, 60], knock: 340, quake: true }, sfx: 'earth' },
  };

  /** Chefes. A coreografia de ataques está em game/boss.js. */
  DL.BOSSES = {
    gorlak: { name: 'Gorlak', title: 'Chefe Goblin da Fronteira', sprite: 'gorlak', hp: 520, dmg: 14, w: 30, h: 40, xp: 260, gold: [60, 90], weak: { luz: 1.3, fogo: 1.2 }, resist: {}, phases: [0.5] },
    aranha_rainha: { name: 'Aranha Rainha', title: 'Senhora das Teias', sprite: 'aranha_rainha', hp: 1500, dmg: 22, w: 90, h: 44, xp: 900, gold: [150, 220], weak: { fogo: 1.6 }, resist: { trevas: 0.6 }, phases: [0.5], crystal: 'terra' },
    rei_troll: { name: 'Rei dos Trolls', title: 'Tirano das Montanhas', sprite: 'rei_troll', hp: 2800, dmg: 32, w: 54, h: 92, xp: 1800, gold: [260, 360], weak: { fogo: 1.6 }, resist: { terra: 0.5 }, phases: [0.5], crystal: 'ar' },
    dragao_fogo: { name: 'Ignarath', title: 'Dragão de Fogo', sprite: 'dragao_fogo', hp: 4200, dmg: 40, w: 110, h: 70, xp: 3000, gold: [380, 500], weak: { terra: 1.4, ar: 1.2 }, resist: { fogo: 0 }, phases: [0.5], crystal: 'fogo', flying: true },
    dragao_gelo: { name: 'Glacivorn', title: 'Dragão de Gelo', sprite: 'dragao_gelo', hp: 5600, dmg: 48, w: 110, h: 70, xp: 4300, gold: [480, 640], weak: { fogo: 1.7 }, resist: { ar: 0.4 }, phases: [0.5], crystal: 'luz', flying: true },
    mago_supremo: { name: 'Vorthak', title: 'Mago Supremo das Trevas', sprite: 'mago_supremo', hp: 6800, dmg: 54, w: 30, h: 70, xp: 6000, gold: [600, 800], weak: { luz: 1.7 }, resist: { trevas: 0.2 }, phases: [0.6, 0.3], crystal: 'raio' },
    ciclope_ancestral: { name: 'Ciclope Ancestral', title: 'O Primeiro Gigante', sprite: 'ciclope_ancestral', hp: 9000, dmg: 62, w: 60, h: 120, xp: 8500, gold: [800, 1000], weak: { ar: 1.4, luz: 1.2 }, resist: { terra: 0.4 }, phases: [0.5], crystal: 'trevas' },
    maldrak: { name: 'MALDRAK', title: 'O Devorador de Mundos', sprite: 'maldrak', hp: 16000, dmg: 70, w: 190, h: 130, xp: 20000, gold: [3000, 3000], weak: {}, resist: {}, phases: [0.66, 0.33], flying: true },
  };
})();
