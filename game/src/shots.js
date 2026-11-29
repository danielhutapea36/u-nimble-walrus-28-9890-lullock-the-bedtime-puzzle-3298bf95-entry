// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple pilot that turns one ring at a time toward home, so the frame is
// what a real session looks like at that point and the same seed always gives
// the same frame.
//
// - start: the dusk opening, rings scattered, nothing settled yet.
// - play: mid-session — two rings home, the third halfway, the sky already dimmer.
// - end: the whole constellation home and the breathing cue mid-breath.

import { BREATH, STEP } from './config.js';
import { PHASE_BREATHE, PHASE_DONE, PHASE_PLAY, wrapDegrees } from './world.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 60;
const END_LIMIT_SECONDS = 900;

/** Which way to turn a ring to bring it home, -1, 0 or 1. */
function steerHome(offset) {
  const wrapped = wrapDegrees(offset);
  if (Math.abs(wrapped) < 1) return 0;
  return wrapped > 0 ? -1 : 1;
}

/**
 * Set `world` to the named scene and return the breath phase to draw (null
 * outside the breathing cue). The pilot turns rings in order, innermost
 * first, one step at a time through the world's own rules.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { turn: 0, drag: 0, dragRing: -1, select: -1 });
    }
    return { breathPhase: { t: 0, breathingIn: true } };
  }

  const settleTarget = name === 'end' ? 3 : 2;
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (state.phase !== PHASE_PLAY) break;
    const settled = state.rings.filter((r) => r.settled).length;
    if (settled >= settleTarget) break;
    const ring = state.rings.findIndex((r) => !r.settled);
    const turn = steerHome(state.rings[ring].offset);
    world.step(STEP, { turn, drag: 0, dragRing: -1, select: ring });
  }

  if (name === 'end') {
    // Finish the last ring, then walk through the settling pause into the
    // breathing cue and stop halfway through the first in-breath.
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (state.phase === PHASE_BREATHE || state.phase === PHASE_DONE) break;
      const ring = state.rings.findIndex((r) => !r.settled);
      const turn = ring >= 0 ? steerHome(state.rings[ring].offset) : 0;
      world.step(STEP, { turn, drag: 0, dragRing: -1, select: ring < 0 ? -1 : ring });
    }
    const halfBreath = BREATH.inSeconds / 2;
    for (let i = 0; i < halfBreath / STEP; i += 1) {
      world.step(STEP, { turn: 0, drag: 0, dragRing: -1, select: -1 });
    }
    return { breathPhase: world.breathPhase() };
  }

  // The play scene: hold the frame partway through the third ring's turn, so
  // the picture shows a session in progress, not a finished one.
  return { breathPhase: { t: 0, breathingIn: true } };
}
