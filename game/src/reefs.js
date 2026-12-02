'use strict';

(() => {
  const { reefs } = LIGHTKEEPER;

  function reefHit(x, y) {
    return reefs.some(reef => Math.hypot(x - reef.x, y - reef.y) < reef.radius * .75);
  }

  function drawReef(ctx, reef, time, index) {
    const { oval, polygon } = LIGHTKEEPER;
    const r = reef.radius;
    ctx.save();
    ctx.translate(reef.x, reef.y);
    for (let i = 0; i < 3; i++) {
      const shift = (time * 6 + i * 8) % 24;
      ctx.lineWidth = 1.35;
      oval(ctx, 0, 4, r + shift, r * .54 + shift * .55, null,
        'rgba(131,208,190,' + ((1 - shift / 24) * .37) + ')');
    }
    ctx.scale(r / 30, r / 30);
    if (index % 2) ctx.scale(-1, 1);
    polygon(ctx, [[-33, 3], [-21, -13], [-10, -14], [0, -31], [17, -27], [31, -6], [32, 9], [13, 15], [-14, 14]],
      '#0a1c24', '#3d6469', 1.4);
    polygon(ctx, [[-33, 3], [-21, -13], [-10, -14], [0, -31], [17, -27], [11, -11], [-6, -4], [-15, 7]],
      '#23414a');
    polygon(ctx, [[-10, -14], [0, -31], [17, -27], [8, -23], [3, -13], [-6, -10]], '#39565c');
    polygon(ctx, [[9, -7], [21, -14], [31, -6], [32, 9], [13, 15]], '#07151d');
    ctx.restore();
  }

  function drawReefs(ctx, time) {
    reefs.forEach((reef, index) => drawReef(ctx, reef, time, index));
  }

  Object.assign(LIGHTKEEPER, { reefHit, drawReefs });
})();
