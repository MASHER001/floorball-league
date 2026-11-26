(function () {
  const STORAGE_KEY = "floorballData";
  const API_URL = "api/db_state.php";
  const DB_API_URL = "api/db_view.php";
  const MAX_LOGO_BYTES = 2 * 1024 * 1024;
  const MAX_PDF_BYTES = 2 * 1024 * 1024;
  const DEFAULT_DATA = {
    season: "",
    teams: [],
    fixtures: [],
    officials: [],
    nextTeamId: 1,
    nextFixtureId: 1,
    nextOfficialId: 1
  };

  const cloneDefaultData = () => {
    if (typeof structuredClone === "function") return structuredClone(DEFAULT_DATA);
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  };

  const titleEl = document.getElementById("page-title");
  const saveStatusEl = document.getElementById("saveStatus");
  const seasonForm = document.getElementById("seasonForm");
  const seasonNameInput = document.getElementById("seasonName");
  const seasonDisplay = document.getElementById("seasonDisplay");
  const navButtons = Array.from(document.querySelectorAll(".nav-link[data-section]"));
  const sections = Array.from(document.querySelectorAll(".content-section"));

  const teamForm = document.getElementById("registerTeamForm");
  const teamLogoFile = document.getElementById("newTeamLogoFile");
  const playerForm = document.getElementById("registerPlayerForm");
  const playerTeamSelect = document.getElementById("playerTeam");
  const playerTeamFilter = document.getElementById("playerTeamFilter");
  const teamListFile = document.getElementById("teamListFile");
  const playerEditBanner = document.getElementById("playerEditBanner");
  const playerEditName = document.getElementById("playerEditName");
  const cancelPlayerEditBtn = document.getElementById("cancelPlayerEditBtn");
  const playersTable = document.getElementById("playersTable");
  const playerSubmitBtn = playerForm ? playerForm.querySelector("button[type='submit']") : null;
  const officialForm = document.getElementById("registerOfficialForm");
  const matchForm = document.getElementById("updateMatchForm");
  const matchIdInput = document.getElementById("matchId");
  const team1ScorersSelect = document.getElementById("team1Scorers");
  const team2ScorersSelect = document.getElementById("team2Scorers");
  const addTeam1ScorerBtn = document.getElementById("addTeam1Scorer");
  const addTeam2ScorerBtn = document.getElementById("addTeam2Scorer");
  const team1ScorerList = document.getElementById("team1ScorerList");
  const team2ScorerList = document.getElementById("team2ScorerList");
  const fixtureBtn = document.getElementById("generateFixturesBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const refreshDbBtn = document.getElementById("refreshDbBtn");
  const dbTeamsTable = document.getElementById("dbTeamsTable");
  const dbPlayersTable = document.getElementById("dbPlayersTable");
  const dbFixturesTable = document.getElementById("dbFixturesTable");
  const mainContent = document.querySelector(".main-content");

  if (localStorage.getItem("isAdminLoggedIn") !== "true") {
    window.location.href = "page1.html";
    return;
  }

  function setSaveStatus(text, level) {
    if (!saveStatusEl) return;
    saveStatusEl.textContent = text;
    saveStatusEl.classList.remove("ok", "warn", "err");
    if (level) saveStatusEl.classList.add(level);
  }

  function ensureDebugPanel() {
    let panel = document.getElementById("debugPanel");
    if (panel) return panel;
    if (!mainContent) return null;
    panel = document.createElement("div");
    panel.id = "debugPanel";
    panel.style.margin = "12px 0";
    panel.style.padding = "10px 12px";
    panel.style.border = "1px solid #ddd";
    panel.style.borderRadius = "8px";
    panel.style.background = "#fff8e1";
    panel.style.color = "#5a3d00";
    panel.style.fontSize = "13px";
    panel.style.display = "none";
    panel.textContent = "Debug: -";
    const topBar = document.querySelector(".top-bar");
    if (topBar && topBar.parentNode) {
      topBar.parentNode.insertBefore(panel, topBar.nextSibling);
    } else {
      mainContent.prepend(panel);
    }
    return panel;
  }

  function setDebug(text) {
    const panel = ensureDebugPanel();
    if (!panel) return;
    panel.textContent = `Debug: ${text}`;
    panel.style.display = "block";
  }

  function formatTime(ts) {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  async function loadData() {
    try {
      const res = await fetch(API_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("Server load failed");
      const parsed = await res.json();
      setSaveStatus("Loaded from server", "ok");
      setDebug("Loaded app data from server.");
      return {
        season: typeof parsed.season === "string" ? parsed.season : "",
        teams: Array.isArray(parsed.teams) ? parsed.teams : [],
        fixtures: Array.isArray(parsed.fixtures) ? parsed.fixtures : [],
        officials: Array.isArray(parsed.officials) ? parsed.officials : [],
        nextTeamId: Number.isInteger(parsed.nextTeamId) ? parsed.nextTeamId : 1,
        nextFixtureId: Number.isInteger(parsed.nextFixtureId) ? parsed.nextFixtureId : 1,
        nextOfficialId: Number.isInteger(parsed.nextOfficialId) ? parsed.nextOfficialId : 1
      };
    } catch {
      setSaveStatus("Server offline: using empty local data", "warn");
      setDebug("Failed to load app data from server. Check PHP/MySQL.");
      return cloneDefaultData();
    }
  }

  async function loadDbData() {
    try {
      const res = await fetch(DB_API_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("DB load failed");
      const payload = await res.json();
      setDebug("Loaded DB view data.");
      return {
        teams: Array.isArray(payload.teams) ? payload.teams : [],
        players: Array.isArray(payload.players) ? payload.players : [],
        matches: Array.isArray(payload.matches) ? payload.matches : []
      };
    } catch {
      setDebug("Failed to load DB view data. Check db_view.php response.");
      return { teams: [], players: [], matches: [] };
    }
  }

  function saveData(updatedData) {
    setSaveStatus("Saving...", "warn");
    setDebug(
      `Saving payload: teams=${updatedData.teams.length}, fixtures=${updatedData.fixtures.length}, officials=${updatedData.officials.length}`
    );
    window.__lastPayload = updatedData;

    fetch("api/db_sync.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updatedData)
    })
      .then(async (res) => {
        const rawText = await res.text();
        let payload = null;
        try {
          payload = JSON.parse(rawText);
        } catch {
          payload = null;
        }
        if (!res.ok || !payload || payload.ok !== true) {
          const serverMsg =
            payload && payload.error
              ? payload.error
              : rawText && rawText.trim()
                ? rawText.trim().slice(0, 200)
                : "Save failed";
          throw new Error(`HTTP ${res.status}: ${serverMsg}`);
        }
        setSaveStatus(`Saved ${formatTime(Date.now())}`, "ok");
        setDebug("Save ok (db_sync.php).");
      })
      .catch((err) => {
        setSaveStatus("Save failed: server error", "err");
        setDebug(`Save failed (db_sync.php): ${err.message}`);
      });
  }

  let data = cloneDefaultData();
  let dbData = { teams: [], players: [], matches: [] };

  function findTeam(teamId) {
    return data.teams.find((team) => team.id === teamId);
  }

  function showSection(sectionId) {
    sections.forEach((section) => {
      section.style.display = section.id === sectionId ? "block" : "none";
    });

    navButtons.forEach((button) => {
      button.classList.toggle("active", button.dataset.section === sectionId);
    });

    const titleMap = {
      dashboard: "Dashboard",
      teams: "Teams",
      players: "Players",
      officials: "Officials",
      fixtures: "Fixtures",
      standings: "Standings",
      topscorers: "Top Scorers",
      database: "Database"
    };

    if (titleEl) titleEl.textContent = titleMap[sectionId] || "Dashboard";

    const url = new URL(window.location.href);
    url.searchParams.set("section", sectionId);
    window.history.replaceState({}, "", url);
  }

  function getCurrentSection() {
    const params = new URLSearchParams(window.location.search);
    const section = (params.get("section") || "dashboard").toLowerCase();
    const valid = ["dashboard", "teams", "players", "officials", "fixtures", "standings", "topscorers", "database"];
    return valid.includes(section) ? section : "dashboard";
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Unable to read image file"));
      reader.readAsDataURL(file);
    });
  }

  function isPdfFile(file) {
    return !!file && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
  }

  let editingPlayer = null;

  function setEditMode(player, teamId, playerIndex) {
    editingPlayer = { teamId, playerIndex };
    if (playerEditBanner) playerEditBanner.style.display = "flex";
    if (playerEditName) playerEditName.textContent = player.name;
    if (playerSubmitBtn) playerSubmitBtn.textContent = "Update Player";
    if (playerTeamSelect) {
      playerTeamSelect.value = String(teamId);
      playerTeamSelect.disabled = true;
    }
  }

  function clearEditMode() {
    editingPlayer = null;
    if (playerEditBanner) playerEditBanner.style.display = "none";
    if (playerEditName) playerEditName.textContent = "";
    if (playerSubmitBtn) playerSubmitBtn.textContent = "Add Player";
    if (playerTeamSelect) playerTeamSelect.disabled = false;
    if (teamListFile) teamListFile.value = "";
    if (playerForm) playerForm.reset();
  }

  function renderTeamSelect() {
    if (!playerTeamSelect) return;

    playerTeamSelect.innerHTML = "";

    if (data.teams.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "No teams available";
      playerTeamSelect.appendChild(opt);
      playerTeamSelect.disabled = true;
      return;
    }

    playerTeamSelect.disabled = !!editingPlayer;
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select Team";
    placeholder.selected = true;
    placeholder.disabled = true;
    playerTeamSelect.appendChild(placeholder);

    data.teams.forEach((team) => {
      const opt = document.createElement("option");
      opt.value = String(team.id);
      opt.textContent = team.name;
      playerTeamSelect.appendChild(opt);
    });
  }

  function renderPlayerFilter() {
    if (!playerTeamFilter) return;
    playerTeamFilter.innerHTML = "";

    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "All teams";
    playerTeamFilter.appendChild(allOpt);

    data.teams.forEach((team) => {
      const opt = document.createElement("option");
      opt.value = String(team.id);
      opt.textContent = team.name;
      playerTeamFilter.appendChild(opt);
    });
  }

  function renderTeamsTable() {
    const tbody = document.querySelector("#teamsTable tbody");
    if (!tbody) return;

    tbody.innerHTML = "";

    data.teams.forEach((team) => {
      const rosterLink = team.rosterPdfDataUrl
        ? `<a href="${team.rosterPdfDataUrl}" target="_blank" rel="noopener">PDF</a>`
        : "-";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${team.logoDataUrl ? `<img src="${team.logoDataUrl}" alt="${team.name}" width="50" height="50">` : "-"}</td>
        <td>${team.name}</td>
        <td>${team.coach}</td>
        <td>${team.homeGround}</td>
        <td>${team.foundedYear}</td>
        <td>${team.players.length}</td>
        <td>${rosterLink}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderMatchSelect() {
    if (!matchIdInput) return;
    matchIdInput.innerHTML = "";

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select Match";
    placeholder.disabled = true;
    placeholder.selected = true;
    matchIdInput.appendChild(placeholder);

    data.fixtures.forEach((match) => {
      const team1 = findTeam(match.team1Id);
      const team2 = findTeam(match.team2Id);
      const label = `#${match.id} • ${team1 ? team1.name : "Unknown"} vs ${team2 ? team2.name : "Unknown"}`;
      const opt = document.createElement("option");
      opt.value = String(match.id);
      opt.textContent = label;
      matchIdInput.appendChild(opt);
    });
  }

  function renderPlayersTable() {
    const tbody = document.querySelector("#playersTable tbody");
    if (!tbody) return;

    tbody.innerHTML = "";

    const filterId = playerTeamFilter ? playerTeamFilter.value : "all";
    data.teams.forEach((team) => {
      if (filterId !== "all" && String(team.id) !== filterId) return;
      team.players.forEach((player, idx) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${player.name}</td>
          <td>${team.name}</td>
          <td>${player.position}</td>
          <td>${player.jerseyNumber}</td>
          <td>${player.goals}</td>
          <td>
            <button class="edit-player-btn" data-team-id="${team.id}" data-player-index="${idx}">Edit</button>
            <button class="delete-player-btn" data-team-id="${team.id}" data-player-index="${idx}">Clear</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    });
  }

  function renderSeason() {
    if (seasonDisplay) {
      seasonDisplay.textContent = `Current season: ${data.season || "-"}`;
    }
    if (seasonNameInput && !seasonNameInput.value) {
      seasonNameInput.value = data.season || "";
    }
  }

  function renderOfficialsTable() {
    const tbody = document.querySelector("#officialsTable tbody");
    if (!tbody) return;

    tbody.innerHTML = "";

    data.officials.forEach((official) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${official.name}</td>
        <td>${official.role}</td>
        <td>${official.phone}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function findPlayerByName(team, name) {
    const normalized = name.trim().toLowerCase();
    return team.players.find((p) => p.name.trim().toLowerCase() === normalized) || null;
  }

  function parseScorers(raw) {
    return raw
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
  }

  function getSelectedNames(selectEl) {
    if (!selectEl) return [];
    return Array.from(selectEl.selectedOptions)
      .map((opt) => opt.value.trim())
      .filter(Boolean);
  }

  function fillScorerSelect(selectEl, team) {
    if (!selectEl) return;
    selectEl.innerHTML = "";
    if (!team || !Array.isArray(team.players) || team.players.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "No players available";
      opt.disabled = true;
      opt.selected = true;
      selectEl.appendChild(opt);
      return;
    }
    team.players.forEach((player) => {
      const opt = document.createElement("option");
      opt.value = player.name;
      opt.textContent = player.name;
      selectEl.appendChild(opt);
    });
  }

  let team1Scorers = [];
  let team2Scorers = [];

  function renderScorerList(listEl, scorers) {
    if (!listEl) return;
    if (!scorers.length) {
      listEl.textContent = "No scorers added yet.";
      return;
    }
    listEl.textContent = scorers.join(", ");
  }

  function addScorer(selectEl, listEl, scorers) {
    if (!selectEl || !selectEl.value) return;
    scorers.push(selectEl.value);
    renderScorerList(listEl, scorers);
  }

  function resetScorerLists() {
    team1Scorers = [];
    team2Scorers = [];
    renderScorerList(team1ScorerList, team1Scorers);
    renderScorerList(team2ScorerList, team2Scorers);
  }

  function syncScorerDropdowns() {
    const matchId = Number(matchIdInput?.value || "");
    const match = data.fixtures.find((item) => item.id === matchId);
    if (!match) {
      fillScorerSelect(team1ScorersSelect, null);
      fillScorerSelect(team2ScorersSelect, null);
      resetScorerLists();
      return;
    }
    fillScorerSelect(team1ScorersSelect, findTeam(match.team1Id));
    fillScorerSelect(team2ScorersSelect, findTeam(match.team2Id));
    resetScorerLists();
  }

  function calculateStandings() {
    const map = new Map();

    data.teams.forEach((team) => {
      map.set(team.id, {
        teamId: team.id,
        teamName: team.name,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        points: 0
      });
    });

    data.fixtures.forEach((match) => {
      if (typeof match.score1 !== "number" || typeof match.score2 !== "number") return;

      const a = map.get(match.team1Id);
      const b = map.get(match.team2Id);
      if (!a || !b) return;

      a.played += 1;
      b.played += 1;
      a.gf += match.score1;
      a.ga += match.score2;
      b.gf += match.score2;
      b.ga += match.score1;

      if (match.score1 > match.score2) {
        a.wins += 1;
        b.losses += 1;
        a.points += 3;
      } else if (match.score1 < match.score2) {
        b.wins += 1;
        a.losses += 1;
        b.points += 3;
      } else {
        a.draws += 1;
        b.draws += 1;
        a.points += 1;
        b.points += 1;
      }
    });

    const standings = Array.from(map.values()).map((row) => ({ ...row, gd: row.gf - row.ga }));

    standings.sort((x, y) => {
      if (y.points !== x.points) return y.points - x.points;
      if (y.gd !== x.gd) return y.gd - x.gd;
      if (y.gf !== x.gf) return y.gf - x.gf;
      return x.teamName.localeCompare(y.teamName);
    });

    return standings;
  }

  function calculateTopScorers() {
    const scorers = [];

    data.teams.forEach((team) => {
      team.players.forEach((player) => {
        if ((player.goals || 0) > 0) {
          scorers.push({ name: player.name, team: team.name, goals: player.goals || 0 });
        }
      });
    });

    scorers.sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));
    return scorers;
  }

  function resetAllGoals() {
    data.teams.forEach((team) => {
      team.players.forEach((player) => {
        player.goals = 0;
      });
    });
  }

  function getNextSaturday(baseDate = new Date()) {
    const date = new Date(baseDate);
    const day = date.getDay();
    const daysUntilSaturday = (6 - day + 7) % 7;
    date.setDate(date.getDate() + daysUntilSaturday);
    date.setHours(14, 0, 0, 0);
    return date;
  }

  function buildWeekendSlots(count) {
    const slots = [];
    const hours = [14, 16, 18, 20];
    const start = getNextSaturday();
    let weekOffset = 0;

    while (slots.length < count) {
      for (let dayOffset = 0; dayOffset < 2; dayOffset += 1) {
        for (let i = 0; i < hours.length; i += 1) {
          if (slots.length >= count) break;
          const d = new Date(start);
          d.setDate(start.getDate() + weekOffset * 7 + dayOffset);
          d.setHours(hours[i], 0, 0, 0);
          slots.push(d.toISOString());
        }
      }
      weekOffset += 1;
    }

    return slots;
  }

  function assignOfficialsForMatch(matchIndex) {
    if (!Array.isArray(data.officials)) return [];
    const officials = data.officials;
    if (officials.length < 3) return [];
    const ids = [];
    for (let i = 0; i < 3; i += 1) {
      const idx = (matchIndex * 3 + i) % officials.length;
      ids.push(officials[idx].id);
    }
    return ids;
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

  function formatOfficials(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return "-";
    const names = ids
      .map((id) => data.officials.find((o) => o.id === id)?.name)
      .filter(Boolean);
    return names.length ? names.join(", ") : "-";
  }

  function formatTeamCell(team) {
    if (!team) return "Unknown";
    const logo = team.logoDataUrl
      ? `<img class="team-logo" src="${team.logoDataUrl}" alt="${team.name} logo">`
      : "<span class=\"team-logo team-logo--empty\"></span>";
    return `<span class="team-cell">${logo}<span>${team.name}</span></span>`;
  }

  function buildRoundRobinRounds(teams) {
    const list = teams.slice();
    if (list.length % 2 === 1) list.push(null);
    const total = list.length;
    const rounds = total - 1;
    const results = [];
    let working = list;

    for (let r = 0; r < rounds; r += 1) {
      const pairs = [];
      for (let i = 0; i < total / 2; i += 1) {
        const home = working[i];
        const away = working[total - 1 - i];
        if (home && away) {
          pairs.push([home, away]);
        }
      }
      results.push(pairs);
      const fixed = working[0];
      const rest = working.slice(1);
      rest.unshift(rest.pop());
      working = [fixed, ...rest];
    }
    return results;
  }

  function renderMatchesTable() {
    const tbody = document.querySelector("#matchesTable tbody");
    if (!tbody) return;

    tbody.innerHTML = "";

    const totalMatches = data.teams.length * (data.teams.length - 1);
    const firstLegCount = Math.floor(totalMatches / 2);

    data.fixtures.forEach((match, idx) => {
      if (idx === 0) {
        const headerRow = document.createElement("tr");
        headerRow.className = "round-row";
        headerRow.innerHTML = "<td colspan=\"8\">Round 1</td>";
        tbody.appendChild(headerRow);
      }
      if (idx === firstLegCount) {
        const headerRow = document.createElement("tr");
        headerRow.className = "round-row";
        headerRow.innerHTML = "<td colspan=\"8\">Round 2</td>";
        tbody.appendChild(headerRow);
      }
      const team1 = findTeam(match.team1Id);
      const team2 = findTeam(match.team2Id);
      const score = typeof match.score1 === "number" && typeof match.score2 === "number"
        ? `${match.score1} - ${match.score2}`
        : "vs";
      const dateTime = formatMatchDateTime(match.dateTime);
      const location = match.location || "-";
      const officials = formatOfficials(match.officialIds);

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${match.id}</td>
        <td>${formatTeamCell(team1)}</td>
        <td>${formatTeamCell(team2)}</td>
        <td>${dateTime}</td>
        <td>${location}</td>
        <td>${officials}</td>
        <td>${score}</td>
        <td>${match.status}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderStandingsTable() {
    const standings = calculateStandings();
    const tbody = document.querySelector("#standingsTable tbody");
    if (!tbody) return;

    tbody.innerHTML = "";

    standings.forEach((row, idx) => {
      const team = data.teams.find((t) => t.id === row.teamId);
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td>${formatTeamCell(team)}</td>
        <td>${row.played}</td>
        <td>${row.wins}</td>
        <td>${row.draws}</td>
        <td>${row.losses}</td>
        <td>${row.gf}</td>
        <td>${row.ga}</td>
        <td>${row.gd}</td>
        <td>${row.points}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderTopScorersTable() {
    const scorers = calculateTopScorers();
    const tbody = document.querySelector("#topScorersTable tbody");
    if (!tbody) return;

    tbody.innerHTML = "";

    scorers.forEach((player, idx) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td>${player.name}</td>
        <td>${player.team}</td>
        <td>${player.goals}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderDashboard() {
    const totalTeams = data.teams.length;
    const totalPlayers = data.teams.reduce((sum, team) => sum + team.players.length, 0);
    const upcoming = data.fixtures.filter((m) => m.status === "Scheduled").length;

    const teamsEl = document.getElementById("total-teams");
    const playersEl = document.getElementById("total-players");
    const upcomingEl = document.getElementById("upcoming-matches");

    if (teamsEl) teamsEl.textContent = String(totalTeams);
    if (playersEl) playersEl.textContent = String(totalPlayers);
    if (upcomingEl) upcomingEl.textContent = String(upcoming);
  }

  function renderDatabaseTables() {
    if (!dbTeamsTable || !dbPlayersTable || !dbFixturesTable) return;

    const teamsBody = dbTeamsTable.querySelector("tbody");
    const playersBody = dbPlayersTable.querySelector("tbody");
    const fixturesBody = dbFixturesTable.querySelector("tbody");
    if (!teamsBody || !playersBody || !fixturesBody) return;

    teamsBody.innerHTML = "";
    playersBody.innerHTML = "";
    fixturesBody.innerHTML = "";

    dbData.teams.forEach((team) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${team.id}</td>
        <td>${team.name}</td>
        <td>${team.coach || "-"}</td>
        <td>${team.home_ground}</td>
        <td>${team.founded_year || "-"}</td>
        <td>${team.created_by}</td>
        <td>${team.player_count}</td>
      `;
      teamsBody.appendChild(tr);
    });

    dbData.players.forEach((player) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${player.player_name}</td>
        <td>${player.team_name}</td>
        <td>${player.age ?? "-"}</td>
        <td>${player.position}</td>
        <td>${player.jersey_number || "-"}</td>
        <td>${player.goals ?? 0}</td>
      `;
      playersBody.appendChild(tr);
    });

    dbData.matches.forEach((match) => {
      const score =
        typeof match.home_score === "number" && typeof match.away_score === "number"
          ? `${match.home_score} - ${match.away_score}`
          : "vs";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${match.id}</td>
        <td>${match.home_team_name}</td>
        <td>${match.away_team_name}</td>
        <td>${match.match_datetime || match.fixture_date || "-"}</td>
        <td>${match.location || "-"}</td>
        <td>${score}</td>
        <td>${match.status || (match.played ? "Played" : "Scheduled")}</td>
        <td>${match.round ?? "-"}</td>
      `;
      fixturesBody.appendChild(tr);
    });
  }

  function renderAll() {
    renderSeason();
    renderTeamSelect();
    renderPlayerFilter();
    renderMatchSelect();
    renderTeamsTable();
    renderPlayersTable();
    renderOfficialsTable();
    renderMatchesTable();
    renderStandingsTable();
    renderTopScorersTable();
    renderDashboard();
    renderDatabaseTables();
  }

  navButtons.forEach((button) => {
    button.addEventListener("click", () => {
      showSection(button.dataset.section);
    });
  });

  if (refreshDbBtn) {
    refreshDbBtn.addEventListener("click", async () => {
      refreshDbBtn.disabled = true;
      refreshDbBtn.textContent = "Refreshing...";
      dbData = await loadDbData();
      renderAll();
      refreshDbBtn.disabled = false;
      refreshDbBtn.textContent = "Refresh";
    });
  }

  if (playersTable) {
    playersTable.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.classList.contains("edit-player-btn")) {
        const teamId = Number(target.dataset.teamId || "");
        const playerIndex = Number(target.dataset.playerIndex || "");
        const team = findTeam(teamId);
        if (!team || !team.players[playerIndex]) return;

        const player = team.players[playerIndex];
        const nameInput = document.getElementById("playerName");
        const ageInput = document.getElementById("playerAge");
        const positionInput = document.getElementById("playerPosition");
        const jerseyInput = document.getElementById("playerJerseyNumber");

        if (nameInput) nameInput.value = player.name;
        if (ageInput) ageInput.value = String(player.age || "");
        if (positionInput) positionInput.value = player.position || "";
        if (jerseyInput) jerseyInput.value = player.jerseyNumber || "";
        if (teamListFile) teamListFile.value = "";

        setEditMode(player, teamId, playerIndex);
        showSection("players");
        return;
      }

      if (target.classList.contains("delete-player-btn")) {
        const teamId = Number(target.dataset.teamId || "");
        const playerIndex = Number(target.dataset.playerIndex || "");
        const team = findTeam(teamId);
        if (!team || !team.players[playerIndex]) return;
        const confirmed = window.confirm("Remove this player?");
        if (!confirmed) return;
        team.players.splice(playerIndex, 1);
        saveData(data);
        renderAll();
      }
    });
  }

  if (playerTeamFilter) {
    playerTeamFilter.addEventListener("change", () => {
      renderPlayersTable();
    });
  }

  if (cancelPlayerEditBtn) {
    cancelPlayerEditBtn.addEventListener("click", () => {
      clearEditMode();
    });
  }

  if (seasonForm) {
    seasonForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const seasonName = seasonNameInput?.value.trim() || "";
      if (!seasonName) {
        alert("Enter a season name.");
        return;
      }
      data.season = seasonName;
      saveData(data);
      renderSeason();
    });
  }

  if (officialForm) {
    officialForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const name = document.getElementById("officialName")?.value.trim() || "";
      const role = document.getElementById("officialRole")?.value.trim() || "";
      const phone = document.getElementById("officialPhone")?.value.trim() || "";

      if (!name || !role || !phone) {
        alert("Please complete all official fields.");
        return;
      }

      data.officials.push({
        id: data.nextOfficialId,
        name,
        role,
        phone
      });
      data.nextOfficialId += 1;
      saveData(data);
      officialForm.reset();
      renderOfficialsTable();
    });
  }

  if (teamForm) {
    teamForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      try {
        const logoFile = teamLogoFile?.files && teamLogoFile.files[0];

        const name = document.getElementById("newTeamName")?.value.trim() || "";
        const coach = document.getElementById("newTeamCoach")?.value.trim() || "";
        const homeGround = document.getElementById("newTeamHomeGround")?.value.trim() || "";
        const foundedYear = document.getElementById("newTeamFoundedYear")?.value.trim() || "";

        if (!name || !coach || !homeGround || !foundedYear) {
          alert("Please complete all team fields.");
          return;
        }

        if (logoFile && (!logoFile.type || !logoFile.type.startsWith("image/"))) {
          alert("Please upload a valid image file for the logo.");
          return;
        }
        if (logoFile && logoFile.size > MAX_LOGO_BYTES) {
          alert("Logo file is too large. Please use an image under 500 KB.");
          return;
        }

        let logoDataUrl = null;
        if (logoFile) {
          logoDataUrl = await fileToDataUrl(logoFile);
        }

        const team = {
          id: data.nextTeamId,
          name,
          coach,
          homeGround,
          foundedYear,
          logoDataUrl,
          rosterPdfDataUrl: null,
          rosterPdfName: null,
          players: []
        };

        data.teams.push(team);
        data.nextTeamId += 1;
        saveData(data);

        teamForm.reset();
        if (teamLogoFile) teamLogoFile.value = "";
        renderAll();
      } catch (error) {
        alert(error instanceof Error ? error.message : "Unable to add team.");
      }
    });
  }

  if (playerForm) {
    playerForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const teamId = Number(document.getElementById("playerTeam")?.value || "");
      const team = findTeam(teamId);

      if (!team) {
        alert("Select a valid team.");
        return;
      }

      if (!editingPlayer && team.players.length >= 20) {
        alert("This team already has 20 players. Remove one before adding a new player.");
        return;
      }

      const name = document.getElementById("playerName")?.value.trim() || "";
      const age = Number(document.getElementById("playerAge")?.value || "");
      const position = document.getElementById("playerPosition")?.value.trim() || "";
      const jerseyNumber = document.getElementById("playerJerseyNumber")?.value.trim() || "";
      const listFile = teamListFile?.files && teamListFile.files[0];

      if (!name || !position || !jerseyNumber || !Number.isFinite(age) || age <= 0) {
        alert("Enter valid player details.");
        return;
      }

      if (listFile && !isPdfFile(listFile)) {
        alert("Please upload a valid PDF for the team list.");
        return;
      }
      if (listFile && listFile.size > MAX_PDF_BYTES) {
        alert("Team list PDF is too large. Please use a file under 2 MB.");
        return;
      }

      let rosterPdfDataUrl = null;
      let rosterPdfName = null;

      try {
        if (listFile) {
          rosterPdfDataUrl = await fileToDataUrl(listFile);
          rosterPdfName = listFile.name;
        }
      } catch (error) {
        alert(error instanceof Error ? error.message : "Unable to read uploaded files.");
        return;
      }

      if (editingPlayer) {
        const editTeam = findTeam(editingPlayer.teamId);
        const player = editTeam?.players[editingPlayer.playerIndex];
        if (!editTeam || !player) {
          alert("Player no longer exists.");
          clearEditMode();
          return;
        }

        player.name = name;
        player.age = age;
        player.position = position;
        player.jerseyNumber = jerseyNumber;

        if (rosterPdfDataUrl) {
          editTeam.rosterPdfDataUrl = rosterPdfDataUrl;
          editTeam.rosterPdfName = rosterPdfName;
        }

        saveData(data);
        clearEditMode();
        renderAll();
        return;
      }

      team.players.push({
        name,
        age,
        position,
        jerseyNumber,
        goals: 0
      });

      if (rosterPdfDataUrl) {
        team.rosterPdfDataUrl = rosterPdfDataUrl;
        team.rosterPdfName = rosterPdfName;
      }

      saveData(data);
      if (playerForm) playerForm.reset();
      renderAll();
    });
  }

  if (fixtureBtn) {
    fixtureBtn.addEventListener("click", () => {
      if (data.teams.length < 2) {
        alert("Add at least two teams before generating fixtures.");
        return;
      }

      if (!Array.isArray(data.officials) || data.officials.length < 3) {
        alert("Register at least three officials before generating fixtures.");
        return;
      }

      if (data.fixtures.length > 0) {
        const proceed = window.confirm("Fixtures already exist. Regenerate all fixtures?");
        if (!proceed) return;
        data.fixtures = [];
        data.nextFixtureId = 1;
      }

      resetAllGoals();

      const totalMatches = data.teams.length * (data.teams.length - 1);
      const slots = buildWeekendSlots(totalMatches);
      let matchIndex = 0;
      const rounds = buildRoundRobinRounds(data.teams);

      rounds.forEach((pairings, roundIdx) => {
        const roundNumber = roundIdx + 1;
        pairings.forEach(([home, away]) => {
          data.fixtures.push({
            id: data.nextFixtureId,
            team1Id: home.id,
            team2Id: away.id,
            score1: null,
            score2: null,
            status: "Scheduled",
            dateTime: slots[matchIndex] || null,
            location: home.homeGround || "TBD",
            round: roundNumber,
            officialIds: assignOfficialsForMatch(matchIndex)
          });
          data.nextFixtureId += 1;
          matchIndex += 1;
        });
      });

      rounds.forEach((pairings, roundIdx) => {
        const roundNumber = roundIdx + 1 + rounds.length;
        pairings.forEach(([home, away]) => {
          data.fixtures.push({
            id: data.nextFixtureId,
            team1Id: away.id,
            team2Id: home.id,
            score1: null,
            score2: null,
            status: "Scheduled",
            dateTime: slots[matchIndex] || null,
            location: away.homeGround || "TBD",
            round: roundNumber,
            officialIds: assignOfficialsForMatch(matchIndex)
          });
          data.nextFixtureId += 1;
          matchIndex += 1;
        });
      });

      saveData(data);
      renderAll();
      showSection("fixtures");
    });
  }

  if (matchForm) {
    if (matchIdInput) {
      matchIdInput.addEventListener("input", syncScorerDropdowns);
      matchIdInput.addEventListener("change", syncScorerDropdowns);
    }
    if (addTeam1ScorerBtn) {
      addTeam1ScorerBtn.addEventListener("click", () => {
        addScorer(team1ScorersSelect, team1ScorerList, team1Scorers);
      });
    }
    if (addTeam2ScorerBtn) {
      addTeam2ScorerBtn.addEventListener("click", () => {
        addScorer(team2ScorersSelect, team2ScorerList, team2Scorers);
      });
    }
    matchForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const matchId = Number(document.getElementById("matchId")?.value || "");
      const score1 = Number(document.getElementById("scoreTeam1")?.value || "");
      const score2 = Number(document.getElementById("scoreTeam2")?.value || "");
      const scorers1 = team1Scorers.length
        ? team1Scorers.slice()
        : team1ScorersSelect?.value
          ? [team1ScorersSelect.value]
          : [];
      const scorers2 = team2Scorers.length
        ? team2Scorers.slice()
        : team2ScorersSelect?.value
          ? [team2ScorersSelect.value]
          : [];

      const match = data.fixtures.find((item) => item.id === matchId);
      if (!match) {
        alert("Match not found.");
        return;
      }

      const team1 = findTeam(match.team1Id);
      const team2 = findTeam(match.team2Id);
      if (!team1 || !team2) {
        alert("Match teams are invalid.");
        return;
      }

      if (!Number.isInteger(score1) || !Number.isInteger(score2) || score1 < 0 || score2 < 0) {
        alert("Scores must be non-negative integers.");
        return;
      }

      if (scorers1.length === 0 && scorers2.length === 0) {
        alert("Enter at least one registered player name as a scorer.");
        return;
      }

      const invalid = [];

      scorers1.forEach((name) => {
        const player = findPlayerByName(team1, name);
        if (!player) {
          invalid.push(`${name} (Team 1)`);
          return;
        }
        player.goals += 1;
      });

      scorers2.forEach((name) => {
        const player = findPlayerByName(team2, name);
        if (!player) {
          invalid.push(`${name} (Team 2)`);
          return;
        }
        player.goals += 1;
      });

      if (invalid.length > 0) {
        alert(`These scorers are not registered players: ${invalid.join(", ")}`);
        return;
      }

      match.score1 = score1;
      match.score2 = score2;
      match.status = "Played";

      saveData(data);
      matchForm.reset();
      syncScorerDropdowns();
      renderAll();
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      localStorage.removeItem("isAdminLoggedIn");
      window.location.href = "page1.html";
    });
  }

  async function init() {
    data = await loadData();
    dbData = await loadDbData();
    renderAll();
    showSection(getCurrentSection());
    window.__floorballData = data;
    syncScorerDropdowns();
  }

  init();
})();




