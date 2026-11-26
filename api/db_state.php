<?php
require __DIR__ . "/db.php";

function get_setting($conn, $key) {
  $stmt = $conn->prepare("SELECT setting_value FROM settings WHERE setting_key = ?");
  if (!$stmt) return "";
  $stmt->bind_param("s", $key);
  $stmt->execute();
  $stmt->bind_result($value);
  if ($stmt->fetch()) {
    $stmt->close();
    return $value ?? "";
  }
  $stmt->close();
  return "";
}

$season = get_setting($conn, "season");

$officials = [];
$teams = [];
$players = [];
$fixtures = [];

if ($res = $conn->query("SELECT id, name, role, phone FROM officials ORDER BY id ASC")) {
  while ($row = $res->fetch_assoc()) {
    $officials[] = $row;
  }
}

$teamMap = [];
$teamsSql = "
  SELECT id, name, coach, home_ground, founded_year, created_by,
         logo_data, roster_pdf_data, roster_pdf_name
  FROM teams
  ORDER BY id ASC
";
if ($res = $conn->query($teamsSql)) {
  while ($row = $res->fetch_assoc()) {
    $team = [
      "id" => (int)$row["id"],
      "name" => $row["name"],
      "coach" => $row["coach"] ?? "",
      "homeGround" => $row["home_ground"] ?? "",
      "foundedYear" => $row["founded_year"] ?? "",
      "logoDataUrl" => $row["logo_data"],
      "rosterPdfDataUrl" => $row["roster_pdf_data"],
      "rosterPdfName" => $row["roster_pdf_name"],
      "players" => []
    ];
    $teamMap[$team["id"]] = $team;
  }
}

$playersSql = "
  SELECT id, full_name, age, position, jersey_number, goals, team_id
  FROM players
  ORDER BY id ASC
";
if ($res = $conn->query($playersSql)) {
  while ($row = $res->fetch_assoc()) {
    $player = [
      "name" => $row["full_name"] ?? "",
      "age" => $row["age"] !== null ? (int)$row["age"] : null,
      "position" => $row["position"] ?? "",
      "jerseyNumber" => $row["jersey_number"] ?? "",
      "goals" => $row["goals"] !== null ? (int)$row["goals"] : 0
    ];
    $teamId = (int)$row["team_id"];
    if (isset($teamMap[$teamId])) {
      $teamMap[$teamId]["players"][] = $player;
    }
  }
}

$matchesSql = "
  SELECT id, home_team_id, away_team_id, home_score, away_score,
         played, round, fixture_date, match_datetime, location, status, official_ids
  FROM matches
  ORDER BY id ASC
";
if ($res = $conn->query($matchesSql)) {
  while ($row = $res->fetch_assoc()) {
    $dateTime = null;
    if (!empty($row["match_datetime"])) {
      $dt = new DateTime($row["match_datetime"]);
      $dateTime = $dt->format(DateTime::ATOM);
    } elseif (!empty($row["fixture_date"])) {
      $dt = new DateTime($row["fixture_date"]);
      $dateTime = $dt->format(DateTime::ATOM);
    }

    $officialIds = [];
    if (!empty($row["official_ids"])) {
      $decoded = json_decode($row["official_ids"], true);
      if (is_array($decoded)) $officialIds = $decoded;
    }

    $fixtures[] = [
      "id" => (int)$row["id"],
      "team1Id" => (int)$row["home_team_id"],
      "team2Id" => (int)$row["away_team_id"],
      "score1" => $row["home_score"] !== null ? (int)$row["home_score"] : null,
      "score2" => $row["away_score"] !== null ? (int)$row["away_score"] : null,
      "status" => $row["status"] ?? ($row["played"] ? "Played" : "Scheduled"),
      "dateTime" => $dateTime,
      "location" => $row["location"],
      "officialIds" => $officialIds
    ];
  }
}

$teams = array_values($teamMap);

function next_id($conn, $table) {
  $res = $conn->query("SELECT MAX(id) AS max_id FROM {$table}");
  if ($res && ($row = $res->fetch_assoc()) && $row["max_id"] !== null) {
    return (int)$row["max_id"] + 1;
  }
  return 1;
}

echo json_encode([
  "season" => $season,
  "teams" => $teams,
  "fixtures" => $fixtures,
  "officials" => $officials,
  "nextTeamId" => next_id($conn, "teams"),
  "nextFixtureId" => next_id($conn, "matches"),
  "nextOfficialId" => next_id($conn, "officials")
]);
