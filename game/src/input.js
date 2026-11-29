// Keyboard and pointer input. The pointer drags a ring around the moon: the
// ring under the pointer is the one that turns, and its spin follows the
// pointer's angle around the centre, capped at the game's slow pace. Arrow
// keys turn the selected ring instead; Tab (or a click on a ring) chooses
// another. One-shot presses (start the sound, mute, choose) are queued as bit
// flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice.

import { CENTRE, RINGS } from './config.js';

export const ACTION_SOUND = 1;
export const ACTION_MUTE = 2;
export const ACTION_NEXT_RING = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SOUND = new Set(['Space', 'Enter']);
const MUTE = new Set(['KeyM']);
const NEXT = new Set(['Tab']);

export function createInput(target) {
  let left = false;
  let right = false;
  let actions = 0;
  /** The ring being dragged, or -1; and the pointer angle when the drag moved last. */
  let dragRing = -1;
  let dragLastAngle = 0;
  /** Degrees the drag has asked its ring to turn since the last take. */
  let dragDelta = 0;
  /** Radius, in field pixels, of the latest pointerdown not yet taken, or -1. */
  let pendingRadius = -1;

  function fieldPoint(event) {
    const rect = target.getBoundingClientRect();
    const x = (event.clientX - rect.left) / (rect.width / 1280);
    const y = (event.clientY - rect.top) / (rect.height / 720);
    return { x: x - CENTRE.x, y: y - CENTRE.y };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SOUND.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SOUND;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (NEXT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_NEXT_RING;
      event.preventDefault();
      return;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    dragRing = -1;
    dragDelta = 0;
  });

  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_SOUND;
    const p = fieldPoint(event);
    pendingRadius = Math.hypot(p.x, p.y);
    dragLastAngle = Math.atan2(p.y, p.x);
    dragDelta = 0;
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // Capture is a nicety; the drag still works without it.
    }
  });
  target.addEventListener('pointermove', (event) => {
    if (dragRing < 0) return;
    const p = fieldPoint(event);
    const angle = Math.atan2(p.y, p.x);
    let delta = (angle - dragLastAngle) * 180 / Math.PI;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    dragDelta += delta;
    dragLastAngle = angle;
  });
  const endDrag = () => {
    dragRing = -1;
    dragDelta = 0;
  };
  target.addEventListener('pointerup', endDrag);
  target.addEventListener('pointercancel', endDrag);

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The radius of the latest pointerdown, or -1 when none is waiting. */
    takePointerDown() {
      const taken = pendingRadius;
      pendingRadius = -1;
      return taken;
    },
    /** Begin dragging this ring; the pointer is already down on it. */
    startDrag(ring) {
      dragRing = ring;
      dragDelta = 0;
    },
    /** Degrees the drag has turned its ring since the last call; 0 when not dragging. */
    takeDragDelta() {
      const taken = dragDelta;
      dragDelta = 0;
      return taken;
    },
    /** The ring whose band a radius falls on, or -1 (the moon, or empty sky). */
    ringAtRadius(radius) {
      for (let i = 0; i < RINGS.length; i += 1) {
        if (radius >= RINGS[i].inner - 14 && radius <= RINGS[i].outer + 14) return i;
      }
      return -1;
    },
  };
}
