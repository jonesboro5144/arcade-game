'use strict';

(() => {
  const { lighthouse, harbor, bearing, distance, angleDelta, clamp, inBeam, turn, currents } = LIGHTKEEPER;

  // Boss roster: one distinct trait per boss, reusing existing mechanics.
  // Milestone waves (5, 10, 15, ...) spawn them in order, then cycle.
  const BOSSES = [
    { name: 'FOG MOTHER', color: '#fb82ad', trait: 'spawner', traitLabel: 'BROOD', hp: 350, speed: .45, radius: 45 },
    { name: 'TIDE CHARGER', color: '#ff9a3d', trait: 'charger', traitLabel: 'CHARGE', hp: 380, speed: .55, radius: 46 },
    { name: 'FROST WARDEN', color: '#a7eaff', trait: 'freezer', traitLabel: 'FROST', hp: 360, speed: .40, radius: 44 },
    { name: 'MIRROR SPLITTER', color: '#c9a7ff', trait: 'splitter', traitLabel: 'SPLIT', hp: 340, speed: .50, radius: 43 },
    { name: 'BLINK TYRANT', color: '#7dffb0', trait: 'teleporter', traitLabel: 'BLINK', hp: 330, speed: .50, radius: 42 },
    { name: 'IRON SHELL', color: '#ffd573', trait: 'shielded', traitLabel: 'SHIELD', hp: 320, speed: .38, radius: 48, shield: 120 },
    { name: 'SWARM QUEEN', color: '#ff8490', trait: 'summoner', traitLabel: 'SWARM', hp: 350, speed: .42, radius: 46 },
    { name: 'RING BREAKER', color: '#ff6e8e', trait: 'ringbreaker', traitLabel: 'BREAK', hp: 370, speed: .48, radius: 45 },
    { name: 'EMBER THIEF', color: '#ff8e39', trait: 'emberthief', traitLabel: 'THIEF', hp: 340, speed: .52, radius: 44 },
    { name: 'STORM CALLER', color: '#b9d4ff', trait: 'stormcaller', traitLabel: 'STORM', hp: 360, speed: .45, radius: 47 }
  ];

  function launchShip(world, x, y, drift, kind = 'ship') {
    const ship = {
      x, y, heading: bearing({ x, y }, harbor) + drift, drift, kind,
      speed: 30, dark: 0, helm: 0, lit: false, age: 0, wake: [], wakeClock: 0
    };
    world.ships.push(ship);
  }

  function summonWraith(world, x, y, kind = 'wraith', bossIndex = 0) {
    const boss = kind === 'boss';
    const swift = kind === 'swift';
    const elite = kind === 'elite';
    const blink = kind === 'blink';
    const def = boss ? BOSSES[bossIndex % BOSSES.length] : null;
    const hp = (boss ? def.hp : swift ? 38 : elite ? 132 : 66) * world.difficulty.health;
    const speed = world.difficulty.speed * (boss ? def.speed : swift ? 1.65 : elite ? .8 : blink ? 1.35 : 1);
    const wraith = {
      x, y, kind, hp, maxHp: hp, speed,
      radius: boss ? def.radius : swift ? 14 : elite ? 24 : blink ? 18 : 20, phase: world.random() * turn,
      spawn: 3.4, lit: false, weakened: false, flash: 0, age: 0, grazeCd: 0, blinkCd: 0, charging: 0, entrance: 0
    };
    if (blink) wraith.blinkCd = 2 + world.random() * 1.5;
    if (boss) Object.assign(wraith, {
      bossId: bossIndex % BOSSES.length, bossName: def.name, bossColor: def.color,
      trait: def.trait, traitLabel: def.traitLabel, bossPhase: 1,
      spawnEvery: def.trait === 'summoner' ? 2.2 : 4.7, traitCd: 3,
      splitDone: false, shield: def.shield || 0, maxShield: def.shield || 0, entrance: 1.2
    });
    if (boss && def.trait === 'teleporter') wraith.blinkCd = 2 + world.random() * 1.5;
    world.wraiths.push(wraith);
    return wraith;
  }

  function sailShip(world, ship, dt) {
    ship.age += dt;
    ship.lit = inBeam(world.beam, ship);
    if (ship.lit) ship.helm = 3.5;
    else {
      ship.helm = Math.max(0, ship.helm - dt);
      if (ship.helm === 0) ship.dark += dt;
    }

    const current = ship.drift + Math.sin(ship.age * .64) * .17;
    const course = bearing(ship, harbor) + (ship.helm > 0 ? 0 : current);
    ship.heading += angleDelta(course, ship.heading) * dt * (ship.helm > 0 ? 5 : 1.8);
    const speed = ship.lit ? 126 : ship.helm > 0 ? 98 : 28;
    ship.speed += (speed - ship.speed) * Math.min(1, dt * 3.8);
    ship.x += Math.cos(ship.heading) * ship.speed * dt;
    ship.y += Math.sin(ship.heading) * ship.speed * dt;
    const lane = currents.find(lane => Math.abs(ship.y - lane.y) < 35);
    if (lane) ship.x = clamp(ship.x + lane.dir * lane.speed * dt, 40, 1240);

    ship.wakeClock -= dt;
    if (ship.wakeClock <= 0) {
      ship.wakeClock = .083;
      ship.wake.push({ x: ship.x, y: ship.y });
      if (ship.wake.length > 13) ship.wake.shift();
    }

    if (distance(ship, harbor) < harbor.radius) return 'rescue';
    if (LIGHTKEEPER.reefHit(ship.x, ship.y)) return 'sink';
    return null;
  }

  function advanceBossPhase(world, wraith) {
    if (wraith.bossId !== 0) return;
    const health = wraith.hp / wraith.maxHp;
    const bossPhase = health > .66 ? 1 : health > .33 ? 2 : 3;
    if (bossPhase === wraith.bossPhase) return;
    wraith.bossPhase = bossPhase;
    wraith.spawnEvery = bossPhase === 2 ? 3.4 : 2.6;
    LIGHTKEEPER.announce(world, bossPhase === 2 ? 'FOG MOTHER — PHASE II' : 'FOG MOTHER — PHASE III',
      bossPhase === 2 ? 'Brood surge — she calls her young faster' : 'Fog storm — the brood comes faster', 'danger', 2.6);
    scatterParticles(world, wraith, 40, 'spark', wraith.radius);
    world.shake = Math.max(world.shake, .5);
    world.events.push('phase');
  }

  // One signature trait per boss. Frozen bosses do not act at all: moveWraith
  // returns before this runs while freezeTime > 0, so freeze counters every
  // trait, including the teleporter's blink.
  function bossTrait(world, wraith, dt) {
    const trait = wraith.trait;
    if (trait === 'spawner' || trait === 'summoner') {
      wraith.spawn -= dt;
      if (wraith.spawn <= 0) {
        wraith.spawn = wraith.spawnEvery;
        const side = Math.sin(wraith.age * 3) > 0 ? 1 : -1;
        if (trait === 'spawner') {
          summonWraith(world, wraith.x + side * 68, wraith.y + 38);
          summonWraith(world, wraith.x - side * 66, wraith.y + 18, 'swift');
        } else {
          summonWraith(world, wraith.x + side * 60, wraith.y + 34, 'swift');
          summonWraith(world, wraith.x - side * 60, wraith.y + 30, 'swift');
        }
      }
    }
    if (trait === 'splitter' && !wraith.splitDone && wraith.hp <= wraith.maxHp * .5) {
      wraith.splitDone = true;
      summonWraith(world, wraith.x - 52, wraith.y + 30, 'elite');
      summonWraith(world, wraith.x + 52, wraith.y - 30, 'elite');
      scatterParticles(world, wraith, 30, 'spark', wraith.radius);
      LIGHTKEEPER.floatPoints(world, wraith, 'SPLIT', 'MIRROR SPLITTER', 'danger');
    }
    if (trait === 'teleporter') {
      wraith.blinkCd -= dt;
      if (wraith.blinkCd <= 0) {
        scatterParticles(world, wraith, 10, 'blink', wraith.radius);
        const jump = bearing(wraith, lighthouse) + (world.random() - .5) * .9;
        wraith.x = clamp(wraith.x + Math.cos(jump) * 160, 40, 1240);
        wraith.y = clamp(wraith.y + Math.sin(jump) * 160, 150, 680);
        scatterParticles(world, wraith, 10, 'blink', wraith.radius);
        wraith.blinkCd = 3;
      }
    }
    if (trait === 'shielded' && !wraith.lit && wraith.shield < wraith.maxShield) {
      wraith.shield = Math.min(wraith.maxShield, wraith.shield + 6 * dt);
    }
    wraith.traitCd -= dt;
    if (wraith.traitCd > 0) return;
    if (trait === 'charger') {
      wraith.charging = 1;
      wraith.traitCd = 4;
      scatterParticles(world, wraith, 16, 'spark', wraith.radius);
    } else if (trait === 'freezer') {
      for (const ship of world.ships) ship.helm = 0;
      scatterParticles(world, wraith, 24, 'ice', wraith.radius);
      LIGHTKEEPER.floatPoints(world, wraith, 'FROST PULSE', 'SHIPS DARK', 'danger');
      wraith.traitCd = 5;
    } else if (trait === 'ringbreaker') {
      world.ringBreakTime = 3;
      wraith.traitCd = 6;
      scatterParticles(world, wraith, 20, 'spark', wraith.radius);
      LIGHTKEEPER.floatPoints(world, wraith, 'RINGS BROKEN', 'RIPPLE OFF 3s', 'danger');
    } else if (trait === 'emberthief') {
      if (world.embers.length) {
        world.embers.shift();
        wraith.hp = Math.min(wraith.maxHp, wraith.hp + 15);
        LIGHTKEEPER.floatPoints(world, wraith, 'EMBER STOLEN', '+15 HP', 'danger');
      }
      wraith.traitCd = 5;
    } else if (trait === 'stormcaller') {
      world.lightning = .35;
      const target = { x: lighthouse.x + (world.random() - .5) * 160, y: lighthouse.y - 120 - world.random() * 60 };
      const bolt = [{ x: target.x + (world.random() - .5) * 120, y: 150 }];
      for (let i = 1; i < 5; i++) {
        bolt.push({ x: target.x + (world.random() - .5) * 50, y: 150 + (target.y - 150) * i / 5 });
      }
      bolt.push(target);
      world.bolt = bolt;
      world.durability = Math.max(0, world.durability - 5);
      world.shake = Math.max(world.shake, .4);
      wraith.traitCd = 6;
    }
  }

  function awardGraze(world, wraith) {
    const beam = world.beam;
    if (beam.blackout > 0 || wraith.grazeCd > 0) return;
    const offset = Math.abs(angleDelta(bearing(lighthouse, wraith), beam.angle));
    if (offset <= beam.spread || offset > beam.spread + .12) return;
    LIGHTKEEPER.awardPoints(world, 25, wraith, 'GRAZE', 'graze');
    world.grazes++;
    world.events.push('graze');
    wraith.grazeCd = 1.5;
  }

  function weakenRadius(world) {
    return 180 + 30 * world.upgrades.range;
  }

  function moveWraith(world, wraith, dt) {
    const frozen = world.freezeTime > 0;
    wraith.age += dt;
    wraith.flash = Math.max(0, wraith.flash - dt);
    if (wraith.entrance > 0) wraith.entrance = Math.max(0, wraith.entrance - dt);
    if (wraith.grazeCd > 0) {
      const remaining = wraith.grazeCd - dt;
      wraith.grazeCd = remaining > 1e-9 ? remaining : 0;
    }
    const radius = weakenRadius(world);
    const ringsActive = world.rippleUnlocked && world.ringBreakTime <= 0;
    wraith.weakened = ringsActive && distance(wraith, lighthouse) < radius;
    wraith.lit = inBeam(world.beam, wraith);
    if (wraith.lit) {
      wraith.flash = .12;
      const shatter = frozen ? 1.5 : 1;
      const weakness = wraith.weakened ? 1.25 : 1;
      const power = 1 + .15 * world.upgrades.power;
      const lamp = world.durability === 0 ? .5 : 1;
      const beamDamage = (world.beam.focused ? 133 : 53) * shatter;
      const burnDamage = world.burnTime > 0 ? 30 : 0;
      let damage = (beamDamage + burnDamage) * weakness * power * lamp * dt;
      if (wraith.kind === 'boss' && wraith.trait === 'shielded' && wraith.shield > 0) {
        const absorbed = Math.min(wraith.shield, damage);
        wraith.shield -= absorbed;
        damage -= absorbed;
        if (wraith.shield <= 0) scatterParticles(world, wraith, 20, 'spark', wraith.radius);
      }
      wraith.hp -= damage;
      if (world.burnTime > 0) {
        if (world.fxRandom() < dt * 15) scatterParticles(world, wraith, 2, 'ember', wraith.radius);
      }
      if (world.fxRandom() < dt * (world.beam.focused ? 39 : 23)) {
        scatterParticles(world, wraith, 2, frozen ? 'ice' : 'spark', wraith.radius * .8);
      }
    } else {
      awardGraze(world, wraith);
    }

    if (wraith.weakened) wraith.hp -= 4 * dt;
    if (wraith.hp <= 0) return 'burn';
    if (frozen) return null;
    if (wraith.charging > 0) wraith.charging = Math.max(0, wraith.charging - dt);
    if (!wraith.lit || wraith.charging > 0) {
      const charging = wraith.charging > 0;
      const heading = charging ? bearing(wraith, lighthouse) :
        bearing(wraith, lighthouse) + Math.sin(wraith.age * 3 + wraith.phase) * .31;
      const speed = wraith.speed * (wraith.weakened ? .7 : 1) * (charging ? 3 : 1);
      wraith.x += Math.cos(heading) * speed * dt;
      wraith.y += Math.sin(heading) * speed * dt;
      wraith.weakened = ringsActive && distance(wraith, lighthouse) < radius;
    }

    if (wraith.kind === 'blink') {
      wraith.blinkCd -= dt;
      if (wraith.blinkCd <= 0) {
        scatterParticles(world, wraith, 8, 'blink', wraith.radius);
        const jump = bearing(wraith, lighthouse) + (world.random() - .5) * .9;
        wraith.x = clamp(wraith.x + Math.cos(jump) * 110, 40, 1240);
        wraith.y = clamp(wraith.y + Math.sin(jump) * 110, 150, 680);
        scatterParticles(world, wraith, 8, 'blink', wraith.radius);
        wraith.blinkCd = 3.5;
      }
    }

    if (wraith.kind === 'boss') {
      if (wraith.bossId === 0) advanceBossPhase(world, wraith);
      bossTrait(world, wraith, dt);
    }
    return distance(wraith, lighthouse) < lighthouse.radius + wraith.radius * .69 ? 'hit' : null;
  }

  function scatterParticles(world, at, count, kind, radius = 0) {
    for (let i = 0; i < count; i++) {
      const angle = world.fxRandom() * turn;
      const offset = world.fxRandom() * radius;
      const speed = 30 + world.fxRandom() * 115;
      const life = .30 + world.fxRandom() * .58;
      world.particles.push({
        x: at.x + Math.cos(angle) * offset, y: at.y + Math.sin(angle) * offset,
        dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed - 21,
        life, maxLife: life, size: 1.3 + world.fxRandom() * 3.3, kind
      });
    }
  }

  function dropEmbers(world, source, value) {
    world.embers.push({
      x: source.x, y: source.y, origin: { x: source.x, y: source.y },
      value, life: .58, boss: source.kind === 'boss', elite: source.kind === 'elite'
    });
  }

  function updateEffects(world, dt) {
    for (const spark of world.particles) {
      spark.x += spark.dx * dt;
      spark.y += spark.dy * dt;
      spark.dx *= 1 - dt * 1.5;
      spark.dy *= 1 - dt * 1.5;
      spark.life -= dt;
    }
    world.particles = world.particles.filter(spark => spark.life > 0);
    for (const floater of world.floaters) {
      floater.y -= dt * 26;
      floater.life -= dt;
    }
    world.floaters = world.floaters.filter(floater => floater.life > 0);
    for (const ember of world.embers) {
      ember.life -= dt;
      const follow = clamp(dt * (2 + (1 - ember.life) * 6), 0, 1);
      ember.x += (lighthouse.x - ember.x) * follow;
      ember.y += (lighthouse.y - ember.y) * follow;
    }
  }

  Object.assign(LIGHTKEEPER, {
    BOSSES, launchShip, summonWraith, sailShip, weakenRadius, moveWraith, scatterParticles, dropEmbers, updateEffects
  });
})();
