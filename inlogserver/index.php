<?php
// Inlogserver voor Kraamhulp. Draait op https://login.kraamhulp.online/ (gewone webhosting, PHP 7.4 of nieuwer).
//
// Google geeft een webpagina zonder server alleen een toegangssleutel van een uur. Met het geheim van de app
// (config.php, alleen op de server) geeft Google ook een vernieuwingssleutel. Die wordt hier versleuteld en op het
// apparaat zelf bewaard; zonder deze server is hij niet te gebruiken. De server bewaart dus niets: geen database,
// geen gebruikers, geen logboek.
//
//   GET  /?start=<kenmerk>  naar het inlogscherm van Google (&app=<adres van de app>, als de app op meer adressen staat)
//   GET  /?state=…&code=…   terug van Google en door naar de app
//   POST /?token            versleutelde sessie inwisselen voor een nieuwe toegangssleutel
//   GET  /?status           is de server klaar voor gebruik?
declare(strict_types=1);
ini_set('display_errors', '0');

const SCOPE = 'https://www.googleapis.com/auth/drive.file';

$cfg = is_file(__DIR__ . '/config.php') ? (array) require __DIR__ . '/config.php' : [];
$cfg += ['client_id' => '', 'client_secret' => '', 'app_url' => '', 'server_url' => ''];
$cfg = array_map('trim', $cfg);
// Alleen voor de tests (php -S): een nep-Google in plaats van de echte
$google = PHP_SAPI === 'cli-server' && getenv('KH_TEST_GOOGLE') ? getenv('KH_TEST_GOOGLE') : null;
$tokenUrl = $google ? "$google/token" : 'https://oauth2.googleapis.com/token';

$klaar = strpos($cfg['client_secret'], 'PLAK') === false && $cfg['client_secret'] !== '' && $cfg['client_id'] !== ''
    && $cfg['app_url'] !== '' && $cfg['server_url'] !== '' && function_exists('curl_init')
    && function_exists('openssl_encrypt') && PHP_VERSION_ID >= 70400;
// De adressen waar de app staat: oorsprong => adres. app_url_2 is voor een verhuizing: beide adressen werken dan naast elkaar.
// Kraamhulp zelf verhuist van kraamhulp.online naar kraamapp.nl; daarvoor hoeft config.php niet te worden aangepast.
if ($cfg['app_url'] === 'https://kraamhulp.online/') $cfg += ['app_url_2' => 'https://kraamapp.nl/'];
$apps = [];
foreach ([$cfg['app_url'], $cfg['app_url_2'] ?? ''] as $u) if ($u !== '') $apps[preg_replace('~^(https?://[^/]+).*$~', '$1', $u)] = $u;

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
// $app: de oorsprong waar de inlog begon; onbekend = het eerste adres
function naarApp(string $uitkomst, string $extra = '', $app = null): void {
    global $cfg, $apps;
    naar((is_string($app) && isset($apps[$app]) ? $apps[$app] : $cfg['app_url']) . '?login=' . $uitkomst . $extra);
}
// AES-256-GCM met een sleutel die is afgeleid van het geheim. $doel voorkomt dat een sessie als state te gebruiken is of andersom.
function sleutel(string $doel): string {
    global $cfg;
    return hash_hkdf('sha256', $cfg['client_secret'], 32, 'kraamhulp-' . $doel);
}
function versleutel(string $doel, array $data): string {
    $iv = random_bytes(12);
    $c = openssl_encrypt(json_encode($data), 'aes-256-gcm', sleutel($doel), OPENSSL_RAW_DATA, $iv, $tag);
    return rtrim(strtr(base64_encode($iv . $tag . $c), '+/', '-_'), '=');
}
function ontsleutel(string $doel, $waarde): ?array {
    if (!is_string($waarde) || strlen($waarde) > 4096) return null;
    $b = base64_decode(strtr($waarde, '-_', '+/'), true);
    if ($b === false || strlen($b) < 29) return null;
    $t = openssl_decrypt(substr($b, 28), 'aes-256-gcm', sleutel($doel), OPENSSL_RAW_DATA, substr($b, 0, 12), substr($b, 12, 16));
    $d = $t === false ? null : json_decode($t, true);
    return is_array($d) ? $d : null;
}
// PKCE: Google krijgt bij het begin alleen de afdruk van deze code en bij het inwisselen de code zelf. Een onderschepte
// inlogcode is dan alleen te gebruiken bij de inlog waar hij bij hoort. De code reist versleuteld mee in state.
function afdruk(string $code): string {
    return rtrim(strtr(base64_encode(hash('sha256', $code, true)), '+/', '-_'), '=');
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
$vanApp = isset($apps[$origin]);
if ($vanApp) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Allow-Methods: GET, POST');
    header('Access-Control-Max-Age: 86400');
}
if ($methode === 'OPTIONS') { http_response_code($vanApp ? 204 : 403); exit; }

