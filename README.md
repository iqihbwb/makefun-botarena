# BotArena: Replayable Sealed-Bid Duel Arena

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/iqihbwb/makefun-botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/iqihbwb/makefun-botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Entry for [make.fun: Build BotArena: a replayable duel arena for autonomous bots](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) (`u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b`).

## Open the App

No build step or network request required. Open `game/index.html` directly in Chrome, or run:

```powershell
node main.ts
```

This writes `game/`, `dossier.json`, and `screenshots/` to `/output` (falling back to `./output` on Windows).

## Bot Interface

Each bot is a pure deterministic JavaScript function:

```js
/**
 * @param {{ orderIndex: number, totalOrders: number, size: number, ceiling: number, cost: number, myCapacity: number, myScore: number, leg: number, seed: number }} state
 * @returns {number | null} Integer bid strictly above cost and <= ceiling, or null to pass.
 */
function myBot(state) {
  const minBid = state.cost + 1;
  if (state.size > state.myCapacity || minBid > state.ceiling) return null;
  return Math.min(state.ceiling, minBid + 2);
}
```

## Add a Bot

Register your strategy function inside `BOTS` in `game/engine.js`:

```js
{ id: "custom", name: "Custom", summary: "Your strategy description", decide: myBot }
```

## Highlights

- **Explicit tie-break auditing**: Equal valid bids explicitly record `seat_priority_tie_break` and include the reason inside the deterministic duel-log hash.
- **Seat-swapped duels**: Every 30-order sequence is played in both seat orders (`leg 1` and `leg 2`).
- **5 built-in deterministic bots**: `Sprint`, `Marge`, `Taktik`, `Zufall-fix`, and `Sentinel`.
- **5 offline views**: Live Duel, Replay, Leaderboard, Version Comparison, and Developer (JSON import/export).

## Ownership & License

Payout wallet is declared in `.makefun/owner.json`. Licensed under MIT.
