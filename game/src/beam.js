'use strict';

(() => {
  const { lighthouse, angleDelta, bearing, clamp } = LIGHTKEEPER;

  function createBeam() {
    return { angle: -1.47, spread: .30, heat: 0, blackout: 0, focused: false };
  }

  function updateBeam(beam, controls, dt, rate = 0) {
    const cooling = 1 + .2 * rate;
    beam.aimRange = controls.aimRange;
    if (controls.rotate) beam.angle += controls.rotate * 2.9 * dt;
    else if (controls.aim != null) beam.angle += angleDelta(controls.aim, beam.angle) * Math.min(1, dt * 19);
    beam.angle = angleDelta(beam.angle, 0);

    if (beam.blackout > 0) {
      beam.blackout = Math.max(0, beam.blackout - dt * cooling);
      beam.heat = beam.blackout / 3;
      beam.focused = false;
      return false;
    }

    beam.focused = Boolean(controls.focus);
    beam.spread += ((beam.focused ? .145 : .30) - beam.spread) * Math.min(1, dt * 15);
    beam.heat = clamp(beam.heat + (beam.focused ? .43 : -.38 * cooling) * dt, 0, 1);
    if (beam.heat < 1) return false;
    beam.blackout = 3;
    beam.focused = false;
    return true;
  }

  function inBeam(beam, entity) {
    return beam.blackout <= 0 && Math.abs(angleDelta(bearing(lighthouse, entity), beam.angle)) <= beam.spread;
  }

  LIGHTKEEPER.createBeam = createBeam;
  LIGHTKEEPER.updateBeam = updateBeam;
  LIGHTKEEPER.inBeam = inBeam;
})();
