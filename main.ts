import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const scriptDir = import.meta.dirname ?? dirname(fileURLToPath(import.meta.url));
const engine = require(join(scriptDir, "game", "engine.js"));

function resolveOutputDir(): string {
  if (process.platform !== "win32" && existsSync("/output")) {
    return "/output";
  }
  return join(scriptDir, "output");
}

function renderSvgCard(filename: string, title: string, lines: string[], outDir: string): void {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = lines
    .map((line, i) => `<text x="32" y="${108 + i * 28}" fill="#e6edf3" font-family="monospace" font-size="16">${esc(line)}</text>`)
    .join("\n");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="420" viewBox="0 0 960 420">
  <rect width="960" height="420" fill="#0d1117"/>
  <rect x="16" y="16" width="928" height="388" rx="10" fill="#161b22" stroke="#30363d"/>
  <text x="32" y="58" fill="#58a6ff" font-family="sans-serif" font-size="24" font-weight="600">${esc(title)}</text>
  ${body}
</svg>`;
  writeFileSync(join(outDir, filename), svg, "utf8");
}

function main(): void {
  const gameSrc = join(scriptDir, "game");
  if (!existsSync(join(gameSrc, "index.html"))) {
    throw new Error(`Missing game entrypoint: ${join(gameSrc, "index.html")}`);
  }
  const outDir = resolveOutputDir();
  const gameOut = join(outDir, "game");
  const shotsOut = join(outDir, "screenshots");
  mkdirSync(shotsOut, { recursive: true });
  cpSync(gameSrc, gameOut, { recursive: true });

  const sampleDuel = engine.runDuel("taktik", "sprint", 42);
  const checkDuel = engine.runDuel("taktik", "sprint", 42);
  if (sampleDuel.hash !== checkDuel.hash) {
    throw new Error(`Determinism check failed: ${sampleDuel.hash} !== ${checkDuel.hash}`);
  }
  const leaderboard = engine.computeLeaderboard(42);
  const comparison = engine.compareVersions("sprint", "taktik", [42, 101, 2026]);
  const tieBreaks = sampleDuel.steps.filter((s: { reason: string }) => s.reason === "seat_priority_tie_break").length;
  const replayStep = sampleDuel.steps[5];

  renderSvgCard(
    "01-live-duel.svg",
    "BotArena — Live Duel (Seed 42)",
    [
      `seed: ${sampleDuel.seed}  |  duel_hash: ${sampleDuel.hash}`,
      `Bot A (${sampleDuel.botA}): ${sampleDuel.totalA}   Bot B (${sampleDuel.botB}): ${sampleDuel.totalB}`,
      `Winner: ${sampleDuel.winner}  |  Seat-priority tie-breaks: ${tieBreaks}`,
      `Orders: ${sampleDuel.steps.length} (2 seat-swapped legs of 30)`,
    ],
    shotsOut,
  );
  renderSvgCard(
    "02-replay.svg",
    "BotArena — Replay Step Audit",
    [
      `seed: ${sampleDuel.seed}  |  duel_hash: ${sampleDuel.hash}`,
      `Leg ${replayStep.leg} · Order #${replayStep.orderIndex} · Size ${replayStep.size} · Max ${replayStep.ceiling} · Cost ${replayStep.cost}`,
      `Seat 0 (${replayStep.seat0Bot}): ${replayStep.bid0}   Seat 1 (${replayStep.seat1Bot}): ${replayStep.bid1}`,
      `Winner: ${replayStep.winnerBot ?? "none"}  |  Reason: ${replayStep.reason}`,
    ],
    shotsOut,
  );
  renderSvgCard(
    "03-leaderboard.svg",
    "BotArena — Round-Robin Leaderboard",
    leaderboard.map(
      (r: { name: string; wins: number; draws: number; losses: number; leaguePoints: number; avgScore: number }, i: number) =>
        `#${i + 1} ${r.name.padEnd(11)} W:${r.wins} D:${r.draws} L:${r.losses} Pts:${r.leaguePoints} Avg:${r.avgScore}`,
    ),
    shotsOut,
  );
  renderSvgCard(
    "04-version-compare.svg",
    "BotArena — Version Comparison",
    [
      `X: ${comparison.botX} (${comparison.totalX})  vs  Y: ${comparison.botY} (${comparison.totalY})`,
      `Delta (Y - X): ${comparison.delta >= 0 ? "+" : ""}${comparison.delta}`,
      `Seeds: ${comparison.seeds.join(", ")}  |  Changed orders: ${comparison.changes.length}`,
      `Opponents: ${comparison.opponents.join(", ")}`,
    ],
    shotsOut,
  );

  const dossier = {
    title: "BotArena: Replayable Sealed-Bid Duel Arena",
    seed: sampleDuel.seed,
    duelHash: sampleDuel.hash,
    tieBreakCount: tieBreaks,
    bots: engine.BOTS.map((b: { id: string; name: string; summary: string }) => ({
      id: b.id,
      name: b.name,
      summary: b.summary,
    })),
    sampleWinner: sampleDuel.winner,
    sampleScores: { [sampleDuel.botA]: sampleDuel.totalA, [sampleDuel.botB]: sampleDuel.totalB },
    leaderboard,
    comparisonSummary: {
      botX: comparison.botX,
      botY: comparison.botY,
      delta: comparison.delta,
      changedOrders: comparison.changes.length,
    },
    screenshots: [
      "screenshots/01-live-duel.svg",
      "screenshots/02-replay.svg",
      "screenshots/03-leaderboard.svg",
      "screenshots/04-version-compare.svg",
    ],
  };

  writeFileSync(join(outDir, "dossier.json"), JSON.stringify(dossier, null, 2), "utf8");
}

main();
