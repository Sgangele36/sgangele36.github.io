// Sahil's chosen valley: one great oak close by on the left, a crowned hill, deep woods, and the D.C. cherry just showing among them.
// Use as `grove: valley` in field({...}). Returns [x, depth, height, kind] for every tree, for the current screen shape.
function valley({small, asp, F, hill, wide}) {
  let s = 977 + 9 * 131 + 98 * 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, A = valley.span(small, asp), size = small ? .8 : 1, mix = (a, b, k) => a + (b - a) * k;
  const k = {phone: small,
    at: (u, d, h, kind, near, yaw) => Object.assign([u * A * d / F, d, h * (kind === 'cherry' && !small ? 1.1 : small && !near ? size : 1), kind], {near, yaw, set: true}),
    top: (a, r, h, kind) => Object.assign([hill[0] + Math.cos(a * 6.2832) * r * hill[2], hill[1] + Math.sin(a * 6.2832) * r * hill[2] * .8, h * size, kind], {set: true, stays: true}),
    some(n, u, d, h, kinds, gap) { const out = [], [from, to] = u; n = n && Math.max(1, Math.round(n * (small ? .6 : 1)));
      for (let i = 0; i < n; i++) { let best, far = -1; for (let c = 0; c < 14; c++) { const D = mix(d[0], d[1], r()), p = [mix(from, to, r()) * (from > -.4 && to < .05 && !small ? 1 : 1) * A * D / F, D], near = Math.min(gap * 1.8, ...out.map(o => Math.hypot(o[0] - p[0], (o[1] - p[1]) * .8))); if (near > far) { far = near; best = p; } }
        if (far >= gap * (small ? .7 : .8)) out.push([...best, mix(h[0], h[1], r()) * size, kinds[i % kinds.length]]); } return out; }};
  // a wood on top of the hill, thinning toward its edge
  k.crown = (n, reach, h, kinds) => Array.from({length: Math.round(n * (small ? .55 : 1))}, (_, i, a) => k.top(i * .382, .08 + reach * Math.sqrt((i + .5) / (small ? n * .55 : n)), h + i % 3 * .6, kinds[i % kinds.length], true));
  // woods along the back, on both sides of the hill, lower right behind it so its outline stays clear
  k.back = (n, h, kinds, gap = 3.4, d = [60, 76], hid = .12) => [...k.some(n * .36, [-1.14, -.4], d, h, kinds, gap), ...k.some(n * .52, [.02, 1.14], d, h, kinds, gap), ...k.some(hid ? n * hid : 0, [-.42, .02], d, [h[0] * .8, h[0]], kinds, gap)];
  k.keep = t => Object.assign(t, {keep: true});
  k.bough = () => k.at(small ? -1.75 : -.98, 9, small ? 6 : 8.6, 'oak', 1);
  k.hidden = () => [k.at(.3, 54, 6.6, 'cherry'), k.keep(k.at(small ? .62 : .42, 44, 7.4, 'oak')), k.keep(k.at(small ? .1 : .225, 45, 6, 'linden'))];
  k.lush = () => [...k.crown(34, .54, 5.2, ['oak', 'linden']), ...k.some(16, [.44, 1], [40, 60], [6.4, 9], ['oak', 'linden'], 3.4), ...k.some(14, [-.98, -.54], [40, 60], [6, 8.4], ['oak', 'linden'], 3.2), ...k.back(54, [8, 11], ['oak', 'linden'], 3, [60, 76], 0)];
  const all = [k.bough(), ...k.hidden(), ...k.lush()], cherry = all.find(t => t[3] === 'cherry' && !t.near), u = t => t[0] / t[1] * F / A, half = t => t[2] * wide(t[3]) / 2 / t[1] * F / A;
  // on phones the hill sits elsewhere: trees meant for it follow it
  const hu = hill[0] / hill[1] * F / A, hw = small ? .5 : .2;
  return all.filter(t => { if (t === cherry || t.near || t.keep) return true;
    const off = Math.abs(u(t) - u(cherry)) - half(t) * .85 - half(cherry); if (off < 0 && t[1] < cherry[1] + 9 && !(t[1] > cherry[1] + 4 && t[2] > 30)) return false; // the cherry stands clear
    return t[1] > hill[1] - 5 || Math.abs(u(t) - hu) - half(t) > hw * .8 || t.set && t[2] > 6; }).map(t => [t[0], t[1], t[2], t[3], t.yaw, t.stays]);
}
// The woods widen with the screen, within limits. Trees on the hill stay with the hill.
valley.span = (small, asp) => small ? asp : Math.max(1.2, Math.min(1.9, asp));
