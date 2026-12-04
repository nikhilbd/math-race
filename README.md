# 🏁 Math Race

A joyful, zero-dependency browser-based math racetrack game for **Kindergarten through 7th Grade**.

- **Play Live**: https://nikhilbd.github.io/math-race/

## Features

- **Animal Avatar Coloring Studio**: Choose from 8 custom-drawn running animal athletes (**Cheetah**, **Bunny**, **Fox**, **Panda**, **Dino**, **Unicorn**, **Puppy**, and **Penguin**). Tap directly on body parts (body, belly, ears, spots, tail, sneakers) to paint with a 16-crayon palette or custom color wheel, and toggle colorable accessories (**Super Cape**, **Cool Shades**, **Royal Crown**, **Turbo Band**).
- **Kindergarten – 7th Grade Curriculum + Topic Focus**: Typed-answer math problems tailored to each grade (no multiple choice), complete with visual aids (counting objects, ten-frames, dot arrays, rectangles, fraction bars), step-by-step hints, exact rational answer validation, and optional per-grade topic focus pills.
- **Timed Racetrack + Pause Mode**: Choose **2 min Sprint**, **3 min Classic**, or **5 min Marathon**, powered by a drift-free `0.1s` wall-clock timer and a fair **Pause** mode (`P`) that masks the current problem while paused.
- **Turbo Streak Boosts**: Solve **3 problems in a row** to ignite rainbow Turbo Speed with speed lines and a **1.5× forward leap**.
- **Gentle Stumble, Retry & Problems to Remember**: Missed answers trigger a playful wobble without losing track progress, auto-reveal a hint on a second miss, and appear in a **Problems to Remember** recap on the results screen.
- **Local Browser Leaderboard**: Persists fastest runs locally in `localStorage`, filterable by Grade and Timer, showing each racer's optional name, saved custom-painted mini-avatar, exact finish time, accuracy, and best streak.
- **Procedural Web Audio**: Synthesized sound effects with a one-tap mute toggle — zero external audio files.

## Running Locally

Open `index.html` directly in any modern browser, or start a local static server:

```bash
python3 -m http.server 8790
```

## Running Tests

```bash
node test_game.js
```

## Deployment

Pushes to `main` automatically run `node test_game.js` and deploy the static site to GitHub Pages via `.github/workflows/deploy.yml`.

## License

MIT License — see [LICENSE](LICENSE).
