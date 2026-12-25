// Checks the positions the page computes against the reference Python sgp4 library, and the smoothing between them.   npm test
const path = require('path'), s = require(path.join(__dirname, '../lib/satellite.min.js')), ref = require('./reference.json'), H = 240;
let worst = 0, sum = 0, blend = 0, bad = 0;
for (const q of ref.satellites) {
  const rec = s.json2satrec(q.elements), at = ms => s.propagate(rec, new Date(ms)), m = at(ref.time)?.position, a = at(ref.time - H * 500), b = at(ref.time + H * 500);
  if (!m || !a?.position || !b?.position) { bad++; continue; }
  const off = Math.hypot(m.x - q.km[0], m.y - q.km[1], m.z - q.km[2]); worst = Math.max(worst, off); sum += off;
  const mid = k => (a.position[k] + b.position[k]) / 2 + H / 8 * (a.velocity[k] - b.velocity[k]); blend = Math.max(blend, Math.hypot(mid('x') - m.x, mid('y') - m.y, mid('z') - m.z));
}
const n = ref.satellites.length;
console.log(`${n} satellites against ${ref.made_with}: average ${(sum / n * 1000).toFixed(1)} m apart, worst ${(worst * 1000).toFixed(1)} m. Smoothing between positions: worst ${blend.toFixed(2)} km. Failed: ${bad}.`);
if (bad || !(worst < .05) || !(blend < 1)) { console.error('FAIL'); process.exit(1); }
console.log('PASS');
