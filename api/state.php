<?php
// Simple file-based storage for app state (JSON).
// Place this project under a PHP server (e.g., XAMPP htdocs) to execute.

header("Content-Type: application/json");
header("Cache-Control: no-store");

$dataFile = __DIR__ . DIRECTORY_SEPARATOR . "data.json";

function default_state() {
  return [
    "season" => "",
    "teams" => [],
    "fixtures" => [],
    "officials" => [],
    "nextTeamId" => 1,
    "nextFixtureId" => 1,
    "nextOfficialId" => 1
  ];
}

if ($_SERVER["REQUEST_METHOD"] === "POST") {
  $raw = file_get_contents("php://input");
  if (!$raw) {
    http_response_code(400);
    echo json_encode(["ok" => false, "message" => "Empty payload"]);
    exit;
  }

  $decoded = json_decode($raw, true);
  if ($decoded === null && json_last_error() !== JSON_ERROR_NONE) {
    http_response_code(400);
    echo json_encode(["ok" => false, "message" => "Invalid JSON"]);
    exit;
  }

  $ok = file_put_contents($dataFile, json_encode($decoded, JSON_UNESCAPED_UNICODE));
  if ($ok === false) {
    http_response_code(500);
    echo json_encode(["ok" => false, "message" => "Write failed"]);
    exit;
  }

  echo json_encode(["ok" => true]);
  exit;
}

if (!file_exists($dataFile)) {
  file_put_contents($dataFile, json_encode(default_state(), JSON_UNESCAPED_UNICODE));
}

$contents = file_get_contents($dataFile);
if ($contents === false || $contents === "") {
  echo json_encode(default_state());
  exit;
}

echo $contents;
