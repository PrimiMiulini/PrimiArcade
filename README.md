# PRIMI ARCADE

**One More Run. One More Record.**

A retro, pixel-art browser arcade. The first game is **Woodcutter**: chop a tall
tree from the left or right, dodge the branches, and chase your personal best.
More games may come later, but only Woodcutter is being built right now.

**Mobile-first:** it's a website, but phones in portrait are the main target.
On phones the app uses a bottom tab bar, a full-width Play button and a
full-screen game page; desktop gets a top nav and keyboard hints.

## Status

Development follows the PRIMI ARCADE master prompt (Phases 1–8).

| Phase | What | State |
| --- | --- | --- |
| 1 | Repository audit and architecture plan | Done |
| 2 | Woodcutter gameplay and endless difficulty | Done |
| 3 | Characters and skills | Done |
| 4 | Blessings | Done |
| 5 | Relics and three-slot loadout | Done |
| 6 | Gold, Soul, shops, permanent progression | Done |
| 7 | Main menu, HUD, Game Over, Codex, settings | Done |
| 8 | Flask + MySQL backend, validation, testing | Done |

## Requirements

- [Node.js](https://nodejs.org/) 20.19+ or 22.12+ (LTS recommended) with npm.
- Optional, for online features: Python 3.11+ and MySQL 8 (or MariaDB 10.6+).

The game works fully without the backend. Guests play, earn and save on the
device; the backend only adds accounts, a verified leaderboard and cloud save.

## Run the frontend

All commands run inside the `frontend` folder. On Windows, in PowerShell:

```powershell
cd C:\Users\user\Desktop\portfolio\PrimiArcade\frontend
npm install        # first time only
npm run dev        # starts the dev server, open the URL it prints (usually http://localhost:5173)
```

Other scripts:

```powershell
npm test           # unit tests (Vitest)
npm run build      # type-check and build for production into dist/
npm run preview    # serve the production build locally
```

## Deploy

See [DEPLOY.md](DEPLOY.md) for Vercel (frontend + Flask API) with a free TiDB Cloud database.

## Run the backend (optional)

All commands run inside the `backend` folder, in PowerShell.

1. Create the database once, in the MySQL client (`mysql -u root -p`). Pick your own password:

   ```sql
   CREATE DATABASE primi_arcade_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'primi'@'localhost' IDENTIFIED BY 'choose-a-password';
   GRANT ALL PRIVILEGES ON primi_arcade_db.* TO 'primi'@'localhost';
   ```

2. Install and configure:

   ```powershell
   cd C:\Users\user\Desktop\portfolio\PrimiArcade\backend
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1      # if blocked: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
   pip install -r requirements-dev.txt   # runtime packages + pytest
   copy .env.example .env            # then edit .env: put your password in DATABASE_URL
   ```

3. Create the tables and the game list, then start the API:

   ```powershell
   flask --app wsgi db upgrade       # runs the migrations in migrations/
   flask --app wsgi seed             # adds Woodcutter to the games table (safe to repeat)
   flask --app wsgi run              # http://localhost:5000/api/v1/health should say {"ok": true}
   ```

4. Point the frontend at it: in `frontend`, copy `.env.example` to `.env.local`
   (it contains `VITE_API_URL=http://localhost:5000/api/v1`) and restart `npm run dev`.
   Profile now shows **Online** with sign-in, and the lobby gets a Leaderboard link.
   Without `VITE_API_URL` the build is offline-only and makes no requests.

Tests: `python -m pytest` (uses an in-memory SQLite database). To run them against
MySQL, create an empty `primi_arcade_test` database and set
`$env:TEST_DATABASE_URL="mysql+pymysql://primi:PASSWORD@localhost:3306/primi_arcade_test?charset=utf8mb4"` first.

For production set `APP_ENV=production` and a real `SECRET_KEY` (the app refuses
to start without one), serve `wsgi:app` with a WSGI server (for example `waitress`
on Windows; or deploy to Vercel, see DEPLOY.md), and set `CORS_ORIGINS` to your site's address.

### API (all under `/api/v1`)

| Method | Path | What |
| --- | --- | --- |
| GET | `/health` | database check |
| GET | `/games` | active games |
| POST | `/auth/register` | `{username, password, displayName?}` → `{token, user}` (5/min per IP) |
| POST | `/auth/login` | `{username, password}` → `{token, user}` (10/min per IP) |
| POST | `/auth/logout` | revokes the token |
| GET | `/auth/me` | current user |
| POST | `/games/woodcutter/runs` | run ticket `{runId}`, asked for before each run |
| POST | `/scores` | `{runId, score, chops, maxCombo, stage, durationMs, characterId, endReason}` |
| GET | `/leaderboards/woodcutter?limit=20` | best verified score per player, plus your rank if signed in |
| GET | `/profile/statistics` | your verified totals and rank |
| GET/PUT | `/profile/settings` | audio and display settings (partial update) |
| GET/PUT | `/profile/save` | cloud save `{baseRevision, progress, records}`; 409 if another device saved in between |

Signed-in requests send `Authorization: Bearer <token>`. Errors always look like
`{"error": {"code", "message", "fields"?}}`.

### How scores are checked

The server never trusts the browser. A score counts only if:

- it names a run ticket the server issued to the same player, under 6 hours old, and not used before;
- the run isn't longer than the time since its ticket was issued;
- the stage matches the chop count, the combo isn't above the chop count, and the
  chop rate is humanly possible (15 per second at most);
- the score is at least 1 point per chop and at most what the best character, buffs
  and Blessings could give (720 per chop).

Sending the same score twice is safe: the second copy returns the first result. A
rejected ticket is spent, so it can't be retried with changed numbers. The rule
numbers live in `backend/app/woodcutter_rules.py` and must follow the frontend
balance files if those change.

## Project layout

```
frontend/
  index.html              page shell, fonts, title
  public/                favicon and web app manifest (Add to Home Screen, portrait)
  src/
    main.ts               app entry
    App.vue               header, page outlet, CRT overlay
    app/
      router/             Vue Router routes
      services/           storage, settings, guest profile, formatting, API client and
                          optional online account (+ tests)
    app/nav.ts            navigation links shared by header and bottom tab bar
    components/           header, bottom tab bar, pixel icons, buttons, stat tile, card art
    views/                Home, Woodcutter, Shop, Codex, Leaderboard, Profile, Settings, 404
    games/
      registry.ts         game metadata and "coming soon" list
      woodcutter/         the Woodcutter game (see below)
    styles/theme.css      colour tokens, base styles, CRT and reduced-motion rules
```

Woodcutter lives under `src/games/woodcutter/` and stays separate from the Vue pages:

```
games/woodcutter/
  config/balance.ts   every tunable number: timer, time bonus, combo, stages and their difficulty
  config/characters.ts the six characters: passive, Active (cooldown) and Ultimate (charge) skills
  config/blessings.ts  the Blessing pool, rarity weights (55/30/12/3) and reroll count
  config/relics.ts     the 12 Relics, their Soul price or unlocking achievement
  config/economy.ts    Gold per chop, score milestones (Gold/Soul), mastery levels
  config/achievements.ts achievements and their rewards (Soul, Gold or a Relic)
  core/               game rules in plain TypeScript (no Phaser), unit tested
    rng.ts            seeded random numbers so tests are repeatable
    branches.ts       fair branch generator (never an unavoidable pattern)
    stages.ts         stage table plus endless "Deep Woods" stages
    run.ts            one run: states, chop, timer, combo, score, collisions, skills and buffs
    modifiers.ts      stat changes from passives (later Relics and Blessings), applied in one place
    effects.ts        what skills do: add time, clear branches, shields, freeze, score/timer buffs
    blessings.ts      rolls a fair three-card Blessing offer
    relicLoadout.ts   three-slot Relic rules: owned only, no duplicates
    economy.ts        reward, mastery, achievement and purchase rules (pure functions)
  art/sprites.ts      original pixel art as character grids, turned into textures at boot
  scenes/GameScene.ts Phaser scene: draws the tree, woodcutter, particles and effects
  host.ts             connects the Vue page, the rules and the scene; saves results
  records.ts          personal best, totals and the last 20 runs in localStorage
  progress.ts         permanent progress: Gold, Soul, owned characters and Relics, loadout,
                      achievements, mastery; versioned (v4) and pays out each finished run
  loadout.ts          builds a run's stats and skills from the chosen character
  online.ts           optional: run tickets, score submission, leaderboard, cloud save

backend/
  wsgi.py               app entry (flask --app wsgi ...)
  requirements.txt      runtime Python packages (requirements-dev.txt adds pytest)
  vercel.json           Vercel function settings (entry wsgi.py)
  .env.example          settings template (copy to .env, never commit .env)
  migrations/           Flask-Migrate (Alembic) schema history
  app/
    __init__.py         create_app(): config, database, CORS, rate limits, routes
    config.py           settings from environment variables
    models.py           users, auth_tokens, games, game_runs, game_scores,
                        player_statistics, user_settings, cloud_saves
    auth.py             hashed bearer tokens, login_required
    validation.py       request checks and cloud-save cleaning
    woodcutter_rules.py server copy of the rules a score must fit
    api/                auth, games, scores + leaderboard, profile endpoints
  tests/                pytest suite
```

## How to play Woodcutter

- Phone: tap the big **LEFT** / **RIGHT** buttons (or the left/right half of the playfield).
- Desktop: **A** / **←** chop left, **D** / **→** chop right, **W** / **↑** Active skill, **S** / **↓** Ultimate, **Esc** or **P** pause, **Enter** / **Space** start, resume or retry.
- Every 25 chops the clock pauses and you pick one of three Blessings (tap a card, or press 1/2/3). One free reroll per run (R). Blessings last until Game Over.
- Every run pays Gold (1 per chop) plus score milestones (50, 100, 250, 500, ...), each once per run; the bigger milestones also pay Soul. Character mastery and achievements pay Soul, Gold or Relics.
- The **Codex** lists heroes, discovered Blessings, Relics, achievements and a Chronicle of your last 20 runs.
- **Settings** has music/effects volume, mute, CRT scanlines, reduced motion, and a confirmed "Reset game progress".
- The **Shop** sells characters and Relics for Soul. Gold is saved for future cosmetics.
- On the Ready screen, the Relics tab has three slots for Relics you own. The loadout is fixed once the run starts.
- Pick a character on the Ready screen. Axel is free; the others cost Soul. To try every character and Relic during development, open `/play/woodcutter?playtest`.
- Each chop gives +1 score (more with a long combo) and +0.35 s. A branch at head height on your side, or an empty clock, ends the run.
- Stages change at 21, 51, 101 and 201 chops, then every 100 chops endlessly; each is faster and has more branches.

## Local data

Everything is stored in the browser's localStorage under keys starting with
`primi-arcade:` (`settings`, `profile`, `woodcutter:records`, `woodcutter:progress`,
and `account` when signed in). Missing or corrupt
values fall back to safe defaults, so a broken entry never crashes the app.

## Assets

- Art is original: the Woodcutter card illustration and favicon are SVG rectangles in this repo, and the in-game sprites are pixel grids in `games/woodcutter/art/sprites.ts`.
- Sound is original and synthesized at runtime with Web Audio: effects in `app/services/sfx.ts`, the music loop in `app/services/music.ts`. There are no audio files.
- Fonts are Press Start 2P and IBM Plex Mono (SIL Open Font License), bundled through the `@fontsource` packages, so the app needs no font server and works offline.

## Known limitations

- All balance numbers (skills, Blessings, Relics, rewards) are first-pass values and need playtesting.
- Gold has no use yet; it is kept for future cosmetics.
- Gold, Soul and unlocks are still decided in the browser, so the cloud save copies them as they are; only leaderboard scores are verified by the server. A server-run economy would need the server to replay runs.
- Score checks catch impossible numbers, not every cheat: a modified client that plays "plausibly" can still post a good score.
- The login token lives in localStorage (normal for a single-page app); the site loads no third-party scripts that could read it.
- Rate limits are kept in memory per process; use Redis (`RATELIMIT_STORAGE_URI`) when running several workers.
- Cloud save is manual (Upload / Load from cloud), so nothing is overwritten without the player choosing it.
- Not yet tested on a physical phone, and no frame-rate profiling has been done.
#   P r i m i A r c a d e  
 