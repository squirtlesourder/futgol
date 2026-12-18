# =====================================================================
# FUTGOOL PLAYER APP - Pruebas de humo de la API (PowerShell 5.1+)
# Requiere: backend PHP en http://127.0.0.1:8000 y base de datos cargada.
# Uso: powershell -ExecutionPolicy Bypass -File tests/api-smoke.ps1
# Las pruebas crean datos con sufijo aleatorio y no borran información.
# =====================================================================
param(
    [string]$BaseUrl = 'http://127.0.0.1:8000'
)

$ErrorActionPreference = 'Stop'
$script:Pass = 0
$script:Fail = 0
$script:Sessions = @{}
$script:RunId = (Get-Date -Format 'HHmmss') + (Get-Random -Minimum 100 -Maximum 999)
$script:Utf8 = New-Object System.Text.UTF8Encoding($false)

function Write-Pass([string]$Label) {
    $script:Pass++
    Write-Host "  [OK]   $Label" -ForegroundColor Green
}

function Write-Fail([string]$Label, [string]$Detail = '') {
    $script:Fail++
    Write-Host "  [FAIL] $Label $Detail" -ForegroundColor Red
}

function Assert-Status([string]$Label, $Response, [int]$Expected) {
    if ([int]$Response.Status -eq $Expected) {
        Write-Pass $Label
    } else {
        Write-Fail $Label "-> esperado HTTP $Expected, recibido $($Response.Status). $($Response.Raw)"
    }
}

function Assert-True([string]$Label, [bool]$Condition, [string]$Detail = '') {
    if ($Condition) { Write-Pass $Label } else { Write-Fail $Label $Detail }
}

function New-ApiSession([string]$Name) {
    $jar = Join-Path $env:TEMP ("futgool-" + $Name + "-" + $script:RunId + ".cookies")
    Remove-Item $jar -ErrorAction SilentlyContinue
    $script:Sessions[$Name] = @{ Jar = $jar; Csrf = $null }
}

function Get-ApiCsrf([string]$Name) {
    $session = $script:Sessions[$Name]
    $response = Invoke-ApiCall -Session $Name -Method 'GET' -Path '/auth/csrf'
    if ($response.Status -ne 200) { throw "No se pudo obtener CSRF para ${Name}: $($response.Raw)" }
    $script:Sessions[$Name].Csrf = $response.Data.data.csrf_token
    return $script:Sessions[$Name].Csrf
}

function Invoke-ApiCall {
    param(
        [string]$Session,
        [string]$Method,
        [string]$Path,
        $Body = $null,
        [switch]$NoCsrf
    )
    $state = $script:Sessions[$Session]
    $headers = @()
    if ($state.Csrf -and -not $NoCsrf) { $headers += @('-H', "X-CSRF-Token: $($state.Csrf)") }
    $outFile = Join-Path $env:TEMP ("futgool-out-" + [guid]::NewGuid().ToString('N') + ".json")
    $args = @('-s', '-o', $outFile, '-w', '%{http_code}', '-b', $state.Jar, '-c', $state.Jar, '-X', $Method)
    $args += $headers
    if ($Method -ne 'GET' -and $null -ne $Body) {
        $bodyFile = Join-Path $env:TEMP ("futgool-body-" + [guid]::NewGuid().ToString('N') + ".json")
        [IO.File]::WriteAllText($bodyFile, ($Body | ConvertTo-Json -Depth 12 -Compress), $script:Utf8)
        $args += @('-H', 'Content-Type: application/json', '--data-binary', "@$bodyFile")
    }
    $args += "$BaseUrl$Path"
    $status = & curl.exe @args
    $raw = ''
    if (Test-Path $outFile) { $raw = Get-Content $outFile -Raw -Encoding UTF8 }
    Remove-Item $outFile -ErrorAction SilentlyContinue
    if ($bodyFile) { Remove-Item $bodyFile -ErrorAction SilentlyContinue }
    $parsed = $null
    if ($raw -and $raw.Trim() -ne '') {
        try { $parsed = $raw | ConvertFrom-Json } catch { $parsed = $null }
    }
    return [pscustomobject]@{ Status = [int]$status; Data = $parsed; Raw = $raw }
}

