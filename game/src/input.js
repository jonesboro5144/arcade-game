'use strict';

(() => {
  const { width, height, lighthouse, bearing } = LIGHTKEEPER;
  const bindings = new Set(['ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'KeyM', 'KeyP', 'KeyR']);

  function bindControls(canvas) {
    const keys = new Set();
    const commands = new Set();
    let pointerAim = null;
    let mouseHeld = false;

    function aimFromPointer(event) {
      const box = canvas.getBoundingClientRect();
      pointerAim = bearing(lighthouse, {
        x: (event.clientX - box.left) * width / box.width,
        y: (event.clientY - box.top) * height / box.height
      });
    }

    window.addEventListener('keydown', event => {
      if (!bindings.has(event.code)) return;
      event.preventDefault();
      if (!keys.has(event.code) && !event.repeat) commands.add(event.code);
      keys.add(event.code);
      if (event.code.startsWith('Arrow')) pointerAim = null;
    });
    window.addEventListener('keyup', event => keys.delete(event.code));
    window.addEventListener('blur', () => {
      keys.clear();
      commands.clear();
      mouseHeld = false;
    });
    canvas.addEventListener('pointermove', aimFromPointer);
    canvas.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      aimFromPointer(event);
      canvas.setPointerCapture(event.pointerId);
      mouseHeld = true;
      commands.add('Click');
    });
    function releasePointer() {
      mouseHeld = false;
    }
    canvas.addEventListener('pointerup', releasePointer);
    canvas.addEventListener('pointercancel', releasePointer);
    canvas.addEventListener('lostpointercapture', releasePointer);

    return {
      sample() {
        const rotate = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
        return { aim: rotate ? null : pointerAim, rotate, focus: mouseHeld || keys.has('Space') };
      },
      takeCommands() {
        const pending = new Set(commands);
        commands.clear();
        return pending;
      }
    };
  }

  LIGHTKEEPER.bindControls = bindControls;
})();
