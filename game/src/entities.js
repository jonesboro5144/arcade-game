'use strict';

(() => {
  const { lighthouse, harbor, bearing, distance, angleDelta, clamp, inBeam, turn } = LIGHTKEEPER;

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
    const hp = (boss ? 350 : swift ? 38 : 66) * world.difficulty.health;
    const wraith = {
      x, y, kind, hp, maxHp: hp, speed: world.difficulty.speed * (boss ? .45 : swift ? 1.65 : 1),
      radius: boss ? 45 : swift ? 14 : 20, phase: world.random() * turn,
      spawn: 3.4, lit: false, age: 0
    };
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

  function moveWraith(world, wraith, dt) {
    if (world.freezeTime > 0) return null;
    wraith.age += dt;
    wraith.lit = inBeam(world.beam, wraith);
    if (wraith.lit) {
      wraith.hp -= (world.beam.focused ? 133 : 53) * dt;
      if (world.burnTime > 0) {
        wraith.hp -= 30 * dt;
        if (world.fxRandom() < dt * 15) scatterParticles(world, wraith, 2, 'ember', wraith.radius);
      }
      if (world.fxRandom() < dt * (world.beam.focused ? 39 : 23)) {
        scatterParticles(world, wraith, 2, 'spark', wraith.radius * .8);
      }
    } else {
      const heading = bearing(wraith, lighthouse) + Math.sin(wraith.age * 3 + wraith.phase) * .31;
      wraith.x += Math.cos(heading) * wraith.speed * dt;
      wraith.y += Math.sin(heading) * wraith.speed * dt;
    }

    if (wraith.hp <= 0) return 'burn';
    if (wraith.kind === 'boss') {
      wraith.spawn -= dt;
      if (wraith.spawn <= 0) {
        wraith.spawn = 4.7;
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
      value, life: .58, boss: source.kind === 'boss'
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
    launchShip, summonWraith, sailShip, moveWraith, scatterParticles, dropEmbers, updateEffects
  });
})();
