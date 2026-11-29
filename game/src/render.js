// Everything drawn on the canvas: the dusk sky that deepens into night, the
// stars that come out as it dims, the sleepy moon, the three rings with their
// golden stars and faint guides, and the closing breathing cue.
//
// The scene is drawn bright first and then veiled: a deep indigo wash whose
// strength is the session's dimming, so the fade is one smooth number from
// the opening dusk to the night the breathing cue closes in. The stars are
// painted again over the veil, so they seem to come out as the sky darkens.

import {
  BREATH, CENTRE, FIELD, FONT, HINT_FADE_SECONDS, MOON_RADIUS, PALETTE,
  RINGS, STARS,
} from './config.js';
import { PHASE_BREATHE, PHASE_DONE, PHASE_SETTLING, wrapDegrees } from './world.js';

function hexRgb(hex) {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function radians(degrees) {
  return (degrees * Math.PI) / 180;
}

/** A small four-point sparkle star centred at (x, y) with the given radius. */
function sparkle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.quadraticCurveTo(x, y, x, y + radius);
  ctx.quadraticCurveTo(x, y, x - radius, y);
  ctx.quadraticCurveTo(x, y, x, y - radius);
  ctx.closePath();
}

function pointOnCircle(radius, degrees) {
  const a = radians(degrees - 90);
  return { x: CENTRE.x + radius * Math.cos(a), y: CENTRE.y + radius * Math.sin(a) };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawSky(dim) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, mix(PALETTE.skyTopDusk, PALETTE.skyTopNight, dim));
    sky.addColorStop(0.55, mix(PALETTE.skyMidDusk, PALETTE.skyMidNight, dim));
    sky.addColorStop(1, mix(PALETTE.skyLowDusk, PALETTE.skyLowNight, dim));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawStars(state, afterVeil) {
    const time = state.elapsed;
    for (const star of state.stars) {
      const twinkle = 0.65 + STARS.twinkle * Math.sin(time * star.speed + star.phase);
      const alpha = afterVeil
        ? state.dim * 0.9 * twinkle
        : (1 - state.dim) * 0.45 * twinkle;
      if (alpha <= 0.02) continue;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMoon(state) {
    const pulse = 1 + 0.04 * Math.sin(state.glow * 0.9);
    const glowRadius = MOON_RADIUS * 2.1 * pulse;
    const glow = ctx.createRadialGradient(CENTRE.x, CENTRE.y, MOON_RADIUS * 0.6, CENTRE.x, CENTRE.y, glowRadius);
    glow.addColorStop(0, PALETTE.moonGlow);
    glow.addColorStop(1, 'rgba(246, 234, 208, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, MOON_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // The sleepy face: two closed eyes and a small smile, drawn in soft brown.
    ctx.strokeStyle = PALETTE.moonFace;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const dx of [-30, 30]) {
      ctx.beginPath();
      ctx.arc(CENTRE.x + dx, CENTRE.y - 12, 12, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y + 18, 16, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    // A faint blush on each cheek.
    ctx.fillStyle = 'rgba(214, 164, 140, 0.45)';
    for (const dx of [-48, 48]) {
      ctx.beginPath();
      ctx.arc(CENTRE.x + dx, CENTRE.y + 12, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRing(state, index, breathPhase) {
    const ring = RINGS[index];
    const mid = (ring.inner + ring.outer) / 2;
    const st = state.rings[index];
    const isSelected = state.selected === index && state.phase === 'play';
    const settledGlow = st.settled ? Math.max(0, 1 - st.settledAge / 3) : 0;

    // The band itself.
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, ring.outer, 0, Math.PI * 2);
    ctx.arc(CENTRE.x, CENTRE.y, ring.inner, 0, Math.PI * 2, true);
    ctx.fillStyle = PALETTE.ringBand;
    ctx.fill();

    // Its edges, gold while it is the one being turned.
    ctx.strokeStyle = isSelected ? PALETTE.ringSelected : PALETTE.ringEdge;
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, ring.outer, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, ring.inner, 0, Math.PI * 2);
    ctx.stroke();

    // Faint segment marks, eight to a ring, turning with it.
    ctx.strokeStyle = 'rgba(233, 228, 245, 0.10)';
    ctx.lineWidth = 1;
    for (let s = 0; s < 8; s += 1) {
      const a = radians(st.offset + s * 45 - 90);
      ctx.beginPath();
      ctx.moveTo(CENTRE.x + ring.inner * Math.cos(a), CENTRE.y + ring.inner * Math.sin(a));
      ctx.lineTo(CENTRE.x + ring.outer * Math.cos(a), CENTRE.y + ring.outer * Math.sin(a));
      ctx.stroke();
    }

    // The guide stars: faint hollow sparkles that never move.
    for (const guide of ring.guide) {
      const p = pointOnCircle(mid, guide);
      ctx.strokeStyle = PALETTE.guideStar;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      sparkle(ctx, p.x, p.y, 11);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // The ring's own golden stars, turning with it; they brighten as they near home.
    const distance = Math.abs(wrapDegrees(st.offset));
    const near = Math.max(0, 1 - distance / 60);
    for (const guide of ring.guide) {
      const p = pointOnCircle(mid, guide + st.offset);
      const radius = 8 + near * 3;
      ctx.fillStyle = PALETTE.ringStar;
      ctx.globalAlpha = 0.75 + near * 0.25;
      ctx.shadowColor = PALETTE.ringStar;
      ctx.shadowBlur = st.settled ? 14 : 4 + near * 8;
      sparkle(ctx, p.x, p.y, radius);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    // A settled ring keeps a soft gold rim for a few seconds.
    if (settledGlow > 0) {
      ctx.strokeStyle = `rgba(255, 233, 168, ${0.5 * settledGlow})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(CENTRE.x, CENTRE.y, ring.outer, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBreathing(state, breathPhase) {
    const isBreath = state.phase === PHASE_BREATHE || state.phase === PHASE_DONE;
    if (!isBreath) return;
    const done = state.phase === PHASE_DONE;
    const radius = 62 + breathPhase.t * 88;
    const alpha = done ? 0.9 : 0.55 + 0.35 * (breathPhase.breathingIn ? breathPhase.t : 1 - breathPhase.t);

    ctx.strokeStyle = PALETTE.breathRing;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.5;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, radius * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    if (done) {
      ctx.globalAlpha = 0.95;
      ctx.font = '300 44px ' + FONT;
      ctx.fillText('Good night.', CENTRE.x, CENTRE.y - 130);
      ctx.font = '300 19px ' + FONT;
      ctx.globalAlpha = 0.75;
      ctx.fillText('Lullock — sleep well', CENTRE.x, CENTRE.y - 96);
      ctx.globalAlpha = 1;
    } else {
      ctx.font = '300 34px ' + FONT;
      ctx.fillText(breathPhase.breathingIn ? 'breathe in…' : 'breathe out…', CENTRE.x, CENTRE.y - 130);
      ctx.font = '300 18px ' + FONT;
      ctx.globalAlpha = 0.7;
      ctx.fillText(`breath ${state.breath + 1} of ${BREATH.count}`, CENTRE.x, CENTRE.y + 168);
      ctx.globalAlpha = 1;
    }
  }

  function drawText(state) {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '300 40px ' + FONT;
    ctx.globalAlpha = 0.92;
    ctx.fillText('Lullock', 48, 78);
    ctx.font = '300 17px ' + FONT;
    ctx.globalAlpha = 0.62;
    ctx.fillText('a bedtime puzzle that dims you to sleep', 48, 108);

    const hintLeft = HINT_FADE_SECONDS - state.elapsed;
    const hint = hintLeft <= 0 ? 0 : Math.min(1, hintLeft / 3);
    if (hint > 0 && state.phase === 'play') {
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.75 * hint;
      ctx.font = '300 18px ' + FONT;
      ctx.fillText('Drag a ring to turn it · ← → turn the gold ring · Tab chooses a ring', FIELD.width / 2, FIELD.height - 28);
    }
    ctx.globalAlpha = 1;
  }

  return {
    draw(state, breathPhase) {
      const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
      const ox = (canvas.width - FIELD.width * scale) / 2;
      const oy = (canvas.height - FIELD.height * scale) / 2;
      ctx.setTransform(scale, 0, 0, scale, ox, oy);
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);

      drawSky(state.dim);
      drawStars(state, false);
      drawMoon(state);
      for (let i = 0; i < RINGS.length; i += 1) drawRing(state, i, breathPhase);

      // The veil: one smooth darkening from dusk to night.
      ctx.fillStyle = PALETTE.dimVeil;
      ctx.globalAlpha = state.dim;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.globalAlpha = 1;

      // The stars come out over the veil as the night deepens.
      drawStars(state, true);

      if (state.phase === PHASE_SETTLING) {
        ctx.fillStyle = PALETTE.text;
        ctx.textAlign = 'center';
        ctx.globalAlpha = 0.8;
        ctx.font = '300 24px ' + FONT;
        ctx.fillText('the constellation is home…', CENTRE.x, CENTRE.y - 330);
        ctx.globalAlpha = 1;
      }
      drawBreathing(state, breathPhase);
      drawText(state);
    },

    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
    },
  };
}
