(function () {
  "use strict";
  const { BOTS, runDuel, computeLeaderboard, compareVersions } = window.BotArena;

  let currentDuel = null;
  let visibleStep = 10;
  let playTimer = null;

  function fillSelect(id, defaultId) {
    const el = document.getElementById(id);
    el.innerHTML = BOTS.map((b) => `<option value="${b.id}" ${b.id === defaultId ? "selected" : ""}>${b.name}</option>`).join("");
  }

  function renderArena() {
    if (!currentDuel) return;
    document.getElementById("header-hash").textContent = `seed: ${currentDuel.seed} · hash: ${currentDuel.hash}`;
    const shown = currentDuel.steps.slice(0, visibleStep);
    const last = shown[shown.length - 1];

    document.getElementById("arena-kpis").innerHTML = `
      <div class="kpi"><div class="label">Bot A (${currentDuel.botA})</div><div class="val">${currentDuel.totalA}</div></div>
      <div class="kpi"><div class="label">Bot B (${currentDuel.botB})</div><div class="val">${currentDuel.totalB}</div></div>
      <div class="kpi"><div class="label">Winner</div><div class="val">${currentDuel.winner}</div></div>
      <div class="kpi"><div class="label">Step</div><div class="val">${visibleStep} / ${currentDuel.steps.length}</div></div>
      <div class="kpi"><div class="label">Hash</div><div class="val mono" style="font-size:13px">${currentDuel.hash}</div></div>
    `;

    document.getElementById("arena-tbody").innerHTML = shown
      .map((s) => {
        const badgeClass = s.reason === "seat_priority_tie_break" ? "tie" : s.winnerSeat >= 0 ? "win" : "";
        return `<tr>
          <td>${s.leg}</td><td>${s.orderIndex}</td><td>${s.size}</td><td>${s.ceiling}</td><td>${s.cost}</td>
          <td>${s.seat0Bot}: ${s.bid0 === null ? "pass" : s.bid0}</td>
          <td>${s.seat1Bot}: ${s.bid1 === null ? "pass" : s.bid1}</td>
          <td>${s.winnerBot || "—"}</td><td>${s.profit}</td>
          <td><span class="badge ${badgeClass}">${s.reason}</span></td>
        </tr>`;
      })
      .join("");

    document.getElementById("replay-step").value = String(Math.min(visibleStep, currentDuel.steps.length));
    renderReplayDetail(last);
  }

  function renderReplayDetail(step) {
    if (!currentDuel || !step) return;
    document.getElementById("replay-kpis").innerHTML = `
      <div class="kpi"><div class="label">Seed</div><div class="val">${currentDuel.seed}</div></div>
      <div class="kpi"><div class="label">Duel Hash</div><div class="val mono" style="font-size:13px">${currentDuel.hash}</div></div>
      <div class="kpi"><div class="label">Leg / Order</div><div class="val">L${step.leg} #${step.orderIndex}</div></div>
      <div class="kpi"><div class="label">Winner</div><div class="val">${step.winnerBot || "none"}</div></div>
    `;
    document.getElementById("replay-detail").innerHTML = `
      <p><strong>Reason:</strong> <span class="badge ${step.reason === "seat_priority_tie_break" ? "tie" : "win"}">${step.reason}</span></p>
      <p class="mono">Size: ${step.size} · Ceiling: ${step.ceiling} · Cost: ${step.cost} · Profit: ${step.profit}</p>
      <p class="mono">Seat 0 (${step.seat0Bot}): bid=${step.bid0} (valid=${step.valid0}), capAfter=${step.cap0After}, scoreAfter=${step.score0After}</p>
      <p class="mono">Seat 1 (${step.seat1Bot}): bid=${step.bid1} (valid=${step.valid1}), capAfter=${step.cap1After}, scoreAfter=${step.score1After}</p>
    `;
  }

  function renderLeaderboard() {
    const seed = Number(document.getElementById("lb-seed").value) || 42;
    const rows = computeLeaderboard(seed);
    document.getElementById("lb-tbody").innerHTML = rows
      .map((r, idx) => `<tr><td>${idx + 1}</td><td>${r.name}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td><td>${r.leaguePoints}</td><td>${r.avgScore}</td></tr>`)
      .join("");
  }

  function renderCompare() {
    const x = document.getElementById("cmp-bot-x").value;
    const y = document.getElementById("cmp-bot-y").value;
    const seeds = document.getElementById("cmp-seeds").value.split(",").map((s) => Number(s.trim())).filter(Boolean);
    const res = compareVersions(x, y, seeds.length ? seeds : [42]);
    document.getElementById("cmp-kpis").innerHTML = `
      <div class="kpi"><div class="label">X (${res.botX}) Total</div><div class="val">${res.totalX}</div></div>
      <div class="kpi"><div class="label">Y (${res.botY}) Total</div><div class="val">${res.totalY}</div></div>
      <div class="kpi"><div class="label">Delta (Y - X)</div><div class="val">${res.delta >= 0 ? "+" : ""}${res.delta}</div></div>
      <div class="kpi"><div class="label">Order Changes</div><div class="val">${res.changes.length}</div></div>
    `;
    document.getElementById("cmp-tbody").innerHTML = res.changes.slice(0, 60)
      .map((c) => `<tr><td>${c.seed}</td><td>${c.opponent}</td><td>${c.leg}</td><td>${c.orderIndex}</td><td>${c.xOutcome}</td><td>${c.yOutcome}</td></tr>`)
      .join("");
  }

  document.querySelectorAll("nav button").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("nav button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll("main > section").forEach((s) => s.classList.add("hidden"));
      document.getElementById(`tab-${btn.dataset.tab}`).classList.remove("hidden");
    });
  });

  fillSelect("arena-bot-a", "taktik");
  fillSelect("arena-bot-b", "sprint");
  fillSelect("cmp-bot-x", "sprint");
  fillSelect("cmp-bot-y", "taktik");

  function startDuel() {
    currentDuel = runDuel(
      document.getElementById("arena-bot-a").value,
      document.getElementById("arena-bot-b").value,
      Number(document.getElementById("arena-seed").value) || 42
    );
    visibleStep = Math.min(currentDuel.steps.length, Math.max(1, visibleStep));
    renderArena();
  }

  document.getElementById("btn-run-duel").addEventListener("click", () => {
    visibleStep = 12;
    startDuel();
  });
  document.getElementById("btn-prev").addEventListener("click", () => {
    visibleStep = Math.max(1, visibleStep - 1);
    renderArena();
  });
  document.getElementById("btn-next").addEventListener("click", () => {
    if (!currentDuel) return;
    visibleStep = Math.min(currentDuel.steps.length, visibleStep + 1);
    renderArena();
  });
  document.getElementById("btn-play").addEventListener("click", () => {
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
      return;
    }
    playTimer = setInterval(() => {
      if (!currentDuel || visibleStep >= currentDuel.steps.length) {
        clearInterval(playTimer);
        playTimer = null;
        return;
      }
      visibleStep++;
      renderArena();
    }, 350);
  });
  document.getElementById("btn-load-replay").addEventListener("click", () => {
    document.getElementById("arena-seed").value = document.getElementById("replay-seed").value;
    visibleStep = Math.max(1, Math.min(60, Number(document.getElementById("replay-step").value) || 1));
    startDuel();
  });
  document.getElementById("btn-run-lb").addEventListener("click", renderLeaderboard);
  document.getElementById("btn-run-cmp").addEventListener("click", renderCompare);
  document.getElementById("btn-export-json").addEventListener("click", () => {
    if (currentDuel) document.getElementById("dev-json").value = JSON.stringify(currentDuel, null, 2);
  });
  document.getElementById("btn-import-json").addEventListener("click", () => {
    try {
      const parsed = JSON.parse(document.getElementById("dev-json").value);
      if (parsed && Array.isArray(parsed.steps)) {
        currentDuel = parsed;
        visibleStep = Math.min(12, parsed.steps.length);
        renderArena();
      }
    } catch (err) {
      alert("Invalid JSON: " + err.message);
    }
  });

  startDuel();
  renderLeaderboard();
  renderCompare();
})();
