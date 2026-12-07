/* =========================================================================
 * Dados: os seis elementos e as combinações elementais.
 * A lógica de cada magia está em game/spells.js (mesmas chaves).
 * ========================================================================= */
(function () {
  DL.ELEMENTS = ['raio', 'fogo', 'terra', 'ar', 'luz', 'trevas'];
  DL.ELEM = {
    raio: { name: 'Raio', color: '#ffe94a', color2: '#9ff3ff', spell: 'Corrente Elétrica', desc: 'Raio que salta entre até 4 inimigos e pode paralisar.', cost: 14, cd: 0.7 },
    fogo: { name: 'Fogo', color: '#ff6a1f', color2: '#ffd23f', spell: 'Bola de Fogo', desc: 'Projétil que explode e deixa chamas no chão (queimadura).', cost: 12, cd: 0.6 },
    terra: { name: 'Terra', color: '#c08a4a', color2: '#6bbf3a', spell: 'Espinhos da Terra', desc: 'Espinhos rompem o chão em linha e criam um escudo de pedra.', cost: 16, cd: 0.9 },
    ar: { name: 'Ar', color: '#bff4e8', color2: '#7fd8ff', spell: 'Tornado', desc: 'Tornado que arrasta e empurra inimigos. Concede salto duplo.', cost: 14, cd: 0.8 },
    luz: { name: 'Luz', color: '#fff6c2', color2: '#ffd86b', spell: 'Raio Sagrado', desc: 'Feixe sagrado que perfura inimigos e cura o herói.', cost: 18, cd: 1.0 },
    trevas: { name: 'Escuridão', color: '#a45cff', color2: '#3a0b5d', spell: 'Correntes Sombrias', desc: 'Prende inimigos com correntes e invoca uma sombra aliada.', cost: 20, cd: 1.2 },
  };

  /** Combinações: chave = dois elementos em ordem alfabética, separados por '+'. */
  DL.COMBOS = {
    'ar+fogo': { id: 'tornado_fogo', name: 'Tornado de Fogo', desc: 'Um tornado flamejante gigante varre o campo.' },
    'ar+raio': { id: 'tempestade', name: 'Tempestade Elétrica', desc: 'Relâmpagos caem sobre todos os inimigos próximos.' },
    'fogo+terra': { id: 'vulcao', name: 'Vulcão', desc: 'A terra se abre e expele rochas incandescentes.' },
    'luz+trevas': { id: 'eclipse', name: 'Explosão do Eclipse', desc: 'Luz e trevas colidem numa explosão devastadora.' },
    'fogo+raio': { id: 'plasma', name: 'Lança de Plasma', desc: 'Feixe perfurante de fogo e eletricidade.' },
    'ar+terra': { id: 'tempestade_areia', name: 'Tempestade de Areia', desc: 'Areia cortante que fere e torna os inimigos lentos.' },
    'raio+terra': { id: 'terremoto_eletrico', name: 'Terremoto Elétrico', desc: 'Onda sísmica carregada que paralisa.' },
    'luz+raio': { id: 'julgamento', name: 'Lanças do Céu', desc: 'Lanças de luz caem do céu.' },
    'ar+luz': { id: 'aurora', name: 'Aurora Curativa', desc: 'Vento sagrado que cura e repele inimigos.' },
    'fogo+trevas': { id: 'chama_negra', name: 'Chama Negra', desc: 'Fogo sombrio que queima por muito tempo.' },
  };
  DL.comboFor = function (a, b) {
    const k = [a, b].sort().join('+');
    return DL.COMBOS[k] || { id: 'fusao', name: 'Fusão Elemental', desc: 'Dois elementos se fundem em uma explosão.', els: [a, b] };
  };
})();
