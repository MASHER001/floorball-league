<?php
require __DIR__ . "/db.php";

$raw = file_get_contents("php://input");
if (!$raw) {
  http_response_code(400);
  echo json_encode(["ok" => false, "message" => "Empty payload"]);
  exit;
}

$data = json_decode($raw, true);
if (!is_array($data)) {
  http_response_code(400);
  echo json_encode(["ok" => false, "message" => "Invalid JSON"]);
  exit;
}

$season = isset($data["season"]) ? (string)$data["season"] : "";
$teams = isset($data["teams"]) && is_array($data["teams"]) ? $data["teams"] : [];
$officials = isset($data["officials"]) && is_array($data["officials"]) ? $data["officials"] : [];
$fixtures = isset($data["fixtures"]) && is_array($data["fixtures"]) ? $data["fixtures"] : [];

$conn->begin_transaction();

try {
  $stmt = $conn->prepare("INSERT INTO settings (setting_key, setting_value) VALUES ('season', ?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)");
  $stmt->bind_param("s", $season);
  $stmt->execute();
  $stmt->close();

  $conn->query("DELETE FROM player_match_stats");
  $conn->query("DELETE FROM matches");
  $conn->query("DELETE FROM players");
  $conn->query("DELETE FROM teams");
  $conn->query("DELETE FROM officials");

  $officialStmt = $conn->prepare("INSERT INTO officials (id, name, role, phone) VALUES (?, ?, ?, ?)");
  foreach ($officials as $o) {
    $id = isset($o["id"]) ? (int)$o["id"] : 0;
    $name = isset($o["name"]) ? (string)$o["name"] : "";
    $role = isset($o["role"]) ? (string)$o["role"] : "";
    $phone = isset($o["phone"]) ? (string)$o["phone"] : "";
    if ($name === "" || $role === "" || $phone === "") continue;
    $officialStmt->bind_param("isss", $id, $name, $role, $phone);
    $officialStmt->execute();
  }
  $officialStmt->close();

  $teamStmt = $conn->prepare("
    INSERT INTO teams
      (id, name, home_ground, created_by, coach, founded_year, logo_data, roster_pdf_data, roster_pdf_name)
    VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?)
  ");

  foreach ($teams as $t) {
    $id = isset($t["id"]) ? (int)$t["id"] : 0;
    $name = isset($t["name"]) ? (string)$t["name"] : "";
    $homeGround = isset($t["homeGround"]) ? (string)$t["homeGround"] : "";
    $coach = isset($t["coach"]) ? (string)$t["coach"] : "";
    $foundedYear = isset($t["foundedYear"]) ? (string)$t["foundedYear"] : "";
    $logo = isset($t["logoDataUrl"]) ? $t["logoDataUrl"] : null;
    $rosterPdf = isset($t["rosterPdfDataUrl"]) ? $t["rosterPdfDataUrl"] : null;
    $rosterPdfName = isset($t["rosterPdfName"]) ? $t["rosterPdfName"] : null;
    $createdBy = 1;

    if ($name === "") continue;
    $teamStmt->bind_param(
      "ississsss",
      $id,
      $name,
      $homeGround,
      $createdBy,
      $coach,
      $foundedYear,
      $logo,
      $rosterPdf,
      $rosterPdfName
    );
    $teamStmt->execute();
  }
  $teamStmt->close();

  $playerStmt = $conn->prepare("
    INSERT INTO players
      (id, full_name, age, position, jersey_number, goals, team_id, first_name, last_name)
    VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?)
  ");

  foreach ($teams as $t) {
    $teamId = isset($t["id"]) ? (int)$t["id"] : 0;
    $players = isset($t["players"]) && is_array($t["players"]) ? $t["players"] : [];
    foreach ($players as $p) {
      $id = 0;
      $fullName = isset($p["name"]) ? (string)$p["name"] : "";
      $age = isset($p["age"]) && $p["age"] !== "" ? (int)$p["age"] : null;
      $position = isset($p["position"]) ? (string)$p["position"] : "";
      $jersey = isset($p["jerseyNumber"]) ? (string)$p["jerseyNumber"] : "";
      $goals = isset($p["goals"]) ? (int)$p["goals"] : 0;

      if ($fullName === "" || $position === "" || $jersey === "" || $teamId === 0) continue;

      $parts = preg_split("/\s+/", trim($fullName), 2);
      $first = $parts[0];
      $last = isset($parts[1]) ? $parts[1] : "-";

      $playerStmt->bind_param(
        "isissiiis",
        $id,
        $fullName,
        $age,
        $position,
        $jersey,
        $goals,
        $teamId,
        $first,
        $last
      );
      $playerStmt->execute();
    }
  }
  $playerStmt->close();

  $matchStmt = $conn->prepare("
    INSERT INTO matches
      (id, home_team_id, away_team_id, home_score, away_score, played, round, fixture_date, match_datetime, location, status, official_ids)
    VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ");

  foreach ($fixtures as $m) {
    $id = isset($m["id"]) ? (int)$m["id"] : 0;
    $homeId = isset($m["team1Id"]) ? (int)$m["team1Id"] : 0;
    $awayId = isset($m["team2Id"]) ? (int)$m["team2Id"] : 0;
    $score1 = isset($m["score1"]) ? (int)$m["score1"] : null;
    $score2 = isset($m["score2"]) ? (int)$m["score2"] : null;
    $status = isset($m["status"]) ? (string)$m["status"] : "Scheduled";
    $played = $status === "Played" ? 1 : 0;
    $round = isset($m["round"]) ? (int)$m["round"] : null;
    $location = isset($m["location"]) ? (string)$m["location"] : null;
    $officialIds = isset($m["officialIds"]) ? json_encode($m["officialIds"]) : null;

    $fixtureDate = null;
    $matchDateTime = null;
    if (!empty($m["dateTime"])) {
      $dt = new DateTime($m["dateTime"]);
      $fixtureDate = $dt->format("Y-m-d");
      $matchDateTime = $dt->format("Y-m-d H:i:s");
    }

    if ($homeId === 0 || $awayId === 0) continue;

    $matchStmt->bind_param(
      "iiiiiiisssss",
      $id,
      $homeId,
      $awayId,
      $score1,
      $score2,
      $played,
      $round,
      $fixtureDate,
      $matchDateTime,
      $location,
      $status,
      $officialIds
    );
    $matchStmt->execute();
  }
  $matchStmt->close();

  $conn->commit();
  echo json_encode(["ok" => true]);
} catch (Throwable $e) {
  $conn->rollback();
  http_response_code(500);
  echo json_encode(["ok" => false, "message" => "DB sync failed", "error" => $e->getMessage()]);
}