if (isset($_GET['status'])) json($klaar ? 200 : 503, ['klaar' => $klaar]);

if ($methode === 'POST' && isset($_GET['token'])) {
    if (!$vanApp) json(403, ['fout' => 'geen toegang']);
    if (!$klaar) json(503, ['fout' => 'niet ingesteld']);
    $body = json_decode((string) file_get_contents('php://input', false, null, 0, 8192), true);
    $sessie = ontsleutel('sessie', is_array($body) ? ($body['sessie'] ?? null) : null);
    if (!isset($sessie['v'])) json(401, ['fout' => 'niet ingelogd']);
    [$status, $r] = vraagGoogle(['grant_type' => 'refresh_token', 'refresh_token' => $sessie['v']]);
    if ($status === 200 && !empty($r['access_token'])) {
        $uit = ['access_token' => $r['access_token'], 'expires_in' => (int) ($r['expires_in'] ?? 3600)];
        if (!empty($r['refresh_token'])) $uit['sessie'] = versleutel('sessie', ['v' => $r['refresh_token']]);
        json(200, $uit);
    }
    if (($r['error'] ?? '') === 'invalid_grant') json(401, ['fout' => 'niet ingelogd']);   // ingetrokken of verlopen
    error_log('Kraamhulp: vernieuwen mislukt, status ' . $status . ', ' . ($r['error'] ?? 'geen antwoord'));
    json(502, ['fout' => 'Google niet bereikbaar']);
}

if ($methode === 'GET' && $klaar && isset($_GET['start'])) {
    $app = $_GET['app'] ?? null;
    if (!is_string($app) || !isset($apps[$app])) $app = null;
    if (!is_string($_GET['start']) || !preg_match('/^[\w-]{16,64}$/D', $_GET['start'])) naarApp('mislukt', '', $app);
    $pkce = bin2hex(random_bytes(32));
    naar('https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
        'client_id' => $cfg['client_id'], 'redirect_uri' => $cfg['server_url'], 'response_type' => 'code', 'scope' => SCOPE,
        'access_type' => 'offline', 'prompt' => 'select_account consent',   // consent: anders geen vernieuwingssleutel
        'state' => versleutel('state', ['k' => $_GET['start'], 't' => time(), 'a' => $app, 'p' => $pkce]), 'hl' => 'nl',
        'code_challenge' => afdruk($pkce), 'code_challenge_method' => 'S256',
    ], '', '&'));
}

if ($methode === 'GET' && $klaar && isset($_GET['state'])) {
    $staat = ontsleutel('state', $_GET['state']);
    if (!isset($staat['k'], $staat['t'], $staat['p']) || time() - $staat['t'] > 900) naarApp('mislukt', '', $staat['a'] ?? null);
    $app = $staat['a'] ?? null;
    if (!isset($_GET['code']) || !is_string($_GET['code'])) naarApp('geannuleerd', '', $app);
    [$status, $r] = vraagGoogle(['grant_type' => 'authorization_code', 'code' => $_GET['code'], 'redirect_uri' => $cfg['server_url'], 'code_verifier' => $staat['p']]);
    if ($status !== 200 || empty($r['refresh_token'])) {
        error_log('Kraamhulp: inloggen mislukt, status ' . $status . ', ' . ($r['error'] ?? 'geen vernieuwingssleutel'));
        naarApp('mislukt', '', $app);
    }
    if (!in_array(SCOPE, explode(' ', $r['scope'] ?? ''), true)) naarApp('toestemming', '', $app);
    // Achter het #: dat deel van het adres wordt nooit naar een server gestuurd. De app controleert het kenmerk.
    naarApp('ok', '#k=' . $staat['k'] . '&s=' . versleutel('sessie', ['v' => $r['refresh_token']]), $app);
}

http_response_code($klaar ? 200 : 503);
header('Content-Type: text/plain; charset=utf-8');
echo $klaar ? "De inlogserver van Kraamhulp is klaar voor gebruik.\n"
    : "De inlogserver van Kraamhulp is nog niet klaar.\nControleer of config.php naast index.php staat, het client secret is ingevuld en PHP 7.4 of nieuwer aanstaat.\n";
