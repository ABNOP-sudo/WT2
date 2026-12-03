/* Настройки игры: качество, чувствительность, громкость. Сохранение в localStorage. */
const SET = {
  key: 'steel_storms_settings_v1',
  data: {
    quality: 'auto',      // auto | low | medium | high
    sensitivity: 1.0,     // 0.5 .. 2.0
    volume: 0.7,          // 0 .. 1
    shake: true,          // тряска экрана
    shadows: true         // тени (можно отключить отдельно от качества)
  },
  quality: 'high',
  caps: {},

  load() {
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) {
        const parsed = JSON.parse(raw);
        for (const k in this.data) {
          if (parsed[k] !== undefined) this.data[k] = parsed[k];
        }
      }
    } catch (e) { /* приватный режим и т.п. */ }
    this.apply();
  },

  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) {}
    this.apply();
  },

  apply() {
    let q = this.data.quality;
    if (q === 'auto') {
      const touch = ('ontouchstart' in window) || (window.navigator && window.navigator.maxTouchPoints > 0);
      q = touch ? 'medium' : 'high';
    }
    this.quality = q;
    this.caps = {
      low:    { particles: 150, decals: 0,   shadowLvl: 0, dpr: 1,    planeTrail: false },
      medium: { particles: 320, decals: 240, shadowLvl: 1, dpr: 1.5,  planeTrail: true },
      high:   { particles: 520, decals: 520, shadowLvl: 2, dpr: 2.25, planeTrail: true }
    }[q] || { particles: 320, decals: 240, shadowLvl: 1, dpr: 1.5, planeTrail: true };
    if (typeof Sfx !== 'undefined' && Sfx.setVolume) Sfx.setVolume(this.data.volume);
  },

  // Множитель отклика сенсорного стика
  get sens() { return this.data.sensitivity; }
};
