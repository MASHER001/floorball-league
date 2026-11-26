(function () {
  const ADMIN_USER = "admin";
  const ADMIN_PASS = "admin123";
  const STORAGE_KEY = "floorballData";
  const API_URL = "api/db_state.php";

  const loginForm = document.getElementById("adminLoginForm");
  const loginMessage = document.getElementById("adminLoginMessage");
  const darkModeBtn = document.getElementById("darkModeBtn");
  const slideNodes = Array.from(document.querySelectorAll(".mySlides"));
  const viewLinks = Array.from(document.querySelectorAll("[data-view]"));
  const publicTitle = document.getElementById("publicTitle");
  const publicContent = document.getElementById("publicContent");
  const loginQuickBtn = document.getElementById("loginQuickBtn");
  const fixturesTicker = document.getElementById("fixturesTicker");
  let tickerTimer = null;

  function showMessage(text, ok) {
    if (!loginMessage) return;
    loginMessage.textContent = text;
    loginMessage.style.color = ok ? "green" : "crimson";
  }

  async function loadData() {
    try {
      const res = await fetch(API_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("Server load failed");
      const data = await res.json();
      return data;
    } catch {
      return { teams: [], fixtures: [] };
    }
  }

  function calculateStandings(data) {
    const teams = Array.isArray(data.teams) ? data.teams : [];
    const fixtures = Array.isArray(data.fixtures) ? data.fixtures : [];

    const rows = teams.map((team) => ({
      id: team.id,
      name: team.name,
      p: 0,
      w: 0,
      d: 0,
      l: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      pts: 0
    }));

    const byId = new Map(rows.map((r) => [r.id, r]));

    fixtures.forEach((m) => {
      if (typeof m.score1 !== "number" || typeof m.score2 !== "number") return;

      const a = byId.get(m.team1Id);
      const b = byId.get(m.team2Id);
      if (!a || !b) return;

      a.p += 1;
      b.p += 1;
      a.gf += m.score1;
      a.ga += m.score2;
      b.gf += m.score2;
      b.ga += m.score1;

      if (m.score1 > m.score2) {
        a.w += 1;
        b.l += 1;
        a.pts += 3;
      } else if (m.score1 < m.score2) {
        b.w += 1;
        a.l += 1;
        b.pts += 3;
      } else {
        a.d += 1;
        b.d += 1;
        a.pts += 1;
        b.pts += 1;
      }
    });

    rows.forEach((r) => {
      r.gd = r.gf - r.ga;
    });

    rows.sort(
      (x, y) => y.pts - x.pts || y.gd - x.gd || y.gf - x.gf || x.name.localeCompare(y.name)
    );

    return rows;
  }

  function calculateTopScorers(data) {
    const teams = Array.isArray(data.teams) ? data.teams : [];
    const list = [];

    teams.forEach((team) => {
      const players = Array.isArray(team.players) ? team.players : [];
      players.forEach((p) => {
        const goals = Number(p.goals) || 0;
        if (goals > 0) {
          list.push({ name: p.name, team: team.name, goals });
        }
      });
    });

    list.sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));
    return list;
  }

  function renderTable(headers, rows) {
    if (!publicContent) return;

    if (!rows.length) {
      publicContent.innerHTML = "<p>No data yet. Admin has not added results.</p>";
      return;
    }

    const headHtml = headers.map((h) => `<th>${h}</th>`).join("");
    const bodyHtml = rows
      .map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`)
      .join("");

    publicContent.innerHTML = `
      <table>
        <thead><tr>${headHtml}</tr></thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    `;
  }

  function renderTableInto(target, headers, rows) {
    if (!target) return;

    if (!rows.length) {
      target.innerHTML = "<p>No data yet. Admin has not added results.</p>";
      return;
    }

    const headHtml = headers.map((h) => `<th>${h}</th>`).join("");
    const bodyHtml = rows
      .map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`)
      .join("");

    target.innerHTML = `
      <table>
        <thead><tr>${headHtml}</tr></thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    `;
  }

  function formatTeamCell(team) {
    if (!team) return "Unknown";
    const logo = team.logoDataUrl
      ? `<img class="team-logo" src="${team.logoDataUrl}" alt="${team.name} logo" />`
      : "";
    return `<span class="team-cell">${logo}<span>${team.name}</span></span>`;
  }

  function startFixturesTicker(data) {
    if (!fixturesTicker) return;
    if (tickerTimer) {
      clearInterval(tickerTimer);
      tickerTimer = null;
    }

    const teams = Array.isArray(data.teams) ? data.teams : [];
    const fixtures = Array.isArray(data.fixtures) ? data.fixtures : [];
    const upcoming = fixtures
      .filter((m) => m.status === "Scheduled")
      .slice()
      .sort((a, b) => {
        const aTime = a.dateTime ? new Date(a.dateTime).getTime() : Infinity;
        const bTime = b.dateTime ? new Date(b.dateTime).getTime() : Infinity;
        return aTime - bTime;
      });

    if (!upcoming.length) {
      fixturesTicker.textContent = "No scheduled fixtures yet.";
      fixturesTicker.classList.remove("ticker-animate");
      return;
    }

    const items = upcoming.slice(0, 10).map((match) => {
      const t1 = teams.find((t) => t.id === match.team1Id);
      const t2 = teams.find((t) => t.id === match.team2Id);
      const when = formatMatchDateTime(match.dateTime);
      return `${t1?.name || "Unknown"} vs ${t2?.name || "Unknown"} · ${when} · ${match.location || "TBD"}`;
    });

    const text = items.join("  •  ");
    fixturesTicker.innerHTML = `<span>${text}</span>`;
    fixturesTicker.classList.add("ticker-animate");
  }

  function renderFixturesView(data) {
    if (!publicContent) return;

    const teams = Array.isArray(data.teams) ? data.teams : [];
    const fixtures = Array.isArray(data.fixtures) ? data.fixtures : [];

    publicContent.innerHTML = `
      <div class="fixture-filters">
        <label>
          Team
          <select id="fixtureTeamFilter">
            <option value="all">All</option>
          </select>
        </label>
        <label>
          Opponent
          <select id="fixtureOpponentFilter">
            <option value="all">All</option>
          </select>
        </label>
        <label>
          <input type="checkbox" id="fixtureScheduledOnly" checked />
          Scheduled only
        </label>
      </div>
      <div id="fixturesTable" class="fixture-table-wrap"></div>
    `;

    const teamFilter = document.getElementById("fixtureTeamFilter");
    const opponentFilter = document.getElementById("fixtureOpponentFilter");
    const scheduledOnly = document.getElementById("fixtureScheduledOnly");
    const tableWrap = document.getElementById("fixturesTable");

    teams.forEach((team) => {
      const optA = document.createElement("option");
      optA.value = String(team.id);
      optA.textContent = team.name;
      teamFilter?.appendChild(optA);
      const optB = document.createElement("option");
      optB.value = String(team.id);
      optB.textContent = team.name;
      opponentFilter?.appendChild(optB);
    });

    const applyFilter = () => {
      const teamId = teamFilter?.value || "all";
      const oppId = opponentFilter?.value || "all";
      const scheduled = scheduledOnly?.checked ?? true;

      const rows = fixtures
        .filter((m) => (scheduled ? m.status === "Scheduled" : true))
        .filter((m) => (teamId === "all" ? true : String(m.team1Id) === teamId || String(m.team2Id) === teamId))
        .filter((m) => (oppId === "all" ? true : String(m.team1Id) === oppId || String(m.team2Id) === oppId))
        .map((m) => {
          const t1 = teams.find((t) => t.id === m.team1Id);
          const t2 = teams.find((t) => t.id === m.team2Id);
          const score =
            typeof m.score1 === "number" && typeof m.score2 === "number"
              ? `${m.score1} - ${m.score2}`
              : "vs";
          return [
            m.id,
            formatTeamCell(t1),
            formatTeamCell(t2),
            formatMatchDateTime(m.dateTime),
            m.location || "-",
            score,
            m.status || "Scheduled"
          ];
        });

      renderTableInto(
        tableWrap,
        ["ID", "Team 1", "Team 2", "Date & Time", "Location", "Score", "Status"],
        rows
      );
    };

    teamFilter?.addEventListener("change", applyFilter);
    opponentFilter?.addEventListener("change", applyFilter);
    scheduledOnly?.addEventListener("change", applyFilter);
    applyFilter();
  }

  function formatMatchDateTime(iso) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleString([], {
      weekday: "short",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  async function renderPublicView(view) {
    const data = await loadData();
    const teams = Array.isArray(data.teams) ? data.teams : [];
    const fixtures = Array.isArray(data.fixtures) ? data.fixtures : [];

    if (!publicTitle) return;
    startFixturesTicker(data);

    if (view === "fixtures") {
      publicTitle.textContent = "Fixtures";
      renderFixturesView(data);
      return;
    }

    if (view === "standings") {
      publicTitle.textContent = "Standings";
      const standings = calculateStandings(data);
      const rows = standings.map((r, i) => [
        i + 1,
        formatTeamCell(teams.find((t) => t.id === r.id)),
        r.p,
        r.w,
        r.d,
        r.l,
        r.gf,
        r.ga,
        r.gd,
        r.pts
      ]);
      renderTable(["#", "Team", "P", "W", "D", "L", "GF", "GA", "GD", "PTS"], rows);
      return;
    }

    if (view === "topscorers") {
      publicTitle.textContent = "Top Scorers";
      const scorers = calculateTopScorers(data);
      const rows = scorers.map((s, i) => [i + 1, s.name, s.team, s.goals]);
      renderTable(["#", "Player", "Team", "Goals"], rows);
      return;
    }

    publicTitle.textContent = "Teams";
    const rows = teams.map((t) => [
      t.name,
      t.coach || "-",
      t.homeGround || "-",
      t.foundedYear || "-",
      Array.isArray(t.players) ? t.players.length : 0
    ]);
    renderTable(["Team", "Coach", "Home Ground", "Founded", "Players"], rows);
  }

  function setActiveView(view) {
    viewLinks.forEach((node) => {
      const isActive = node.getAttribute("data-view") === view;
      node.classList.toggle("active", isActive);
    });
  }

  viewLinks.forEach((node) => {
    node.addEventListener("click", () => {
      const view = node.getAttribute("data-view");
      setActiveView(view);
      renderPublicView(view);
    });
  });

  if (loginForm) {
    loginForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const username = document.getElementById("adminUsername")?.value.trim() || "";
      const password = document.getElementById("adminPassword")?.value.trim() || "";

      if (username === ADMIN_USER && password === ADMIN_PASS) {
        localStorage.setItem("isAdminLoggedIn", "true");
        showMessage("Login successful. Redirecting...", true);
        setTimeout(() => {
          window.location.href = "admin.html?section=dashboard";
        }, 500);
        return;
      }

      showMessage("Invalid credentials", false);
    });
  }

  if (darkModeBtn) {
    darkModeBtn.addEventListener("click", () => {
      document.body.classList.toggle("dark");
    });
  }

  if (loginQuickBtn) {
    loginQuickBtn.addEventListener("click", () => {
      window.location.href = "admin.html?section=dashboard";
    });
  }

  if (slideNodes.length) {
    let slideIndex = 0;
    setInterval(() => {
      slideNodes.forEach((node) => (node.style.display = "none"));
      slideIndex = (slideIndex + 1) % slideNodes.length;
      slideNodes[slideIndex].style.display = "block";
    }, 3000);
  }

  setActiveView("fixtures");
  renderPublicView("fixtures");
})();
