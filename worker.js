/* Runs SGP4 for the whole catalog away from the page's main thread.
   in:  {recs:[...]} once per dataset, then {t: ms, gen}
   out: {t, gen, buf: Float32Array of x,y,z (km) and vx,vy,vz (km/s) per satellite, in the TEME frame} */
importScripts('lib/satellite.min.js');
let recs = [];
onmessage = e => {
  const d = e.data;
  if (d.recs) { recs = d.recs.map(r => { try { return satellite.json2satrec(r); } catch (_) { return null; } }); return; }
  const date = new Date(d.t), out = new Float32Array(recs.length * 6);
  for (let i = 0; i < recs.length; i++) {
    const s = recs[i]; if (!s) continue;
    let q; try { q = satellite.propagate(s, date); } catch (_) { continue; }
    if (!q || !q.position || !isFinite(q.position.x)) continue;
    const p = q.position, v = q.velocity, o = i * 6; out[o] = p.x; out[o + 1] = p.y; out[o + 2] = p.z; out[o + 3] = v.x; out[o + 4] = v.y; out[o + 5] = v.z;
  }
  postMessage({ t: d.t, gen: d.gen, buf: out }, [out.buffer]);
};
