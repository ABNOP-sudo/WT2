const UI = {
  nation: 'germany',
  campNation: 'germany',
  selected: { germany: TANK_DB.germany[0].id, ussr: TANK_DB.ussr[0].id },
  selectedMission: { germany: 0, ussr: 0 },

  init() {
    // --- Вкладки меню ---
    document.querySelectorAll('#menu-tabs button').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#menu-tabs button').forEach(b => b.classList.toggle('active', b === btn));
        const v = btn.dataset.view;
        document.getElementById('view-battle').classList.toggle('hidden', v !== 'battle');
        document.getElementById('view-campaign').classList.toggle('hidden', v !== 'campaign');
        document.getElementById('view-settings').classList.toggle('hidden', v !== 'settings');
        Sfx.uiClick();
        if (v === 'campaign') this.renderCampaign();
        if (v === 'settings') this.renderSettings();
      });
    });

    // --- Свободный бой: нация и техника ---
    document.querySelectorAll('#nation-tabs button').forEach(btn => {
      btn.addEventListener('click', () => {
        this.nation = btn.dataset.nation;
        document.querySelectorAll('#nation-tabs button').forEach(b => b.classList.toggle('active', b === btn));
        Sfx.uiClick();
        this.renderTankGrid();
      });
    });

    document.getElementById('start-btn').addEventListener('click', () => {
      Sfx.init();
      Sfx.resume();
      Sfx.uiClick();
      G.startBattle(this.nation, this.selected[this.nation], null);
    });

    // --- Выбор самолёта игрока ---
    document.querySelectorAll('#plane-kind button').forEach(btn => {
      btn.addEventListener('click', () => {
        G.planeKind = btn.dataset.kind;
        document.querySelectorAll('#plane-kind button').forEach(b => b.classList.toggle('active', b === btn));
        Sfx.uiClick();
      });
    });

    // --- Результат ---
    document.getElementById('again-btn').addEventListener('click', () => {
      Sfx.uiClick();
      document.getElementById('result-overlay').classList.add('hidden');
      document.getElementById('menu').classList.remove('hidden');
      document.getElementById('hud').classList.add('hidden');
      G.state = 'menu';
      this.renderTankGrid();
      this.renderCampaign();
    });

    this.bindSettings();
    this.renderTankGrid();
    this.renderCampaign();
  },

  // ---------- Свободный бой ----------

  statBars(spec) {
    const armor = Math.min(100, (spec.armor.front + spec.armor.side) / 3.2);
    const dmg = Math.min(100, spec.gun.dmg / 3.4);
    const rof = Math.min(100, (12 / spec.gun.reload) * 8);
    const mob = Math.min(100, spec.speed / 2.2);
    const rows = [
      ['Броня', armor],
      ['Огневая мощь', dmg],
      ['Скорострельность', rof],
      ['Подвижность', mob]
    ];
    return rows.map(([label, v]) =>
      `<div class="card-tk"><div class="chk"><span>${label}</span></div><div class="b"><i style="width:${Math.round(v)}%"></i></div></div>`
    ).join('');
  },

  renderTankGrid() {
    const grid = document.getElementById('tank-grid');
    grid.innerHTML = '';
    const specs = TANK_DB[this.nation];
    const selId = this.selected[this.nation];
    for (const spec of specs) {
      const card = document.createElement('div');
      card.className = 'tank-card' + (spec.id === selId ? ' selected' : '');
      card.innerHTML = `
        <h3>${spec.name}</h3>
        <div class="cls">${spec.cls}</div>
        ${this.statBars(spec)}
      `;
      card.addEventListener('click', () => {
        this.selected[this.nation] = spec.id;
        Sfx.uiClick();
        this.renderTankGrid();
      });
      grid.appendChild(card);
    }

    const sel = specs.find(s => s.id === this.selected[this.nation]);
    document.getElementById('detail-inner').innerHTML = `
      <b>${sel.name}</b>
      <div class="drow">Броня корпуса: <span>${sel.armor.front} / ${sel.armor.side} / ${sel.armor.rear} мм</span> ·
      Башня: <span>${sel.armor.turretF} / ${sel.armor.turretS} мм</span></div>
      <div class="drow">Орудие: <span>${sel.gun.pen} мм пробития</span> · <span>${sel.gun.dmg} урона</span> ·
      перезарядка <span>${sel.gun.reload.toFixed(1)} с</span> · боезапас <span>${sel.gun.ammo}</span></div>
      <div class="drow">Экипаж: <span>${sel.crew} чел.</span>${sel.aa ? ' · <span>Зенитная установка: ' + sel.aa.label + '</span>' : ''}</div>
      <div class="drow" style="margin-top:4px">${sel.desc}</div>
    `;

    const db = PLANE_DB[this.nation];
    document.getElementById('airfighter-info').textContent = '✈ Истребитель: ' + db.fighter.name + ' — патрулирует, сбивает самолёты и штурмует наземные цели';
    document.getElementById('airbomber-info').textContent = '✈ Бомбардировщик: ' + db.bomber.name + ` — несёт ${db.bomber.bombs} бомбы (${db.bomber.bombDmg} урона, радиус ${db.bomber.bombRadius})`;
  },

  // ---------- Кампания ----------

  renderCampaign() {
    CAMP.ensurePerks();
    const tabs = document.querySelectorAll('#camp-nation-tabs button');
    tabs.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.nation === this.campNation);
      btn.onclick = () => { this.campNation = btn.dataset.nation; Sfx.uiClick(); this.renderCampaign(); };
    });

    // Прогресс и опыт
    const done = CAMP.save.done[this.campNation];
    document.getElementById('camp-progress').innerHTML =
      `Пройдено миссий: <b>${done} / ${MISSIONS.length}</b> · Опыт: <b>${CAMP.xp}</b> (всего ${CAMP.totalXp})`;

    // Миссии
    const list = document.getElementById('mission-list');
    list.innerHTML = '';
    MISSIONS.forEach((ms, i) => {
      const unlocked = CAMP.isUnlocked(this.campNation, i);
      const isSel = this.selectedMission[this.campNation] === i;
      const div = document.createElement('div');
      div.className = 'mission' + (unlocked ? '' : ' locked') + (isSel && unlocked ? ' selected' : '');
      div.innerHTML = `
        <div class="m-head"><span class="m-num">${i + 1}</span><b>${ms.name}</b>${unlocked ? '' : '<span class="m-lock">🔒</span>'}</div>
        <div class="m-brief">${ms.brief}</div>
        <div class="m-meta">Противник: ${ms.p.enemy} · Свои: ${ms.p.allies}${ms.p.aa ? ' · +зенитчик' : ''} · Налёты каждые ~${ms.p.wave}с · Опыт ×${ms.p.xp}</div>
      `;
      if (unlocked) {
        div.addEventListener('click', () => {
          this.selectedMission[this.campNation] = i;
          Sfx.uiClick();
          this.renderCampaign();
        });
      }
      list.appendChild(div);
    });

    // Прокачка
    const perks = document.getElementById('perks-panel');
    perks.innerHTML = '';
    for (const p of PERKS) {
      const lvl = CAMP.save.perks[p.id];
      const maxed = lvl >= p.max;
      const cost = perkCost(lvl);
      let pips = '';
      for (let i = 0; i < p.max; i++) pips += `<span class="pip${i < lvl ? ' on' : ''}"></span>`;
      const row = document.createElement('div');
      row.className = 'perk';
      row.innerHTML = `
        <div class="perk-l">
          <b>${p.icon} ${p.name}</b> ${pips}
          <div class="perk-desc">${p.desc}</div>
        </div>
        <button class="perk-buy" ${maxed || CAMP.xp < cost ? 'disabled' : ''}>
          ${maxed ? 'МАКС' : cost + ' XP'}
        </button>
      `;
      const btn = row.querySelector('.perk-buy');
      if (!maxed) {
        btn.addEventListener('click', () => {
          if (CAMP.spend(p.id)) { Sfx.uiBuy(); this.renderCampaign(); }
        });
      }
      perks.appendChild(row);
    }
  },

  startCampaignMission() {
    const idx = this.selectedMission[this.campNation];
    if (!CAMP.isUnlocked(this.campNation, idx)) return;
    Sfx.init();
    Sfx.resume();
    Sfx.uiClick();
    this.nation = this.campNation;
    G.startBattle(this.campNation, this.selected[this.campNation], idx);
  },

  // ---------- Настройки ----------

  renderSettings() {
    const d = SET.data;
    const q = document.getElementById('set-quality');
    q.value = d.quality;
    const s = document.getElementById('set-sens');
    s.value = d.sensitivity;
    document.getElementById('sens-val').textContent = Number(d.sensitivity).toFixed(2);
    const v = document.getElementById('set-vol');
    v.value = d.volume;
    document.getElementById('vol-val').textContent = Math.round(d.volume * 100) + '%';
    document.getElementById('set-shake').checked = d.shake;
    document.getElementById('set-shadows').checked = d.shadows;
    document.getElementById('set-xp-info').textContent = `Всего опыта заработано: ${CAMP.totalXp}`;
  },

  bindSettings() {
    document.getElementById('set-quality').addEventListener('change', e => {
      SET.data.quality = e.target.value; SET.save(); Sfx.uiClick();
    });
    document.getElementById('set-sens').addEventListener('input', e => {
      SET.data.sensitivity = parseFloat(e.target.value);
      document.getElementById('sens-val').textContent = SET.data.sensitivity.toFixed(2);
      SET.save();
    });
    document.getElementById('set-vol').addEventListener('input', e => {
      SET.data.volume = parseFloat(e.target.value);
      document.getElementById('vol-val').textContent = Math.round(SET.data.volume * 100) + '%';
      SET.save();
    });
    document.getElementById('set-shake').addEventListener('change', e => {
      SET.data.shake = e.target.checked; SET.save();
    });
    document.getElementById('set-shadows').addEventListener('change', e => {
      SET.data.shadows = e.target.checked; SET.save();
    });
    document.getElementById('reset-progress').addEventListener('click', () => {
      if (confirm('Сбросить весь прогресс кампании и опыт?')) {
        CAMP.reset();
        this.renderSettings();
        this.renderCampaign();
      }
    });
    document.getElementById('camp-start-btn').addEventListener('click', () => this.startCampaignMission());
  },

  // ---------- HUD ----------

  updateHUD(g) {
    const tu = document.getElementById('tickets-ussr-fill');
    const tg = document.getElementById('tickets-germany-fill');
    tu.style.width = (g.tickets.ussr / g.startTickets * 100) + '%';
    tg.style.width = (g.tickets.germany / g.startTickets * 100) + '%';
    document.getElementById('tickets-ussr-n').textContent = Math.max(0, Math.round(g.tickets.ussr));
    document.getElementById('tickets-germany-n').textContent = Math.max(0, Math.round(g.tickets.germany));

    const ring = document.getElementById('cap-ring');
    ring.style.borderColor = g.cap.owner === 'ussr' ? '#d8635a' : (g.cap.owner === 'germany' ? '#c9cfbf' : '#8b8d7c');
    ring.style.color = g.cap.owner === 'ussr' ? '#ff9c92' : (g.cap.owner === 'germany' ? '#fff' : '#b6bda8');

    // Кнопка самолёта
    const pbtn = document.getElementById('plane-btn');
    if (pbtn) {
      if (g.playerMode === 'plane') {
        pbtn.textContent = 'ТАНК';
        pbtn.classList.add('active');
        pbtn.classList.remove('cooldown');
      } else if (g.planeCd > 0) {
        pbtn.textContent = '✈ ' + Math.ceil(g.planeCd);
        pbtn.classList.add('cooldown');
        pbtn.classList.remove('active');
      } else {
        pbtn.textContent = '✈ ' + (g.planeKind === 'bomber' ? 'БОМБЕР' : 'ИСТРЕБ');
        pbtn.classList.remove('cooldown', 'active');
      }
    }

    const inPlane = g.playerMode === 'plane' && g.playerPlane && g.playerPlane.alive;
    const unit = inPlane ? g.playerPlane : g.player;
    if (!unit) return;

    document.getElementById('panel-tank-name').textContent =
      inPlane ? '✈ ' + unit.spec.name.split(' (')[0] : unit.spec.name;
    document.getElementById('panel-speed').textContent =
      inPlane ? Math.round(unit.spec.speed * unit.throttle / 5) + ' км/ч' : Math.round(Math.abs(unit.speed) / 5) + ' км/ч';

    const crewRow = document.getElementById('crew-row');
    if (inPlane) {
      crewRow.innerHTML = `<div class="crew-ico">✈</div>`;
    } else {
      let crewHtml = '';
      for (let i = 0; i < unit.spec.crew; i++) {
        crewHtml += `<div class="crew-ico${i < unit.crewAlive ? '' : ' dead'}">●</div>`;
      }
      crewRow.innerHTML = crewHtml;
    }

    const mRow = {
      fire: document.getElementById('mod-fire'),
      track: document.getElementById('mod-track'),
      engine: document.getElementById('mod-engine'),
      gun: document.getElementById('mod-gun')
    };
    if (inPlane) {
      mRow.fire.className = 'mod' + (unit.hp < unit.maxHp * 0.35 ? ' fire-on' : '');
      mRow.track.className = 'mod on';
      mRow.track.textContent = 'САМОЛЁТ';
      mRow.engine.className = 'mod' + (unit.hp < unit.maxHp * 0.6 ? ' on' : '');
      mRow.engine.textContent = 'МОТОР';
      mRow.gun.className = 'mod';
      mRow.gun.textContent = unit.spec.bombs ? 'БОМБЕР' : 'ИСТРЕБИТЕЛЬ';
    } else {
      mRow.track.textContent = 'ГУСЕНИЦА';
      mRow.engine.textContent = 'ДВИГАТЕЛЬ';
      mRow.gun.textContent = 'ОРУДИЕ';
      mRow.fire.className = 'mod' + (unit.modules.fireTime > 0 ? ' fire-on' : '');
      mRow.track.className = 'mod' + (unit.modules.trackTime > 0 ? ' on' : '');
      mRow.engine.className = 'mod' + (unit.modules.engine ? ' on' : '');
      mRow.gun.className = 'mod' + (unit.modules.gunTime > 0 ? ' on' : '');
    }

    const hpFrac = U.clamp(unit.hp / (inPlane ? unit.maxHp : unit.spec.hp), 0, 1);
    const hpFill = document.getElementById('hp-fill');
    hpFill.style.width = (hpFrac * 100) + '%';
    hpFill.className = hpFrac < 0.3 ? 'low' : '';
    document.getElementById('hp-n').textContent = Math.max(0, Math.round(unit.hp)) + ' / ' + Math.round(inPlane ? unit.maxHp : unit.spec.hp);

    const ammoEl = document.getElementById('ammo-n');
    const rf = document.getElementById('reload-fill');
    if (inPlane) {
      ammoEl.textContent = 'Бомбы: ' + unit.bombs;
      if (unit.dropCd > 0) {
        rf.className = '';
        rf.style.width = (100 * (1 - unit.dropCd / 0.55)) + '%';
      } else {
        rf.className = 'ready';
        rf.style.width = '100%';
      }
    } else {
      ammoEl.textContent = 'БП: ' + unit.ammo;
      if (unit.reload <= 0) {
        rf.className = 'ready';
        rf.style.width = '100%';
      } else {
        rf.className = '';
        rf.style.width = (100 * (1 - unit.reload / (unit.spec.gun.reload * unit.reloadMult()))) + '%';
      }
    }

    const dt2 = document.getElementById('death-overlay');
    if (unit.alive || inPlane) {
      dt2.classList.add('hidden');
    } else if (g.state === 'battle') {
      dt2.classList.remove('hidden');
      document.getElementById('respawn-t').textContent = Math.ceil(g.respawnTimer);
    }
  },

  showResult(g) {
    const win = g.winner === g.playerNation;
    const title = document.getElementById('result-title');
    title.textContent = win ? 'ПОБЕДА!' : 'ПОРАЖЕНИЕ';
    title.className = win ? 'win' : 'lose';

    let campLine = '';
    if (g.mission) {
      campLine = win
        ? `<br>Миссия «${g.mission.name}» выполнена! Начислено опыта: <b>+${g.endXp}</b>`
        : `<br>Миссия не выполнена. Частичный опыт: <b>+${g.endXp}</b>`;
    } else {
      campLine = `<br>Заработано опыта: <b>+${g.endXp}</b>`;
    }

    document.getElementById('result-stats').innerHTML =
      `Очки прочности: <b>${g.playerNation === 'ussr' ? 'СССР ' + Math.max(0, Math.round(g.tickets.ussr)) : 'Германия ' + Math.max(0, Math.round(g.tickets.germany))}</b><br>` +
      `Фраги: <b>${g.playerKills}</b> · Нанесено урона: <b>${g.playerDamage}</b> · Время боя: <b>${Math.floor(g.time / 60)}:${String(Math.floor(g.time % 60)).padStart(2, '0')}</b>` +
      campLine;
    document.getElementById('result-overlay').classList.remove('hidden');
  }
};
