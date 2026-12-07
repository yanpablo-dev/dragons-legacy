/* =========================================================================
 * Jogo: salvamento (localStorage) do progresso e das configurações.
 * ========================================================================= */
(function () {
  const KEY = 'dragonslegacy_save_v1';
  const SKEY = 'dragonslegacy_settings_v1';
  const Save = (DL.Save = {});

  Save.has = function () {
    try { return !!localStorage.getItem(KEY); } catch (e) { return false; }
  };
  Save.write = function () {
    if (!DL.profile) return false;
    try {
      DL.profile.savedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(DL.profile));
      return true;
    } catch (e) {
      console.warn('Falha ao salvar', e);
      return false;
    }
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
      return p;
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
    return { hero: DL.HEROES[p.active].name, lvl: h.lvl, region: DL.region(p.region).name, time: p.stats.time };
  };

  DL.settings = { music: 0.5, sfx: 0.75, shake: true, numbers: true, fps: false };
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
  };
})();
