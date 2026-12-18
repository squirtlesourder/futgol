from __future__ import annotations

import math
from datetime import date, datetime, time, timedelta
from typing import Any

from ..db import execute, fetch_all, fetch_one, fetch_scalar, transaction
from ..errors import ApiError


def _start_date(tournament: dict[str, Any]) -> date:
    raw = tournament.get("start_date")
    if raw:
        if isinstance(raw, date):
            return raw
        try:
            return datetime.strptime(str(raw)[:10], "%Y-%m-%d").date()
        except ValueError:
            pass
    return date.today()


def generate(tournament_id: int) -> list[dict[str, Any]]:
    with transaction() as conn:
        tournament = fetch_one(
            "SELECT * FROM tournaments WHERE id = :id FOR UPDATE",
            {"id": tournament_id},
            conn,
        )
        if not tournament:
            raise ApiError(404, "TOURNAMENT_NOT_FOUND", "El torneo no existe.")
        if tournament["status"] not in {"draft", "open"}:
            raise ApiError(
                409,
                "FIXTURE_LOCKED",
                "El fixture solo puede generarse cuando el torneo está en borrador o abierto.",
            )
        if int(fetch_scalar("SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = :id", {"id": tournament_id}, conn) or 0) > 0:
            raise ApiError(409, "FIXTURE_EXISTS", "El fixture de este torneo ya fue generado.")
        teams = fetch_all(
            "SELECT * FROM tournament_teams WHERE tournament_id = :id ORDER BY id",
            {"id": tournament_id},
            conn,
        )
        if len(teams) < 2:
            raise ApiError(422, "NOT_ENOUGH_TEAMS", "Necesitas al menos 2 equipos para generar el fixture.")

        if tournament["format"] == "league":
            _generate_league(tournament, teams, conn)
        else:
            _generate_knockout(tournament, teams, conn)

        execute("UPDATE tournaments SET status = 'in_progress' WHERE id = :id", {"id": tournament_id}, conn)

    return fixtures(tournament_id)


def _generate_league(tournament: dict[str, Any], teams: list[dict[str, Any]], conn) -> None:
    rotation: list[int | None] = [int(team["id"]) for team in teams]
    if len(rotation) % 2 != 0:
        rotation.append(None)
    count = len(rotation)
    rounds = count - 1
    half = count // 2
    start = _start_date(tournament)

    for round_no in range(1, rounds + 1):
        round_date = start + timedelta(days=(round_no - 1) * 7)
        for index in range(half):
            home = rotation[index]
            away = rotation[count - 1 - index]
            if home is None or away is None:
                continue
            scheduled = datetime.combine(round_date, time(18, 0)) + timedelta(minutes=index * 120)
            fixture_id = _insert_fixture_shell(
                int(tournament["id"]),
                round_no,
                index + 1,
                int(home),
                int(away),
                scheduled.strftime("%Y-%m-%d %H:%M:%S"),
                conn,
            )
            materialize(fixture_id, conn)
        last = rotation.pop()
        rotation.insert(1, last)


def _generate_knockout(tournament: dict[str, Any], teams: list[dict[str, Any]], conn) -> None:
    team_ids = [int(team["id"]) for team in teams]
    n = len(team_ids)
    size = 1
    while size < n:
        size *= 2
    rounds = int(math.log2(size))
    start = _start_date(tournament)

    for round_no in range(1, rounds + 1):
        slots = int(size / (2**round_no))
        for slot in range(1, slots + 1):
            _insert_fixture_shell(int(tournament["id"]), round_no, slot, None, None, None, conn)

    byes = size - n
    team_index = 0
    first_round_slots = int(size / 2)
    for slot in range(1, first_round_slots + 1):
        home = team_ids[team_index] if team_index < len(team_ids) else None
        team_index += 1
        away = None
        if slot > byes:
            away = team_ids[team_index] if team_index < len(team_ids) else None
            team_index += 1
        scheduled = datetime.combine(start, time(18, 0)) + timedelta(minutes=(slot - 1) * 120)
        _update_fixture(
            int(tournament["id"]),
            1,
            slot,
            home,
            away,
            scheduled.strftime("%Y-%m-%d %H:%M:%S"),
            conn,
        )

    first_round = fetch_all(
        "SELECT * FROM tournament_matches WHERE tournament_id = :id AND round_no = 1 ORDER BY slot_no",
        {"id": int(tournament["id"])},
        conn,
    )
    for fixture in first_round:
        home_id = fixture["home_team_id"]
        away_id = fixture["away_team_id"]
        if home_id is not None and away_id is not None:
            materialize(int(fixture["id"]), conn)
        elif home_id is not None or away_id is not None:
            winner = int(home_id if home_id is not None else away_id)
            _finish_walkover(int(fixture["id"]), winner, conn)
            _advance_winner(fixture, winner, conn)


