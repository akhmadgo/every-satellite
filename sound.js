/* Sound, made in the browser: no audio files. Space is silent, so the rocket is heard only while there is air to carry it.
   The soft background tone is made up. Off until someone turns it on. */
const sound = (() => {
  let ctx = null, on = false, tone, roar, low, level = 0, air = 1, quiet = false;
  const build = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); const out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    /* background: a low open chord whose notes slowly swell and fade */
    tone = ctx.createGain(); tone.gain.value = 0; tone.connect(out);
    [[65.4, .05], [98, .037], [130.8, .029], [196.2, .021], [293.7, .013]].forEach(([hz, rate], i) => { const o = ctx.createOscillator(), v = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = hz; o.detune.value = i * 3 - 6; v.gain.value = .16 / (1 + i * .5); l.frequency.value = rate; d.gain.value = v.gain.value * .7; l.connect(d).connect(v.gain); o.connect(v).connect(tone); o.start(); l.start(); });
    /* rocket: deep noise; thinner air also dulls it */
    const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0); let k = 0; for (let i = 0; i < n; i++) { k = (k + .04 * (Math.random() * 2 - 1)) / 1.02; x[i] = k * 3.2; } const m = ctx.sampleRate / 10; for (let i = 0; i < m; i++) x[i] = x[i] * (i / m) + x[n - m + i] * (1 - i / m); /* no click where the loop joins */
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (n - m) / ctx.sampleRate; low = ctx.createBiquadFilter(); low.type = 'lowpass'; roar = ctx.createGain(); roar.gain.value = 0; s.connect(low).connect(roar).connect(out); s.start(); 
  };
  const set = () => { if (!ctx) return; const t = ctx.currentTime; tone.gain.setTargetAtTime(on && !quiet && level < .05 ? .22 : 0, t, quiet ? .08 : .9); roar.gain.setTargetAtTime(on ? level * .8 : 0, t, .12); low.frequency.setTargetAtTime(120 + 1100 * air, t, .2); };
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });
  return {
    get on() { return on; }, get level() { return level; }, get quiet() { return quiet; },
    toggle() { on = !on; if (on && !ctx) build(); if (on) ctx.resume(); set(); return on; },
    /* engine: 0 or 1; km: height of the rocket */
    rocket(engine, km) { const a = Math.exp(-km / 9), l = engine * a; if (Math.abs(l - level) > .004 || (l < .004 && level)) { level = l < .004 ? 0 : l; air = a; set(); } },
    hush(q) { if (q !== quiet) { quiet = q; set(); } },
    calm() { level = 0; air = 1; quiet = false; set(); }
  };
})();
