(function (global) {
  "use strict";

  const TOTAL_ORDERS = 30;
  const INITIAL_CAPACITY = 24;
  const COST_PER_UNIT = 3;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashText(str) {
    let h1 = 0x811c9dc5 >>> 0;
    let h2 = 0x27d4eb2f >>> 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= c + ((h1 >>> 7) & 0xff);
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  }

  function generateOrders(seed) {
    const rng = mulberry32(Number(seed) || 1);
    const orders = [];
    for (let i = 0; i < TOTAL_ORDERS; i++) {
      const size = 1 + Math.floor(rng() * 5);
      const minCeiling = Math.max(8, size * COST_PER_UNIT + 2);
      const ceiling = Math.min(28, minCeiling + Math.floor(rng() * (29 - minCeiling)));
      orders.push({ index: i + 1, size, ceiling, cost: size * COST_PER_UNIT });
    }
    return orders;
  }

  function isValidBid(bid, order, capacity) {
    return (
      typeof bid === "number" &&
      Number.isInteger(bid) &&
      order.size <= capacity &&
      bid > order.cost &&
      bid <= order.ceiling
    );
  }

  const BOTS = [
    {
      id: "sprint",
      name: "Sprint",
      summary: "Low-bid volume strategy: bids just above cost to capture orders quickly.",
      decide(s) {
        const minBid = s.cost + 1;
        if (s.size > s.myCapacity || minBid > s.ceiling) return null;
        return Math.min(s.ceiling, minBid + (s.size >= 4 ? 1 : 0));
      },
    },
    {
      id: "marge",
      name: "Marge",
      summary: "Margin strategy: protects profit per capacity unit and skips low-margin orders.",
      decide(s) {
        const minBid = s.cost + 1;
        if (s.size > s.myCapacity || minBid > s.ceiling) return null;
        const target = s.cost + Math.ceil((s.ceiling - s.cost) * 0.72);
        return target - s.cost >= s.size * 2 ? Math.min(s.ceiling, target) : null;
      },
    },
    {
      id: "taktik",
      name: "Taktik",
      summary: "Adaptive strategy: scales bid aggression based on remaining capacity and orders left.",
      decide(s) {
        const minBid = s.cost + 1;
        if (s.size > s.myCapacity || minBid > s.ceiling) return null;
        const ordersLeft = Math.max(1, s.totalOrders - s.orderIndex + 1);
        const scarcity = s.myCapacity / (ordersLeft * 0.9);
        const factor = Math.max(0.2, Math.min(0.8, 0.55 - (scarcity - 1) * 0.2));
        return Math.max(minBid, Math.min(s.ceiling, Math.round(s.cost + (s.ceiling - s.cost) * factor)));
      },
    },
    {
      id: "zufall-fix",
      name: "Zufall-fix",
      summary: "Deterministic seeded pseudo-random bidder (Mulberry32 keyed by seed + order + leg).",
      decide(s) {
        const minBid = s.cost + 1;
        if (s.size > s.myCapacity || minBid > s.ceiling) return null;
        const r = mulberry32((s.seed * 73856093) ^ (s.orderIndex * 19349663) ^ (s.leg * 83492791))();
        if (r < 0.12) return null;
        return Math.min(s.ceiling, minBid + Math.floor(r * (s.ceiling - minBid + 1)));
      },
    },
    {
      id: "sentinel",
      name: "Sentinel",
      summary: "Threshold guard: bids tightly on high-yield orders and passes late-game traps.",
      decide(s) {
        const minBid = s.cost + 1;
        if (s.size > s.myCapacity || minBid > s.ceiling) return null;
        const spread = s.ceiling - s.cost;
        if (spread / s.size < 2.2) return null;
        const ratio = s.orderIndex > 20 && s.myCapacity <= 8 ? 0.35 : 0.48;
        return Math.max(minBid, Math.min(s.ceiling, Math.floor(s.cost + spread * ratio)));
      },
    },
  ];

  function getBot(id) {
    return BOTS.find((b) => b.id === id) || BOTS[0];
  }

  function runLeg(seed, orders, bot0, bot1, leg) {
    const cap = [INITIAL_CAPACITY, INITIAL_CAPACITY];
    const score = [0, 0];
    const steps = [];

    for (let i = 0; i < orders.length; i++) {
      const order = orders[i];
      const b0 = bot0.decide({
        orderIndex: order.index,
        totalOrders: TOTAL_ORDERS,
        size: order.size,
        ceiling: order.ceiling,
        cost: order.cost,
        myCapacity: cap[0],
        myScore: score[0],
        leg,
        seed,
      });
      const b1 = bot1.decide({
        orderIndex: order.index,
        totalOrders: TOTAL_ORDERS,
        size: order.size,
        ceiling: order.ceiling,
        cost: order.cost,
        myCapacity: cap[1],
        myScore: score[1],
        leg,
        seed,
      });

      const v0 = isValidBid(b0, order, cap[0]);
      const v1 = isValidBid(b1, order, cap[1]);

      let winnerSeat = -1;
      let reason = "both_passed_or_invalid";
      let profit = 0;

      if (v0 && !v1) {
        winnerSeat = 0;
        reason = b1 === null ? "opponent_passed" : "opponent_invalid_or_over_capacity";
        profit = b0 - order.cost;
      } else if (!v0 && v1) {
        winnerSeat = 1;
        reason = b0 === null ? "opponent_passed" : "opponent_invalid_or_over_capacity";
        profit = b1 - order.cost;
      } else if (v0 && v1) {
        if (b0 < b1) {
          winnerSeat = 0;
          reason = "lowest_valid_bid";
          profit = b0 - order.cost;
        } else if (b1 < b0) {
          winnerSeat = 1;
          reason = "lowest_valid_bid";
          profit = b1 - order.cost;
        } else {
          winnerSeat = 0;
          reason = "seat_priority_tie_break";
          profit = b0 - order.cost;
        }
      }

      if (winnerSeat >= 0) {
        cap[winnerSeat] -= order.size;
        score[winnerSeat] += profit;
      }

      steps.push({
        leg,
        orderIndex: order.index,
        size: order.size,
        ceiling: order.ceiling,
        cost: order.cost,
        seat0Bot: bot0.id,
        seat1Bot: bot1.id,
        bid0: b0,
        bid1: b1,
        valid0: v0,
        valid1: v1,
        winnerSeat,
        winnerBot: winnerSeat >= 0 ? (winnerSeat === 0 ? bot0.id : bot1.id) : null,
        profit,
        reason,
        cap0After: cap[0],
        cap1After: cap[1],
        score0After: score[0],
        score1After: score[1],
      });
    }

    return { leg, seat0: bot0.id, seat1: bot1.id, score0: score[0], score1: score[1], steps };
  }

  function runDuel(botAId, botBId, seed) {
    const numSeed = Number(seed) || 1;
    const botA = getBot(botAId);
    const botB = getBot(botBId);
    const orders = generateOrders(numSeed);
    const leg1 = runLeg(numSeed, orders, botA, botB, 1);
    const leg2 = runLeg(numSeed, orders, botB, botA, 2);

    const totalA = leg1.score0 + leg2.score1;
    const totalB = leg1.score1 + leg2.score0;
    const winner = totalA > totalB ? botA.id : totalB > totalA ? botB.id : "draw";

    const log = {
      format: "botarena-duel/v1",
      seed: numSeed,
      botA: botA.id,
      botB: botB.id,
      totalA,
      totalB,
      winner,
      legs: [leg1, leg2],
      steps: leg1.steps.concat(leg2.steps),
    };
    log.hash = hashText(JSON.stringify(log));
    return log;
  }

  function computeLeaderboard(seed) {
    const stats = new Map();
    for (const bot of BOTS) {
      stats.set(bot.id, {
        id: bot.id,
        name: bot.name,
        wins: 0,
        draws: 0,
        losses: 0,
        leaguePoints: 0,
        totalScore: 0,
        duels: 0,
      });
    }

    for (let i = 0; i < BOTS.length; i++) {
      for (let j = i + 1; j < BOTS.length; j++) {
        const duel = runDuel(BOTS[i].id, BOTS[j].id, seed);
        const sa = stats.get(BOTS[i].id);
        const sb = stats.get(BOTS[j].id);
        sa.duels++;
        sb.duels++;
        sa.totalScore += duel.totalA;
        sb.totalScore += duel.totalB;
        if (duel.winner === BOTS[i].id) {
          sa.wins++;
          sa.leaguePoints += 3;
          sb.losses++;
        } else if (duel.winner === BOTS[j].id) {
          sb.wins++;
          sb.leaguePoints += 3;
          sa.losses++;
        } else {
          sa.draws++;
          sb.draws++;
          sa.leaguePoints += 1;
          sb.leaguePoints += 1;
        }
      }
    }

    return Array.from(stats.values())
      .map((r) => ({ ...r, avgScore: Number((r.totalScore / Math.max(1, r.duels)).toFixed(2)) }))
      .sort((a, b) => b.leaguePoints - a.leaguePoints || b.avgScore - a.avgScore);
  }

  function compareVersions(botXId, botYId, seeds) {
    const opponents = BOTS.filter((b) => b.id !== botXId && b.id !== botYId).slice(0, 3);
    const changes = [];
    let totalX = 0;
    let totalY = 0;

    for (const seed of seeds) {
      for (const opp of opponents) {
        const dx = runDuel(botXId, opp.id, seed);
        const dy = runDuel(botYId, opp.id, seed);
        totalX += dx.totalA;
        totalY += dy.totalA;
        for (let i = 0; i < dx.steps.length; i++) {
          const sx = dx.steps[i];
          const sy = dy.steps[i];
          if (sx.winnerBot !== sy.winnerBot || sx.profit !== sy.profit || sx.reason !== sy.reason) {
            changes.push({
              seed,
              opponent: opp.id,
              leg: sx.leg,
              orderIndex: sx.orderIndex,
              xOutcome: `${sx.winnerBot || "none"} (${sx.reason})`,
              yOutcome: `${sy.winnerBot || "none"} (${sy.reason})`,
            });
          }
        }
      }
    }

    return {
      botX: botXId,
      botY: botYId,
      opponents: opponents.map((o) => o.id),
      seeds,
      totalX,
      totalY,
      delta: totalY - totalX,
      changes,
    };
  }

  const api = {
    TOTAL_ORDERS,
    INITIAL_CAPACITY,
    COST_PER_UNIT,
    BOTS,
    getBot,
    generateOrders,
    runDuel,
    computeLeaderboard,
    compareVersions,
    hashText,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.BotArena = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
