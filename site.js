// GitHub address of each project. Where one is empty, its "See the code" links are left out.
const REPOS = {
  predictor: "https://github.com/theolumayowa10/epl-predictor",
  players: "https://github.com/theolumayowa10/player-replacement-model",
};

const $ = id => document.getElementById(id);
const pct = v => Math.round(v * 100) + "%";
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const observers = [];

document.querySelectorAll("[data-repo]").forEach(a => { const url = REPOS[a.dataset.repo]; if (url) { a.href = url; a.hidden = false; } else a.remove(); });

// Draws an SVG at its real width, and again whenever that width changes.
function chart(id, height, draw) {
  const svg = $(id);
  if (!svg) return;
  let last = 0;
  const ro = new ResizeObserver(() => {
    const w = Math.round(svg.clientWidth), h = height(w);
    if (!w || w === last) return;
    last = w;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.innerHTML = draw(w, h);
  });
  ro.observe(svg);
  observers.push(ro);
}

// One row per estimate: a dot with its 95% interval. rows: [label, note, value, low, high]
function ranges(id, rows, [from, to], step, axis) {
  const ticks = [];
  for (let k = Math.ceil(from / step - 1e-9); k * step <= to + 1e-9; k++) ticks.push(k * step);
  chart(id, () => 68 + rows.length * 58, (w, h) => {
    const L = Math.max(...rows.map(r => r[0].length)) * 7.6 + 14, X = v => L + (v - from) / (to - from) * (w - L - 20), y = i => 34 + i * 58;
    return ticks.map(v => { const n = Math.round(v * 100); return `<line x1="${X(v)}" x2="${X(v)}" y1="6" y2="${h - 48}" stroke="${n ? "var(--line)" : "var(--ink)"}" stroke-width="${n ? 1 : 2}"/><text x="${X(v)}" y="${h - 26}" text-anchor="middle">${n > 0 ? "+" : ""}${n}%</text>`; }).join("")
      + rows.map((r, i) => `<text x="0" y="${y(i) + (r[1] ? 0 : 5)}" style="fill:var(--ink)">${esc(r[0])}</text><text x="0" y="${y(i) + 17}">${esc(r[1])}</text><line x1="${X(r[3])}" x2="${X(r[4])}" y1="${y(i)}" y2="${y(i)}" stroke="var(--mark)" stroke-width="4"/><circle cx="${X(r[2])}" cy="${y(i)}" r="8" fill="var(--ball)" stroke="var(--bg)" stroke-width="2"/>`).join("")
      + `<text x="${(L + w - 20) / 2}" y="${h - 4}" text-anchor="middle">${esc(axis)}</text>`;
  });
}

