'use strict';

(() => {
  const { lighthouse, clamp, distance, turn, scatterParticles } = LIGHTKEEPER;

  function placeMine(world) {
    if (world.mines.length >= 2 || world.mineCd > 0) return false;
    const x = clamp(lighthouse.x + Math.cos(world.beam.angle) * 300, 90, 1190);
    const y = clamp(lighthouse.y + Math.sin(world.beam.angle) * 300, 195, 600);
    world.mines.push({ x, y, radius: 46, life: 25 });
    world.mineCd = 6;
    return true;
  }

  function updateMines(world, dt) {
    world.mineCd = world.mineCd <= dt + 1e-9 ? 0 : world.mineCd - dt;
    for (const burst of world.mineBursts) burst.life -= dt;
    world.mineBursts = world.mineBursts.filter(burst => burst.life > 0);
    world.mines = world.mines.filter(mine => {
      mine.life -= dt;
      if (mine.life <= 0) return false;
      const wraith = world.wraiths.find(wraith => wraith.hp > 0 && distance(wraith, mine) <= mine.radius);
      if (!wraith) return true;

      const { x, y } = mine;
      wraith.hp -= 70;
      world.mineBursts.push({ x, y, life: .3 });
      scatterParticles(world, mine, 26, 'spark');
      world.shake = Math.max(world.shake, .25);
      world.floaters.push({ x, y: y - 22, value: 'MINE HIT', detail: '', kind: 'danger', life: 1.48 });
      world.events.push('mine');
      return false;
    });
  }

  function drawArmedMine(ctx, mine, time) {
    const { x, y, radius } = mine;
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = .8;
    ctx.beginPath();
    ctx.arc(x, y, radius + Math.sin(time * 4) * 3, 0, turn);
    ctx.stroke();

    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, turn);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffd573';
    ctx.strokeStyle = '#7a4a12';
    ctx.beginPath();
    ctx.moveTo(x, y - 13);
    for (let i = 1; i < 16; i++) {
      const angle = i * turn / 16 - Math.PI / 2;
      const spike = i % 2 === 0 ? 13 : 6;
      ctx.lineTo(x + Math.cos(angle) * spike, y + Math.sin(angle) * spike);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawMineBurst(ctx, burst) {
    const { x, y, life } = burst;
    ctx.globalAlpha = life / .3;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, 46 + (.3 - life) * 220, 0, turn);
    ctx.stroke();

    ctx.globalAlpha *= .6;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, turn);
    ctx.fill();
  }

  function drawMines(ctx, world) {
    ctx.save();
    for (const mine of world.mines) drawArmedMine(ctx, mine, world.time);
    for (const burst of world.mineBursts) drawMineBurst(ctx, burst);
    ctx.restore();
  }

  Object.assign(LIGHTKEEPER, { placeMine, updateMines, drawMines });
})();
