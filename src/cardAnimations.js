// GSAP-powered tactile 3D card animations (attack lunge, placement slam, hit recoil)
// Works cleanly alongside CabinScene3D's update(dt) loop via `userData.isAnimating`.

import gsap from 'gsap';

const activeTimelines = new Map(); // uid -> gsap.core.Timeline

/**
 * Kills any running GSAP timeline on a card group and resets its animation lock.
 */
export function killCardAnimation(grp) {
  if (!grp) return;
  const uid = grp.userData?.uid;
  if (uid && activeTimelines.has(uid)) {
    activeTimelines.get(uid).kill();
    activeTimelines.delete(uid);
  }
  gsap.killTweensOf(grp.position);
  gsap.killTweensOf(grp.rotation);
  gsap.killTweensOf(grp.scale);
  if (grp.userData) {
    grp.userData.isAnimating = false;
  }
}

/**
 * Kills all active card timelines (call before disposing/rebuilding the board).
 */
export function killAllCardAnimations() {
  for (const tl of activeTimelines.values()) {
    tl.kill();
  }
  activeTimelines.clear();
}

/**
 * Inscryption-style tactile attack animation:
 * 1. Anticipation lift & tilt back
 * 2. Explosive lunge toward opponent side (fires onImpact at peak)
 * 3. Weighted snap-back onto the mahogany slot
 */
export function playCardAttackAnimation(grp, targetSide = 'enemy', options = {}) {
  if (!grp || !grp.userData) return null;

  const {
    onImpact = null,
    onComplete = null,
    intensity = 1.0,
    timeScale = 1.0
  } = options;

  killCardAnimation(grp);

  const ud = grp.userData;
  const baseX = ud.baseX ?? grp.position.x;
  const baseY = ud.baseY ?? grp.position.y;
  const baseZ = ud.baseZ ?? grp.position.z;

  // Player attacks toward -Z (enemy), Enemy attacks toward +Z (player)
  const dirZ = targetSide === 'enemy' ? -1 : 1;
  const lungeDist = 0.42 * intensity;
  const liftHeight = 0.30 * intensity;
  const tiltForward = dirZ * 0.28 * intensity;
  const tiltBack = -dirZ * 0.14 * intensity;

  ud.isAnimating = true;

  const release = () => {
    ud.isAnimating = false;
    if (activeTimelines.get(ud.uid) === tl) {
      activeTimelines.delete(ud.uid);
    }
  };

  const tl = gsap.timeline({
    onComplete: () => {
      release();
      if (onComplete) onComplete();
    },
    onInterrupt: release
  });

  // 1. Wind-up / anticipation
  tl.to(grp.position, {
    y: baseY + liftHeight * 0.55,
    z: baseZ - dirZ * 0.08 * intensity,
    duration: 0.09,
    ease: 'power2.out'
  }, 0);
  tl.to(grp.rotation, {
    x: tiltBack,
    z: (Math.random() - 0.5) * 0.06,
    duration: 0.09,
    ease: 'power2.out'
  }, 0);

  // 2. Strike / lunge forward
  tl.to(grp.position, {
    y: baseY + liftHeight,
    z: baseZ + dirZ * lungeDist,
    duration: 0.11,
    ease: 'power3.in'
  }, 0.09);
  tl.to(grp.rotation, {
    x: tiltForward,
    duration: 0.11,
    ease: 'power3.in'
  }, 0.09);
  tl.to(grp.scale, {
    x: 1.06,
    y: 1.06,
    z: 1.06,
    duration: 0.09,
    ease: 'power2.out'
  }, 0.09);

  // Fire impact callback at apex of strike
  if (onImpact) {
    tl.call(onImpact, [], 0.20);
  }

  // 3. Heavy return to slot with subtle settle bounce
  tl.to(grp.position, {
    x: baseX,
    y: baseY,
    z: baseZ,
    duration: 0.22,
    ease: 'back.out(1.6)'
  }, 0.20);
  tl.to(grp.rotation, {
    x: 0,
    z: 0,
    duration: 0.22,
    ease: 'power2.out'
  }, 0.20);
  tl.to(grp.scale, {
    x: 1,
    y: 1,
    z: 1,
    duration: 0.18,
    ease: 'power2.out'
  }, 0.20);

  if (timeScale !== 1.0) {
    tl.timeScale(Math.max(0.5, timeScale));
  }

  if (ud.uid) {
    activeTimelines.set(ud.uid, tl);
  }

  return tl;
}

/**
 * Tactile hit/recoil shake when a card takes damage or a status effect.
 */
export function playCardHitAnimation(grp, intensity = 1.0) {
  if (!grp || !grp.userData) return null;
  killCardAnimation(grp);

  const ud = grp.userData;
  const baseX = ud.baseX ?? grp.position.x;
  const baseY = ud.baseY ?? grp.position.y;
  const baseZ = ud.baseZ ?? grp.position.z;
  const kick = 0.055 * intensity;

  ud.isAnimating = true;

  const release = () => {
    ud.isAnimating = false;
    if (activeTimelines.get(ud.uid) === tl) {
      activeTimelines.delete(ud.uid);
    }
  };

  const tl = gsap.timeline({
    onComplete: release,
    onInterrupt: release
  });

  // Always restore Z, rotation, and scale in case this interrupted an active attack lunge
  tl.to(grp.position, { x: baseX - kick, y: baseY + 0.05, z: baseZ, duration: 0.04, ease: 'power2.out' }, 0)
    .to(grp.rotation, { x: 0, z: 0, duration: 0.14, ease: 'power2.out' }, 0)
    .to(grp.scale, { x: 1, y: 1, z: 1, duration: 0.14, ease: 'power2.out' }, 0)
    .to(grp.position, { x: baseX + kick, y: baseY + 0.03, duration: 0.05, ease: 'power2.inOut' }, 0.04)
    .to(grp.position, { x: baseX - kick * 0.5, duration: 0.04, ease: 'power2.inOut' }, 0.09)
    .to(grp.position, { x: baseX, y: baseY, z: baseZ, duration: 0.09, ease: 'power2.out' }, 0.13);

  if (ud.uid) {
    activeTimelines.set(ud.uid, tl);
  }

  return tl;
}

/**
 * Tactile drop-in animation when placing a card onto the board.
 */
export function playCardPlaceAnimation(grp) {
  if (!grp || !grp.userData) return null;
  killCardAnimation(grp);

  const ud = grp.userData;
  const baseY = ud.baseY ?? grp.position.y;

  ud.isAnimating = true;
  grp.position.y = baseY + 0.26;
  grp.scale.set(1.08, 1.08, 1.08);

  const release = () => {
    ud.isAnimating = false;
    if (activeTimelines.get(ud.uid) === tl) {
      activeTimelines.delete(ud.uid);
    }
  };

  const tl = gsap.timeline({
    onComplete: release,
    onInterrupt: release
  });

  tl.to(grp.position, {
    y: baseY,
    duration: 0.22,
    ease: 'bounce.out'
  }, 0);
  tl.to(grp.scale, {
    x: 1,
    y: 1,
    z: 1,
    duration: 0.18,
    ease: 'power2.out'
  }, 0);

  if (ud.uid) {
    activeTimelines.set(ud.uid, tl);
  }

  return tl;
}

