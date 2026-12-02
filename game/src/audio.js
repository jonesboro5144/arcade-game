'use strict';

(() => {
  function createSound() {
    let context;
    let muted = false;

    function unlock() {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio || muted) return;
      context ||= new Audio();
      if (context.state === 'suspended') context.resume().catch(() => {});
    }

    function tone(from, to, delay, duration, volume, type = 'sine') {
      const at = context.currentTime + delay;
      const voice = context.createOscillator();
      const envelope = context.createGain();
      voice.type = type;
      voice.frequency.setValueAtTime(from, at);
      voice.frequency.exponentialRampToValueAtTime(to, at + duration);
      envelope.gain.setValueAtTime(.001, at);
      envelope.gain.exponentialRampToValueAtTime(volume, at + .018);
      envelope.gain.exponentialRampToValueAtTime(.001, at + duration);
      voice.connect(envelope).connect(context.destination);
      voice.start(at);
      voice.stop(at + duration);
    }

    function play(event) {
      if (muted || context?.state !== 'running') return;
      switch (event) {
        case 'rescue':
          [587, 784, 1175].forEach((note, i) => tone(note, note * .998, i * .075, .44, .075));
          break;
        case 'burn':
          tone(810, 143, 0, .24, .038, 'sawtooth');
          tone(540, 110, .035, .29, .06, 'triangle');
          break;
        case 'fleet':
          [262, 392, 523, 784].forEach((note, i) => tone(note, note * 1.06, i * .065, .29, .065, 'triangle'));
          break;
        case 'frost':
          [1175, 1568, 2093].forEach((note, i) => tone(note, note * 1.12, i * .041, .48, .055));
          break;
        case 'powerup':
          tone(659, 659, 0, .32, .075);
          tone(1047, 1047, .10, .46, .08);
          break;
        case 'aura':
          tone(170, 420, 0, .26, .075, 'triangle');
          tone(440, 680, .08, .35, .045);
          break;
        case 'hit':
          tone(95, 36, 0, .43, .19, 'triangle');
          tone(61, 30, .04, .29, .028, 'square');
          break;
        case 'heat':
        case 'sink':
          tone(event === 'heat' ? 310 : 185, 52, 0, .35, .07, 'triangle');
          break;
        case 'wave':
        case 'boss':
          (event === 'boss' ? [82, 110, 155] : [392, 523, 659]).forEach((note, i) => {
            tone(note, note, i * .11, .33, .075, 'triangle');
          });
          break;
        case 'end':
          [220, 196, 130].forEach((note, i) => tone(note, note * .94, i * .15, .55, .08, 'triangle'));
          break;
      }
    }

    return {
      unlock, play,
      get muted() { return muted; },
      toggle() {
        muted = !muted;
        if (muted && context?.state === 'running') context.suspend().catch(() => {});
        if (!muted) unlock();
      }
    };
  }

  LIGHTKEEPER.createSound = createSound;
})();
