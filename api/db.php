<?php
header("Content-Type: application/json");

$configPath = __DIR__ . "/config.php";
if (file_exists($configPath)) {
  require $configPath;
}

$db_host = defined("DB_HOST") ? DB_HOST : "localhost";
$db_user = defined("DB_USER") ? DB_USER : "root";
$db_pass = defined("DB_PASS") ? DB_PASS : "";
$db_name = defined("DB_NAME") ? DB_NAME : "floorball_league";

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$conn = new mysqli($db_host, $db_user, $db_pass, $db_name);
if ($conn->connect_error) {
  http_response_code(500);
  echo json_encode(["ok" => false, "message" => "DB connection failed"]);
  exit;
}

$conn->set_charset("utf8mb4");