function Invoke-Login([string]$Name, [string]$Email, [string]$Password) {
    New-ApiSession $Name
    Get-ApiCsrf $Name | Out-Null
    $response = Invoke-ApiCall -Session $Name -Method 'POST' -Path '/auth/login' -Body @{ email = $Email; password = $Password }
    if ($response.Status -eq 200) {
        $script:Sessions[$Name].Csrf = $response.Data.data.csrf_token
    }
    return $response
}

function New-Suffix { return $script:RunId + '-' + (Get-Random -Minimum 1000 -Maximum 9999) }

function Future-Date([int]$Days = 3, [int]$Hour = 19) {
    return (Get-Date).AddDays($Days).Date.AddHours($Hour).ToString('yyyy-MM-dd HH:mm:ss')
}

Write-Host "`n=== FUTGOOL API SMOKE TESTS (run $script:RunId) ===" -ForegroundColor Cyan
Write-Host "Backend: $BaseUrl`n"

# ---------------------------------------------------------------------
# 1. Autenticación y permisos de rol
# ---------------------------------------------------------------------
Write-Host '1) Autenticacion y permisos'
$null = Invoke-Login 'admin' 'admin@futgool.cl' 'Admin123!'
$null = Invoke-Login 'referee' 'arbitro@futgool.cl' 'Arbitro123!'
$null = Invoke-Login 'player3' 'jugador@futgool.cl' 'Jugador123!'
$null = Invoke-Login 'player4' 'oscar@futgool.cl' 'Jugador123!'
$null = Invoke-Login 'player5' 'vicente@futgool.cl' 'Jugador123!'
$null = Invoke-Login 'player6' 'matias@futgool.cl' 'Jugador123!'
$null = Invoke-Login 'player9' 'javier@futgool.cl' 'Jugador123!'
$null = Invoke-Login 'player14' 'rodrigo@futgool.cl' 'Jugador123!'

$me = Invoke-ApiCall -Session 'player3' -Method 'GET' -Path '/auth/me'
Assert-Status 'GET /auth/me jugador' $me 200
Assert-True 'La sesion identifica al jugador 3' ([int]$me.Data.data.user.id -eq 3)

Assert-Status 'Jugador no puede listar usuarios admin' (Invoke-ApiCall -Session 'player3' -Method 'GET' -Path '/admin/users') 403
Assert-Status 'Arbitro no puede listar usuarios admin' (Invoke-ApiCall -Session 'referee' -Method 'GET' -Path '/admin/users') 403
Assert-Status 'Admin si puede listar usuarios' (Invoke-ApiCall -Session 'admin' -Method 'GET' -Path '/admin/users') 200
Assert-Status 'Ruta inexistente devuelve 404' (Invoke-ApiCall -Session 'admin' -Method 'GET' -Path '/no-existe') 404
Assert-Status 'POST sin CSRF es rechazado' (Invoke-ApiCall -Session 'admin' -Method 'POST' -Path '/matches' -Body @{ title = 'x' } -NoCsrf) 419

# ---------------------------------------------------------------------
# 2. Partido: alta, inscripción, asistencia, equipos, QR, eventos, rating
# ---------------------------------------------------------------------
Write-Host '2) Ciclo completo de un partido'
$matchBody = @{
    title           = "Smoke Test Match $script:RunId"
    description     = 'Partido creado por la prueba automatizada.'
    match_date      = (Future-Date 4 19)
    location        = 'Cancha de Pruebas, Santiago'
    max_players     = 10
    team_size       = 5
    referee_id      = 2
}
$created = Invoke-ApiCall -Session 'admin' -Method 'POST' -Path '/matches' -Body $matchBody
Assert-Status 'Admin crea partido' $created 200
$matchId = [int]$created.Data.data.match.id
Assert-True 'El partido nuevo queda programado' ($created.Data.data.match.status -eq 'scheduled')

