<?php
require __DIR__ . "/db.php";

$teams = [];
$players = [];
$matches = [];

$teamsSql = "
  SELECT
    t.id,
    t.name,
    t.coach,
    t.home_ground,
    t.founded_year,
    t.created_by,
    (SELECT COUNT(*) FROM players p WHERE p.team_id = t.id) AS player_count
  FROM teams t
  ORDER BY t.id ASC
";

$playersSql = "
  SELECT
    p.id,
    p.full_name AS player_name,
    p.age,
    p.position,
    p.jersey_number,
    p.goals,
    t.name AS team_name
  FROM players p
  JOIN teams t ON t.id = p.team_id
  ORDER BY p.id ASC
";

$matchesSql = "
  SELECT
    m.id,
    ht.name AS home_team_name,
    at.name AS away_team_name,
    m.home_score,
    m.away_score,
    m.played,
    m.status,
    m.match_datetime,
    m.location,
    m.round,
    m.fixture_date
  FROM matches m
  JOIN teams ht ON ht.id = m.home_team_id
  JOIN teams at ON at.id = m.away_team_id
  ORDER BY m.id ASC
";

if ($res = $conn->query($teamsSql)) {
  while ($row = $res->fetch_assoc()) {
    $teams[] = $row;
  }
}

if ($res = $conn->query($playersSql)) {
  while ($row = $res->fetch_assoc()) {
    $players[] = $row;
  }
}

if ($res = $conn->query($matchesSql)) {
  while ($row = $res->fetch_assoc()) {
    $matches[] = $row;
  }
}

echo json_encode([
  "teams" => $teams,
  "players" => $players,
  "matches" => $matches
]);
