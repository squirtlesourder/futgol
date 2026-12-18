<?php
declare(strict_types=1);

use App\Controllers\AdminController;
use App\Controllers\AuthController;
use App\Controllers\ClanController;
use App\Controllers\DashboardController;
use App\Controllers\MatchController;
use App\Controllers\PlayerController;
use App\Controllers\QrController;
use App\Controllers\RatingController;
use App\Controllers\TournamentController;
use App\Core\Router;

/** @var Router $router */

// Público
$router->get('/public/stats', static fn (): array => DashboardController::publicStats());
$router->get('/auth/csrf', static fn (): array => AuthController::csrf());
$router->post('/auth/register', static fn (): array => AuthController::register());
$router->post('/auth/login', static fn (): array => AuthController::login());

// Sesión y perfil
$router->get('/auth/me', static fn (): array => AuthController::me());
$router->post('/auth/logout', static fn (): array => AuthController::logout());
$router->put('/auth/profile', static fn (): array => AuthController::updateProfile());
$router->put('/auth/password', static fn (): array => AuthController::changePassword());

// Dashboard y jugadores
$router->get('/dashboard', static fn (): array => DashboardController::index());
$router->get('/players', static fn (): array => PlayerController::index());
$router->get('/players/{id}/compare/{otherId}', static fn (array $p): array => PlayerController::compare($p));
$router->get('/players/{id}', static fn (array $p): array => PlayerController::show($p));
$router->get('/referees', static fn (): array => MatchController::referees());

// Partidos
$router->get('/matches', static fn (): array => MatchController::index());
$router->post('/matches', static fn (): array => MatchController::create());
$router->get('/matches/{id}', static fn (array $p): array => MatchController::show($p));
$router->put('/matches/{id}', static fn (array $p): array => MatchController::update($p));
$router->post('/matches/{id}/register', static fn (array $p): array => MatchController::register($p));
$router->delete('/matches/{id}/register', static fn (array $p): array => MatchController::unregister($p));
$router->post('/matches/{id}/attendance', static fn (array $p): array => MatchController::attendance($p));
$router->post('/matches/{id}/start', static fn (array $p): array => MatchController::start($p));
$router->post('/matches/{id}/finalize', static fn (array $p): array => MatchController::finalize($p));
$router->post('/matches/{id}/cancel', static fn (array $p): array => MatchController::cancel($p));
$router->get('/matches/{id}/balance/preview', static fn (array $p): array => MatchController::balancePreview($p));
$router->post('/matches/{id}/balance', static fn (array $p): array => MatchController::balanceApply($p));
$router->post('/matches/{id}/teams/manual', static fn (array $p): array => MatchController::manualTeams($p));
$router->post('/matches/{id}/events', static fn (array $p): array => MatchController::addEvent($p));
$router->post('/matches/{id}/events/{eventId}/validate', static fn (array $p): array => MatchController::validateEvent($p));
$router->delete('/matches/{id}/events/{eventId}', static fn (array $p): array => MatchController::deleteEvent($p));
$router->get('/matches/{id}/ratings', static fn (array $p): array => RatingController::index($p));
$router->post('/matches/{id}/ratings', static fn (array $p): array => RatingController::upsert($p));

// QR
$router->post('/matches/{id}/qr', static fn (array $p): array => QrController::generate($p));
$router->get('/matches/{id}/qr', static fn (array $p): array => QrController::index($p));
$router->post('/qr/validate', static fn (): array => QrController::validate());
$router->post('/qr/{id}/revoke', static fn (array $p): array => QrController::revoke($p));

// Torneos
$router->get('/tournaments', static fn (): array => TournamentController::index());
$router->post('/tournaments', static fn (): array => TournamentController::create());
$router->get('/tournaments/{id}', static fn (array $p): array => TournamentController::show($p));
$router->put('/tournaments/{id}', static fn (array $p): array => TournamentController::update($p));
$router->post('/tournaments/{id}/teams', static fn (array $p): array => TournamentController::addTeam($p));
$router->post('/tournaments/{id}/teams/{teamId}/members', static fn (array $p): array => TournamentController::addMembers($p));
$router->delete('/tournaments/{id}/teams/{teamId}/members/{userId}', static fn (array $p): array => TournamentController::removeMember($p));
$router->delete('/tournaments/{id}/teams/{teamId}', static fn (array $p): array => TournamentController::deleteTeam($p));
$router->post('/tournaments/{id}/generate', static fn (array $p): array => TournamentController::generate($p));

// Clanes
$router->get('/clans', static fn (): array => ClanController::index());
$router->post('/clans', static fn (): array => ClanController::create());
$router->get('/clans/{id}', static fn (array $p): array => ClanController::show($p));
$router->post('/clans/{id}/join', static fn (array $p): array => ClanController::join($p));
$router->delete('/clans/{id}/leave', static fn (array $p): array => ClanController::leave($p));
$router->post('/clans/{id}/members/{memberId}/respond', static fn (array $p): array => ClanController::respondMember($p));
$router->put('/clans/{id}/members/{memberId}/role', static fn (array $p): array => ClanController::updateMemberRole($p));
$router->delete('/clans/{id}/members/{memberId}', static fn (array $p): array => ClanController::removeMember($p));
$router->post('/clans/{id}/posts', static fn (array $p): array => ClanController::createPost($p));
$router->delete('/clans/{id}/posts/{postId}', static fn (array $p): array => ClanController::deletePost($p));
$router->post('/clans/challenges', static fn (): array => ClanController::createChallenge());
$router->post('/clans/challenges/{id}/respond', static fn (array $p): array => ClanController::respondChallenge($p));

// Administración
$router->get('/admin/users', static fn (): array => AdminController::users());
$router->put('/admin/users/{id}/role', static fn (array $p): array => AdminController::updateRole($p));
$router->put('/admin/users/{id}/active', static fn (array $p): array => AdminController::toggleActive($p));
$router->get('/admin/stats', static fn (): array => AdminController::stats());
$router->get('/admin/audit', static fn (): array => AdminController::audit());
