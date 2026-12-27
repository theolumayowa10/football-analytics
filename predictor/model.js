// The Poisson model with its Dixon-Coles correction, identical to epl/models.py. Runs in the browser and in Node.
(function (root) {
  const N = 11;
  const pmf = l => { const v = [Math.exp(-l)]; for (let k = 1; k < N; k++) v.push(v[k - 1] * l / k); return v; };
  function rate(beta, home, logMu, elo) {
    const z = beta[0] + beta[1] * home + beta[2] * logMu + beta[3] * elo;
    return Math.exp(Math.min(2, Math.max(-4, z)));
  }
  function grid(lh, la, rho) {
    const h = pmf(lh), a = pmf(la), g = [];
    let sum = 0;
    for (let i = 0; i < N; i++) {
      g.push([]);
      for (let j = 0; j < N; j++) {
        const t = i === 0 && j === 0 ? 1 - lh * la * rho : i === 0 && j === 1 ? 1 + lh * rho : i === 1 && j === 0 ? 1 + la * rho : i === 1 && j === 1 ? 1 - rho : 1;
        const v = Math.max(0, h[i] * a[j] * t);
        g[i].push(v); sum += v;
      }
    }
    return g.map(r => r.map(v => v / sum));
  }
  function add(g, test) { let s = 0; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (test(i, j)) s += g[i][j]; return s; }
  const outcome = g => [add(g, (i, j) => i > j), add(g, (i, j) => i === j), add(g, (i, j) => i < j)];
  // x: {ha, hd, aa, ad} attack and defence ratings, elo: rating gap
  function rates(m, beta, x, neutral) {
    const mid = (Math.log(m.home) + Math.log(m.away)) / 2;
    const muH = (neutral ? mid : Math.log(m.home)) + Math.log(x.ha * x.ad), muA = (neutral ? mid : Math.log(m.away)) + Math.log(x.aa * x.hd);
    let lh = rate(beta, 1, muH, x.elo / 400), la = rate(beta, 0, muA, -x.elo / 400);
    if (neutral) { lh *= Math.exp(-beta[1] / 2); la *= Math.exp(beta[1] / 2); }
    return [lh, la];
  }
  function predict(data, home, away) {
    const m = data.model, H = data.teams[home], A = data.teams[away];
    const x = { ha: H.att, hd: H.def, aa: A.att, ad: A.def, elo: H.elo - A.elo };
    const run = (y, neutral) => outcome(grid(...rates(m, m.beta, y, neutral), m.rho));
    const g = grid(...rates(m, m.beta, x), m.rho), p = outcome(g);
    const scores = g.flatMap((r, i) => r.map((v, j) => ({ h: i, a: j, p: v }))).sort((u, v) => v.p - u.p);
    let eh = 0, ea = 0;
    g.forEach((r, i) => r.forEach((v, j) => { eh += i * v; ea += j * v; }));
    const drivers = [["Home advantage", run(x, true)], [`${H.name} attack`, run({ ...x, ha: 1 })], [`${H.name} defence`, run({ ...x, hd: 1 })],
      [`${A.name} attack`, run({ ...x, aa: 1 })], [`${A.name} defence`, run({ ...x, ad: 1 })], ["Gap in Elo rating", run({ ...x, elo: 0 })]]
      .map(([name, q]) => ({ name, home: 100 * (p[0] - q[0]), away: 100 * (p[2] - q[2]) })).sort((u, v) => Math.abs(v.home - v.away) - Math.abs(u.home - u.away));
    return { p, grid: g, scores, eh, ea, over: add(g, (i, j) => i + j >= 3), btts: add(g, (i, j) => i > 0 && j > 0), homeCs: add(g, (i, j) => j === 0), awayCs: add(g, i => i === 0),
      half: outcome(grid(...rates(m, m.htBeta, x), m.htRho)), drivers };
  }
  root.EPL = { predict };
  if (typeof module !== "undefined") module.exports = root.EPL;
})(typeof window !== "undefined" ? window : globalThis);
