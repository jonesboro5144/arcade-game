'use strict';

(() => {
  const { launchShip } = LIGHTKEEPER;
  const supplies = [
    { kind: 'supply-burn', lane: [1110, 193, .36], title: 'BURN AURA', detail: 'Beam embers deal extra damage',
      deck: '#bd4c24', hull: '#71401f', edge: '#ffd573',
      outline: [[27, 0], [13, 12], [-18, 12], [-24, 7], [-24, -7], [-18, -12], [13, -12]] },
    { kind: 'supply-freeze', lane: [857, 185, .42], title: 'FLASH FREEZE', detail: 'All wraiths frozen for 4 seconds',
      deck: '#397b9a', hull: '#1d4b62', edge: '#a9f5ff',
      outline: [[29, 0], [8, 13], [-11, 11], [-24, 7], [-18, 0], [-24, -7], [-11, -11], [8, -13]] },
    { kind: 'escort', lane: [1170, 540, -.43], title: 'ESCORT DEPLOYED', detail: 'Gunboats defend the lighthouse',
      deck: '#477f65', hull: '#264c4c', edge: '#97efb9',
      outline: [[24, 0], [17, 8], [7, 8], [3, 13], [-22, 13], [-22, -13], [3, -13], [7, -8], [17, -8]] }
  ];

  function spawnSupplyShip(world) {
    const supply = supplies[world.supplyKind];
    launchShip(world, ...supply.lane, supply.kind);
    world.supplyKind = (world.supplyKind + 1) % supplies.length;
  }

  function grantSupplyBonus(world, ship) {
    const supply = supplies.find(item => item.kind === ship.kind);
    if (ship.kind === 'supply-burn') world.burnTime = 8;
    if (ship.kind === 'supply-freeze') LIGHTKEEPER.freezeAllWraiths(world, 4);
    if (ship.kind === 'escort') LIGHTKEEPER.deployEscorts(world, world.wave >= 4 ? 2 : 1, 15);
    LIGHTKEEPER.announce(world, supply.title, supply.detail, 'skill', 2.4);
    world.events.push('powerup');
  }

  function drawSupplyShip(ctx, kind) {
    const { polygon, segment } = LIGHTKEEPER;
    const supply = supplies.find(item => item.kind === kind);
    ctx.shadowColor = supply.edge;
    ctx.shadowBlur = 13;
    polygon(ctx, supply.outline, supply.hull, supply.edge, 2.6);
    ctx.shadowBlur = 0;
    polygon(ctx, [[17, 0], [9, 8], [-16, 8], [-17, -8], [9, -8]], supply.deck);

    if (kind === 'supply-burn') {
      polygon(ctx, [[11, 1], [1, 8], [-7, 6], [-11, 1], [-6, -7], [-5, -1], [5, -10], [3, -2], [9, -5]],
        '#fff0a1');
    } else if (kind === 'supply-freeze') {
      segment(ctx, -9, 0, 9, 0, '#e8fdff', 2);
      segment(ctx, -5, -7, 5, 7, '#e8fdff', 2);
      segment(ctx, -5, 7, 5, -7, '#e8fdff', 2);
    } else {
      polygon(ctx, [[8, -8], [9, 2], [6, 7], [0, 10], [-6, 7], [-9, 2], [-8, -8]], '#baf6cb', '#153f3a', 2);
    }
  }

  Object.assign(LIGHTKEEPER, { spawnSupplyShip, grantSupplyBonus, drawSupplyShip });
})();
