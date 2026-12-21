# Architecture

How PRIMI ARCADE is put together. For a quick overview and setup, see the [README](../README.md).

## Overview

```mermaid
flowchart LR
  subgraph Browser
    V[Vue 3 pages<br/>lobby, shop, codex, profile] --> H[WoodcutterHost]
    H --> C[Pure TS game core<br/>rules, RNG, skills, Blessings]
    H --> S[Phaser 3 scene<br/>rendering only]
    V --> LS[(localStorage<br/>progress, records, settings)]
    V -. optional .-> API
  end
  API[Flask API<br/>/api/v1] --> DB[(MySQL / TiDB)]
```

- **Game rules live in plain TypeScript** (`frontend/src/games/woodcutter/core`), with no
  Phaser import, so they are unit tested and deterministic (seeded RNG).
- **Phaser only draws.** The scene receives state from the host and never decides
  gameplay.
- **Every tunable number is in `config/`** (balance, characters, Blessings, Relics,
  economy, achievements), so balancing never means hunting through code.
- **Offline first.** Guests play and save on the device. The API is optional and only
  adds accounts, a verified leaderboard and cloud save. A build without `VITE_API_URL`
  makes no network requests at all.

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

## Local data

Everything is stored in the browser's localStorage under keys starting with
`primi-arcade:` (`settings`, `profile`, `woodcutter:records`, `woodcutter:progress`,
and `account` when signed in). Missing or corrupt
values fall back to safe defaults, so a broken entry never crashes the app.

## API (all under `/api/v1`)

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

## How scores are checked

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

