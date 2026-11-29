// Tumbleyard sound: every noise is synthesized with WebAudio — short sine
// thuds for impacts, a pop for spawning, a crack for snapping wood. No audio
// files, no network, and nothing plays until the player first clicks.
export function createAudio() {
  let ctx = null;
  let noiseBuffer = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = Math.floor(ctx.sampleRate * 0.25);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, gain, type = 'sine', slideTo = null) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    const c = ensure();
    if (!c || !noiseBuffer) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    // strength 0..1, from the physics step's impact list.
    thud(strength) {
      if (strength < 0.15) return;
      tone(140 - strength * 60, 0.12, 0.12 + strength * 0.25, 'sine', 55);
      noise(0.08, 0.05 + strength * 0.12, 700);
    },
    pop() { tone(520, 0.09, 0.12, 'triangle', 880); },
    click() { tone(880, 0.05, 0.08, 'square', 660); },
    crack() { noise(0.16, 0.22, 2400); tone(220, 0.1, 0.1, 'sawtooth', 90); },
    win() {
      tone(523, 0.14, 0.14, 'triangle');
      setTimeout(() => tone(659, 0.14, 0.14, 'triangle'), 120);
      setTimeout(() => tone(784, 0.22, 0.16, 'triangle'), 240);
    },
  };
}