Assert-Status 'Jugador 3 se inscribe' (Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/register" -Body @{ position = 'delantero' }) 200
Assert-Status 'Jugador 4 se inscribe' (Invoke-ApiCall -Session 'player4' -Method 'POST' -Path "/matches/$matchId/register" -Body @{ position = 'mediocampista' }) 200
Assert-Status 'Jugador 5 se inscribe' (Invoke-ApiCall -Session 'player5' -Method 'POST' -Path "/matches/$matchId/register" -Body @{ position = 'defensa' }) 200
Assert-Status 'Jugador 6 se inscribe' (Invoke-ApiCall -Session 'player6' -Method 'POST' -Path "/matches/$matchId/register" -Body @{ position = 'portero' }) 200

$dup = Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/register" -Body @{}
Assert-True 'Inscripcion duplicada es idempotente' ($dup.Status -eq 200 -and $dup.Data.data.status -eq 'confirmed')

Assert-Status 'Jugador marca su asistencia' (Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/attendance" -Body @{ checked_in = $true }) 200
Assert-Status 'Repetir asistencia no falla (idempotente)' (Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/attendance" -Body @{ checked_in = $true }) 200
Assert-Status 'Jugador no puede marcar asistencia ajena' (Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/attendance" -Body @{ user_id = 4; checked_in = $true }) 403

$preview = Invoke-ApiCall -Session 'admin' -Method 'GET' -Path "/matches/$matchId/balance/preview?team_count=2"
Assert-Status 'Preview de balanceo disponible' $preview 200
Assert-True 'El balanceo entrega 2 equipos' ([int]$preview.Data.data.teams.Count -eq 2)
Assert-True 'El balanceo documenta su metodo' ($preview.Data.data.explanation.Count -ge 1)

$applied = Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/matches/$matchId/balance" -Body @{ team_count = 2; strategy = 'balanced' }
Assert-Status 'Admin aplica equipos balanceados' $applied 200
$teams = @($applied.Data.data.teams)
Assert-True 'Se persisten 2 equipos' ($teams.Count -eq 2)
Assert-True 'Todos los confirmados tienen equipo' ((@($teams | ForEach-Object { $_.members }).Count) -eq 4)
$team1 = [int]$teams[0].id

Assert-Status 'Jugador no puede generar QR' (Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/qr" -Body @{ team_id = $team1 }) 403
$qrResponse = Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/matches/$matchId/qr" -Body @{ team_id = $team1 }
Assert-Status 'Admin genera QR de equipo' $qrResponse 200
$qrToken = $qrResponse.Data.data.token
Assert-True 'El token QR se entrega una sola vez' (-not [string]::IsNullOrWhiteSpace($qrToken))
Assert-Status 'Jugador no puede validar QR' (Invoke-ApiCall -Session 'player3' -Method 'POST' -Path '/qr/validate' -Body @{ token = $qrToken }) 403
$qrOk = Invoke-ApiCall -Session 'referee' -Method 'POST' -Path '/qr/validate' -Body @{ token = $qrToken }
Assert-Status 'Arbitro valida QR' $qrOk 200
Assert-Status 'El QR no puede reutilizarse' (Invoke-ApiCall -Session 'referee' -Method 'POST' -Path '/qr/validate' -Body @{ token = $qrToken }) 409
Assert-Status 'Token invalido devuelve 404' (Invoke-ApiCall -Session 'referee' -Method 'POST' -Path '/qr/validate' -Body @{ token = 'FTG-invalido' }) 404

Assert-Status 'Admin inicia el partido' (Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/matches/$matchId/start" -Body @{}) 200
$eventBody = @{ player_id = 3; type = 'goal'; minute = 12; team_id = $team1 }
$eventResponse = Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/matches/$matchId/events" -Body $eventBody
Assert-Status 'Admin registra evento pendiente' $eventResponse 200
$pendingEvent = @($eventResponse.Data.data.events | Where-Object { $_.status -eq 'pending' })[0]
Assert-True 'El evento queda pendiente de validacion' ($null -ne $pendingEvent)
Assert-Status 'Jugador no puede registrar eventos' (Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/events" -Body $eventBody) 403
Assert-Status 'No se puede finalizar con eventos pendientes' (Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/matches/$matchId/finalize" -Body @{ home_score = 2; away_score = 1 }) 409
Assert-Status 'Jugador no puede validar eventos' (Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/events/$($pendingEvent.id)/validate" -Body @{ status = 'validated' }) 403
Assert-Status 'Arbitro valida el evento' (Invoke-ApiCall -Session 'referee' -Method 'POST' -Path "/matches/$matchId/events/$($pendingEvent.id)/validate" -Body @{ status = 'validated' }) 200

Assert-Status 'Admin finaliza el partido' (Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/matches/$matchId/finalize" -Body @{ home_score = 2; away_score = 1 }) 200

$rating = Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/ratings" -Body @{ rated_id = 4; score = 5; comment = 'Excelente partido del equipo.' }
Assert-Status 'Participante evalua a companero' $rating 200
Assert-Status 'No se permite autoevaluacion' (Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/ratings" -Body @{ rated_id = 3; score = 5 }) 422
Assert-Status 'No se evalua a no participante' (Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/matches/$matchId/ratings" -Body @{ rated_id = 19; score = 5 }) 422
$ratingsList = Invoke-ApiCall -Session 'player3' -Method 'GET' -Path "/matches/$matchId/ratings"
Assert-Status 'Historial de evaluaciones disponible' $ratingsList 200
Assert-True 'La evaluacion guardada aparece en el historial' (@($ratingsList.Data.data.comments | Where-Object { [int]$_.rated_id -eq 4 }).Count -ge 1)

# ---------------------------------------------------------------------
# 3. Torneo: creación, equipos, fixture, puntos personalizados
# ---------------------------------------------------------------------
Write-Host '3) Torneo y fixture'
$tSuffix = New-Suffix
$tournamentBody = @{
    name        = "Smoke Cup $tSuffix"
    description = 'Torneo de prueba automatizada.'
    format      = 'league'
    max_teams   = 4
    team_size   = 2
    start_date  = (Get-Date).AddDays(5).ToString('yyyy-MM-dd')
    end_date    = (Get-Date).AddDays(20).ToString('yyyy-MM-dd')
    location    = 'Cancha de Pruebas'
    rules       = 'Reglas de prueba automatizada.'
    points_win  = 2
    points_draw = 1
}
$tCreated = Invoke-ApiCall -Session 'admin' -Method 'POST' -Path '/tournaments' -Body $tournamentBody
Assert-Status 'Admin crea torneo' $tCreated 200
$tournamentId = [int]$tCreated.Data.data.tournament.id

$teamABody = @{ name = "Equipo A $tSuffix"; captain_id = 3; member_ids = @(4); color = '#B8FF3D' }
$teamBBody = @{ name = "Equipo B $tSuffix"; captain_id = 5; color = '#3D9BFF'; member_ids = @(6) }
Assert-Status 'Admin agrega equipo A' (Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/tournaments/$tournamentId/teams" -Body $teamABody) 200
Assert-Status 'Admin agrega equipo B' (Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/tournaments/$tournamentId/teams" -Body $teamBBody) 200

$generated = Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/tournaments/$tournamentId/generate" -Body @{}
Assert-Status 'Se genera el fixture' $generated 200
$fixtureCount = @($generated.Data.data.fixtures).Count
Assert-True 'El fixture tiene partidos' ($fixtureCount -ge 1)
Assert-True 'El torneo pasa a in_progress' ($generated.Data.data.tournament.status -eq 'in_progress')
Assert-True 'La tabla tiene 2 equipos' (@($generated.Data.data.standings).Count -eq 2)

$firstFixtureMatchId = [int](@($generated.Data.data.fixtures)[0].match_id)
Assert-True 'El fixture materializa un partido real' ($firstFixtureMatchId -gt 0)
Assert-Status 'Inicia partido de torneo' (Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/matches/$firstFixtureMatchId/start" -Body @{}) 200
Assert-Status 'Finaliza partido de torneo' (Invoke-ApiCall -Session 'admin' -Method 'POST' -Path "/matches/$firstFixtureMatchId/finalize" -Body @{ home_score = 3; away_score = 1 }) 200
$tAfter = Invoke-ApiCall -Session 'admin' -Method 'GET' -Path "/tournaments/$tournamentId"
Assert-Status 'Torneo se consulta tras finalizar' $tAfter 200
$leader = @($tAfter.Data.data.standings)[0]
Assert-True 'Puntos personalizados se aplican (victoria = 2)' ([int]$leader.points -eq 2)

# ---------------------------------------------------------------------
# 4. Clanes: publicación y desafío aceptado
# ---------------------------------------------------------------------
Write-Host '4) Clanes y desafios'
$postResponse = Invoke-ApiCall -Session 'player3' -Method 'POST' -Path '/clans/1/posts' -Body @{ content = "Publicacion automatizada $script:RunId" }
Assert-Status 'Lider publica en su clan' $postResponse 200
$post = @($postResponse.Data.data.posts | Where-Object { $_.content -like "*$script:RunId*" })[0]
Assert-True 'La publicacion queda registrada' ($null -ne $post)
Assert-Status 'Lider elimina su publicacion' (Invoke-ApiCall -Session 'player3' -Method 'DELETE' -Path "/clans/1/posts/$($post.id)") 200
Assert-Status 'No miembro no puede publicar' (Invoke-ApiCall -Session 'player14' -Method 'POST' -Path '/clans/1/posts' -Body @{ content = 'No deberia publicarse.' }) 403

$challengeBody = @{
    challenger_clan_id = 3
    opponent_clan_id   = 1
    proposed_date      = (Future-Date 8 20)
    location           = 'Cancha de Pruebas'
    message            = "Desafio automatizado $script:RunId"
}
$challenge = Invoke-ApiCall -Session 'player14' -Method 'POST' -Path '/clans/challenges' -Body $challengeBody
Assert-Status 'Oficial crea desafio entre clanes' $challenge 200
$challengeId = [int]$challenge.Data.data.id
$accepted = Invoke-ApiCall -Session 'player3' -Method 'POST' -Path "/clans/challenges/$challengeId/respond" -Body @{ accept = $true }
Assert-Status 'Lider rival acepta el desafio' $accepted 200
Assert-True 'El desafio aceptado crea un partido' ([int]$accepted.Data.data.match_id -gt 0)

# ---------------------------------------------------------------------
# 5. Registro público y administración de usuarios
# ---------------------------------------------------------------------
Write-Host '5) Registro y administracion'
$newEmail = "smoke-$script:RunId@futgool.cl"
New-ApiSession 'newuser'
Get-ApiCsrf 'newuser' | Out-Null
$register = Invoke-ApiCall -Session 'newuser' -Method 'POST' -Path '/auth/register' -Body @{ name = 'Usuario Smoke'; email = $newEmail; password = 'Smoke123!'; position = 'defensa' }
Assert-Status 'Registro publico crea cuenta' $register 200
$newUserId = [int]$register.Data.data.user.id
Assert-True 'La cuenta nueva nace como jugador' ($register.Data.data.user.role -eq 'player')
Assert-Status 'No se puede registrar el mismo correo' (Invoke-ApiCall -Session 'admin' -Method 'POST' -Path '/auth/register' -Body @{ name = 'Duplicado'; email = $newEmail; password = 'Smoke123!' }) 422

Assert-Status 'Admin cambia rol a arbitro' (Invoke-ApiCall -Session 'admin' -Method 'PUT' -Path "/admin/users/$newUserId/role" -Body @{ role = 'referee' }) 200
Assert-Status 'Admin desactiva la cuenta' (Invoke-ApiCall -Session 'admin' -Method 'PUT' -Path "/admin/users/$newUserId/active" -Body @{}) 200
$blocked = Invoke-ApiCall -Session 'admin' -Method 'GET' -Path '/admin/users'
$newRow = @($blocked.Data.data.items | Where-Object { [int]$_.id -eq $newUserId })[0]
Assert-True 'La cuenta desactivada se refleja en admin' ([int]$newRow.is_active -eq 0)
$loginBlocked = Invoke-Login 'blocked' $newEmail 'Smoke123!'
Assert-Status 'Cuenta desactivada no puede iniciar sesion' $loginBlocked 401
Assert-Status 'Admin reactiva la cuenta' (Invoke-ApiCall -Session 'admin' -Method 'PUT' -Path "/admin/users/$newUserId/active" -Body @{}) 200

# ---------------------------------------------------------------------
# Resumen
# ---------------------------------------------------------------------
Write-Host "`n=== RESULTADO: $script:Pass aprobadas / $script:Fail fallidas ===" -ForegroundColor $(if ($script:Fail -eq 0) { 'Green' } else { 'Red' })
if ($script:Fail -gt 0) { exit 1 }
exit 0