def on_match_finalized(
    match_id: int,
    home_score: int,
    away_score: int,
    penalty_home: int | None = None,
    penalty_away: int | None = None,
) -> None:
    with transaction() as conn:
        fixture = fetch_one(
            """
            SELECT tm.*, t.format, t.name AS tournament_name, t.status AS tournament_status
            FROM tournament_matches tm
            JOIN tournaments t ON t.id = tm.tournament_id
            WHERE tm.match_id = :match_id FOR UPDATE
            """,
            {"match_id": match_id},
            conn,
        )
        if not fixture:
            return
        if fixture["status"] == "finished":
            return

        winner_id: int | None = None
        if home_score != away_score:
            winner_id = int(fixture["home_team_id"]) if home_score > away_score else int(fixture["away_team_id"])
        elif fixture["format"] == "knockout":
            if penalty_home is None or penalty_away is None or penalty_home == penalty_away:
                raise ApiError(
                    422,
                    "PENALTIES_REQUIRED",
                    "En un torneo de eliminación directa, un empate debe resolverse con penales.",
                )
            winner_id = int(fixture["home_team_id"]) if penalty_home > penalty_away else int(fixture["away_team_id"])

        execute(
            """
            UPDATE tournament_matches
            SET home_score = :home, away_score = :away, penalty_home = :ph, penalty_away = :pa,
                status = 'finished', winner_team_id = :winner
            WHERE id = :id
            """,
            {
                "home": home_score,
                "away": away_score,
                "ph": penalty_home,
                "pa": penalty_away,
                "winner": winner_id,
                "id": fixture["id"],
            },
            conn,
        )

        if fixture["format"] == "knockout":
            max_round = int(
                fetch_scalar(
                    "SELECT MAX(round_no) FROM tournament_matches WHERE tournament_id = :id",
                    {"id": fixture["tournament_id"]},
                    conn,
                )
                or 0
            )
            if int(fixture["round_no"]) >= max_round:
                execute(
                    "UPDATE tournaments SET status = 'finished', champion_team_id = :winner WHERE id = :id",
                    {"winner": winner_id, "id": fixture["tournament_id"]},
                    conn,
                )
            else:
                _advance_winner(fixture, int(winner_id or 0), conn)
        else:
            _finish_league_if_complete(int(fixture["tournament_id"]), conn)


def on_match_cancelled(match_id: int) -> None:
    execute(
        "UPDATE tournament_matches SET status = 'cancelled' WHERE match_id = :match_id AND status = 'scheduled'",
        {"match_id": match_id},
    )


def fixtures(tournament_id: int) -> list[dict[str, Any]]:
    rows = fetch_all(
        """
        SELECT tm.*, ht.name AS home_name, ht.color AS home_color,
               at.name AS away_name, at.color AS away_color,
               wt.name AS winner_name, m.status AS match_status, m.match_date
        FROM tournament_matches tm
        LEFT JOIN tournament_teams ht ON ht.id = tm.home_team_id
        LEFT JOIN tournament_teams at ON at.id = tm.away_team_id
        LEFT JOIN tournament_teams wt ON wt.id = tm.winner_team_id
        LEFT JOIN matches m ON m.id = tm.match_id
        WHERE tm.tournament_id = :id
        ORDER BY tm.round_no, tm.slot_no
        """,
        {"id": tournament_id},
    )
    keys = (
        "id",
        "round_no",
        "slot_no",
        "home_team_id",
        "away_team_id",
        "home_score",
        "away_score",
        "penalty_home",
        "penalty_away",
        "winner_team_id",
        "match_id",
    )
    for row in rows:
        for key in keys:
            row[key] = int(row[key]) if row[key] is not None else None
    return rows


