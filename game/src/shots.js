'use strict';

(() => {
  const {
    lighthouse, harbor, createWorld, stepWorld, bearing, angleDelta, distance, inBeam, step, summonWraith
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

  function visibleSalvage(world) {
    return world.drops.some(drop => drop.x >= 65 && drop.x <= 1215 && drop.y >= 163 && drop.y <= 652);
  }

  function coverComposition(world) {
    const burning = coverWraiths(world);
    const rippleRank = burning.some(wraith => wraith.weakened) ? 40 : 0;
    const salvageRank = (world.rescueBoat?.state === 'carrying' ? 50 : 0) + (visibleSalvage(world) ? 25 : 0);
    const mineRank = world.mineBursts.length > 0 || world.mines.some(mine =>
      Math.abs(angleDelta(bearing(lighthouse, mine), world.beam.angle)) < world.beam.spread) ? 60 : 0;
    const effectsRank = (world.lightning > 0 ? 40 : 0) + (burning.some(wraith => wraith.flash > 0) ? 20 : 0);
    const swiftRank = burning.some(wraith => wraith.kind === 'swift') ? 30 : 0;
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
      return skillRank + eliteRank + swiftRank + effectsRank + mineRank + rippleRank + salvageRank +
        burning.length * 10 + Math.min(5, guided.length);
    }
    const apart = Math.min(155, distance(burning[0], burning[1]));
    const rise = -Math.sin(world.beam.angle);
    const guidingNow = guided.filter(ship => ship.lit).length;
    const spacing = Math.min(130, Math.max(...guided.map(ship => distance(guided[0], ship))));
    const skillMoment = (world.freezeTime > 0 ? 50 : 0) +
      (world.burnTime > 0 ? 40 : 0) + world.escorts.length * 25 + (ships.some(ship => ship.kind !== 'ship') ? 30 : 0);
    return skillRank + eliteRank + swiftRank + effectsRank + mineRank + rippleRank + salvageRank +
      100 + world.saved * 12 + world.lives * 12 +
      world.beam.heat * 10 + apart * .32 + rise * 28 + guided.length * 8 + guidingNow * 18 +
      Math.min(24, world.particles.length) + skillMoment + spacing * .45 + visibleDefenders(world.escorts) * 8;
  }

  function bossComposition(world) {
    if (!world.boss) return -1;
    const rippleRank = coverWraiths(world).some(wraith => wraith.weakened) ? 20 : 0;
    const salvageRank = (world.rescueBoat?.state === 'carrying' ? 40 : 0) + (visibleSalvage(world) ? 20 : 0);
    const lightningRank = world.lightning > 0 ? 30 : 0;
    const mineRank = world.mines.some(mine =>
      mine.x >= 65 && mine.x <= 1215 && mine.y >= 163 && mine.y <= 612) ? 40 : 0;
    const phaseRank = world.boss.bossPhase >= 2 ? 20 : 0;
    const eliteRank = 10 * visibleEliteCount(world);
    const swiftRank = world.wraiths.some(wraith => wraith.kind === 'swift' && visibleWraith(wraith)) ? 10 : 0;
    const blinkRank = world.wraiths.some(wraith => wraith.kind === 'blink' && visibleWraith(wraith)) ? 40 : 0;
    const ships = visibleFleet(world).length;
    if (world.boss.y < 215 || world.boss.age <= 3.45 || world.boss.hp < world.boss.maxHp * .3 ||
      world.wraiths.length < 4 || ships < 3) {
      return phaseRank + eliteRank + swiftRank + blinkRank + lightningRank + mineRank + rippleRank + salvageRank +
        (world.bossIntro && world.bossIntro.life > 0 ? 25 : 0) +
        Math.min(100, world.wraiths.length * 5 + ships * 5);
    }
    const skillMoment = world.burnTime > 0 || world.fleetBoats.length > 0 || world.escorts.length > 0;
    return phaseRank + eliteRank + swiftRank + blinkRank + lightningRank + mineRank + rippleRank + salvageRank +
      100 + world.wraiths.length * 10 + ships * 10 +
      (skillMoment ? 40 : 0) + world.boss.hp / world.boss.maxHp * 25 - Math.abs(world.boss.y - 265) * .4 +
      Math.max(0, -Math.sin(world.beam.angle)) * 16 + visibleDefenders(world.fleetBoats) * 15 +
      (world.freezeTime > 0 ? 24 : 0);
  }

  function placeAutopilotMine(world) {
    if (world.mineCd !== 0 || world.mines.length >= 2) return;
    const aim = {
      x: lighthouse.x + Math.cos(world.beam.angle) * 300,
      y: lighthouse.y + Math.sin(world.beam.angle) * 300
    };
    if (world.wraiths.some(wraith => distance(wraith, aim) < 240) &&
      !world.mines.some(mine => distance(mine, aim) < 120)) {
      LIGHTKEEPER.placeMine(world);
    }
  }

  function buyAutopilotUpgrade(world) {
    // Staging only: the beam is already strong enough that buying power
    // empties the field (and the boss melts) before a good frame is found.
    // Range + cooling keep the upgrade UI visible without over-clearing.
    const { power, range, rate } = world.upgrades;
    if (range < 1) LIGHTKEEPER.buyUpgrade(world, 'range');
    else if (rate < 2) LIGHTKEEPER.buyUpgrade(world, 'rate');
    else if (power < 2) LIGHTKEEPER.buyUpgrade(world, 'power');
    else LIGHTKEEPER.buyUpgrade(world, 'range');
  }

  function runAutopilot(seed, stage, stopAt = Infinity) {
    const world = createWorld(seed);
    // Staged late-game frames: the boss is already beaten in this timeline, so the rings are awake.
    if (stage === 'cover' || stage === 'boss') world.rippleUnlocked = true;
    let controls = {};
    let chosen = { rank: -1, frame: 0 };
    let bossWithElite = null;
    let bossPhaseTwo = null;
    for (let frame = 1; frame <= 21600 && frame <= stopAt && !world.ended; frame++) {
      if (frame % 5 === 1) {
        if (stage !== 'title' && world.upPoints > 0) buyAutopilotUpgrade(world);
        // Keep the wide lantern on overlapping targets for the cover.
        // Guide the early fleets with the wide beam on the way to the boss.
        const wideBeam = (stage === 'cover' && world.wave === 4) || (stage === 'boss' && world.wave <= 2);
        controls = aimAutopilot(world, !wideBeam);
        if (stage === 'cover' && world.wave === 4) controls = stageCoverSkills(world, controls);
        else if (controls.skill) LIGHTKEEPER.trySkill(world, controls.skill);
        placeAutopilotMine(world);
        if (stage === 'boss' && world.wave === 5) {
          // Guide ships around the Fog Mother until her first brood arrives.
          const bossAngle = world.boss ? bearing(lighthouse, world.boss) : 0;
          if (Math.abs(angleDelta(controls.aim, bossAngle)) < .32 && world.boss?.age < 5) {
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
      if (stage === 'boss' && world.wave >= 5 && world.boss) {
        const rank = bossComposition(world);
        if (rank > chosen.rank) chosen = { rank, frame };
        if (world.boss?.bossPhase >= 2 && visibleEliteCount(world) && (!bossWithElite || rank > bossWithElite.rank)) {
          bossWithElite = { rank, frame };
        }
        if (world.boss?.bossPhase >= 2 && (!bossPhaseTwo || rank > bossPhaseTwo.rank)) {
          bossPhaseTwo = { rank, frame };
        }
      }
      if ((stage === 'cover' && world.wave > 4) || (stage === 'boss' && world.wave > 6)) break;
    }
    return { world, chosen: bossWithElite || bossPhaseTwo || chosen };
  }

  function prepareShot(stage, seed) {
    if (!stages.has(stage)) return null;
    const result = runAutopilot(seed, stage);
    const world = result.chosen.frame ? runAutopilot(seed, stage, result.chosen.frame).world : result.world;
    if (stage === 'boss' && world.boss) {
      world.floaters = world.floaters.filter(floater => distance(floater, world.boss) >= 130);
      // Milestone-wave blinks rarely survive to the best boss frame; show one if none is alive.
      if (!world.wraiths.some(wraith => wraith.kind === 'blink' && visibleWraith(wraith))) {
        const x = Math.min(1150, Math.max(90, world.boss.x + 190));
        const y = Math.min(580, Math.max(200, world.boss.y + 70));
        summonWraith(world, x, y, 'blink');
      }
    }
    const mode = stage === 'title' ? 'title' : world.ended ? 'end' : 'play';
    return { world, mode, best: stage === 'title' ? 21092 : stage === 'end' ? 8000 : world.score };
  }

  Object.assign(LIGHTKEEPER, { prepareShot });
})();
