'use strict';

(() => {
  const { lighthouse, harbor, bearing, distance, angleDelta, clamp, inBeam, turn, currents } = LIGHTKEEPER;

  function launchShip(world, x, y, drift, kind = 'ship') {
    const ship = {
      x, y, heading: bearing({ x, y }, harbor) + drift, drift, kind,
      speed: 30, dark: 0, helm: 0, lit: false, age: 0, wake: [], wakeClock: 0
    };
    world.ships.push(ship);
  }

  function summonWraith(world, x, y, kind = 'wraith') {
    const boss = kind === 'boss';
    const swift = kind === 'swift';
    const elite = kind === 'elite';
    const blink = kind === 'blink';
    const hp = (boss ? 350 : swift ? 38 : elite ? 132 : 66) * world.difficulty.health;
    const speed = world.difficulty.speed * (boss ? .45 : swift ? 1.65 : elite ? .8 : blink ? 1.35 : 1);
    const wraith = {
      x, y, kind, hp, maxHp: hp, speed,
      radius: boss ? 45 : swift ? 14 : elite ? 24 : blink ? 18 : 20, phase: world.random() * turn,
      spawn: 3.4, lit: false, weakened: false, flash: 0, age: 0, grazeCd: 0, blinkCd: 0
    };
    if (blink) wraith.blinkCd = 2 + world.random() * 1.5;
    if (boss) Object.assign(wraith, { bossPhase: 1, spawnEvery: 4.7 });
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
    if (wraith.grazeCd > 0) {
      const remaining = wraith.grazeCd - dt;
      wraith.grazeCd = remaining > 1e-9 ? remaining : 0;
    }
    const radius = weakenRadius(world);
    wraith.weakened = world.rippleUnlocked && distance(wraith, lighthouse) < radius;
    wraith.lit = inBeam(world.beam, wraith);
    if (wraith.lit) {
      wraith.flash = .12;
      const shatter = frozen ? 1.5 : 1;
      const weakness = wraith.weakened ? 1.25 : 1;
      const power = 1 + .15 * world.upgrades.power;
      const lamp = world.durability === 0 ? .5 : 1;
      const beamDamage = (world.beam.focused ? 133 : 53) * shatter;
      const burnDamage = world.burnTime > 0 ? 30 : 0;
      wraith.hp -= (beamDamage + burnDamage) * weakness * power * lamp * dt;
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
    if (!wraith.lit) {
      const heading = bearing(wraith, lighthouse) + Math.sin(wraith.age * 3 + wraith.phase) * .31;
      const speed = wraith.speed * (wraith.weakened ? .7 : 1);
      wraith.x += Math.cos(heading) * speed * dt;
      wraith.y += Math.sin(heading) * speed * dt;
      wraith.weakened = world.rippleUnlocked && distance(wraith, lighthouse) < radius;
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
      advanceBossPhase(world, wraith);
      wraith.spawn -= dt;
      if (wraith.spawn <= 0) {
        wraith.spawn = wraith.spawnEvery;
        const side = Math.sin(wraith.age * 3) > 0 ? 1 : -1;
        summonWraith(world, wraith.x + side * 68, wraith.y + 38);
        summonWraith(world, wraith.x - side * 66, wraith.y + 18, 'swift');
      }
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
    launchShip, summonWraith, sailShip, weakenRadius, moveWraith, scatterParticles, dropEmbers, updateEffects
  });
})();
