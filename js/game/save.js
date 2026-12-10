/* =========================================================================
 * Jogo: salvamento (localStorage) do progresso e das configurações.
 * - Salvamento manual nos santuários e automático após chefes, missões
 *   importantes, habilidades aprendidas e a escolha da divindade.
 * - Nova Jornada+: a campanha anterior fica arquivada (não é apagada).
 * ========================================================================= */
(function () {
  const KEY = 'dragonslegacy_save_v1';
  const SKEY = 'dragonslegacy_settings_v1';
  const AKEY = 'dragonslegacy_arquivo_v1';
  const Save = (DL.Save = { lastAuto: 0, autoMsg: '', autoT: 0, autoFail: false });

  Save.has = function () {
    try { return !!localStorage.getItem(KEY); } catch (e) { return false; }
  };
  Save.write = function () {
    if (!DL.profile) return false;
    try {
      DL.profile.savedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(DL.profile));
      Save.autoFail = false;
      Save.autoT = Math.max(Save.autoT, 1.2);
      return true;
    } catch (e) {
      // armazenamento cheio ou bloqueado: o jogador precisa saber que o progresso não foi guardado
      console.warn('Falha ao salvar', e);
      Save.autoFail = true;
      Save.autoMsg = 'Não foi possível salvar (armazenamento do navegador cheio ou bloqueado)';
      Save.autoT = 4;
      return false;
    }
  };
  /** Salvamento automático com aviso discreto no canto da tela. */
  Save.autosave = function (why) {
    if (!DL.profile) return false;
    const ok = Save.write();
    if (ok) { Save.autoMsg = why || 'Progresso salvo'; Save.autoT = 2.6; if (DL.Audio) DL.Audio.sfx('save2', 0.5); }
    return ok;
  };
  Save.load = function () {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const p = JSON.parse(raw);
      // garante campos de versões futuras
      const fresh = DL.Prog.newProfile(p.active || 'cavaleiro');
      for (const k in fresh) if (p[k] === undefined) p[k] = fresh[k];
      for (const id of DL.HERO_ORDER) if (!p.heroes[id]) p.heroes[id] = fresh.heroes[id];
      for (const R of DL.REGIONS) if (!p.regions[R.id]) p.regions[R.id] = fresh.regions[R.id];
      return DL.Prog.migrate(p);
    } catch (e) {
      console.warn('Save corrompido', e);
      return null;
    }
  };
  Save.erase = function () { try { localStorage.removeItem(KEY); } catch (e) { /* sem armazenamento */ } };
  Save.summary = function () {
    const p = Save.load();
    if (!p) return null;
    const h = p.heroes[p.active];
    const god = p.divine && DL.GODS[p.divine.god] ? DL.GODS[p.divine.god].name : null;
    return { hero: DL.HEROES[p.active].name, lvl: h.lvl, region: DL.region(p.region).name, time: p.stats.time, god, ngp: p.ngp || 0, finished: !!p.finished };
  };

  // ---- Arquivo de campanhas (Nova Jornada+) -------------------------------------------------
  Save.archive = function (p) {
    try {
      const list = Save.archived();
      list.push({ at: Date.now(), ngp: p.ngp || 0, god: p.divine ? p.divine.god : null, hero: p.active, lvl: p.heroes[p.active].lvl, time: p.stats.time, data: p });
      while (list.length > 6) list.shift();
      // campanhas inteiras ocupam espaço: se o navegador recusar, descarta as mais antigas
      // em vez de perder a mais recente (o salvamento principal divide o mesmo espaço)
      while (list.length) {
        try {
          localStorage.setItem(AKEY, JSON.stringify(list));
          return true;
        } catch (e) {
          if (list.length === 1) throw e;
          list.shift();
        }
      }
      return false;
    } catch (e) { console.warn('Falha ao arquivar', e); return false; }
  };
  Save.archived = function () {
    try { return JSON.parse(localStorage.getItem(AKEY) || '[]'); } catch (e) { return []; }
  };

  DL.settings = { music: 0.5, sfx: 0.75, shake: true, numbers: true, fps: false, quality: 2, cinematic: true, weather: true, aim: 0.5 };
  Save.loadSettings = function () {
    try {
      const s = JSON.parse(localStorage.getItem(SKEY) || '{}');
      Object.assign(DL.settings, s);
    } catch (e) { /* padrão */ }
    Save.applySettings();
  };
  Save.saveSettings = function () {
    try { localStorage.setItem(SKEY, JSON.stringify(DL.settings)); } catch (e) { /* ignora */ }
    Save.applySettings();
  };
  Save.applySettings = function () {
    DL.Audio.setVolume(DL.settings.music, DL.settings.sfx);
    DL.FX.shakeEnabled = DL.settings.shake;
    DL.FX.numbers = DL.settings.numbers;
    DL.FX.setQuality(DL.settings.quality);
    DL.FX.cinematic = DL.settings.cinematic;
  };
})();
