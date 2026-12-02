'use strict';

const LIGHTKEEPER = Object.create(null);

(() => {
  const width = 1280;
  const height = 720;
  const lighthouse = { x: 637, y: 486, radius: 33 };
  const harbor = { x: 637, y: 557, radius: 29 };
  const reefs = [
    { x: 158, y: 276, radius: 29 }, { x: 278, y: 468, radius: 34 },
    { x: 425, y: 578, radius: 26 }, { x: 479, y: 226, radius: 24 },
    { x: 804, y: 225, radius: 25 }, { x: 995, y: 496, radius: 32 },
    { x: 1128, y: 290, radius: 31 }, { x: 852, y: 597, radius: 27 }
  ];
  const currents = [
    { y: 260, dir: 1, speed: 14 },
    { y: 420, dir: -1, speed: 11 },
    { y: 560, dir: 1, speed: 9 }
  ];
  const waves = [
    { quota: 5, fog: .12, wraithEvery: 4.3, speed: 24, health: .9, fleet: 2 },
    { quota: 6, fog: .19, wraithEvery: 3.5, speed: 30, health: 1.05, fleet: 2 },
    { quota: 7, fog: .26, wraithEvery: 2.9, speed: 35, health: 1.18, fleet: 2 },
    { quota: 8, fog: .33, wraithEvery: 2.5, speed: 39, health: 1.32, fleet: 3 },
    { quota: 9, fog: .40, wraithEvery: 2.35, speed: 43, health: 1.42, fleet: 3 }
  ];
  const points = { ship: 100, wraith: 25, focusedWraith: 50, elite: 75, swift: 40, blink: 50, boss: 500, sunk: 50 };
  const colors = {
    ink: '#041016', panel: '#081a22', line: '#31545a', foam: '#80d7ca',
    cream: '#fff3d4', amber: '#ffcd75', coral: '#ff8292', muted: '#a6c5c4'
  };
  const turn = Math.PI * 2;
  const angleDelta = (target, angle) => Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const bearing = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);

  function seededRandom(seed) {
    let state = seed >>> 0 || 1;
    return () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
  }

  Object.assign(LIGHTKEEPER, {
    width, height, lighthouse, harbor, reefs, currents, waves, points, colors, turn,
    angleDelta, clamp, distance, bearing, seededRandom, step: 1 / 60
  });
})();
