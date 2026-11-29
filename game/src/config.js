// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.
//
// The puzzle is three rings turning around one sleepy moon. Each ring carries
// three golden stars; turn the ring until they rest on the faint guide stars
// and it settles with a soft click. The whole session is one slow wind-down:
// as rings settle, the sky dims and the lullaby quiets, and the last ring
// home opens the breathing cue.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The puzzle's centre and the moon that sleeps in it. */
export const CENTRE = { x: 640, y: 352 };
export const MOON_RADIUS = 84;

/**
 * The three rings, innermost first. `inner`/`outer` are the band's edges in
 * pixels from the centre; `start` is the ring's scrambled offset in degrees
 * (0 is home, where its stars meet their guides); `guide` is where its three
 * guide stars sit, in degrees around the circle.
 */
export const RINGS = [
  { inner: 118, outer: 166, start: 72, guide: [20, 140, 260] },
  { inner: 180, outer: 228, start: -112, guide: [80, 200, 320] },
  { inner: 242, outer: 290, start: 148, guide: [50, 170, 290] },
];

/** How close, in degrees, a ring must be to home before it eases in and settles. */
export const SNAP_DEGREES = 6;

/** Turn speeds, in degrees a second. Slow on purpose: nothing here may rush. */
export const TURN = {
  dragMax: 25,
  keys: 18,
  /** The gentle ease a ring settles home with once it is inside the snap window. */
  settle: 30,
  /** How fast a dragged ring's spin decays after the pointer lets go. */
  inertiaDecay: 2.2,
};

/** Dimming: the dusk sky's darkness, 0 (opening dusk) to 1 (full night). */
export const DIM = {
  /** Darkness at the opening, before anything has settled. */
  start: 0.10,
  /** Darkness once the whole constellation is home. */
  settled: 0.62,
  /** How much of the settled darkness one settled ring is worth. */
  perRing: 0.17,
};

/** The lullaby's volume, 0 to 1, at the opening and once everything is home. */
export const VOLUME = { start: 0.5, settled: 0.10 };

/** The closing breathing cue: four breaths, 4 s in and 6 s out. */
export const BREATH = {
  inSeconds: 4,
  outSeconds: 6,
  count: 4,
  /** The pause, in seconds, between the last ring settling and the first breath. */
  settlePause: 1.2,
};

/** Seconds before the hint line at the bottom fades away. */
export const HINT_FADE_SECONDS = 20;

/** How many background stars, and how bright they may twinkle. */
export const STARS = { count: 110, twinkle: 0.35 };

export const PALETTE = {
  skyTopDusk: '#26304f',
  skyMidDusk: '#3c4066',
  skyLowDusk: '#5c4a6d',
  skyTopNight: '#0b0e22',
  skyMidNight: '#12162e',
  skyLowNight: '#1b1a33',
  star: '#e8ecff',
  guideStar: '#9fb4ff',
  ringStar: '#ffe9a8',
  ringBand: 'rgba(233, 228, 245, 0.07)',
  ringEdge: 'rgba(233, 228, 245, 0.16)',
  ringSelected: 'rgba(255, 233, 168, 0.35)',
  moon: '#f6ead0',
  moonGlow: 'rgba(246, 234, 208, 0.30)',
  moonFace: '#8a7a5c',
  text: '#e9e4f5',
  muted: '#b9b3cc',
  dimVeil: '#0a0c20',
  breathRing: '#cfe0ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
