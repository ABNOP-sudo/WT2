/* Кампания: миссии, опыт, прокачка экипажа. Сохранение в localStorage. */

const PERKS = [
  {
    id: 'gunner', name: 'Орудейный', icon: '🎯', max: 3,
    desc: 'Перезарядка −7% и разброс −10% за уровень'
  },
  {
    id: 'driver', name: 'Механик-водитель', icon: '⚙️', max: 3,
    desc: 'Скорость +5% и поворот +7% за уровень'
  },
  {
    id: 'commander', name: 'Командир', icon: '🎖️', max: 3,
    desc: 'Скорость башни +10% и точность наводки за уровень'
  }
];

function perkCost(lvl) { return 300 + lvl * 350; } // уровень 1: 300, 2: 650, 3: 1000

const MISSIONS = [
  {
    name: 'Учебный бой',
    brief: 'Разведка боем. Противник выставил только лёгкие силы. Идеально, чтобы освоиться.',
    p: { tickets: 500, enemy: 3, allies: 3, pool: 'light', wave: 40, aa: false, xp: 1.0 }
  },
  {
    name: 'Оборона переправы',
    brief: 'Держим точку А на переправе. Авиация противника уже в воздухе.',
    p: { tickets: 560, enemy: 4, allies: 3, pool: 'mixed', wave: 30, aa: false, xp: 1.1 }
  },
  {
    name: 'Контрудар',
    brief: 'Враг перешёл в наступление средними танками. Отбей атаку и контратакуй.',
    p: { tickets: 600, enemy: 4, allies: 4, pool: 'mixed', wave: 27, aa: false, xp: 1.2 }
  },
  {
    name: 'Высота 207',
    brief: 'На высоте окопались ПТ-САУ противника. Осторожно: засады и длинные стволы.',
    p: { tickets: 650, enemy: 5, allies: 4, pool: 'td', wave: 30, aa: true, xp: 1.3 }
  },
  {
    name: 'Стальной кулак',
    brief: 'Тяжёлые танки врага идут в авангарде. Бей в борта, не подставляй лоб.',
    p: { tickets: 700, enemy: 5, allies: 4, pool: 'heavy', wave: 28, aa: true, xp: 1.45 }
  },
  {
    name: 'Крылья возмездия',
    brief: 'Массированные налёты авиации! Зенитчики приданы вашей роте — держитесь.',
    p: { tickets: 700, enemy: 5, allies: 4, pool: 'airdef', wave: 15, aa: true, xp: 1.6 }
  },
  {
    name: 'Тигры у реки',
    brief: 'Лобовое столкновение с тяжёлой техникой у брода. Это будет жарко.',
    p: { tickets: 760, enemy: 6, allies: 5, pool: 'heavy', wave: 24, aa: true, xp: 1.8 }
  },
  {
    name: 'Последний рубеж',
    brief: 'У врага осталось одно наступление — и всё оно идёт на нас. Выдержи удар.',
    p: { tickets: 820, enemy: 6, allies: 5, pool: 'elite', wave: 18, aa: true, xp: 2.1 }
  }
];

// Индексы техники из TANK_DB нации по типам пула
const MISSION_POOLS = {
  light: [0, 0, 1, 0, 1],
  mixed: [0, 1, 1, 3, 0, 1],
  td:    [3, 3, 5, 1, 3, 5],
  heavy: [1, 2, 4, 1, 2, 4],
  airdef: [0, 1, 3, 6, 1, 0],
  elite: [1, 2, 4, 5, 6, 2, 4]
};

const CAMP = {
  key: 'steel_storms_campaign_v1',
  save: {
    xp: 0,
    spentXp: 0,
    done: { germany: 0, ussr: 0 },   // сколько миссий пройдено на каждой нации
    best: {}                          // лучший результат: 'germany:2' -> kills
  },

  load() {
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.xp === 'number') this.save.xp = parsed.xp;
        if (typeof parsed.spentXp === 'number') this.save.spentXp = parsed.spentXp;
        if (parsed.done) this.save.done = Object.assign(this.save.done, parsed.done);
        if (parsed.best) this.save.best = parsed.best;
      }
    } catch (e) {}
  },

  persist() {
    try { localStorage.setItem(this.key, JSON.stringify(this.save)); } catch (e) {}
  },

  reset() {
    this.save = { xp: 0, spentXp: 0, done: { germany: 0, ussr: 0 }, best: {} };
    this.persist();
  },

  // Свободный опыт (заработанное минус потраченное)
  get xp() { return Math.max(0, this.save.xp - this.save.spentXp); },
  get totalXp() { return this.save.xp; },

  addXp(n) { this.save.xp += Math.round(n); this.persist(); },

  spend(perkId) {
    const def = PERKS.find(p => p.id === perkId);
    if (!def) return false;
    const lvl = this.save.perks && this.save.perks[perkId];
    if (lvl === undefined) return false;
    if (lvl >= def.max) return false;
    const cost = perkCost(lvl);
    if (this.xp < cost) return false;
    this.save.spentXp += cost;
    this.save.perks[perkId] = lvl + 1;
    this.persist();
    return true;
  },

  ensurePerks() {
    if (!this.save.perks) this.save.perks = { gunner: 0, driver: 0, commander: 0 };
    for (const p of PERKS) if (!this.save.perks[p.id]) this.save.perks[p.id] = 0;
  },

  missionDone(nation, idx) {
    if (idx + 1 > this.save.done[nation]) this.save.done[nation] = idx + 1;
    this.persist();
  },

  isUnlocked(nation, idx) { return idx <= this.save.done[nation]; },

  // Множители от прокачки для танка игрока
  gunnerLvl()  { return (this.save.perks && this.save.perks.gunner) || 0; },
  driverLvl()  { return (this.save.perks && this.save.perks.driver) || 0; },
  commanderLvl() { return (this.save.perks && this.save.perks.commander) || 0; }
};