def standings(tournament_id: int) -> list[dict[str, Any]]:
    rows = fetch_all(
        """
        SELECT tt.id AS team_id, tt.name, tt.color, tt.captain_id,
               COALESCE(s.played,0) AS played, COALESCE(s.wins,0) AS wins,
               COALESCE(s.draws,0) AS draws, COALESCE(s.losses,0) AS losses,
               COALESCE(s.goals_for,0) AS goals_for, COALESCE(s.goals_against,0) AS goals_against,
               COALESCE(s.goal_difference,0) AS goal_difference, COALESCE(s.points,0) AS points
        FROM tournament_teams tt
        LEFT JOIN v_tournament_standings s ON s.team_id = tt.id
        WHERE tt.tournament_id = :id
        ORDER BY points DESC, goal_difference DESC, goals_for DESC, tt.name
        """,
        {"id": tournament_id},
    )
    for row in rows:
        for key in (
            "team_id",
            "played",
            "wins",
            "draws",
            "losses",
            "goals_for",
            "goals_against",
            "goal_difference",
            "points",
        ):
            row[key] = int(row[key] or 0)
    return rows


def _finish_league_if_complete(tournament_id: int, conn) -> None:
    pending = int(
        fetch_scalar(
            "SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = :id AND status = 'scheduled'",
            {"id": tournament_id},
            conn,
        )
        or 0
    )
    if pending > 0:
        return
    table = standings(tournament_id)
    champion = table[0]["team_id"] if table else None
    execute(
        "UPDATE tournaments SET status = 'finished', champion_team_id = :champion WHERE id = :id",
        {"champion": champion, "id": tournament_id},
        conn,
    )


def _insert_fixture_shell(
    tournament_id: int,
    round_no: int,
    slot: int,
    home_id: int | None,
    away_id: int | None,
    scheduled_at: str | None,
    conn,
) -> int:
    fixture_id, _ = execute(
        """
        INSERT INTO tournament_matches (tournament_id, round_no, slot_no, home_team_id, away_team_id, scheduled_at)
        VALUES (:t, :r, :s, :h, :a, :when)
        """,
        {"t": tournament_id, "r": round_no, "s": slot, "h": home_id, "a": away_id, "when": scheduled_at},
        conn,
    )
    return fixture_id


def _update_fixture(
    tournament_id: int,
    round_no: int,
    slot: int,
    home_id: int | None,
    away_id: int | None,
    scheduled_at: str | None,
    conn,
) -> None:
    execute(
        """
        UPDATE tournament_matches
        SET home_team_id = :h, away_team_id = :a, scheduled_at = :when
        WHERE tournament_id = :t AND round_no = :r AND slot_no = :s
        """,
        {"h": home_id, "a": away_id, "when": scheduled_at, "t": tournament_id, "r": round_no, "s": slot},
        conn,
    )


def _finish_walkover(fixture_id: int, winner_id: int, conn) -> None:
    execute(
        """
        UPDATE tournament_matches
        SET status = 'finished', home_score = 0, away_score = 0, winner_team_id = :winner
        WHERE id = :id
        """,
        {"winner": winner_id, "id": fixture_id},
        conn,
    )


def _advance_winner(fixture: dict[str, Any], winner_id: int, conn) -> None:
    max_round = int(
        fetch_scalar(
            "SELECT MAX(round_no) FROM tournament_matches WHERE tournament_id = :id",
            {"id": fixture["tournament_id"]},
            conn,
        )
        or 0
    )
    if int(fixture["round_no"]) >= max_round:
        return

    next_round = int(fixture["round_no"]) + 1
    next_slot = int(math.ceil(int(fixture["slot_no"]) / 2))
    side = "home_team_id" if int(fixture["slot_no"]) % 2 == 1 else "away_team_id"

    next_fixture = fetch_one(
        "SELECT * FROM tournament_matches WHERE tournament_id = :t AND round_no = :r AND slot_no = :s",
        {"t": fixture["tournament_id"], "r": next_round, "s": next_slot},
        conn,
    )
    if not next_fixture:
        return

    execute(
        f"UPDATE tournament_matches SET {side} = :winner WHERE id = :id",
        {"winner": winner_id, "id": next_fixture["id"]},
        conn,
    )
    updated = fetch_one(
        "SELECT * FROM tournament_matches WHERE id = :id",
        {"id": next_fixture["id"]},
        conn,
    )
    if updated and updated["home_team_id"] is not None and updated["away_team_id"] is not None:
        materialize(int(updated["id"]), conn)


