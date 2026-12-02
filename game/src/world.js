'use strict';

(() => {
  const {
    lighthouse, harbor, waves, points, seededRandom, clamp, createBeam, updateBeam, distance,
    launchShip, summonWraith, sailShip, moveWraith, scatterParticles, dropEmbers, updateEffects,
    spawnSupplyShip, grantSupplyBonus, trySkill, freezeAllWraiths, updateEscorts, updateFleetBoats, reefHit
  } = LIGHTKEEPER;
  const shippingLanes = [
    { x: 1190, y: 206, dx: 32, dy: 24, drift: .39 },
    { x: 50, y: 343, dx: 37, dy: -10, drift: -.43 },
    { x: 672, y: 157, dx: 23, dy: 26, drift: .48 },
    { x: 1231, y: 417, dx: 29, dy: -21, drift: .53 },
    { x: 68, y: 205, dx: 28, dy: 27, drift: -.34 },
    { x: 925, y: 160, dx: 17, dy: 25, drift: .53 },
    { x: 65, y: 600, dx: 34, dy: 14, drift: -.56 },
    { x: 1224, y: 609, dx: 36, dy: -10, drift: .56 }
  ];
  const fogBanks = [
    { x: 1081, y: 242 }, { x: 102, y: 412 }, { x: 589, y: 170 },
    { x: 1171, y: 455 }, { x: 215, y: 185 }, { x: 907, y: 165 },
    { x: 140, y: 615 }, { x: 1165, y: 624 }
  ];

  function difficultyAt(wave) {
    if (wave <= waves.length) return waves[wave - 1];
    const extra = wave - waves.length;
    const last = waves[waves.length - 1];
    return {
      quota: Math.min(16, last.quota + extra),
      fog: Math.min(.62, last.fog + extra * .035),
      wraithEvery: Math.max(1.45, last.wraithEvery - extra * .10),
      speed: Math.min(75, last.speed + extra * 3),
      health: Math.min(2.55, last.health + extra * .11),
      fleet: last.fleet
    };
  }

  function createWorld(seed) {
    const world = {
      seed, random: seededRandom(seed), fxRandom: seededRandom(seed ^ 0x61c88647),
      time: 0, wave: 1, waveTime: 0, difficulty: difficultyAt(1), rain: false,
      lightning: 0, lightningCd: 6, bolt: null,
      beam: createBeam(), ships: [], wraiths: [], particles: [], embers: [], floaters: [], events: [],
      score: 0, lives: 3, saved: 0, rescued: 0, burned: 0, sunk: 0, grazes: 0, bestCombo: 0, combo: 0,
      towerLevel: 1, rippleUnlocked: false, drops: [], rescueBoat: null, durability: 100,
      upPoints: 0, upgrades: { power: 0, range: 0, rate: 0 },
      comboTime: 0, shield: 0, shake: 0, hitStop: 0, ended: false,
      fleetClock: .28, threatClock: 2.1, lane: 0, threatLane: 0, boss: null,
      bossIntro: null, bossFlash: 0, ringBreakTime: 0, clearFlash: 0,
      burnTime: 0, freezeTime: 0, charges: 1,
      skills: { fleet: { cd: 0, max: 18 }, frost: { cd: 0, max: 14 }, burn: { cd: 0, max: 16 } },
      mines: [], mineBursts: [], mineCd: 0,
      skillsUsed: 0, supplies: 0, escorts: [], fleetBoats: [], supplyClock: 12, supplyKind: 0,
      notice: null
    };
    return world;
  }

  function announce(world, title, detail, kind, duration) {
    world.notice = { title, detail, kind, duration, life: duration };
  }

  function floatPoints(world, at, value, detail, kind) {
    world.floaters.push({
      x: clamp(at.x, 104, 1175), y: clamp(at.y - 22, 174, 638), value, detail, kind, life: 1.48
    });
  }

  function awardPoints(world, base, at, detail, kind) {
    world.combo = world.comboTime > 0 ? Math.min(8, world.combo + 1) : 1;
    world.comboTime = 4;
    world.bestCombo = Math.max(world.bestCombo, world.combo);
    const added = Math.round(base * world.combo);
    world.score += added;
    floatPoints(world, at, '+' + added, detail, kind);
  }

  function sendFleet(world) {
    const lane = shippingLanes[world.lane % shippingLanes.length];
    world.lane++;
    for (let i = 0; i < world.difficulty.fleet; i++) {
      const offset = i - (world.difficulty.fleet - 1) / 2;
      launchShip(world, lane.x + offset * lane.dx + world.random() * 9,
        lane.y + offset * lane.dy + world.random() * 14, lane.drift + offset * .10);
    }
  }

  function sendWraiths(world) {
    const lane = fogBanks[world.threatLane % fogBanks.length];
    const milestone = world.wave % 5 === 0;
    const blink = milestone && world.threatLane % 3 === 2;
    const swift = !blink && world.wave >= 3 && world.threatLane % 3 === 2;
    world.threatLane++;
    const elite = world.wave >= 3 && world.threatLane % 4 === 0;
    const x = lane.x + (world.random() - .5) * 46;
    const y = lane.y + (world.random() - .5) * 40;
    summonWraith(world, x, y, elite ? 'elite' : blink ? 'blink' : swift ? 'swift' : 'wraith');
    if (world.wave >= 4 && world.threatLane % 2 === 1) {
      summonWraith(world, x + (x > lighthouse.x ? -54 : 54), y + 38);
    }
  }

  function buyUpgrade(world, key) {
    if (world.upPoints <= 0 || !Object.hasOwn(world.upgrades, key) || world.upgrades[key] >= 3) return false;
    world.upPoints--;
    world.upgrades[key]++;
    world.events.push('upgrade');
    return true;
  }

  function summonBoss(world, wave) {
    const index = (wave / 5 - 1) % 10;
    return summonWraith(world, 710, 187, 'boss', index);
  }

  function raiseWave(world) {
    world.wave++;
    world.upPoints++;
    world.waveTime = 0;
    world.saved = 0;
    world.difficulty = difficultyAt(world.wave);
    world.rain = world.wave >= 4;
    world.fleetClock = .35;
    world.threatClock = .8;
    if (world.wave % 5 === 0 && !world.boss) {
      world.boss = summonBoss(world, world.wave);
      world.bossIntro = {
        name: world.boss.bossName, color: world.boss.bossColor, trait: world.boss.traitLabel,
        index: world.boss.bossId, life: 2.6, duration: 2.6
      };
      world.bossFlash = .8;
      world.events.push('boss');
      return;
    }
    const detail = world.rain ? 'Rain over the harbor' : 'Fog thickening';
    announce(world, 'WAVE ' + world.wave, detail, 'wave', 2);
    world.events.push('wave');
  }

  function resolveShip(world, ship, result) {
    if (result === 'sink') {
      world.score = Math.max(0, world.score - points.sunk);
      world.combo = 0;
      world.comboTime = 0;
      world.sunk++;
      floatPoints(world, ship, '−' + points.sunk, 'ON THE REEF', 'danger');
      scatterParticles(world, ship, 19, 'foam', 10);
      world.events.push('sink');
      return;
    }

    const daring = 1 + Math.min(1, Math.floor(ship.dark * 4) / 40);
    world.saved = Math.min(world.saved + 1, world.difficulty.quota);
    world.rescued++;
    world.towerLevel = Math.min(3, 1 + Math.floor(world.rescued / 10));
    world.charges = Math.min(3, world.charges + 1);
    awardPoints(world, points.ship * daring, { x: harbor.x + 111, y: harbor.y - 39 },
      daring > 1 ? 'DARING RESCUE ×' + daring.toFixed(1) : 'SHIP SAFE', 'rescue');
    scatterParticles(world, harbor, 18, 'foam', 10);
    world.events.push('rescue');
    if (ship.kind !== 'ship') {
      world.score += 150;
      floatPoints(world, { x: harbor.x + 264, y: harbor.y - 39 }, '+150', 'SPECIAL DELIVERY', 'skill');
      grantSupplyBonus(world, ship);
    }
  }

  function resolveWraith(world, wraith, result) {
    if (wraith === world.boss) world.boss = null;
    if (result === 'burn') {
      world.burned++;
      if (world.fxRandom() < .25) world.drops.push({ x: wraith.x, y: wraith.y, kind: 'salvage', life: 30 });
      const value = wraith.kind === 'boss' ? points.boss : wraith.kind === 'elite' ? points.elite :
        wraith.kind === 'blink' ? points.blink :
        wraith.kind === 'swift' ? points.swift : world.beam.focused ? points.focusedWraith : points.wraith;
      dropEmbers(world, wraith, value);
      scatterParticles(world, wraith, wraith.kind === 'boss' ? 70 : 26, 'spark', wraith.radius * .95);
      if (wraith.kind === 'boss') {
        world.shake = Math.max(world.shake, .6);
        // Boss kill reward: the screen clears once — every other wraith burns.
        let cleared = 0;
        for (const other of world.wraiths) {
          if (other !== wraith && other.kind !== 'boss') { other.hp = 0; cleared++; }
        }
        if (cleared > 0) {
          world.clearFlash = .6;
          awardPoints(world, 25 * cleared, wraith, 'SCREEN CLEAR ×' + cleared, 'burn');
          world.events.push('clear');
        }
      }
      if (wraith.kind === 'boss' && wraith.bossId === 0 && !world.rippleUnlocked) {
        world.rippleUnlocked = true;
        world.events.push('ripple');
        announce(world, 'RIPPLE RINGS', 'The rings wake — wraiths near the tower slow and drain', 'wave', 3);
      }
      world.events.push('burn');
      return;
    }

    world.durability = Math.max(0, world.durability - 12);
    scatterParticles(world, lighthouse, 28, 'impact', 24);
    if (world.shield > 0) return;
    world.lives--;
    world.shield = 1.75;
    world.shake = .39;
    world.hitStop = .115;
    world.events.push('hit');
    announce(world, 'LANTERN LOST', wraith.kind === 'boss' ? wraith.bossName + ' reached the tower' : 'A wraith reached the tower', 'danger', 2.2);
    if (world.lives === 0) {
      world.ended = true;
      world.events.push('end');
    }
  }

  function updateLightning(world, dt) {
    world.lightning = Math.max(0, world.lightning - dt);
    world.lightningCd -= dt;
    if (world.lightningCd > 0) return;

    world.lightning = .35;
    world.lightningCd = 4 + world.fxRandom() * 5;
    const target = { x: 150 + world.fxRandom() * 980, y: 220 + world.fxRandom() * 380 };
    const segments = 5 + Math.floor(world.fxRandom() * 3);
    const topX = target.x + (world.fxRandom() - .5) * 240;
    const bolt = [{ x: topX, y: 150 }];
    for (let i = 1; i < segments; i++) {
      const progress = i / segments;
      bolt.push({
        x: topX + (target.x - topX) * progress + (world.fxRandom() - .5) * 80,
        y: 150 + (target.y - 150) * progress
      });
    }
    bolt.push(target);
    world.bolt = bolt;
  }

  function stepWorld(world, controls, dt) {
    world.events.length = 0;
    if (world.ended) return;
    world.shake = Math.max(0, world.shake - dt);
    if (world.hitStop > 0) {
      world.hitStop -= dt;
      return;
    }

    world.time += dt;
    world.waveTime += dt;
    if (world.rain) updateLightning(world, dt);
    world.shield = Math.max(0, world.shield - dt);
    world.comboTime = Math.max(0, world.comboTime - dt);
    world.burnTime = Math.max(0, world.burnTime - dt);
    world.freezeTime = Math.max(0, world.freezeTime - dt);
    for (const skill of Object.values(world.skills)) skill.cd = Math.max(0, skill.cd - dt);
    if (world.notice) world.notice.life -= dt;
    if (world.bossIntro) world.bossIntro.life -= dt;
    world.bossFlash = Math.max(0, world.bossFlash - dt);
    world.clearFlash = Math.max(0, world.clearFlash - dt);
    world.ringBreakTime = Math.max(0, world.ringBreakTime - dt);
    if (updateBeam(world.beam, controls, dt, world.upgrades.rate)) {
      world.events.push('heat');
      announce(world, 'BEAM OFFLINE', 'Lantern cooling', 'danger', 3);
    }

    world.fleetClock -= dt;
    world.supplyClock = Math.max(0, world.supplyClock - dt);
    world.threatClock -= dt;
    const specialOnWater = world.ships.some(ship => ship.kind !== 'ship');
    if (world.fleetClock <= 0 && world.ships.length - Number(specialOnWater) < 11) {
      world.fleetClock = world.wave === 1 ? 4.15 : 3.65;
      sendFleet(world);
    }
    if (world.supplyClock === 0 && !specialOnWater) {
      spawnSupplyShip(world);
      world.supplyClock = world.wave >= 5 ? 12 : 15;
    }
    if (world.threatClock <= 0) {
      world.threatClock += world.difficulty.wraithEvery;
      sendWraiths(world);
    }

    world.ships = world.ships.filter(ship => {
      const result = sailShip(world, ship, dt);
      if (result) resolveShip(world, ship, result);
      return !result;
    });

    updateEscorts(world, dt);
    updateFleetBoats(world, dt);
    LIGHTKEEPER.updateMines(world, dt);
    LIGHTKEEPER.updateSalvage(world, dt);

    // Keep brood spawned mid-step in the same array, with movement beginning on the next step.
    const existing = world.wraiths.length;
    for (let i = existing - 1; i >= 0; i--) {
      const wraith = world.wraiths[i];
      const result = wraith.hp <= 0 ? 'burn' : moveWraith(world, wraith, dt);
      if (!result) continue;
      world.wraiths.splice(i, 1);
      resolveWraith(world, wraith, result);
      if (world.ended) return;
    }

    updateEffects(world, dt);
    world.embers = world.embers.filter(ember => {
      if (ember.life > 0) return true;
      const detail = ember.boss ? 'FOG MOTHER BANISHED' : ember.elite ? 'ELITE x3' : 'EMBER';
      awardPoints(world, ember.value, ember.origin, detail, 'burn');
      return false;
    });
    if (world.saved >= world.difficulty.quota) {
      const delivery = world.notice?.kind === 'skill' && world.events.includes('powerup') ? world.notice : null;
      raiseWave(world);
      if (delivery) world.notice = delivery;
    }
  }

  function nearbyThreats(world) {
    return world.wraiths.filter(wraith => distance(wraith, lighthouse) < 275).length;
  }

  Object.assign(LIGHTKEEPER, { createWorld, stepWorld, nearbyThreats, announce, awardPoints, floatPoints, buyUpgrade, sendWraiths, summonBoss });
})();
