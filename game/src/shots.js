'use strict';

(() => {
  const {
    lighthouse, harbor, createWorld, stepWorld, bearing, angleDelta, distance, inBeam, step
  } = LIGHTKEEPER;
  const stages = new Set(['cover', 'title', 'boss', 'end']);

  function chooseAutopilotSkill(world) {
    if (world.charges === 0) return null;
    const { fleet, frost, burn } = world.skills;
    const wraiths = world.wraiths;
    if (frost.cd === 0 && wraiths.some(wraith => distance(lighthouse, wraith) < 150)) return 'KeyX';
    if (fleet.cd === 0 && wraiths.filter(wraith =>
      inBeam(world.beam, wraith) || distance(lighthouse, wraith) < 260).length >= 3) return 'KeyZ';
    if (burn.cd === 0 && (world.boss?.lit || wraiths.filter(wraith => wraith.lit).length >= 2)) return 'KeyC';
    return null;
  }

  function aimAutopilot(world, allowFocus) {
    const threats = world.wraiths.map(wraith => ({
      angle: bearing(lighthouse, wraith),
      threat: distance(lighthouse, wraith),
      hp: wraith.hp,
      boss: wraith.kind === 'boss'
    }));
    const fleet = world.ships.map(ship => ({
      angle: bearing(lighthouse, ship),
      value: (ship.helm < .45 ? 3.0 : ship.helm < 1.5 ? 1.6 : .48) *
        (ship.speed < 54 ? 1.45 : 1) * (ship.kind === 'ship' ? 1 : 2)
    }));
    const targets = [...threats, ...fleet];
    let best = { rank: -Infinity, aim: world.beam.angle, focus: false };
    const canFocus = allowFocus && world.beam.heat < .81 && world.beam.blackout === 0;
    for (const target of targets) {
      for (const offset of [-.19, -.10, 0, .10, .19]) {
        const aim = target.angle + offset;
        const rotation = Math.abs(angleDelta(aim, world.beam.angle));
        for (const focus of canFocus ? [false, true] : [false]) {
          const spread = focus ? .142 : .288;
          let rank = -rotation * .55 - (focus ? .72 + world.beam.heat * 1.8 : 0);
          for (const ship of fleet) {
            if (Math.abs(angleDelta(ship.angle, aim)) < spread) rank += ship.value;
          }
          for (const wraith of threats) {
            const difference = Math.abs(angleDelta(wraith.angle, aim));
            if (difference >= spread) continue;
            const danger = 2.1 + 580 / Math.max(65, wraith.threat) + (wraith.threat < 115 ? 3 : 0);
            const burn = wraith.boss ? .8 : 1 + 28 / (20 + wraith.hp);
            rank += danger * burn * (focus ? 1.65 : 1) * (1 - difference / spread * .11);
          }
          if (rank > best.rank) best = { rank, aim, focus };
        }
      }
    }
    return { ...best, skill: chooseAutopilotSkill(world) };
  }

  function visibleFleet(world) {
    return world.ships.filter(ship => ship.x > 65 && ship.x < 1215 && ship.y > 176 && ship.y < 637 &&
      distance(ship, harbor) > 63);
  }

  function visibleDefenders(boats) {
    return boats.filter(boat => boat.x > 65 && boat.x < 1215 && boat.y > 176 && boat.y < 638 &&
      distance(boat, lighthouse) > 65).length;
  }

  function visibleWraith(wraith) {
    return wraith.x > 65 && wraith.x < 1215 && wraith.y > 163 && wraith.y < 612 &&
      distance(lighthouse, wraith) > 74;
  }

  function visibleEliteCount(world) {
    return world.wraiths.filter(wraith => wraith.kind === 'elite' && visibleWraith(wraith)).length;
  }

  function coverWraiths(world) {
    return world.wraiths.filter(wraith => wraith.lit && visibleWraith(wraith));
  }

  function stageCoverSkills(world, controls) {
    if (world.fleetBoats.length) return { aim: world.beam.angle, focus: false };
    const { fleet, burn } = world.skills;
    if (fleet.cd === 0 && burn.cd === 0 && world.charges >= 2 && world.beam.spread > .26 &&
      coverWraiths(world).length >= 2 && visibleFleet(world).some(ship => ship.kind !== 'ship') &&
      visibleDefenders(world.escorts.filter(boat => boat.life > 4))) {
      const angle = world.beam.angle;
      const x = lighthouse.x + 240 * Math.cos(angle);
      const y = lighthouse.y + 240 * Math.sin(angle);
      if (x > 90 && x < 1190 && y > 195 && y < 590) {
        LIGHTKEEPER.trySkill(world, 'KeyC');
        LIGHTKEEPER.trySkill(world, 'KeyZ');
        return { aim: angle, focus: false };
      }
    }
    // Save both charges and cooldowns for a paired cast on the cover.
    if (controls.skill === 'KeyX' && world.charges > 2) LIGHTKEEPER.trySkill(world, controls.skill);
    return controls;
  }

  function coverComposition(world) {
    const burning = coverWraiths(world);
    const eliteRank = 15 * visibleEliteCount(world);
    const ships = visibleFleet(world);
    const guided = ships.filter(ship => ship.helm > 1);
    const boats = world.fleetBoats;
    const escorts = world.escorts.filter(boat => boat.life > 3);
    const charging = boats.length === 4 && visibleDefenders(boats) === 4 &&
      boats.every(boat => distance(boat, lighthouse) >= 230 && inBeam(world.beam, boat)) &&
      world.notice?.title === 'DEFENSE FLEET' && world.notice.life > 0 &&
      world.burnTime > 5 && visibleDefenders(escorts) > 0 &&
      ships.some(ship => ship.kind !== 'ship') && burning.length >= 2;

    const skillRank = charging ? 1000 + distance(boats[0], lighthouse) + world.burnTime * 5 : 0;
    if (burning.length < 2 || guided.length < 2) {
      return skillRank + eliteRank + burning.length * 10 + Math.min(5, guided.length);
    }
    const apart = Math.min(155, distance(burning[0], burning[1]));
    const rise = -Math.sin(world.beam.angle);
    const guidingNow = guided.filter(ship => ship.lit).length;
    const spacing = Math.min(130, Math.max(...guided.map(ship => distance(guided[0], ship))));
    const skillMoment = (world.freezeTime > 0 ? 50 : 0) +
      (world.burnTime > 0 ? 40 : 0) + world.escorts.length * 25 + (ships.some(ship => ship.kind !== 'ship') ? 30 : 0);
    return skillRank + eliteRank + 100 + world.saved * 12 + world.lives * 12 + world.beam.heat * 10 + apart * .32 +
      rise * 28 + guided.length * 8 + guidingNow * 18 + Math.min(24, world.particles.length) + skillMoment +
      spacing * .45 + visibleDefenders(world.escorts) * 8;
  }

  function bossComposition(world) {
    if (!world.boss) return -1;
    const phaseRank = world.boss.bossPhase >= 2 ? 20 : 0;
    const eliteRank = 10 * visibleEliteCount(world);
    const ships = visibleFleet(world).length;
    if (world.boss.y < 215 || world.boss.age <= 3.45 || world.boss.hp < world.boss.maxHp * .3 ||
      world.wraiths.length < 4 || ships < 3) {
      return phaseRank + eliteRank + Math.min(100, world.wraiths.length * 5 + ships * 5);
    }
    const skillMoment = world.burnTime > 0 || world.fleetBoats.length > 0 || world.escorts.length > 0;
    return phaseRank + eliteRank + 100 + world.wraiths.length * 10 + ships * 10 + (skillMoment ? 40 : 0) +
      world.boss.hp / world.boss.maxHp * 25 - Math.abs(world.boss.y - 265) * .4 +
      Math.max(0, -Math.sin(world.beam.angle)) * 16 + visibleDefenders(world.fleetBoats) * 15 +
      (world.freezeTime > 0 ? 24 : 0);
  }

  function runAutopilot(seed, stage, stopAt = Infinity) {
    const world = createWorld(seed);
    let controls = {};
    let chosen = { rank: -1, frame: 0 };
    let bossWithElite = null;
    for (let frame = 1; frame <= 21600 && frame <= stopAt && !world.ended; frame++) {
      if (frame % 5 === 1) {
        // Keep the wide lantern on overlapping targets for the cover.
        // Guide the early fleets with the wide beam on the way to the boss.
        const wideBeam = (stage === 'cover' && world.wave === 4) || (stage === 'boss' && world.wave <= 2);
        controls = aimAutopilot(world, !wideBeam);
        if (stage === 'cover' && world.wave === 4) controls = stageCoverSkills(world, controls);
        else if (controls.skill) LIGHTKEEPER.trySkill(world, controls.skill);
        if (stage === 'boss' && world.wave === 5) {
          // Guide ships around the Fog Mother until her first brood arrives.
          const bossAngle = world.boss ? bearing(lighthouse, world.boss) : 0;
          if (Math.abs(angleDelta(controls.aim, bossAngle)) < .32 && world.boss?.age < 9) {
            const ship = visibleFleet(world).find(item => Math.abs(angleDelta(bearing(lighthouse, item), bossAngle)) > .50);
            controls = { aim: ship ? bearing(lighthouse, ship) : bossAngle + .55, focus: false };
          }
        }
        if (stage === 'end' && world.wave >= 5) controls = { aim: Math.PI / 2, focus: false };
      }

      stepWorld(world, controls, step);
      if (stage === 'title' && frame >= 269) break;
      if (stage === 'cover' && world.wave === 4) {
        const rank = coverComposition(world);
        if (rank > chosen.rank) chosen = { rank, frame };
      }
      if (stage === 'boss' && world.wave === 5) {
        const rank = bossComposition(world);
        if (rank > chosen.rank) chosen = { rank, frame };
        if (world.boss?.bossPhase >= 2 && visibleEliteCount(world) && (!bossWithElite || rank > bossWithElite.rank)) {
          bossWithElite = { rank, frame };
        }
      }
      if ((stage === 'cover' && world.wave > 4) || (stage === 'boss' && world.wave > 5)) break;
    }
    return { world, chosen: bossWithElite || chosen };
  }

  function prepareShot(stage, seed) {
    if (!stages.has(stage)) return null;
    const result = runAutopilot(seed, stage);
    const world = result.chosen.frame ? runAutopilot(seed, stage, result.chosen.frame).world : result.world;
    if (stage === 'boss' && world.boss) {
      world.floaters = world.floaters.filter(floater => distance(floater, world.boss) >= 130);
    }
    const mode = stage === 'title' ? 'title' : world.ended ? 'end' : 'play';
    return { world, mode, best: stage === 'title' ? 21092 : world.score };
  }

  Object.assign(LIGHTKEEPER, { prepareShot });
})();