// Forecast board: the same Poisson model as the Python project, using the predictor's own data file.
async function board() {
  if (!$("g")) return;
  const data = await (await fetch("predictor/data.json")).json();
  const teams = Object.keys(data.teams).sort();
  const next = data.fixtures.find(f => new Date(f[2]) > new Date()) || ["Arsenal", "Liverpool"];
  for (const [id, pick] of [["h", next[0]], ["a", next[1]]]) {
    $(id).innerHTML = teams.map(t => `<option>${esc(t)}</option>`).join("");
    $(id).value = pick;
  }
  const colour = ["f3f7f3", "7fa896", "ff7a33"], ground = "0e2f22";
  const mix = (c, s) => [0, 2, 4].map(k => Math.round(parseInt(c.substr(k, 2), 16) * s + parseInt(ground.substr(k, 2), 16) * (1 - s)));
  let was = [next[0], next[1]];
  const show = () => {
    let h = $("h").value, a = $("a").value;
    if (h === a) { [h, a] = [was[1], was[0]]; $("h").value = h; $("a").value = a; } // same team twice: swap sides
    was = [h, a];
    const r = EPL.predict(data, h, a), best = r.scores[0];
    $("ch").innerHTML = [`${h} win`, "Draw", `${a} win`].map((n, i) => `<div><b>${pct(r.p[i])}</b>${esc(n)}</div>`).join("");
    $("sp").innerHTML = r.p.map((p, i) => `<i style="--p:${p};--c:#${colour[i]}"></i>`).join("");
    let out = `<span class="ax"></span>` + [0, 1, 2, 3, 4, 5].map(j => `<span class="ax">${j}</span>`).join("");
    for (let i = 0; i < 6; i++) {
      out += `<span class="ax">${i}</span>`;
      for (let j = 0; j < 6; j++) {
        const v = r.grid[i][j], s = Math.min(1, .07 + .93 * v / best.p), rgb = mix(colour[i > j ? 0 : i === j ? 1 : 2], s), light = .2126 * (rgb[0] / 255) ** 2.2 + .7152 * (rgb[1] / 255) ** 2.2 + .0722 * (rgb[2] / 255) ** 2.2;
        out += `<span class="${i === best.h && j === best.a ? "top" : ""}" style="background:rgb(${rgb});color:${light > .18 ? "#07100c" : "#fff"}">${v >= .005 ? pct(v) : ""}</span>`;
      }
    }
    $("g").innerHTML = out;
    $("g").setAttribute("aria-label", `Chance of each score. Likeliest: ${h} ${best.h}, ${a} ${best.a}, at ${pct(best.p)}`);
    $("gy").textContent = `${h} goals, down`;
    $("gx").textContent = `${a} goals, across`;
    const day = new Date(data.through + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    $("gn").textContent = `Likeliest score: ${best.h}-${best.a}. Computed in your browser from results up to ${day}. Injuries are not included.`;
  };
  $("h").onchange = $("a").onchange = show;
  show();
}

async function results() {
  if (!$("cal") && !$("models")) return;
  const d = await (await fetch("results.json")).json();
  chart("cal", w => Math.min(w, 520), (w, h) => {
    const X = v => 44 + v * (w - 60), Y = v => h - 48 - v * (h - 64), t = [0, .25, .5, .75, 1];
    return t.map(v => `<line x1="${X(0)}" x2="${X(1)}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="36" y="${Y(v) + 5}" text-anchor="end">${pct(v)}</text><text x="${X(v)}" y="${h - 26}" text-anchor="middle">${pct(v)}</text>`).join("")
      + `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(1)}" stroke="var(--mute)" stroke-width="2"/>`
      + d.calibration.map(b => `<circle cx="${X(b[0])}" cy="${Y(b[1])}" r="${4 + Math.sqrt(b[2]) / 4.5}" fill="var(--ball)" stroke="var(--bg)" stroke-width="2"/>`).join("")
      + `<text x="${X(.5)}" y="${h - 4}" text-anchor="middle">Forecast chance</text><text x="${X(0) + 8}" y="${Y(1) + 20}">How often it happened</text>`;
  });
  if ($("models")) {
    const base = d.models.find(m => /base rate/.test(m[0]))[1], list = d.models.filter(m => !/base rate/.test(m[0])), max = (base - list[0][1]) / base;
    $("models").innerHTML = list.map((m, i) => { const g = (base - m[1]) / base; return `<div class="bar ${i ? "" : "hi"}"><span>${esc(m[0])}</span><i style="--w:${100 * g / max}%"></i><span>${(100 * g).toFixed(1)}%</span></div>`; }).join("");
  }
  if ($("fav")) $("fav").innerHTML = d.favourite.map(f => `<div class="bar"><span>${esc(f[0])}</span><i style="--w:${100 * f[2]}%"></i><span>${pct(f[2])}</span></div>`).join("");
  if ($("conf")) $("conf").innerHTML = d.confusion.map((r, i) => `<tr><th scope="row">${["Home win", "Draw", "Away win"][i]}</th>${r.map((v, j) => `<td class="${i === j ? "ok" : ""}">${v.toLocaleString("en-GB")}</td>`).join("")}</tr>`).join("");
  ranges("bets", d.bets.map(b => [+b[0] ? "Over " + pct(+b[0]) : "Any edge", b[1].toLocaleString("en-GB") + " bets", b[2], b[3], b[4]]), [-.32, .12], .1, "Return per bet");
}

async function players() {
  if (!$("contracts")) return;
  const d = await (await fetch("players.json")).json();
  ranges("contracts", d.contracts, [-.55, .1], .2, "Effect on the fee");
  ranges("forward", d.forward, [-.12, .28], .1, "Less error than repeating last season");
  if ($("same")) $("same").innerHTML = d.same_player.map((r, i) => `<div class="bar ${i === 2 ? "hi" : ""}"><span>${esc(r[0])}</span><i style="--w:${100 * r[1]}%"></i><span>${pct(r[1])}</span></div>`).join("");
}

board().catch(() => { $("gn").textContent = "The forecast could not load. Refresh the page to try again."; });
results().catch(e => console.error(e));
players().catch(e => console.error(e));
