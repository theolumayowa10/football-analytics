# Football analytics portfolio

A static site with no build step: plain HTML, CSS and JavaScript.

| File | What it is |
|---|---|
| `index.html` | Home page |
| `case-study.html` | Premier League predictor case study |
| `player-replacement.html` | Player replacement model case study |
| `predictor/` | The browser version of the predictor, with its data |
| `results.json` | Backtest summary behind the predictor charts |
| `players.json` | Test summary behind the player charts. It holds no player data |
| `site.js`, `styles.css` | Forecast board, charts and design |

**Preview:** `python -m http.server`, then open http://localhost:8000.

**Publish:** in the repository's Settings, open Pages and choose "Deploy from a branch", `main`, `/ (root)`.

**Add a project:** copy a project section in `index.html`, and a case study page for the details.

**Change the code link:** edit `REPOS` at the top of `site.js`.

**Update the forecasts:** replace `predictor/data.json` with a newer copy from the predictor project.

The forecasts are statistics, not betting advice. Not affiliated with the Premier League or any club.
