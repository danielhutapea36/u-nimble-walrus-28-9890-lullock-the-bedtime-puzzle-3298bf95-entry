// The puzzle state: three rings turning around one sleepy moon, the dimming
// that follows their settling, and the breathing cue that closes the session.
//
// A ring is home when its offset is 0: its three golden stars rest on the
// faint guide stars. Turn a ring near home and it eases in and settles with a
// soft click. There is no score, no timer and no fail state — progress is
// only how much of the constellation has settled, and that one number drives
// both the darkening sky and the quieting lullaby, so light and sound fade
// together.

import {
  BREATH, CENTRE, DIM, FIELD, HINT_FADE_SECONDS, RINGS, SNAP_DEGREES,
  STARS, STEP, TURN,
} from './config.js';

export const EVENT_LOCK = 1;
export const EVENT_DONE = 2;

export const PHASE_PLAY = 'play';
export const PHASE_SETTLING = 'settling';
export const PHASE_BREATHE = 'breathe';
export const PHASE_DONE = 'done';

/** Wrap an angle, in degrees, to [-180, 180). */
export function wrapDegrees(angle) {
  let a = angle % 360;
  if (a >= 180) a -= 360;
  if (a < -180) a += 360;
  return a;
}

export function createWorld(random) {
  const state = {
    rings: RINGS.map((ring) => ({
      offset: ring.start,
      settled: false,
      /** Seconds since this ring settled; drives its soft afterglow. */
      settledAge: 0,
    })),
    selected: 0,
    /** 0 at the dusk opening, 1 when the whole constellation is home. */
    progress: 0,
    /** The sky's darkness, 0 (dusk) to 1 (night). */
    dim: DIM.start,
    phase: PHASE_PLAY,
    /** Seconds in the current phase (the settling pause, or the breathing cue). */
    phaseTime: 0,
    /** Which breath of the closing cue is running, 0-based. */
    breath: 0,
    /** Seconds since the session began; the hint line fades on this clock. */
    elapsed: 0,
    /** The moon's slow glow pulse, in radians. */
    glow: 0,
    stars: [],
  };
  for (let i = 0; i < STARS.count; i += 1) {
    state.stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      r: 0.6 + random() * 1.4,
      phase: random() * Math.PI * 2,
      speed: 0.4 + random() * 0.9,
    });
  }

  function recompute() {
    let settled = 0;
    let partial = 0;
    for (const ring of state.rings) {
      if (ring.settled) settled += 1;
      else partial += Math.max(0, 1 - Math.abs(wrapDegrees(ring.offset)) / 120) * 0.5;
    }
    state.progress = Math.min(1, (settled + partial) / RINGS.length);
    state.dim = DIM.start + (DIM.settled - DIM.start) * state.progress;
  }

  function turnRing(index, degrees) {
    const ring = state.rings[index];
    if (ring.settled) return;
    ring.offset = wrapDegrees(ring.offset + degrees);
  }

  /** A ring inside the snap window eases home on its own, with or without input. */
  function easeTowardHome(index) {
    const ring = state.rings[index];
    if (ring.settled) return false;
    const distance = Math.abs(wrapDegrees(ring.offset));
    if (distance > SNAP_DEGREES) return false;
    const step = Math.min(distance, TURN.settle * STEP);
    ring.offset = wrapDegrees(ring.offset - Math.sign(wrapDegrees(ring.offset)) * step);
    if (Math.abs(wrapDegrees(ring.offset)) < 0.5) {
      ring.offset = 0;
      ring.settled = true;
      ring.settledAge = 0;
      return true;
    }
    return false;
  }

  return {
    state,
    /**
     * Advance the world one fixed step. `controls` carries what the player
     * did this step: `turn` (-1, 0, 1) from the keys, `drag` degrees from a
     * pointer drag, and `dragRing`/`select` ring indices. Returns EVENT_*
     * flags for what happened.
     */
    step(dt, controls) {
      let events = 0;
      state.elapsed += dt;
      state.glow += dt;
      for (const ring of state.rings) {
        if (ring.settled) ring.settledAge += dt;
      }

      if (state.phase === PHASE_PLAY) {
        if (typeof controls.select === 'number' && controls.select >= 0) {
          state.selected = controls.select;
        }
        const settledBefore = state.rings.filter((r) => r.settled).length;
        if (controls.dragRing >= 0 && controls.drag !== 0) {
          const capped = Math.max(-TURN.dragMax * dt, Math.min(TURN.dragMax * dt, controls.drag));
          turnRing(controls.dragRing, capped);
        } else if (controls.turn !== 0) {
          turnRing(state.selected, controls.turn * TURN.keys * dt);
        }
        for (let i = 0; i < state.rings.length; i += 1) easeTowardHome(i);
        recompute();
        const settledAfter = state.rings.filter((r) => r.settled).length;
        if (settledAfter > settledBefore) events |= EVENT_LOCK;
        if (settledAfter === RINGS.length) {
          state.phase = PHASE_SETTLING;
          state.phaseTime = 0;
        }
      } else if (state.phase === PHASE_SETTLING) {
        state.phaseTime += dt;
        recompute();
        if (state.phaseTime >= BREATH.settlePause) {
          state.phase = PHASE_BREATHE;
          state.phaseTime = 0;
          state.breath = 0;
        }
      } else if (state.phase === PHASE_BREATHE) {
        state.phaseTime += dt;
        const cycle = BREATH.inSeconds + BREATH.outSeconds;
        state.breath = Math.floor(state.phaseTime / cycle);
        if (state.breath >= BREATH.count) {
          state.phase = PHASE_DONE;
          state.phaseTime = 0;
          events |= EVENT_DONE;
        }
      }
      return events;
    },

    /** Start over: the rings scatter again and the sky brightens back to dusk. */
    reset() {
      state.rings = RINGS.map((ring) => ({ offset: ring.start, settled: false, settledAge: 0 }));
      state.selected = 0;
      state.progress = 0;
      state.dim = DIM.start;
      state.phase = PHASE_PLAY;
      state.phaseTime = 0;
      state.breath = 0;
      state.elapsed = 0;
      state.glow = 0;
    },

    /** How far through the current breath the cue is, 0 to 1, and whether it is the in-breath. */
    breathPhase() {
      const cycle = BREATH.inSeconds + BREATH.outSeconds;
      const inCycle = state.phaseTime % cycle;
      if (inCycle < BREATH.inSeconds) return { t: inCycle / BREATH.inSeconds, breathingIn: true };
      return { t: (inCycle - BREATH.inSeconds) / BREATH.outSeconds, breathingIn: false };
    },

    /** 1 while the hint line should still show, fading to 0 afterwards. */
    hintAlpha() {
      const left = HINT_FADE_SECONDS - state.elapsed;
      if (left <= 0) return 0;
      return Math.min(1, left / 3);
    },
  };
}
