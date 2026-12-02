'use strict';

(() => {
  const { colors, lighthouse, nearbyThreats, points, turn } = LIGHTKEEPER;
  const mono = '"DejaVu Sans Mono", Consolas, monospace';
  const display = '"Arial Black", "DejaVu Sans", system-ui, sans-serif';
  const skillBoxes = [['fleet', 'Z FLEET', colors.amber], ['frost', 'X FROST', '#a7eaff'], ['burn', 'C BURN', '#ffb574']];

  function writeText(ctx, value, x, y, options = {}) {
    ctx.save();
    ctx.font = (options.weight || 700) + ' ' + (options.size || 16) + 'px ' + (options.face || mono);
    ctx.textAlign = options.align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = options.color || colors.cream;
    if (options.track) ctx.letterSpacing = options.track + 'px';
    if (options.stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = options.stroke;
      ctx.strokeStyle = '#061218';
      ctx.strokeText(value, x, y);
    }
    ctx.fillText(value, x, y);
    ctx.restore();
  }

  function cutPanel(ctx, x, y, w, h, trim, fill, edge) {
    ctx.beginPath();
    ctx.moveTo(x + trim, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - trim);
    ctx.lineTo(x + w - trim, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + trim);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawLanterns(ctx, lives) {
    for (let index = 0; index < 3; index++) {
      const on = index < lives;
      ctx.save();
      ctx.translate(57 + index * 38, 63);
      ctx.strokeStyle = on ? '#fdd18b' : '#4b6a70';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-4, -12, 8, 5);
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(9, -6);
      ctx.lineTo(11, 12);
      ctx.lineTo(7, 16);
      ctx.lineTo(-7, 16);
      ctx.lineTo(-11, 12);
      ctx.closePath();
      ctx.fillStyle = on ? '#593e2b' : '#0b222a';
      ctx.fill();
      ctx.stroke();
      if (on) {
        ctx.shadowBlur = 13;
        ctx.shadowColor = '#ffac54';
        ctx.fillStyle = '#fff1be';
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(4, 7);
        ctx.lineTo(0, 12);
        ctx.lineTo(-4, 7);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawHeatMeter(ctx, world) {
    const beam = world.beam;
    const color = beam.heat > .76 ? colors.coral : colors.amber;
    const status = beam.blackout > 0 ? beam.blackout.toFixed(1) + 's OFF' : Math.round(beam.heat * 100) + '%';
    writeText(ctx, 'BEAM HEAT', 663, 109, { size: 15, color: colors.muted, track: 1 });
    writeText(ctx, status, 966, 109, { size: 17, align: 'right', color });
    for (let i = 0; i < 16; i++) {
      const x = 663 + i * 19.05;
      ctx.fillStyle = '#1e363c';
      ctx.fillRect(x, 119, 16, 7);
      ctx.fillStyle = color;
      ctx.fillRect(x, 119, 16 * Math.max(0, Math.min(1, beam.heat * 16 - i)), 7);
    }
  }

  function drawQuotaMeter(ctx, world) {
    const quota = world.difficulty.quota;
    writeText(ctx, 'SHIPS SAVED', 314, 109, { size: 15, color: colors.muted, track: 1 });
    writeText(ctx, world.saved + '/' + quota, 529, 109, { size: 17, align: 'right', color: colors.foam });
    for (let i = 0; i < quota; i++) {
      const span = 306 / quota;
      ctx.fillStyle = i < world.saved ? colors.foam : '#1e363c';
      ctx.fillRect(314 + i * span, 119, span - 4, 7);
    }
  }

  function drawMineReadiness(ctx, world) {
    const full = world.mines.length >= 2;
    const cooling = world.mineCd > 0;
    const color = full || cooling ? colors.muted : colors.amber;
    ctx.save();
    if (full) ctx.globalAlpha = .55;
    cutPanel(ctx, 876, 682, 34, 34, 0, '#284043', color);
    writeText(ctx, 'T', 893, cooling ? 697 : 704, { size: 15, align: 'center', color });
    if (cooling) {
      writeText(ctx, Math.ceil(world.mineCd) + 's', 893, 711, { size: 10, align: 'center', color: colors.muted });
    }
    ctx.restore();
  }

  function drawSkillBar(ctx, world) {
    drawMineReadiness(ctx, world);
    writeText(ctx, 'CHG', 920, 703, { size: 12, color: colors.muted });
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(950 + 18 * i, 699, 5, 0, turn);
      ctx.strokeStyle = colors.amber;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      if (i < world.charges) {
        ctx.fillStyle = colors.amber;
        ctx.fill();
      }
    }
    skillBoxes.forEach(([key, label, color], i) => {
      const x = 1004 + i * 74;
      const { cd, max } = world.skills[key];
      ctx.save();
      if (world.charges === 0) ctx.globalAlpha = .55;
      cutPanel(ctx, x, 682, 64, 34, 0, '#284043', color);
      if (cd > 0) {
        ctx.fillStyle = '#0b1d24';
        ctx.fillRect(x + 1, 683, 62 * cd / max, 32);
        writeText(ctx, Math.ceil(cd) + 's', x + 32, 711, { size: 12, align: 'center', color: colors.muted });
      }
      writeText(ctx, label, x + 32, cd > 0 ? 696 : 704, { size: 12, align: 'center', color });
      ctx.restore();
    });
  }

  function drawBuffStatus(ctx, world) {
    const status = [];
    if (world.burnTime > 0) status.push(['BURN ' + world.burnTime.toFixed(1) + 's', colors.amber]);
    if (world.freezeTime > 0) status.push(['FREEZE ' + world.freezeTime.toFixed(1) + 's', '#a7eaff']);
    if (world.escorts.length) {
      const seconds = Math.ceil(Math.max(...world.escorts.map(boat => boat.life)));
      status.push(['ESCORT x' + world.escorts.length + ' - ' + seconds + 's', colors.foam]);
    }
    if (!status.length) return;
    ctx.save();
    ctx.font = '700 15px ' + mono;
    const divider = '  -  ';
    let x = 640 - ctx.measureText(status.map(([label]) => label).join(divider)).width / 2;
    status.forEach(([label, color], i) => {
      if (i > 0) {
        writeText(ctx, divider, x, 703, { size: 15, color: colors.muted });
        x += ctx.measureText(divider).width;
      }
      writeText(ctx, label, x, 703, { size: 15, color });
      x += ctx.measureText(label).width;
    });
    ctx.restore();
  }

  function drawTowerLevel(ctx, level) {
    writeText(ctx, 'TOWER', 170, 34, { size: 15, color: colors.muted, track: 2 });
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(170 + i * 16, 63, 5, 0, turn);
      if (level > i) {
        ctx.fillStyle = colors.amber;
        ctx.fill();
      } else {
        ctx.strokeStyle = colors.muted;
        ctx.stroke();
      }
    }
    writeText(ctx, 'LV ' + level, 218, 68, { size: 13 });
  }

  function drawLampMeter(ctx, durability) {
    writeText(ctx, 'LAMP', 545, 104, { size: 12, color: colors.muted });
    ctx.fillStyle = '#1e363c';
    ctx.fillRect(580, 98, 75, 7);
    ctx.fillStyle = '#ffd573';
    ctx.fillRect(580, 98, 75 * durability / 100, 7);
  }

  function drawHud(ctx, world, best) {
    const threats = nearbyThreats(world);
    ctx.fillStyle = '#08191f';
    ctx.fillRect(0, 0, 1280, 143);
    ctx.fillRect(0, 674, 1280, 46);
    ctx.fillStyle = '#34565a';
    ctx.fillRect(0, 142, 1280, 1);
    ctx.fillRect(0, 674, 1280, 1);
    ctx.fillStyle = '#203b40';
    ctx.fillRect(308, 92, 664, 1);
    ctx.fillRect(639, 110, 1, 17);

    writeText(ctx, 'LANTERNS', 44, 34, { size: 15, color: colors.muted, track: 2 });
    drawLanterns(ctx, world.lives);
    drawTowerLevel(ctx, world.towerLevel);
    writeText(ctx, 'SCORE', 640, 30, { size: 16, align: 'center', color: colors.amber, track: 5 });
    writeText(ctx, String(world.score).padStart(6, '0'), 640, 80,
      { size: 53, align: 'center', track: 2 });
    writeText(ctx, 'WAVE', 1236, 34, { size: 16, align: 'right', color: colors.muted, track: 3 });
    writeText(ctx, String(world.wave).padStart(2, '0'), 1240, 79,
      { size: 48, align: 'right', color: colors.cream });
    writeText(ctx, 'HI ' + String(Math.max(best, world.ended ? world.score : 0)).padStart(6, '0'), 1240, 104,
      { size: 13, align: 'right', color: colors.muted, track: 2 });
    const { power, range, rate } = world.upgrades;
    writeText(ctx, 'UPGRADES PWR ' + power + ' · RNG ' + range + ' · RTE ' + rate,
      44, 104, { size: 12, color: colors.muted });
    writeText(ctx, 'WRAITHS NEAR ×' + threats, 44, 119,
      { size: 18, color: threats ? colors.coral : colors.muted });
    writeText(ctx, 'BURNED ' + world.burned, 44, 137, { size: 13, color: colors.muted });
    writeText(ctx, world.rippleUnlocked ? '· RIPPLE ON' : '· RIPPLE LOCKED', 130, 137,
      { size: 13, color: world.rippleUnlocked ? colors.amber : colors.muted });

    writeText(ctx, 'GRAZE ' + world.grazes, 1117, 119, { size: 23, align: 'right', color: colors.foam });
    const active = world.comboTime > 0 && world.combo > 1;
    if (active) {
      writeText(ctx, 'COMBO ×' + world.combo, 1236, 119, { size: 20, align: 'right', color: colors.amber });
      ctx.fillStyle = colors.amber;
      ctx.fillRect(1236 - 104 * world.comboTime / 4, 125, 104 * world.comboTime / 4, 2);
    }

    drawQuotaMeter(ctx, world);
    drawLampMeter(ctx, world.durability);
    drawHeatMeter(ctx, world);
    writeText(ctx, 'AIM  MOUSE / ← →', 36, 703, { size: 15, color: colors.muted });
    writeText(ctx, 'FOCUS  HOLD LMB / SPACE', 218, 703, { size: 15, color: colors.cream });
    drawBuffStatus(ctx, world);
    drawSkillBar(ctx, world);
  }

  function drawFloaters(ctx, world) {
    const placements = [];
    for (const floater of world.floaters) {
      const { x, kind } = floater;
      let y = floater.y;
      while (placements.some(other => Math.abs(other.x - x) < 145 && Math.abs(other.y - y) < 44)) y += 46;
      if (y > 628) continue;
      placements.push({ x, y });
      const color = kind === 'rescue' ? colors.foam : kind === 'danger' ? colors.coral : colors.amber;
      ctx.save();
      ctx.globalAlpha = Math.min(1, floater.life * 2.7);
      writeText(ctx, floater.value, x, y, { size: 28, color, align: 'center', stroke: 5 });
      writeText(ctx, floater.detail, x, y + 18, { size: 12, color, align: 'center', stroke: 4 });
      ctx.restore();
    }
  }

  function drawAlerts(ctx, world) {
    const notice = world.notice;
    const y = 612;
    const phaseNotice = notice?.title.startsWith('FOG MOTHER — PHASE ');
    let noticeX = lighthouse.x;
    if (world.boss && (!notice || notice.kind !== 'danger' || notice.life <= 0 ||
      notice.title === world.boss.bossName || phaseNotice)) {
      const boss = world.boss;
      const x = 470;
      cutPanel(ctx, x, y, 340, 52, 10, '#201929', '#925067');
      writeText(ctx, '⚠  ' + boss.bossName, x + 18, y + 23, { size: 19, color: boss.bossColor, track: 2 });
      const label = boss.bossId === 0 ? 'PHASE ' + ['I', 'II', 'III'][boss.bossPhase - 1] : boss.traitLabel;
      writeText(ctx, label, x + 322, y + 23, { size: 13, color: colors.cream, align: 'right' });
      ctx.fillStyle = '#472538';
      ctx.fillRect(x + 18, y + 33, 304, 7);
      ctx.fillStyle = boss.bossColor;
      ctx.fillRect(x + 18, y + 33, 304 * boss.hp / boss.maxHp, 7);
      if (boss.bossId === 0) {
        ctx.fillStyle = '#201929';
        for (const threshold of [1 / 3, 2 / 3]) {
          ctx.fillRect(x + 18 + 304 * threshold - 1, y + 32, 2, 9);
        }
      }
      if (notice?.kind !== 'skill' && !phaseNotice) return;
      noticeX = 1030;
    }

    if (!notice || notice.life <= 0) return;
    const color = notice.kind === 'danger' ? colors.coral : colors.amber;
    cutPanel(ctx, noticeX - 176, y, 352, 52, 10, '#0a1920', color);
    writeText(ctx, notice.title, noticeX, y + 22, { size: 19, color, align: 'center', track: 2 });
    writeText(ctx, notice.detail, noticeX, y + 42, { size: 13, align: 'center', color: colors.muted });
  }

  function drawTitlePoints(ctx) {
    const rewards = [
      ['WRAITH', points.wraith], ['FOCUSED', points.focusedWraith], ['SWIFT', points.swift], ['ELITE', points.elite],
      ['BOSS', points.boss], ['SHIP', points.ship], ['SUPPLY', '+150'], ['BLINK', points.blink]
    ];
    rewards.forEach(([label, value], index) => {
      const x = 66 + (index % 4) * 177;
      const y = 447 + Math.floor(index / 4) * 40;
      writeText(ctx, label + ' ' + value, x, y, { size: 24, color: colors.amber });
    });
  }

  function drawTitle(ctx, best) {
    const shade = ctx.createLinearGradient(0, 0, 780, 0);
    shade.addColorStop(0, '#061217');
    shade.addColorStop(.69, 'rgba(6,18,23,.98)');
    shade.addColorStop(1, 'rgba(6,18,23,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 780, 720);

    ctx.fillStyle = colors.amber;
    ctx.fillRect(63, 88, 56, 3);
    writeText(ctx, 'LIGHT', 58, 215, { size: 118, face: display, weight: 900, track: -3 });
    writeText(ctx, 'KEEPER', 58, 315, { size: 118, face: display, weight: 900, track: -5, color: colors.amber });
    writeText(ctx, 'Guide ships home. Burn the fog wraiths.', 66, 365, { size: 19, color: colors.cream });
    ctx.fillStyle = colors.line;
    ctx.fillRect(66, 390, 437, 1);

    drawTitlePoints(ctx);
    writeText(ctx, 'UPGRADES — 1 POWER · 2 RANGE · 3 COOLING · 1 PT PER WAVE',
      66, 500, { size: 12, color: colors.amber });
    writeText(ctx, 'Aim mouse/←→ · Hold LMB/Space for fast burn · Z fleet/X frost/C burn · R restart/P pause/M mute · T mine',
      66, 518, { size: 14, face: 'Arial, sans-serif', color: colors.foam });
    writeText(ctx, 'Beat the Fog Mother to wake the ripple rings — they slow and drain wraiths.', 66, 538, { size: 14, color: colors.muted });
    writeText(ctx, 'Supply ships grant BURN, FREEZE or escorts.', 66, 558, { size: 14, color: colors.muted });
    writeText(ctx, 'Rescue ships to charge skills · every 10 rescues the tower levels up.', 66, 578, { size: 14, color: colors.muted });
    writeText(ctx, '10 BOSSES EVERY 5 WAVES · BOSS KILL CLEARS THE SCREEN · ELITES ×3 · COMBO ×8 · SWIFT 40 · BLINK 50 · FROST STOPS BLINK', 66, 598,
      { size: 14, color: colors.muted });
    cutPanel(ctx, 66, 610, 437, 48, 10, colors.amber);
    writeText(ctx, 'ENTER / CLICK TO PLAY', 285, 640, { size: 19, align: 'center', color: '#102127', track: 1 });
    writeText(ctx, 'HIGH SCORE  ' + String(best).padStart(6, '0'), 66, 690, { size: 16, color: colors.muted, track: 2 });
  }

  function drawGameOver(ctx, world, best) {
    ctx.fillStyle = 'rgba(3, 11, 16, .70)';
    ctx.fillRect(0, 143, 1280, 531);
    cutPanel(ctx, 315, 167, 650, 478, 19, '#0b1d25', '#466268');
    writeText(ctx, 'GAME OVER', 640, 251, { size: 76, face: display, color: colors.cream, align: 'center', weight: 900, track: -2 });
    writeText(ctx, world.notice.detail.toUpperCase(), 640, 284,
      { size: 14, color: colors.coral, align: 'center', track: 2 });
    if (world.score > best) {
      cutPanel(ctx, 530, 286, 220, 30, 8, colors.amber);
      writeText(ctx, '★ NEW HIGH SCORE ★', 640, 307, { size: 15, align: 'center', color: '#102127', track: 1 });
    }
    writeText(ctx, 'FINAL SCORE', 640, 334, { size: 18, color: colors.amber, align: 'center', track: 4 });
    writeText(ctx, String(world.score).padStart(6, '0'), 640, 401, { size: 83, align: 'center', color: colors.amber, track: 2 });
    ctx.fillStyle = colors.line;
    ctx.fillRect(348, 411, 584, 1);

    const stats = [
      ['WAVE REACHED', String(world.wave).padStart(2, '0')],
      ['TOTAL SHIPS SAVED', String(world.rescued).padStart(2, '0')],
      ['WRAITHS BURNED', String(world.burned).padStart(2, '0')],
      ['SKILLS USED', String(world.skillsUsed).padStart(2, '0')],
      ['BEST COMBO', 'x' + world.bestCombo],
      ['GRAZES', String(world.grazes)],
      ['SUPPLIES COLLECTED', String(world.supplies).padStart(2, '0')]
    ];
    stats.forEach(([label, value], i) => {
      const y = 434 + i * 21;
      writeText(ctx, label, 377, y, { size: 17, color: colors.muted });
      writeText(ctx, value, 903, y, { size: 20, align: 'right' });
    });
    cutPanel(ctx, 451, 570, 378, 41, 9, colors.amber);
    writeText(ctx, 'R  /  RESTART', 640, 598, { size: 21, align: 'center', color: '#102127', track: 2 });
    writeText(ctx, 'HIGH SCORE  ' + String(Math.max(best, world.score)).padStart(6, '0'), 640, 630, { size: 13, align: 'center', color: colors.muted, track: 2 });
  }

  function drawPause(ctx) {
    ctx.fillStyle = 'rgba(3,11,16,.68)';
    ctx.fillRect(0, 143, 1280, 531);
    cutPanel(ctx, 422, 310, 436, 155, 14, '#0b1d25', '#466268');
    writeText(ctx, 'PAUSED', 640, 382, { size: 53, align: 'center', color: colors.amber, track: 2 });
    writeText(ctx, 'PRESS P TO RESUME', 640, 424, { size: 17, align: 'center', color: colors.muted, track: 2 });
  }

  Object.assign(LIGHTKEEPER, {
    writeText, cutPanel, drawHud, drawFloaters, drawAlerts, drawTitle, drawGameOver, drawPause
  });
})();
