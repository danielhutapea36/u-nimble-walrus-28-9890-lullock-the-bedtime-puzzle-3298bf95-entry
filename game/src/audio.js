// The lullaby: a soft pad synthesised in the browser, no audio files. Four
// slow chords (Am7 – Fmaj7 – Cmaj7 – G6) drift past on detuned sine voices,
// each chord eight seconds long, and a small chime rings when a ring settles.
// The master gain follows the session's dimming, so the music hushes as the
// sky darkens. Sound starts only on a gesture (Space, Enter or a pointer
// down), because browsers demand one; M mutes.

import { VOLUME } from './config.js';

const CHORDS = [
  [220.0, 261.63, 329.63, 392.0], // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [130.81, 196.0, 261.63, 329.63], // Cmaj7
  [196.0, 246.94, 293.66, 329.63], // G6
];
const CHORD_SECONDS = 8;

export function createAudio() {
  let context = null;
  let master = null;
  let chordGain = null;
  let chordIndex = 0;
  let chordTimer = 0;
  let started = false;
  let muted = false;
  /** The session's progress, 0 to 1, as the game last reported it. */
  let progress = 0;

  function startChord() {
    if (!context || !chordGain) return;
    const now = context.currentTime;
    const notes = CHORDS[chordIndex % CHORDS.length];
    for (const frequency of notes) {
      const voice = context.createOscillator();
      voice.type = 'sine';
      voice.frequency.value = frequency;
      const detune = context.createOscillator();
      detune.type = 'triangle';
      detune.frequency.value = frequency * 1.003;
      const voiceGain = context.createGain();
      voiceGain.gain.setValueAtTime(0, now);
      voiceGain.gain.linearRampToValueAtTime(0.05, now + 2.5);
      voiceGain.gain.setValueAtTime(0.05, now + CHORD_SECONDS - 2.5);
      voiceGain.gain.linearRampToValueAtTime(0, now + CHORD_SECONDS + 0.5);
      voice.connect(voiceGain);
      detune.connect(voiceGain);
      voiceGain.connect(chordGain);
      voice.start(now);
      detune.start(now);
      voice.stop(now + CHORD_SECONDS + 1);
      detune.stop(now + CHORD_SECONDS + 1);
    }
    chordIndex += 1;
    chordTimer = 0;
  }

  function targetVolume() {
    if (muted) return 0;
    return VOLUME.start + (VOLUME.settled - VOLUME.start) * progress;
  }

  return {
    /** Begin the lullaby; safe to call before any gesture (it waits for one). */
    start() {
      if (started) return;
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = targetVolume();
        master.connect(context.destination);
        chordGain = context.createGain();
        chordGain.gain.value = 1;
        chordGain.connect(master);
        started = true;
        startChord();
      } catch {
        // No audio on this browser: the game plays on silently.
        context = null;
      }
    },

    /** Call every frame with the session's progress (0 to 1). */
    update(dt, nextProgress) {
      progress = nextProgress;
      if (!started || !context || !master) return;
      chordTimer += dt;
      if (chordTimer >= CHORD_SECONDS) startChord();
      master.gain.setTargetAtTime(targetVolume(), context.currentTime, 1.5);
    },

    /** A soft chime when a ring settles home. */
    chime() {
      if (!started || !context || !master) return;
      try {
        const now = context.currentTime;
        for (const [frequency, level] of [[659.25, 0.12], [987.77, 0.05]]) {
          const voice = context.createOscillator();
          voice.type = 'sine';
          voice.frequency.value = frequency;
          const gain = context.createGain();
          gain.gain.setValueAtTime(level, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
          voice.connect(gain);
          gain.connect(master);
          voice.start(now);
          voice.stop(now + 2.5);
        }
      } catch {
        // A missed chime is never worth breaking the game over.
      }
    },

    toggleMute() {
      muted = !muted;
      if (started && context && master) {
        master.gain.setTargetAtTime(targetVolume(), context.currentTime, 0.3);
      }
      return muted;
    },

    get running() {
      return started;
    },
  };
}