def materialize(fixture_id: int, conn=None) -> int | None:
    if conn is not None:
        return _materialize(fixture_id, conn)
    with transaction() as new_conn:
        return _materialize(fixture_id, new_conn)


def _materialize(fixture_id: int, conn) -> int | None:
    fixture = fetch_one(
        """
        SELECT tm.*, t.name AS tournament_name, t.format, t.team_size, t.location,
               t.created_by, t.start_date,
               ht.name AS home_name, ht.color AS home_color, ht.captain_id AS home_captain,
               at.name AS away_name, at.color AS away_color, at.captain_id AS away_captain
        FROM tournament_matches tm
        JOIN tournaments t ON t.id = tm.tournament_id
        LEFT JOIN tournament_teams ht ON ht.id = tm.home_team_id
        LEFT JOIN tournament_teams at ON at.id = tm.away_team_id
        WHERE tm.id = :id
        """,
        {"id": fixture_id},
        conn,
    )
    if not fixture or fixture["match_id"] is not None:
        return None
    if fixture["home_team_id"] is None or fixture["away_team_id"] is None:
        return None

    scheduled = fixture["scheduled_at"] or f"{fixture['start_date'] or date.today().isoformat()} 18:00:00"
    label = f"Fecha {fixture['round_no']}" if fixture["format"] == "league" else f"Ronda {fixture['round_no']}"
    title = (
        f"{fixture['tournament_name']} · {label} · {fixture['home_name']} vs {fixture['away_name']}"
    )[:120]
    try:
        scheduled_dt = datetime.strptime(str(scheduled), "%Y-%m-%d %H:%M:%S")
    except ValueError:
        scheduled_dt = datetime.combine(_parse_date(scheduled), time(18, 0))
    close = (scheduled_dt - timedelta(hours=2)).strftime("%Y-%m-%d %H:%M:%S")

    match_id, _ = execute(
        """
        INSERT INTO matches (title, description, match_date, location, max_players, team_size, status,
                             organizer_id, tournament_id, registration_closes_at)
        VALUES (:title, :description, :match_date, :location, :max_players, :team_size, 'scheduled',
                :organizer, :tournament, :close)
        """,
        {
            "title": title,
            "description": f"Partido oficial del torneo {fixture['tournament_name']}.",
            "match_date": scheduled_dt.strftime("%Y-%m-%d %H:%M:%S"),
            "location": fixture["location"] or "Por definir",
            "max_players": int(fixture["team_size"]) * 2,
            "team_size": int(fixture["team_size"]),
            "organizer": int(fixture["created_by"]),
            "tournament": int(fixture["tournament_id"]),
            "close": close,
        },
        conn,
    )

    sides = [
        (1, fixture["home_team_id"], fixture["home_name"], fixture["home_color"], fixture["home_captain"]),
        (2, fixture["away_team_id"], fixture["away_name"], fixture["away_color"], fixture["away_captain"]),
    ]
    for slot, team_id, team_name, team_color, captain in sides:
        match_team_id, _ = execute(
            "INSERT INTO match_teams (match_id, name, color, slot, captain_id) VALUES (:m, :n, :c, :s, :cap)",
            {"m": match_id, "n": team_name, "c": team_color, "s": slot, "cap": captain},
            conn,
        )
        execute(
            """
            INSERT INTO match_team_members (match_id, team_id, user_id)
            SELECT :match_id, :match_team_id, user_id FROM tournament_team_members WHERE team_id = :team_id
            """,
            {"match_id": match_id, "match_team_id": match_team_id, "team_id": team_id},
            conn,
        )
        execute(
            """
            INSERT INTO match_registrations (match_id, user_id, status, preferred_position)
            SELECT :match_id, ttm.user_id, 'confirmed', COALESCE(pp.position, 'polivalente')
            FROM tournament_team_members ttm
            LEFT JOIN player_profiles pp ON pp.user_id = ttm.user_id
            WHERE ttm.team_id = :team_id
            ON DUPLICATE KEY UPDATE status = 'confirmed', cancelled_at = NULL
            """,
            {"match_id": match_id, "team_id": team_id},
            conn,
        )

    execute(
        "UPDATE tournament_matches SET match_id = :match_id WHERE id = :id",
        {"match_id": match_id, "id": fixture_id},
        conn,
    )
    return match_id


def _parse_date(value: Any) -> date:
    if isinstance(value, date):
        return value
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except ValueError:
        return date.today()
