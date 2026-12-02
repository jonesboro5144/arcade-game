'use strict';

(() => {
  const {
    width, height, lighthouse, harbor, colors, turn, distance, bearing, seededRandom, currents,
    writeText, drawHud, drawFloaters, drawAlerts, drawTitle, drawGameOver, drawPause
  } = LIGHTKEEPER;

  function polygon(ctx, points, fill, edge, lineWidth = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function oval(ctx, x, y, rx, ry, fill, edge) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, turn);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.stroke();
    }
  }

  function segment(ctx, x, y, a, b, color, thickness = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function makeSea() {
    const backing = document.createElement('canvas');
    backing.width = width;
    backing.height = height;
    const ctx = backing.getContext('2d');
    const depth = ctx.createRadialGradient(645, 442, 30, 635, 423, 760);
    depth.addColorStop(0, '#1f5057');
    depth.addColorStop(.43, '#12323d');
    depth.addColorStop(.8, '#0a222d');
    depth.addColorStop(1, '#071722');
    ctx.fillStyle = depth;
    ctx.fillRect(0, 0, width, height);
    const random = seededRandom(589902);

    for (let i = 0; i < 7900; i++) {
      const tint = random();
      ctx.fillStyle = tint > .56 ? 'rgba(147,217,201,.065)' : 'rgba(1,11,22,.14)';
      ctx.fillRect(random() * width, random() * height, 1 + random() * 5, 1);
    }

    for (let i = 0; i < 575; i++) {
      const x = random() * width;
      const y = random() * height;
      const length = 10 + random() * 34;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + length * .55, y - 3, x + length, y);
      ctx.strokeStyle = 'rgba(115,188,181,' + (.045 + random() * .09) + ')';
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(lighthouse.x, lighthouse.y);
    ctx.strokeStyle = 'rgba(130,207,200,.12)';
    for (const radius of [117, 220, 322, 424, 526]) {
      ctx.setLineDash(radius === 117 ? [1, 9] : [3, 8]);
      oval(ctx, 0, 0, radius, radius, null, 'rgba(130,207,200,.135)');
    }
    ctx.setLineDash([]);
    for (let i = 0; i < 72; i++) {
      const a = i * turn / 72;
      segment(ctx, Math.cos(a) * 424, Math.sin(a) * 424, Math.cos(a) * 433, Math.sin(a) * 433,
        'rgba(130,207,200,.21)');
    }
    ctx.restore();
    return backing;
  }

  function drawFog(ctx, world) {
    const fog = world.difficulty.fog;
    for (let i = 0; i < 18; i++) {
      const x = (i * 296.7 + world.time * (4 + i % 3) + 400) % 1618 - 165;
      const y = 146 + (i * 47.73) % 510;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, .19 + i % 3 * .025);
      const gradient = ctx.createRadialGradient(0, 0, 1, 0, 0, 145 + i % 4 * 34);
      gradient.addColorStop(0, 'rgba(94,171,173,' + (.077 + fog * .37) + ')');
      gradient.addColorStop(.55, 'rgba(90,150,163,' + fog * .21 + ')');
      gradient.addColorStop(1, 'rgba(90,150,163,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(-260, -260, 520, 520);
      ctx.restore();
    }
  }

  function drawHarbor(ctx, world) {
    const { x, y } = harbor;
    ctx.save();
    ctx.translate(x, y);

    const water = ctx.createRadialGradient(0, 0, 10, 0, 0, 180);
    water.addColorStop(0, 'rgba(73,206,173,.27)');
    water.addColorStop(1, 'rgba(73,206,173,0)');
    ctx.fillStyle = water;
    ctx.fillRect(-180, -180, 360, 360);
    ctx.lineWidth = 1;
    oval(ctx, 0, 0, 29 + Math.sin(world.time * 3) * 2, 20, 'rgba(76,191,165,.14)', '#74cbb7');

    const shore = [[-208, 140], [-169, 104], [-127, 95], [-101, 65], [-83, 61], [-62, 23],
      [-38, 29], [-37, 54], [-22, 66], [20, 66], [36, 53], [39, 32], [58, 23],
      [82, 46], [115, 66], [125, 91], [174, 112], [207, 140], [207, 167], [-208, 167]];
    polygon(ctx, shore, '#10292b', '#5a8f80', 2.5);
    polygon(ctx, [[-197, 151], [-148, 118], [-113, 115], [-70, 71], [-44, 69], [-25, 79], [24, 79],
      [58, 58], [77, 61], [104, 98], [150, 118], [178, 147], [191, 166], [-190, 166]], '#1d3d39');
    polygon(ctx, [[-169, 104], [-127, 95], [-101, 65], [-83, 61], [-62, 23], [-38, 29],
      [-62, 37], [-76, 76], [-100, 83], [-125, 105]], '#284748');
    polygon(ctx, [[39, 32], [58, 23], [82, 46], [115, 66], [125, 91], [174, 112],
      [145, 111], [108, 87], [98, 71], [75, 64], [56, 40]], '#284748');

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      polygon(ctx, [[37, 48], [37, 10], [58, 10], [63, 48]], '#685547', '#bb9c70', 1.5);
      for (let i = 0; i < 6; i++) segment(ctx, 39, 16 + i * 5, 59, 16 + i * 5, '#312f2b');
      ctx.fillStyle = '#7adcca';
      ctx.shadowColor = '#6fedc7';
      ctx.shadowBlur = 11;
      ctx.fillRect(35, 8, 5, 5);
      ctx.restore();
    }
    polygon(ctx, [[-7, 2], [0, 9], [7, 2], [0, 13]], '#c5f9d3');
    writeText(ctx, 'HARBOR', 0, 51, { size: 14, track: 2, color: colors.foam, align: 'center', stroke: 4 });
    ctx.restore();
  }

  function traceBeam(ctx, angle, spread) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 1400, angle - spread, angle + spread);
    ctx.closePath();
  }

  function drawLighthouseBeam(ctx, beam, time) {
    if (beam.blackout > 0) return;
    ctx.save();
    ctx.translate(lighthouse.x, lighthouse.y);
    const halo = ctx.createRadialGradient(0, 0, 5, 0, 0, 880);
    halo.addColorStop(0, 'rgba(255,243,166,.77)');
    halo.addColorStop(.22, 'rgba(255,209,114,.51)');
    halo.addColorStop(.67, 'rgba(255,178,77,.26)');
    halo.addColorStop(1, 'rgba(238,161,70,.05)');
    ctx.globalCompositeOperation = 'screen';
    const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, 98);
    glow.addColorStop(0, 'rgba(255,226,146,.4)');
    glow.addColorStop(1, 'rgba(255,185,85,0)');
    oval(ctx, 0, 0, 98, 98, glow);
    if (beam.focused) {
      const glowFocused = ctx.createRadialGradient(0, 0, 12, 0, 0, 147);
      glowFocused.addColorStop(0, 'rgba(255,226,146,.55)');
      glowFocused.addColorStop(1, 'rgba(255,185,85,0)');
      oval(ctx, 0, 0, 147, 147, glowFocused);
    }
    traceBeam(ctx, beam.angle, beam.spread);
    ctx.fillStyle = halo;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (const part of [-1, -.26, .26, 1]) {
      const a = beam.angle + beam.spread * part * .99;
      const ray = ctx.createLinearGradient(0, 0, Math.cos(a) * 850, Math.sin(a) * 850);
      ray.addColorStop(0, 'rgba(255,245,180,.85)');
      ray.addColorStop(.5, 'rgba(255,201,108,.4)');
      ray.addColorStop(1, 'rgba(255,183,82,0)');
      const thickness = (Math.abs(part) === 1 ? 2.3 : 1.2) + (beam.focused ? 1 : 0);
      segment(ctx, 0, 0, Math.cos(a) * 960, Math.sin(a) * 960, ray, thickness);
    }
    const dust = seededRandom(395573);
    for (let i = 0; i < 310; i++) {
      const a = beam.angle + (dust() * 2 - 1) * beam.spread;
      const d = 32 + (dust() * 800 + time * (8 + i % 3)) % 800;
      ctx.fillStyle = 'rgba(255,219,148,' + dust() * .38 + ')';
      ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, 2 + dust() * 4, 1);
    }
    ctx.restore();
    ctx.restore();
  }

  function drawRings(ctx, world) {
    if (!world.rippleUnlocked) return;
    const broken = world.ringBreakTime > 0;
    const { x, y } = lighthouse;
    ctx.save();
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const radius = 100 + (world.time * 36 + i * 120) % 360;
      oval(ctx, x, y, radius, radius, null, broken ? 'rgba(255,110,142,.30)' : 'rgba(255,214,130,.34)');
    }
    ctx.setLineDash([6, 8]);
    const boundary = LIGHTKEEPER.weakenRadius(world);
    oval(ctx, x, y, boundary, boundary, null, broken ? 'rgba(255,110,142,.28)' : 'rgba(255,214,130,.28)');
    ctx.restore();
  }

  function drawTower(ctx, world) {
    const { x, y } = lighthouse;
    const blackedOut = world.beam.blackout > 0 || world.ended;
    const doubleLamp = world.towerLevel >= 2;
    const goldLamp = world.towerLevel >= 3;
    const lampFill = blackedOut ? '#41424a' : goldLamp ? '#fffbe8' : '#ffda83';
    const lampEdge = blackedOut ? '#94636b' : '#fff5bb';
    ctx.save();
    ctx.translate(x, y);
    if (world.shield > 0 && !world.ended) {
      ctx.lineWidth = 3;
      oval(ctx, 0, 0, 43 + Math.sin(world.time * 24) * 4, 43, 'rgba(115,231,208,.09)',
        Math.sin(world.time * 26) > 0 ? '#9cf8df' : '#537e84');
    }

    if (world.burnTime > 0 && !world.ended) {
      ctx.lineWidth = 4;
      oval(ctx, 0, 0, 62, 62, 'rgba(255,139,57,.09)', '#ffa348');
    }

    oval(ctx, 0, 48, 47, 16, 'rgba(1,11,17,.52)');
    if (goldLamp) {
      ctx.lineWidth = 3;
      oval(ctx, 0, 48, 52, 20, null, '#ffd573');
    }
    polygon(ctx, [[-42, 46], [-31, 35], [29, 35], [43, 46], [37, 58], [-38, 58]],
      '#273942', '#526769', 1.5);
    polygon(ctx, [[-28, 49], [-19, -2], [18, -2], [28, 49], [17, 54], [-20, 54]],
      '#dbc7a0', '#071621', 3);
    polygon(ctx, [[7, 3], [18, -2], [28, 49], [17, 54], [10, 50]], '#897963');
    polygon(ctx, [[-22, 19], [22, 19], [25, 33], [-25, 33]], '#b15344');
    polygon(ctx, [[-25, 33], [25, 33], [22, 37], [-26, 37]], '#793d39');
    ctx.fillStyle = '#162831';
    ctx.fillRect(-5, 38, 11, 16);
    ctx.fillStyle = '#edac6c';
    ctx.fillRect(-2, 42, 5, 10);
    polygon(ctx, [[-31, 6], [30, 6], [27, 13], [-26, 13]], '#203443', '#91a097', 1.5);

    if (!blackedOut) {
      ctx.shadowColor = goldLamp ? '#ffe9a8' : '#ffbe54';
      ctx.shadowBlur = doubleLamp ? 30 : 22;
    }
    polygon(ctx, [[-22, 4], [-18, -16], [18, -16], [22, 4]], lampFill, lampEdge, 2);
    if (doubleLamp) {
      polygon(ctx, [[-17, -17], [-12, -38], [12, -38], [17, -17]], lampFill, lampEdge, 2);
    }
    ctx.shadowBlur = 0;
    segment(ctx, -7, -16, -9, 4, '#534542', 2);
    segment(ctx, 7, -16, 9, 4, '#534542', 2);
    if (doubleLamp) {
      segment(ctx, 0, -38, 0, -18, '#534542', 2);
      segment(ctx, -18, -17, 18, -17, '#203443', 4);
      ctx.translate(0, -22);
    }
    polygon(ctx, [[-27, -16], [-19, -23], [-4, -30], [3, -30], [21, -23], [27, -16]],
      '#b85a45', '#f8a16f', 1.6);
    polygon(ctx, [[1, -29], [21, -23], [27, -16], [11, -17]], '#753b38');
    segment(ctx, 0, -29, 0, -39, '#afaa96', 2);
    oval(ctx, 0, -39, 2.5, 2.5, blackedOut ? '#936272' : '#ffdc88');
    ctx.restore();
  }

  function drawShip(ctx, ship) {
    if (ship.wake.length > 2) {
      const color = ship.helm > 0 ? '110,227,196' : '99,158,160';
      for (const side of [-1, 1]) {
        for (let i = 1; i < ship.wake.length; i++) {
          const a = ship.wake[i - 1];
          const b = ship.wake[i];
          const gap = side * (2 + (ship.wake.length - i) * .91);
          const px = Math.sin(ship.heading) * gap;
          const py = -Math.cos(ship.heading) * gap;
          segment(ctx, a.x + px, a.y + py, b.x + px, b.y + py,
            'rgba(' + color + ',' + i / ship.wake.length * .59 + ')', 2.2);
        }
      }
    }

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.heading);
    if (ship.kind !== 'ship') {
      LIGHTKEEPER.drawSupplyShip(ctx, ship.kind);
      ctx.restore();
      return;
    }
    if (ship.lit) {
      ctx.shadowColor = '#fac66f';
      ctx.shadowBlur = 13;
    }
    const rim = ship.lit ? '#fff0a5' : ship.helm > 0 ? '#8ee3cc' : '#d1ab72';
    polygon(ctx, [[24, 0], [14, 9], [-15, 10], [-21, 5], [-21, -5], [-15, -10], [14, -9]],
      ship.lit ? '#65412c' : '#2b3537', rim, 2);
    ctx.shadowBlur = 0;
    polygon(ctx, [[18, 0], [11, 6], [-16, 6], [-18, -5], [11, -6]], ship.lit ? '#b28043' : '#677b70');
    ctx.fillStyle = '#e9d1a1';
    ctx.fillRect(-5, -6, 11, 12);
    ctx.fillStyle = '#243a3d';
    ctx.fillRect(2, -5, 3, 10);
    ctx.fillStyle = '#ffc875';
    ctx.fillRect(-14, -9, 4, 3);
    ctx.fillRect(-14, 6, 4, 3);
    ctx.restore();
  }

  function drawWraith(ctx, wraith, closest, world) {
    const swift = wraith.kind === 'swift';
    const boss = wraith.kind === 'boss';
    const elite = wraith.kind === 'elite';
    const blink = wraith.kind === 'blink';
    const size = wraith.radius;
    const frozen = world.freezeTime > 0;
    const neon = elite ? '#ffd573' : blink ? '#7dffb0' : frozen ? '#d2faff' : closest ? '#ff8490' :
      boss ? wraith.bossColor : swift ? '#e87eb2' : '#bb6b92';
    const facing = bearing(wraith, lighthouse);
    const sway = Math.sin((frozen ? wraith.age : world.time) * 5 + wraith.phase);
    ctx.save();
    ctx.translate(wraith.x, wraith.y);
    if (boss && wraith.entrance > 0) {
      const scale = 1 - .5 * (wraith.entrance / 1.2);
      ctx.scale(scale, scale);
    }
    const mist = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 2.7);
    mist.addColorStop(0, elite ? 'rgba(255,197,80,.48)' : blink ? 'rgba(110,255,170,.42)' :
      frozen ? 'rgba(104,210,250,.50)' :
      closest || boss ? 'rgba(235,73,117,.38)' : 'rgba(181,74,140,.28)');
    mist.addColorStop(1, elite ? 'rgba(255,197,80,0)' : 'rgba(196,63,124,0)');
    oval(ctx, 0, 0, size * 2.7, size * 2.7, mist);
    ctx.save();
    ctx.rotate(facing);
    ctx.scale(size / 20, size / 20);
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.bezierCurveTo(21, -12, 4, -22, -7, -16);
    ctx.bezierCurveTo(-15, -14, -25, -11, -37, -17 - sway * 3);
    ctx.bezierCurveTo(-33, -9, -25, -5, -19, -4);
    ctx.quadraticCurveTo(-22, 0, -32, 0 + sway * 3);
    ctx.quadraticCurveTo(-24, 6, -17, 5);
    ctx.quadraticCurveTo(-19, 12, -29, 15 + sway * 4);
    ctx.bezierCurveTo(-15, 18, -6, 12, 3, 16);
    ctx.bezierCurveTo(12, 18, 21, 7, 19, 0);
    ctx.fillStyle = wraith.lit && elite ? '#a66a24' : frozen ? '#659fc1' :
      wraith.lit ? '#5f2b46' : '#28192e';
    ctx.fill();
    if (wraith.flash > 0) {
      ctx.fillStyle = '#fff3c4';
      ctx.globalAlpha = wraith.flash / .12 * .8;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = !elite && !frozen && wraith.lit ? '#ffcd98' : neon;
    ctx.lineWidth = closest ? 2.1 : 1.45;
    ctx.stroke();

    const eyes = frozen ? '#e9ffff' : elite ? '#fff1b1' : '#ff9aab';
    polygon(ctx, [[14, -9], [8, -3], [4, -4], [5, -11]], eyes);
    polygon(ctx, [[14, 9], [8, 3], [4, 4], [5, 11]], eyes);
    if (boss) {
      const fins = frozen ? '#497f9f' : '#953e68';
      polygon(ctx, [[-4, -15], [-19, -30], [1, -22], [12, -16], [0, -18]], fins, eyes);
      polygon(ctx, [[-4, 15], [-19, 30], [1, 22], [12, 16], [0, 18]], fins, eyes);
      polygon(ctx, [[12, 0], [4, -3], [-2, 0], [4, 3]], frozen ? eyes : '#ffc3b9');
    }
    if (frozen) {
      for (const [x, y] of [[-16, -11], [-13, 9], [1, -1]]) {
        polygon(ctx, [[x, y - 7], [x + 3, y], [x, y + 5], [x - 3, y]], '#d7fbff', '#78d1f4');
      }
    }
    ctx.restore();

    const barW = boss ? 94 : size * 2.1;
    ctx.fillStyle = '#1e1724';
    ctx.fillRect(-barW / 2 - 2, -size - 15, barW + 4, 8);
    ctx.fillStyle = boss ? neon : (!elite && !frozen && wraith.lit ? '#ffbb75' : neon);
    ctx.fillRect(-barW / 2, -size - 13, barW * Math.max(0, wraith.hp / wraith.maxHp), 4);
    if (boss) {
      // Consistent boss marker: red crown chevron above a boss-colour HP bar.
      const crownY = -size - 27;
      polygon(ctx, [[-11, crownY + 7], [-11, crownY - 3], [-5, crownY + 2], [0, crownY - 5],
        [5, crownY + 2], [11, crownY - 3], [11, crownY + 7], [0, crownY + 10]], '#ff3b30', '#7a0d0d', 1.5);
      if (wraith.trait === 'shielded' && wraith.shield > 0) {
        ctx.lineWidth = 2;
        oval(ctx, 0, 0, size + 9, size + 9, null, 'rgba(255,213,115,.85)');
      }
    }
    if (elite) {
      const markerY = -size - 24;
      polygon(ctx, [[0, markerY - 7], [7, markerY], [0, markerY + 7], [-7, markerY]], neon, '#412711', 2);
    } else if (closest && !boss) {
      polygon(ctx, [[-4, -size - 23], [4, -size - 23], [0, -size - 18]], '#ff8490');
    }
    if (wraith.weakened) {
      const markerY = -size - (elite ? 38 : 32);
      const cyan = '#a7eaff';
      polygon(ctx, [[-4, markerY - 2], [4, markerY - 2], [0, markerY + 3]], cyan);
      writeText(ctx, 'WEAK', 0, markerY - 4, { size: 10, color: cyan, align: 'center', stroke: 3 });
    }
    if (blink) {
      const markerY = -size - (wraith.weakened ? 46 : 32);
      const green = '#7dffb0';
      polygon(ctx, [[-4, markerY - 2], [4, markerY - 2], [0, markerY + 3]], green);
      writeText(ctx, 'BLINK', 0, markerY - 4, { size: 10, color: green, align: 'center', stroke: 3 });
    }
    ctx.restore();
  }

  const particleColors = { spark: '#ffcf77', foam: '#9cf7d4', impact: '#ff8090', ember: '#ff8e39', ice: '#b9f5ff', blink: '#7dffb0' };

  function drawEffects(ctx, world) {
    for (const particle of world.particles) {
      ctx.globalAlpha = particle.life / particle.maxLife;
      ctx.fillStyle = particleColors[particle.kind];
      ctx.fillRect(particle.x, particle.y, particle.size * 1.55, particle.size);
    }
    ctx.globalAlpha = 1;
    for (const ember of world.embers) {
      ctx.shadowColor = '#ffc96c';
      ctx.shadowBlur = 13;
      oval(ctx, ember.x, ember.y, 5, 5, '#fff1aa');
    }
    ctx.shadowBlur = 0;
  }

  function drawCurrents(ctx, time) {
    ctx.save();
    for (const lane of currents) {
      ctx.setLineDash([2, 10]);
      segment(ctx, 0, lane.y, width, lane.y, 'rgba(128,215,202,.14)');
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(128,215,202,.34)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const drift = i * 320 + time * lane.speed * lane.dir * 3;
        const x = ((drift % 1400 + 1400) % 1400) - 60;
        const y = lane.y + (i % 2 === 0 ? -14 : 14);
        ctx.moveTo(x - 8 * lane.dir, y - 6);
        ctx.lineTo(x, y);
        ctx.lineTo(x - 8 * lane.dir, y + 6);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRain(ctx, time) {
    for (let i = 0; i < 115; i++) {
      const x = (i * 151.91 - time * 134 % 1430 + 1450) % 1430 - 40;
      const y = (i * 67.41 + time * (268 + i % 4 * 18)) % 780 - 30;
      segment(ctx, x, y, x - 6, y + 16, 'rgba(138,202,213,.23)');
    }
  }

  function drawLightning(ctx, world) {
    ctx.save();
    ctx.fillStyle = 'rgba(178,214,255,' + world.lightning * .5 + ')';
    ctx.fillRect(0, 0, width, height);
    if (world.bolt) {
      ctx.beginPath();
      ctx.moveTo(world.bolt[0].x, world.bolt[0].y);
      for (const point of world.bolt.slice(1)) ctx.lineTo(point.x, point.y);
      ctx.strokeStyle = 'rgba(190,220,255,.5)';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = '#f2f8ff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function createRenderer(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    const sea = makeSea();

    function drawPlayfield(world) {
      ctx.drawImage(sea, 0, 0);
      drawCurrents(ctx, world.time);
      ctx.save();
      if (world.shake > 0) {
        ctx.translate(Math.sin(world.shake * 101) * world.shake * 23, Math.cos(world.shake * 139) * world.shake * 17);
      }
      drawRings(ctx, world);
      drawFog(ctx, world);
      LIGHTKEEPER.drawReefs(ctx, world.time);
      drawHarbor(ctx, world);
      if (!world.ended) drawLighthouseBeam(ctx, world.beam, world.time);
      for (const ship of world.ships) drawShip(ctx, ship);
      LIGHTKEEPER.drawDefenders(ctx, world);
      LIGHTKEEPER.drawMines(ctx, world);
      LIGHTKEEPER.drawSalvage(ctx, world);
      let closest;
      for (const wraith of world.wraiths) {
        if (!closest || distance(wraith, lighthouse) < distance(closest, lighthouse)) closest = wraith;
      }
      for (const wraith of world.wraiths) drawWraith(ctx, wraith, wraith === closest, world);
      drawTower(ctx, world);
      drawEffects(ctx, world);
      if (world.rain) drawRain(ctx, world.time);
      ctx.restore();
      if (world.lightning > 0) drawLightning(ctx, world);
      if (world.boss && world.bossIntro && world.bossIntro.life > 0) {
        const glow = ctx.createRadialGradient(world.boss.x, world.boss.y, 10, world.boss.x, world.boss.y, 170);
        glow.addColorStop(0, 'rgba(255,80,80,.30)');
        glow.addColorStop(1, 'rgba(255,80,80,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(world.boss.x - 170, world.boss.y - 170, 340, 340);
      }
      if (world.bossIntro && world.bossIntro.life > 0) {
        const intro = world.bossIntro;
        ctx.save();
        ctx.globalAlpha = Math.min(1, intro.life * 2);
        ctx.fillStyle = 'rgba(6,12,18,.74)';
        ctx.fillRect(0, 296, width, 118);
        ctx.fillStyle = '#ff3b30';
        ctx.fillRect(0, 296, width, 3);
        ctx.fillRect(0, 411, width, 3);
        writeText(ctx, '⚠  WARNING  ⚠', 640, 336, { size: 26, color: '#ff3b30', align: 'center', track: 4 });
        writeText(ctx, intro.name, 640, 386,
          { size: 44, color: intro.color, align: 'center', track: 2, face: '"Arial Black", "DejaVu Sans", system-ui, sans-serif', weight: 900 });
        writeText(ctx, intro.trait + '  ·  BOSS ' + (intro.index + 1) + ' OF 10', 640, 408,
          { size: 14, color: colors.muted, align: 'center', track: 2 });
        ctx.restore();
      }
      if (world.bossFlash > 0) {
        ctx.fillStyle = 'rgba(255,59,48,' + (world.bossFlash * .35) + ')';
        ctx.fillRect(0, 0, width, height);
      }
      if (world.clearFlash > 0) {
        ctx.fillStyle = 'rgba(255,214,130,' + (world.clearFlash * .55) + ')';
        ctx.fillRect(0, 0, width, height);
      }
    }

    function drawFrame(frame) {
      const { world, mode, best } = frame;
      if (mode === 'title') {
        ctx.drawImage(sea, 0, 0);
        ctx.save();
        ctx.translate(241, -20);
        drawPlayfield(world);
        ctx.restore();
        drawTitle(ctx, best);
        return;
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 143, 1280, 531);
      ctx.clip();
      drawPlayfield(world);
      if (mode === 'play') {
        drawFloaters(ctx, world);
        drawAlerts(ctx, world);
      }
      ctx.restore();
      drawHud(ctx, world, best);
      if (mode === 'end') drawGameOver(ctx, world, best);
      if (mode === 'pause') drawPause(ctx);
    }

    return drawFrame;
  }

  Object.assign(LIGHTKEEPER, { createRenderer, oval, polygon, segment });
})();
