'use strict';

(() => {
  const { harbor, lighthouse, bearing, distance } = LIGHTKEEPER;
  const dock = { x: harbor.x, y: harbor.y + 30 };

  function nearestDrop(boat, drops) {
    let nearest = null;
    let closest = Infinity;
    for (const drop of drops) {
      const separation = distance(boat, drop);
      if (separation >= closest) continue;
      nearest = drop;
      closest = separation;
    }
    return nearest;
  }

  function sailRescueBoat(boat, target, dt) {
    const travel = Math.min(95 * dt, distance(boat, target));
    boat.heading = bearing(boat, target);
    boat.x += Math.cos(boat.heading) * travel;
    boat.y += Math.sin(boat.heading) * travel;
  }

  function updateSalvage(world, dt) {
    world.drops = world.drops.filter(drop => (drop.life -= dt) > 0);
    if (!world.rescueBoat && world.drops.length) {
      world.rescueBoat = { ...dock, heading: 0, state: 'toDrop', drop: null };
    }
    const boat = world.rescueBoat;
    if (!boat) return;

    if (boat.state === 'toDrop') {
      const drop = nearestDrop(boat, world.drops);
      if (drop) {
        sailRescueBoat(boat, drop, dt);
        if (distance(boat, drop) < 26) {
          world.drops.splice(world.drops.indexOf(drop), 1);
          boat.state = 'carrying';
          boat.drop = drop;
        }
        return;
      }
      boat.state = 'returning';
    }

    const carrying = boat.state === 'carrying';
    const target = carrying ? lighthouse : dock;
    sailRescueBoat(boat, target, dt);
    if (distance(boat, target) >= (carrying ? 60 : 6)) return;

    if (carrying) {
      world.durability = Math.min(100, world.durability + 25);
      LIGHTKEEPER.floatPoints(world, lighthouse, '+25', 'LAMP REPAIRED', 'repair');
      world.events.push('repair');
    }
    world.rescueBoat = null;
  }

  function drawSalvageDrop(ctx, x, y, time) {
    const { oval, polygon } = LIGHTKEEPER;
    const radius = 12 + Math.sin(time * 5) * 2;
    ctx.save();
    ctx.shadowColor = '#ffd573';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 1.5;
    oval(ctx, x, y, radius, radius, null, '#ffd573');
    polygon(ctx, [[x, y - 5], [x + 5, y], [x, y + 5], [x - 5, y]], '#ffd573', '#fff3d4');
    ctx.restore();
  }

  function drawSalvage(ctx, world) {
    for (const drop of world.drops) drawSalvageDrop(ctx, drop.x, drop.y, world.time);
    const boat = world.rescueBoat;
    if (!boat) return;
    LIGHTKEEPER.drawGunboat(ctx, boat, false);
    if (boat.state === 'carrying') drawSalvageDrop(ctx, boat.x, boat.y - 22, world.time);
  }

  Object.assign(LIGHTKEEPER, { updateSalvage, drawSalvage });
})();
