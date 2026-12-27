/* Sound, made in the browser: no audio files. Space is silent, so the rocket is heard only while there is air to carry it.
   The soft background tone is made up. Off until someone turns it on. */
const sound = (() => {
  let ctx = null, on = false, tone, roar, low, level = 0, air = 1, quiet = false, blow = null, armed = false;
  const build = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); const out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    /* background: a low open chord whose notes slowly swell and fade */
    tone = ctx.createGain(); tone.gain.value = 0; tone.connect(out);
    [[65.4, .05], [98, .037], [130.8, .029], [196.2, .021], [293.7, .013]].forEach(([hz, rate], i) => { const o = ctx.createOscillator(), v = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = hz; o.detune.value = i * 3 - 6; v.gain.value = .16 / (1 + i * .5); l.frequency.value = rate; d.gain.value = v.gain.value * .7; l.connect(d).connect(v.gain); o.connect(v).connect(tone); o.start(); l.start(); });
    /* rocket: deep noise with crackle; thinner air also dulls it */
    const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0); let k = 0; for (let i = 0; i < n; i++) { k = (k + .04 * (Math.random() * 2 - 1)) / 1.02; x[i] = k * 3.6; }
    for (let i = 0; i < n; i += Math.ceil(-Math.log(1 - Math.random()) * ctx.sampleRate / 170)) { const w = Math.floor(ctx.sampleRate / (90 * Math.pow(12, Math.random()))), a = Math.min(1.1, .12 + .16 * Math.pow(1 - Math.random(), -.45)); for (let j = 0; j < w && i + j < n; j++) { const u = j / w; x[i + j] += (1 - 2 * u) * Math.exp(-u * 2.2) * a; } } /* crackle: many small shock waves */
    const m = ctx.sampleRate / 10; for (let i = 0; i < m; i++) x[i] = x[i] * (i / m) + x[n - m + i] * (1 - i / m); /* no click where the loop joins */
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (n - m) / ctx.sampleRate; low = ctx.createBiquadFilter(); low.type = 'lowpass'; roar = ctx.createGain(); roar.gain.value = 0; s.connect(low).connect(roar).connect(out); s.start(); 
  };
  /* the crash from inside: a blow, tearing metal, a rattle of pieces, then the signal is cut off */
  function crunch() {
    const r = ctx.sampleRate, n = Math.floor(r * 1.5), b = ctx.createBuffer(1, n, r), x = b.getChannelData(0), ring = Array.from({ length: 26 }, () => [90 * Math.pow(38, Math.random()), 5 + Math.random() * 16, Math.random() * 6.3, Math.random() * .12]); let k = 0;
    for (let i = 0; i < n; i++) { const t = i / r; k += (Math.random() * 2 - 1 - k) * .10; let v = Math.sin(6.283 * (34 * t + 2.6 * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 4.2) * 1.3 + k * 3.4 * Math.exp(-t * 5.5); for (const [f, d, p, s] of ring) if (t > s) v += Math.sin(6.283 * f * (t - s) + p) * Math.exp(-(t - s) * d) * .13; if (Math.random() < .005 * Math.exp(-t * 2.6)) k += (Math.random() - .5) * 5; x[i] = Math.tanh(v * 1.3) * .8 * (t < .98 ? 1 : Math.max(0, 1 - (t - .98) * 60)); }
    const s = ctx.createBufferSource(); s.buffer = b; const v = ctx.createGain(); v.gain.value = .7; s.connect(v).connect(ctx.destination); return s;
  }
  const set = () => { if (!ctx) return; const t = ctx.currentTime; tone.gain.setTargetAtTime(on && !quiet && level < .05 ? .22 : 0, t, quiet ? .08 : .9); roar.gain.setTargetAtTime(on ? level * .8 : 0, t, .12); low.frequency.setTargetAtTime(120 + 3200 * air * air, t, .2); };
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });
  return {
    get on() { return on; }, get level() { return level; }, get quiet() { return quiet; },
    toggle() { on = !on; if (on && !ctx) build(); if (on) ctx.resume(); set(); return on; },
    /* engine: 0 or 1; km: height of the rocket */
    rocket(engine, km) { const a = Math.exp(-km / 9), l = engine * a; if (Math.abs(l - level) > .004 || (l < .004 && level)) { level = l < .004 ? 0 : l; air = a; set(); } },
    hush(q) { if (q !== quiet) { quiet = q; set(); } },
    /* seconds since the two satellites touched, or null; heard through the satellite's own metal */
    crash(age) { if (age === null || age < 0) { armed = age !== null; if (armed && on && ctx && !blow) blow = crunch(); return; } if (armed && age < .4) { armed = false; if (on && blow) blow.start(); blow = null; } },
    calm() { level = 0; air = 1; quiet = false; set(); }
  };
})();
