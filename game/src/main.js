'use strict';

(() => {
  const {
    bindControls, createSound, createRenderer, createWorld, stepWorld, prepareShot, step
  } = LIGHTKEEPER;
  const canvas = document.getElementById('lightkeeper');
  const controls = bindControls(canvas);
  const sound = createSound();
  const render = createRenderer(canvas);
  const query = new URLSearchParams(location.search);
  const seed = Number(query.get('seed')) >>> 0 || (query.has('shot') ? 1 : Date.now() >>> 0);
  const scoreKey = 'lightkeeper.highScore';

  function readHighScore() {
    try {
      return Math.max(0, Number(localStorage.getItem(scoreKey)) || 0);
    } catch {
      return 0;
    }
  }

  let record = readHighScore();
  let shot = prepareShot(query.get('shot'), seed);
  let world = shot?.world || createWorld(seed);
  let mode = shot?.mode || 'title';
  let last = performance.now();

  function keepHighScore() {
    if (world.score <= record) return;
    record = world.score;
    try {
      localStorage.setItem(scoreKey, String(record));
    } catch {
      // The running session can still retain its record when storage is disabled.
    }
  }

  function restartGame() {
    shot = null;
    world = createWorld(seed);
    mode = 'play';
  }

  function processCommands(commands) {
    if (commands.size) sound.unlock();
    if (commands.has('KeyM')) sound.toggle();
    if (commands.has('KeyR') || (mode === 'title' &&
      (commands.has('Enter') || commands.has('Click') || commands.has('Space')))) {
      restartGame();
      return;
    }
    if (!shot && commands.has('KeyP') && (mode === 'play' || mode === 'pause')) {
      mode = mode === 'play' ? 'pause' : 'play';
    }
    if (!shot && mode === 'play' && commands.size) {
      const firstNewEvent = world.events.length;
      for (const code of commands) {
        if (code === 'KeyZ' || code === 'KeyX' || code === 'KeyC') LIGHTKEEPER.trySkill(world, code);
        if (code === 'KeyT') LIGHTKEEPER.placeMine(world);
        if (code === 'Digit1') LIGHTKEEPER.buyUpgrade(world, 'power');
        if (code === 'Digit2') LIGHTKEEPER.buyUpgrade(world, 'range');
        if (code === 'Digit3') LIGHTKEEPER.buyUpgrade(world, 'rate');
      }
      for (const event of world.events.splice(firstNewEvent)) sound.play(event);
    }
  }

  function advanceGame(elapsed) {
    if (shot || mode === 'pause' || mode === 'end') return;
    const input = mode === 'title' ? { aim: -.69 + Math.sin(world.time * .49) * .24 } : controls.sample();
    while (elapsed > 0) {
      const dt = Math.min(elapsed, step);
      elapsed -= dt;
      stepWorld(world, input, dt);
      if (mode === 'play') {
        for (const event of world.events) sound.play(event);
        keepHighScore();
        if (world.ended) {
          mode = 'end';
          break;
        }
      } else if (world.ended) {
        world = createWorld(seed);
      }
    }
  }

  function gameLoop(now) {
    const elapsed = Math.min(.067, Math.max(0, (now - last) / 1000));
    last = now;
    processCommands(controls.takeCommands());
    advanceGame(elapsed);
    render({ world, mode, best: shot?.best ?? record, muted: sound.muted });
    requestAnimationFrame(gameLoop);
  }

  render({ world, mode, best: shot?.best ?? record, muted: sound.muted });
  requestAnimationFrame(gameLoop);
})();
