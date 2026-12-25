<?php
// Inlogserver voor Kraamhulp. Draait op https://login.kraamhulp.online/ (gewone webhosting, PHP 7.4 of nieuwer).
//
// Google geeft een webpagina zonder server alleen een toegangssleutel van een uur. Met het geheim van de app
// (config.php, alleen op de server) geeft Google ook een vernieuwingssleutel. Die wordt hier versleuteld en als
// HttpOnly-cookie op het apparaat zelf gezet. De server bewaart dus niets: geen database, geen gebruikers, geen logboek.
//
//   GET  /?start   naar het inlogscherm van Google
//   GET  /?code=…  terug van Google: cookie zetten en door naar de app
//   POST /?token   nieuwe toegangssleutel van een uur voor de app
//   POST /?uit     uitloggen op dit apparaat
//   GET  /?status  is de server klaar voor gebruik? (de app vraagt dit bij het openen)
declare(strict_types=1);
ini_set('display_errors', '0');

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const SESSIE = '__Host-kh_sessie';
const STAAT = '__Host-kh_staat';
const SESSIE_DUUR = 180 * 86400;   // Google laat een ongebruikte vernieuwingssleutel na 6 maanden vervallen

$cfg = is_file(__DIR__ . '/config.php') ? (array) require __DIR__ . '/config.php' : [];
$cfg += ['client_id' => '', 'client_secret' => '', 'app_url' => '', 'server_url' => ''];
// Alleen voor de tests (php -S): een nep-Google in plaats van de echte
$google = PHP_SAPI === 'cli-server' && getenv('KH_TEST_GOOGLE') ? getenv('KH_TEST_GOOGLE') : null;
$authUrl = $google ? "$google/auth" : 'https://accounts.google.com/o/oauth2/v2/auth';
$tokenUrl = $google ? "$google/token" : 'https://oauth2.googleapis.com/token';

$klaar = strpos($cfg['client_secret'], 'PLAK') === false && $cfg['client_secret'] !== '' && $cfg['client_id'] !== ''
    && $cfg['app_url'] !== '' && $cfg['server_url'] !== '' && function_exists('curl_init')
    && function_exists('openssl_encrypt') && PHP_VERSION_ID >= 70400;
$appOrigin = preg_replace('~^(https?://[^/]+).*$~', '$1', $cfg['app_url']);

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('Vary: Origin');

function json(int $status, array $data): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data);
    exit;
}
function naar(string $url): void {
    header('Location: ' . $url, true, 302);
    exit;
}
function naarApp(string $uitkomst): void {
    global $cfg;
    naar($cfg['app_url'] . '?login=' . $uitkomst);
}
function zetCookie(string $naam, string $waarde, int $duur, string $sameSite): void {
    setcookie($naam, $waarde, ['expires' => $duur > 0 ? time() + $duur : 1, 'path' => '/',
        'secure' => true, 'httponly' => true, 'samesite' => $sameSite]);
}
// Versleutelen met AES-256-GCM; de sleutel is afgeleid van het geheim van de app
function sleutel(): string {
    global $cfg;
    return hash_hkdf('sha256', $cfg['client_secret'], 32, 'kraamhulp-sessie-v1');
}
function versleutel(string $tekst): string {
    $iv = random_bytes(12);
    $c = openssl_encrypt($tekst, 'aes-256-gcm', sleutel(), OPENSSL_RAW_DATA, $iv, $tag);
    return rtrim(strtr(base64_encode($iv . $tag . $c), '+/', '-_'), '=');
}
function ontsleutel(string $waarde): ?string {
    $b = base64_decode(strtr($waarde, '-_', '+/'), true);
    if ($b === false || strlen($b) < 29) return null;
    $t = openssl_decrypt(substr($b, 28), 'aes-256-gcm', sleutel(), OPENSSL_RAW_DATA, substr($b, 0, 12), substr($b, 12, 16));
    return $t === false ? null : $t;
}
// [httpstatus, antwoord]; status 0 = Google niet bereikbaar
function vraagGoogle(array $velden): array {
    global $cfg, $tokenUrl;
    $ch = curl_init($tokenUrl);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query($velden + ['client_id' => $cfg['client_id'], 'client_secret' => $cfg['client_secret']], '', '&'),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 10,
    ]);
    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $data = is_string($body) ? json_decode($body, true) : null;
    return [$status, is_array($data) ? $data : []];
}

$methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$vanApp = $appOrigin !== '' && $origin === $appOrigin;
if ($vanApp) {
    header('Access-Control-Allow-Origin: ' . $appOrigin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: X-Requested-With');
    header('Access-Control-Allow-Methods: GET, POST');
    header('Access-Control-Max-Age: 86400');
}
if ($methode === 'OPTIONS') { http_response_code($vanApp ? 204 : 403); exit; }

if (isset($_GET['status'])) json($klaar ? 200 : 503, ['klaar' => $klaar]);

if ($methode === 'POST') {
    // Alleen de app zelf mag een sleutel ophalen of uitloggen
    if (!$vanApp || ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'XmlHttpRequest') json(403, ['fout' => 'geen toegang']);
    if (isset($_GET['uit'])) { zetCookie(SESSIE, '', 0, 'Strict'); json(200, ['ok' => true]); }
    if (!isset($_GET['token'])) json(404, ['fout' => 'onbekend']);
    if (!$klaar) json(503, ['fout' => 'niet ingesteld']);
    $ververs = ontsleutel((string) ($_COOKIE[SESSIE] ?? ''));
    if ($ververs === null) json(401, ['fout' => 'niet ingelogd']);
    [$status, $r] = vraagGoogle(['grant_type' => 'refresh_token', 'refresh_token' => $ververs]);
    if ($status === 200 && !empty($r['access_token'])) {
        zetCookie(SESSIE, versleutel($r['refresh_token'] ?? $ververs), SESSIE_DUUR, 'Strict');   // termijn begint opnieuw
        json(200, ['access_token' => $r['access_token'], 'expires_in' => (int) ($r['expires_in'] ?? 3600)]);
    }
    if (($r['error'] ?? '') === 'invalid_grant') {   // toegang ingetrokken of verlopen
        zetCookie(SESSIE, '', 0, 'Strict');
        json(401, ['fout' => 'niet ingelogd']);
    }
    error_log('Kraamhulp: vernieuwen mislukt, status ' . $status . ', ' . ($r['error'] ?? 'geen antwoord'));
    json(502, ['fout' => 'Google niet bereikbaar']);
}

if ($klaar && isset($_GET['start'])) {
    $staat = bin2hex(random_bytes(16));
    zetCookie(STAAT, $staat, 900, 'Lax');
    naar($authUrl . '?' . http_build_query([
        'client_id' => $cfg['client_id'], 'redirect_uri' => $cfg['server_url'], 'response_type' => 'code', 'scope' => SCOPE,
        'access_type' => 'offline', 'prompt' => 'select_account consent',   // consent: anders geen vernieuwingssleutel
        'state' => $staat, 'hl' => 'nl',
    ], '', '&'));
}

if ($klaar && isset($_GET['state'])) {
    $staat = (string) ($_COOKIE[STAAT] ?? '');
    zetCookie(STAAT, '', 0, 'Lax');
    if ($staat === '' || !is_string($_GET['state']) || !hash_equals($staat, $_GET['state'])) naarApp('mislukt');
    if (!isset($_GET['code']) || !is_string($_GET['code'])) naarApp('geannuleerd');
    [$status, $r] = vraagGoogle(['grant_type' => 'authorization_code', 'code' => $_GET['code'], 'redirect_uri' => $cfg['server_url']]);
    if ($status !== 200 || empty($r['refresh_token'])) {
        error_log('Kraamhulp: inloggen mislukt, status ' . $status . ', ' . ($r['error'] ?? 'geen vernieuwingssleutel'));
        naarApp('mislukt');
    }
    if (!in_array(SCOPE, explode(' ', $r['scope'] ?? ''), true)) naarApp('toestemming');
    zetCookie(SESSIE, versleutel($r['refresh_token']), SESSIE_DUUR, 'Strict');
    naarApp('ok');
}

http_response_code($klaar ? 200 : 503);
header('Content-Type: text/plain; charset=utf-8');
echo $klaar ? "De inlogserver van Kraamhulp is klaar voor gebruik.\n"
    : "De inlogserver van Kraamhulp is nog niet klaar.\nControleer of config.php naast index.php staat, het client secret is ingevuld en PHP 7.4 of nieuwer aanstaat.\n";
