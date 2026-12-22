<div align="center">

# 🥣 PRIMI ARCADE

**One More Run. One More Record.**

One bowl, many games. A mobile-first, retro pixel-art web arcade with two games so far:
**Tower Up**, a one-tap stacker that climbs from a morning park into deep space, and
**Woodcutter**, an endless roguelike chopper with heroes, Blessings and Relics.

![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)
![Phaser 3](https://img.shields.io/badge/Phaser-3.90-8b5cf6)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3-000000?logo=flask&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL%20%2F%20TiDB-4479a1?logo=mysql&logoColor=white)
![Tests](https://img.shields.io/badge/tests-177%20passing-2ea44f)

<!-- Live demo: put your Vercel URL here, e.g. **[▶ Play now](https://your-app.vercel.app)** -->

<img src="docs/screenshots/lobby.png" width="200" alt="Lobby" />
<img src="docs/screenshots/tower-up.png" width="200" alt="Tower Up gameplay" />
<img src="docs/screenshots/tower-up-space.png" width="200" alt="Tower Up in space, with a shocked alien" />
<img src="docs/screenshots/rush-hour.png" width="200" alt="Tower Up Rush Hour" />
<img src="docs/screenshots/play.png" width="200" alt="Woodcutter gameplay" />

</div>

## About

PRIMI ARCADE is a portfolio project built to feel like a real game, not a demo. It
plays best on a phone in portrait (big thumb buttons, full-screen game, installable
as a home-screen app) and works on desktop with the keyboard.

Everything works offline as a guest. An optional Flask + MySQL backend adds accounts,
a leaderboard whose scores are verified by the server, and cloud save between devices.

## Features

### 🏗️ Tower Up
- **One tap.** A crane carries the next floor. Tap to drop it; whatever hangs over the
  edge is cut off. Miss the tower completely and the run ends. There is no timer.
- **Perfect drops** cut nothing, build a combo, and every third one in a row widens the
  tower again.
- **12 worlds, a new one every 10 floors:** park, neighborhood, skyscrapers, clouds, the
  edge of space, the Moon, then six sci-fi worlds that repeat. Birds, planes, UFOs and
  easily shocked aliens pass by.
- **Rush Hour.** Seven Perfects in a row start five seconds in which every floor has full
  width and nothing can miss.
- **Threats and treats take turns.** Wind sways the tower, earthquakes topple floors unless
  Perfects brace it, blackouts and fog hide it, and an alien tries to steal its top. In
  between come zero gravity, a twin crane, a golden floor and a risky contract.
- **6 Blessings**, offered every 15 floors.

### 🪓 Woodcutter
- **Endless chopping.** Chop from the left or right and switch sides before a branch
  lands on your head. Each chop adds a little time to a draining clock.
- **Fair, rising difficulty.** Five named stages, then endless "Deep Woods" stages, each
  faster with more branches. The branch generator never creates an unavoidable pattern.
- **Combos and score milestones** with original pixel art, particles, screen shake and
  a synthesized chiptune soundtrack (no audio files).

### 🧙 Roguelike build
- **6 heroes**, each with a Passive, a cooldown-based Active and a charge-based Ultimate.

  | Hero | Style | Hero | Style |
  | --- | --- | --- | --- |
  | Axel | Balanced (free) | Nyx | Time control |
  | Luna | Speed / combo | R-01 | Defense (shields) |
  | Bron | Power | Vex | High risk / high reward |

- **20 Blessings** across four rarities (Common 55%, Rare 30%, Epic 12%, Legendary 3%).
  Pick one of three every 25 chops, with one free reroll per run.
- **12 Relics** in a three-slot loadout, bought with Soul or unlocked by achievements.

### 🏆 Progression
- **Gold and Soul** (Woodcutter only) from chops, score milestones, hero mastery and 13 achievements.
- **Shop** to unlock heroes and Relics (opened from Woodcutter), and a **Codex** with heroes, discovered
  Blessings, Relics, achievements and a **Chronicle** of your last 20 runs.

### 🌐 Online (optional)
- Accounts with hashed passwords, hashed login tokens and rate limits.
- **Server-verified leaderboard** for each game. The API issues a ticket before each run
  and rejects scores that couldn't happen in the real game: impossible chop speed, more
  floors than drops could build, a score above the theoretical maximum, and so on.
- Cloud save with conflict detection, so two devices never silently overwrite each other.

<div align="center">
<img src="docs/screenshots/ready.png" width="200" alt="Hero and Relic loadout" />
<img src="docs/screenshots/blessing.png" width="200" alt="Choosing a Blessing" />
<img src="docs/screenshots/gameover.png" width="200" alt="Game over and rewards" />
<img src="docs/screenshots/shop.png" width="200" alt="Shop" />
</div>

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | Vue 3, TypeScript, Vite, Vue Router |
| Games | Phaser 3 (Woodcutter) and plain Canvas 2D (Tower Up) for rendering; rules in pure TypeScript cores with seeded RNG |
| Audio | Web Audio API (all sound synthesized at runtime) |
| Backend | Flask, SQLAlchemy, Flask-Migrate (Alembic), Flask-Limiter, Flask-CORS |
| Database | MySQL / MariaDB locally, TiDB Cloud in production |
| Tests | Vitest (frontend), pytest (backend), Playwright (end-to-end on phone viewports) |
| Hosting | Vercel (static site + Python function) |

More detail, including the project layout, API reference and how scores are verified,
is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Getting started

You need [Node.js](https://nodejs.org/) 20.19+ (or 22.12+). The backend is optional and
needs Python 3.11+ and MySQL 8 or MariaDB 10.6+.

### Play locally (no backend)

```bash
cd frontend
npm install
npm run dev        # open http://localhost:5173
```

Add `?playtest` to the game URL (`/play/woodcutter?playtest`) to try every hero and Relic.

### Run the API

Create the database once:

```sql
CREATE DATABASE primi_arcade_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Then:

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env               # Windows: copy .env.example .env   (then set DATABASE_URL)
flask --app wsgi db upgrade        # create the tables
flask --app wsgi seed              # add the games to the catalogue (run again after an update)
flask --app wsgi run               # http://localhost:5000/api/v1/health → {"ok": true}
```

To connect the frontend, copy `frontend/.env.example` to `frontend/.env.local`, which sets
`VITE_API_URL=http://localhost:5000/api/v1`, and restart `npm run dev`.

### Tests

```bash
cd frontend && npm test            # game rules, economy, persistence, API client
cd backend && python -m pytest     # auth, score verification, leaderboard, cloud save
```

Backend tests use in-memory SQLite by default. Set `TEST_DATABASE_URL` to run them
against MySQL.

## Controls

| Action | Phone | Keyboard |
| --- | --- | --- |
| Tower Up: drop the floor | tap anywhere or **Drop** | `Space`, `Enter` or `↓` |
| Woodcutter: chop left / right | **LEFT** / **RIGHT** buttons | `A` `D` or `←` `→` |
| Woodcutter: Active skill / Ultimate | skill buttons | `W` / `S` or `↑` / `↓` |
| Tower Up: sign / turn down a contract | tap a button | `1` / `2` |
| Pick a Blessing / reroll | tap a card | `1` `2` `3` / `R` |
| Pause | ‖ button | `Esc` or `P` |
| Start, resume, retry | tap | `Enter` or `Space` |

## Design notes

- **Mobile first:** phone portrait is the main layout. Desktop gets a top nav and
  keyboard hints.
- **No fake features:** a button that looks usable does something. Online features are
  hidden when no API is configured.
- **Original assets only:** all art is drawn in code, sound is synthesized, and
  the fonts (Press Start 2P and IBM Plex Mono, SIL Open Font License) are bundled so the
  app needs no font server.

## Known limitations

- Balance numbers are first-pass and still need playtesting.
- Gold, Soul and unlocks are calculated in the browser. Only leaderboard scores are
  verified by the server.
- The score checks reject impossible results, but a modified client that plays
  "plausibly" can still post a good score.
- Cloud save covers Woodcutter only. Tower Up's local records stay on the device.
- Gold has no use yet; it is reserved for future cosmetics.
