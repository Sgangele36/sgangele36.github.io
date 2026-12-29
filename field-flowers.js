// The three chosen flowers in the field's own format. Load flowers.js and sway.js first, then this file.
// CHOSEN.pbs() etc. return {verts, parts, height, name, neck, pivot, reach}.
// verts: loose triangles, 10 numbers a vertex (x y z, normal, colour, glow). Base at the origin, y up, facing -z.
// parts: one number a vertex for Sway.GLSL (0 stem, 1 head, 2 inside the head).
const CHOSEN = Object.fromEntries([['pbs', 'Dishbloom'], ['wealthfront', 'Compound dahlia'], ['gridy', 'Cagebloom']].map(([id, name]) => [id, () => {
  const list = typeof FLOWERS === 'undefined' ? require('./flowers.js') : FLOWERS, how = typeof SWAY === 'undefined' ? require('./sway.js').SWAY : SWAY;
  const f = list.find(x => x.name === name), m = f.make(), c = Math.cos(f.yaw), s = Math.sin(f.yaw), n = m.index.length, verts = new Float32Array(n * 10), parts = new Float32Array(n);
  const face = (x, y, z) => [x * c + z * s, y, x * s - z * c]; // turned to its best side, then mirrored in depth
  for (let i = 0; i < n; i++) { const k = m.index[i], v = m.data.subarray(k * 18, k * 18 + 18); verts.set([...face(v[0], v[1], v[2]), ...face(v[3], v[4], v[5]), v[6], v[7], v[8], Math.min(v[11], 1)], i * 10); parts[i] = m.parts[k]; }
  return {verts, parts, height: m.height, name, neck: face(...how[name].neck), pivot: face(...how[name].pivot), reach: how[name].reach};
}]));
if (typeof module !== 'undefined') module.exports = CHOSEN;
