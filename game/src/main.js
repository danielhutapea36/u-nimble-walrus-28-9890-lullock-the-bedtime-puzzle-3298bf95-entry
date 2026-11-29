// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), the
// lullaby follows the session's progress, and the renderer paints what is
// there. The session moves through three moods — play, the settling pause,
// the breathing cue — and then rests on "Good night."
//
// ?seed=N fixes the sky. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DONE, EVENT_LOCK } from './world.js';
import { ACTION_MUTE, ACTION_NEXT_RING, ACTION_SOUND, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function fitCanvas() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.breathPhase);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  let dragRing = -1;

  // Screen readers (and anyone watching the page's text) hear the session's changes.
  function announce(message) {
    status.textContent = message;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_SOUND) audio.start();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_NEXT_RING) {
      world.state.selected = (world.state.selected + 1) % 3;
      announce(`Ring ${world.state.selected + 1} of 3.`);
    }
    const radius = input.takePointerDown();
    if (radius >= 0) {
      const ring = input.ringAtRadius(radius);
      dragRing = ring;
      if (ring >= 0) {
        world.state.selected = ring;
        input.startDrag(ring);
      }
    }
  }

  function step() {
    const events = world.step(STEP, {
      turn: input.direction(),
      drag: input.takeDragDelta(),
      dragRing,
      select: -1,
    });
    if (events & EVENT_LOCK) {
      audio.chime();
      const settled = world.state.rings.filter((r) => r.settled).length;
      announce(settled === 3
        ? 'The constellation is home. Breathe with the moon.'
        : `A ring settles. ${settled} of 3 home.`);
    }
    if (events & EVENT_DONE) announce('Good night.');
    audio.update(STEP, world.state.progress);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    renderer.draw(world.state, world.breathPhase());
  }

  // Leaving the tab pauses the lullaby's clock rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) last = performance.now();
  });

  announce('Lullock. Drag a ring to turn it, slowly, until its stars rest on the guides.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
