/* =========================================================================
 * Dados: história, cenas, diálogos e créditos.
 * ========================================================================= */
(function () {
  DL.STORY = {
    intro: [
      { scene: 'crystals', text: 'Por mil anos, o mundo de Eldoria foi protegido por seis cristais elementais: Raio, Fogo, Terra, Ar, Luz e Escuridão.' },
      { scene: 'eyes', text: 'Sob as montanhas, porém, algo dormia. Um dragão tão antigo quanto o próprio mundo... MALDRAK, o Devorador de Mundos.' },
      { scene: 'corrupt', text: 'Ao despertar, Maldrak corrompeu os seis cristais com seu fogo negro. Seus generais espalharam os fragmentos pelos reinos.' },
      { scene: 'monsters', text: 'Florestas apodreceram. Montanhas tremeram. Criaturas das trevas passaram a caçar os vivos.' },
      { scene: 'heroes', text: 'Na pequena Vila de Eldoria, o Ancião Thalor reúne os últimos heróis lendários. A lenda dos Seis Elementos começa agora.' },
    ],
    npcs: {
      anciao: {
        name: 'Ancião Thalor', look: 'anciao', lines: [
          'Você veio! Os cristais foram corrompidos e Maldrak desperta mais forte a cada lua.',
          'Guardei três fragmentos: RAIO, FOGO e TERRA. Use-os com {spell} e troque de elemento com {elemPrev}/{elemNext}.',
          'O chefe goblin Gorlak saqueia nossos campos ao leste. Derrote-o e o caminho para a Floresta Sombria se abrirá.',
          'Nos santuários azuis você salva o progresso, troca de herói e visita a loja. Que a luz guie seus passos!',
        ],
        quest: 'talk',
      },
      ferreiro: {
        name: 'Ferreiro Brom', look: 'ferreiro', lines: [
          'Armas e armaduras caem dos monstros e dos baús. Equipe tudo no Inventário ({inventory}).',
          'Raridade importa: Comum, Incomum, Raro, Épico, Lendário... e dizem que existem itens Divinos, forjados pelos próprios deuses! Nos santuários há uma forja para melhorar seu equipamento.',
        ],
      },
      aldea: {
        name: 'Lina', look: 'aldea', lines: [
          'Dizem que há um baú escondido no alto das árvores, depois do moinho... só os mais ágeis chegam lá!',
          'Segure {block} para bloquear. Bloquear no instante exato do golpe é um BLOQUEIO PERFEITO!',
        ],
      },
      guarda: {
        name: 'Guarda Edric', look: 'guarda', lines: [
          'Ataque com {attack}, golpe forte com {heavy}, esquiva com {dodge}. A esquiva deixa você invulnerável por um instante.',
          'O {special} usa seu poder especial. Quando a barra dourada encher, solte o ULTIMATE com {ultimate}!',
        ],
      },
    },
    regionIntro: {
      1: 'Os campos ao redor da vila estão infestados. Fale com o Ancião Thalor antes de partir.',
      2: 'Árvores retorcidas sussurram na escuridão. O cristal da Terra pulsa em algum lugar entre as teias.',
      3: 'O vento uiva entre os picos. Trolls guardam o cristal do Ar em seu trono de pedra.',
      4: 'O calor é sufocante. No fundo das cavernas, Ignarath, o Dragão de Fogo, protege o cristal flamejante.',
      5: 'Tudo está congelado. O cristal da Luz foi aprisionado pelo sopro de Glacivorn.',
      6: 'As muralhas sangram sombras. Vorthak, o Mago Supremo, estuda o cristal do Raio para servir a Maldrak.',
      7: 'Um silêncio absoluto. Aqui, no abismo, criaturas lendárias guardam o último cristal: a Escuridão.',
      8: 'O covil de Maldrak. Com os seis cristais purificados, é hora de enfrentar o Devorador de Mundos.',
    },
    bossIntro: {
      gorlak: ['Hehehe! Mais um herói para a minha panela!', 'Gorlak é o rei destes campos! Peguem ele, rapazes!'],
      aranha_rainha: ['Sssss... carne fresca caiu na minha teia...', 'Meus filhos estão famintos.'],
      rei_troll: ['QUEM OUSA SUBIR A MINHA MONTANHA?!', 'Eu vou esmagar você como esmaguei os anões!'],
      dragao_fogo: ['Pequeno mortal... você ousa entrar no meu forno?', 'Maldrak me deu o fogo eterno. Queime!'],
      dragao_gelo: ['O inverno não tem fim. Nem a minha fome.', 'Congelarei seu coração para a eternidade.'],
      mago_supremo: ['Então você é o herói que tanto incomoda o meu mestre.', 'Vou mostrar o verdadeiro poder das trevas!'],
      ciclope_ancestral: ['EU... VI... O MUNDO... NASCER.', 'E VEREI... VOCÊ... MORRER.'],
      maldrak: ['Seis cristais... seis migalhas de esperança.', 'Eu devorei mil mundos antes deste. Eldoria será apenas mais um.', 'VENHA, HERÓI. QUEIME COMIGO.'],
    },
    bossPhase: {
      gorlak: 'Gorlak entra em fúria!',
      aranha_rainha: 'A Rainha chama todos os seus filhotes!',
      rei_troll: 'O Rei dos Trolls arranca uma rocha da montanha!',
      dragao_fogo: 'Ignarath levanta voo envolto em chamas!',
      dragao_gelo: 'Glacivorn invoca uma nevasca!',
      mago_supremo: 'Vorthak abre um portal para as trevas!',
      ciclope_ancestral: 'O olho do Ciclope Ancestral brilha com poder primordial!',
    },
    crystal: {
      terra: 'O Cristal da TERRA foi purificado! O poder da Terra se fortalece.',
      ar: 'O Cristal do AR foi purificado! Você aprendeu a magia do AR e o SALTO DUPLO.',
      fogo: 'O Cristal do FOGO foi purificado! O poder do Fogo se fortalece.',
      luz: 'O Cristal da LUZ foi purificado! Você aprendeu a magia da LUZ (cura).',
      raio: 'O Cristal do RAIO foi purificado! O poder do Raio se fortalece.',
      trevas: 'O Cristal da ESCURIDÃO foi purificado! Você aprendeu a magia das TREVAS.',
    },
    maldrakPhase: [
      'Maldrak abre as asas e alça voo! A arena começa a desmoronar!',
      'Os olhos de Maldrak ardem em vermelho. Ele absorve os seis elementos corrompidos!',
    ],
    ending: [
      { scene: 'fall', text: 'Com um último rugido, Maldrak, o Devorador de Mundos, desabou sobre o próprio covil.' },
      { scene: 'crystals', text: 'Os seis cristais brilharam juntos pela primeira vez em mil anos, e a corrupção se desfez como fumaça ao vento.' },
      { scene: 'sunrise', text: 'O sol nasceu sobre Eldoria. Florestas voltaram a florescer e as montanhas silenciaram.' },
      { scene: 'heroes', text: 'Os nomes dos heróis foram gravados no Santuário dos Elementos. E assim nasceu a lenda... DRAGON\'S LEGACY.' },
    ],
    credits: [
      ['DRAGON\'S LEGACY', 'A Lenda dos Seis Elementos'],
      ['Direção, design e programação', 'Desenvolvido com HTML5 Canvas + JavaScript'],
      ['Arte', 'Pixel art procedural gerada em código (motor esquelético 2D)'],
      ['Música e sons', 'Síntese em tempo real com Web Audio API'],
      ['Heróis', 'Cavaleiro · Arqueira · Mago · Espadachim · Domador de Dragões · Paladino'],
      ['Chefes', 'Gorlak · Aranha Rainha · Rei dos Trolls · Ignarath · Glacivorn · Vorthak · Ciclope Ancestral · Maldrak'],
      ['Agradecimentos', 'A todos que acreditam em lendas.'],
      ['', 'Obrigado por jogar!'],
    ],
  };
})();
