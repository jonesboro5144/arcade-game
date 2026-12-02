'use strict';

(() => {
  const { lighthouse, bearing, distance, turn, scatterParticles } = LIGHTKEEPER;

  function deployEscorts(world, count, lifetime) {
    for (let i = 0; i < count; i++) {
      const orbit = -Math.PI / 2 + i * turn / count;
      world.escorts.push({ x: lighthouse.x, y: lighthouse.y, heading: orbit, orbit, life: lifetime });
    }
  }

  function launchDefenseFleet(world) {
    const { angle, aimRange = 550 } = world.beam;
    for (const offset of [-.12, -.04, .04, .12]) {
      world.fleetBoats.push({
        x: lighthouse.x, y: lighthouse.y, heading: angle + offset, life: 2.6,
        remaining: (aimRange + 200) / Math.cos(offset)
      });
    }
    LIGHTKEEPER.announce(world, 'DEFENSE FLEET', 'Four gunboats charging down the beam', 'skill', 1.65);
    world.events.push('fleet');
  }

  function damageWraiths(world, boat, damage, hitKey, immunity) {
    for (const wraith of world.wraiths) {
      if (wraith.hp <= 0 || wraith[hitKey] > world.time || distance(boat, wraith) >= wraith.radius + 14) continue;
      wraith.hp -= damage;
      wraith[hitKey] = world.time + immunity;
      scatterParticles(world, wraith, 5, 'spark', wraith.radius * .7);
    }
  }

  function updateEscorts(world, dt) {
    const threats = world.wraiths.filter(wraith => distance(wraith, lighthouse) < 330);
    world.escorts = world.escorts.filter(boat => {
      boat.life -= dt;
      if (boat.life <= 0) return false;
      boat.orbit += dt * .84;
      let target = null;
      let nearest = Infinity;
      for (const wraith of threats) {
        const gap = distance(boat, wraith);
        if (wraith.hp <= 0 || gap >= nearest) continue;
        nearest = gap;
        target = wraith;
      }
      target ||= {
        x: lighthouse.x + Math.cos(boat.orbit) * 210,
        y: Math.min(650, lighthouse.y + Math.sin(boat.orbit) * 210)
      };
      const gap = distance(boat, target);
      if (gap > 0) {
        boat.heading = bearing(boat, target);
        const travel = Math.min(gap, 210 * dt);
        boat.x += Math.cos(boat.heading) * travel;
        boat.y += Math.sin(boat.heading) * travel;
      }
      damageWraiths(world, boat, 70, 'escortHit', .5);
      return true;
    });
  }

  function updateFleetBoats(world, dt) {
    world.fleetBoats = world.fleetBoats.filter(boat => {
      const travel = Math.min(380 * dt, boat.remaining, 380 * boat.life);
      boat.life -= dt;
      boat.remaining -= travel;
      boat.x += Math.cos(boat.heading) * travel;
      boat.y += Math.sin(boat.heading) * travel;
      damageWraiths(world, boat, 120, 'fleetHit', .6);
      return boat.life > 0 && boat.remaining > 0;
    });
  }

  function drawGunboat(ctx, boat, fleet) {
    const { polygon, segment } = LIGHTKEEPER;
    const rim = fleet ? '#ffe394' : '#8cf9de';
    ctx.save();
    ctx.translate(boat.x, boat.y);
    ctx.rotate(boat.heading);
    const length = Math.min(fleet ? 65 : 39, Math.max(8, distance(boat, lighthouse)));
    const wake = ctx.createLinearGradient(-length - 9, 0, -9, 0);
    wake.addColorStop(0, fleet ? 'rgba(255,202,106,0)' : 'rgba(94,243,218,0)');
    wake.addColorStop(1, fleet ? 'rgba(255,222,138,.88)' : 'rgba(94,243,218,.64)');
    for (const side of [-1, 1]) segment(ctx, -9, side * 4, -length - 9, side * 11, wake, fleet ? 3 : 2);
    if (fleet) {
      ctx.shadowColor = '#ffc262';
      ctx.shadowBlur = 10;
    }
    polygon(ctx, [[17, 0], [7, 7], [-11, 7], [-13, 4], [-13, -4], [-11, -7], [7, -7]],
      fleet ? '#bf732f' : '#176259', rim, 2);
    ctx.shadowBlur = 0;
    ctx.fillStyle = fleet ? '#fff0bd' : '#c1fff0';
    ctx.fillRect(-7, -4, 7, 8);
    segment(ctx, -1, 0, 12, 0, rim, 3);
    ctx.restore();
  }

  function drawDefenders(ctx, world) {
    for (const boat of world.escorts) drawGunboat(ctx, boat, false);
    for (const boat of world.fleetBoats) drawGunboat(ctx, boat, true);
  }

  Object.assign(LIGHTKEEPER, { deployEscorts, launchDefenseFleet, updateEscorts, updateFleetBoats, drawDefenders, drawGunboat });
})();
