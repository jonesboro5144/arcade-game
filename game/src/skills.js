'use strict';

(() => {
  const { lighthouse, turn } = LIGHTKEEPER;
  const skillKeys = { KeyZ: 'fleet', KeyX: 'frost', KeyC: 'burn' };

  function freezeAllWraiths(world, seconds) {
    world.freezeTime = seconds;
  }

  function burstIceRing(world) {
    const life = .8;
    for (let i = 0; i < 48; i++) {
      const angle = i * turn / 48;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      world.particles.push({
        x: lighthouse.x + x * 35, y: lighthouse.y + y * 35,
        dx: x * 430, dy: y * 430, life, maxLife: life, size: i % 3 === 0 ? 5 : 3, kind: 'ice'
      });
    }
  }

  function trySkill(world, key) {
    const skill = world.skills[skillKeys[key]];
    if (!skill || world.charges < 1 || skill.cd > 0) return false;
    world.charges--;
    world.skillsUsed++;
    skill.cd = skill.max;

    if (key === 'KeyZ') {
      LIGHTKEEPER.launchDefenseFleet(world);
    } else if (key === 'KeyX') {
      freezeAllWraiths(world, 3);
      burstIceRing(world);
      LIGHTKEEPER.announce(world, 'FROST NOVA', 'Wraiths frozen for 3 seconds', 'skill', 1.65);
      world.events.push('frost');
    } else {
      world.burnTime = 8;
      LIGHTKEEPER.announce(world, 'BURN AURA', 'Beam embers deal extra damage', 'skill', 1.65);
      world.events.push('aura');
    }
    return true;
  }

  Object.assign(LIGHTKEEPER, { trySkill, freezeAllWraiths });
})();
