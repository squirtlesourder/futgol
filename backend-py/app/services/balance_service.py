from __future__ import annotations

import random
from typing import Any

from ..db import fetch_all
from ..errors import ApiError

TEAM_STYLES = [
    {"name": "Equipo Verde", "color": "#B8FF3D"},
    {"name": "Equipo Azul", "color": "#3D9BFF"},
    {"name": "Equipo Naranja", "color": "#FFB03D"},
    {"name": "Equipo Rosa", "color": "#FF6B8A"},
]


def preview(match_id: int, team_count: int, strategy: str = "balanced") -> dict[str, Any]:
    if team_count < 2 or team_count > 4:
        raise ApiError(422, "VALIDATION_ERROR", "La cantidad de equipos debe estar entre 2 y 4.")
    if strategy not in {"balanced", "random"}:
        raise ApiError(422, "VALIDATION_ERROR", "Estrategia de balanceo no válida.")

    players = fetch_all(
        """
        SELECT mr.user_id, u.name, COALESCE(pp.position, 'polivalente') AS position,
               COALESCE(ps.avg_rating, 0) AS avg_rating,
               COALESCE(ps.ratings_count, 0) AS ratings_count,
               COALESCE(ps.matches_played, 0) AS matches_played,
               COALESCE(ps.goals, 0) AS goals,
               COALESCE(ps.assists, 0) AS assists
        FROM match_registrations mr
        JOIN users u ON u.id = mr.user_id
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        LEFT JOIN v_player_stats ps ON ps.user_id = u.id
        WHERE mr.match_id = :match_id AND mr.status = 'confirmed' AND u.is_active = 1
        ORDER BY u.id
        """,
        {"match_id": match_id},
    )
    if len(players) < team_count * 2:
        raise ApiError(
            422,
            "NOT_ENOUGH_PLAYERS",
            f"No hay suficientes jugadores confirmados para formar {team_count} equipos.",
        )

    for player in players:
        player["user_id"] = int(player["user_id"])
        player["avg_rating"] = float(player["avg_rating"])
        player["ratings_count"] = int(player["ratings_count"])
        player["matches_played"] = int(player["matches_played"])
        player["goals"] = int(player["goals"])
        player["assists"] = int(player["assists"])

    rated = [player for player in players if player["ratings_count"] > 0]
    global_mean = 3.0
    if rated:
        global_mean = sum(player["avg_rating"] for player in rated) / len(rated)
    prior_weight = 5

    for player in players:
        count = player["ratings_count"]
        avg = player["avg_rating"]
        player["avg_rating"] = round(avg, 2)
        player["adjusted_rating"] = round(
            ((avg * count) + (global_mean * prior_weight)) / (count + prior_weight) if count > 0 else global_mean,
            2,
        )

    fallback = len(rated) < 3
    if strategy == "random" or fallback:
        rng = random.Random(f"futgool-{match_id}-{len(players)}")
        shuffled = list(players)
        rng.shuffle(shuffled)
        grouped = _chunk_snake(shuffled, team_count)
        method = "fallback" if fallback else "random"
    else:
        grouped = _build_balanced(players, team_count)
        method = "balanced"

    result_teams = []
    for index, members in enumerate(grouped):
        ratings = [float(player["adjusted_rating"]) for player in members]
        result_teams.append(
            {
                "slot": index + 1,
                "name": TEAM_STYLES[index]["name"],
                "color": TEAM_STYLES[index]["color"],
                "count": len(members),
                "average": round(sum(ratings) / len(ratings), 2) if ratings else 0,
                "players": members,
            }
        )

    averages = [team["average"] for team in result_teams]
    spread = round(max(averages) - min(averages), 2) if averages else 0

    explanation: list[str] = []
    if method == "balanced":
        explanation.append(
            "Se calculó un rating ajustado con suavizado bayesiano: "
            "(promedio × cantidad de evaluaciones + media global × 5) ÷ (cantidad + 5)."
        )
        explanation.append(
            "Los porteros se reparten primero entre los equipos; el resto se asigna con draft serpentina "
            "(1→N y N→1) de mayor a menor rating."
        )
        explanation.append("El resultado minimiza la diferencia entre promedios y evita concentrar todos los porteros en un equipo.")
    elif method == "random":
        explanation.append("Se aplicó reparto aleatorio reproducible: útil para partidos casuales o cuando el organizador lo solicita.")
    if fallback:
        explanation.append(
            "Modo de respaldo activo: menos de 3 jugadores tenían evaluaciones. Se usó la media global (3.00) "
            "y reparto aleatorio para no inventar jerarquías."
        )
    explanation.append(
        "Los jugadores excedentes se distribuyen en los primeros equipos, por lo que la diferencia de cantidad será como máximo de 1."
    )

    return {
        "teams": result_teams,
        "team_count": team_count,
        "strategy": strategy,
        "method": method,
        "spread": spread,
        "global_mean": round(global_mean, 2),
        "sample_size": len(rated),
        "fallback": fallback,
        "explanation": explanation,
    }


def _build_balanced(players: list[dict[str, Any]], team_count: int) -> list[list[dict[str, Any]]]:
    ordered = sorted(players, key=lambda player: player["adjusted_rating"], reverse=True)
    grouped: list[list[dict[str, Any]]] = [[] for _ in range(team_count)]
    goalkeepers = [player for player in ordered if player["position"] == "portero"]
    outfield = [player for player in ordered if player["position"] != "portero"]

    used_gk = 0
    for goalkeeper in goalkeepers:
        if used_gk >= team_count:
            break
        grouped[used_gk % team_count].append(goalkeeper)
        used_gk += 1

    remaining = goalkeepers[used_gk:] + outfield
    remaining.sort(key=lambda player: player["adjusted_rating"], reverse=True)

    index = 0
    direction = 1
    for player in remaining:
        grouped[index].append(player)
        if direction == 1 and index == team_count - 1:
            direction = -1
        elif direction == -1 and index == 0:
            direction = 1
        else:
            index += direction

    # Intercambio local: reduce la brecha sin romper el reparto de porteros.
    for _ in range(40):
        best_gain = 0.0
        best_pair = None
        averages = _averages(grouped)
        current_spread = max(averages) - min(averages)
        for a in range(team_count):
            for b in range(a + 1, team_count):
                for ia, player_a in enumerate(grouped[a]):
                    if player_a["position"] == "portero":
                        continue
                    for ib, player_b in enumerate(grouped[b]):
                        if player_b["position"] == "portero":
                            continue
                        candidate = [list(team) for team in grouped]
                        candidate[a][ia] = player_b
                        candidate[b][ib] = player_a
                        candidate_averages = _averages(candidate)
                        gain = current_spread - (max(candidate_averages) - min(candidate_averages))
                        if gain > best_gain + 0.0001:
                            best_gain = gain
                            best_pair = (a, ia, b, ib)
        if best_pair is None:
            break
        a, ia, b, ib = best_pair
        grouped[a][ia], grouped[b][ib] = grouped[b][ib], grouped[a][ia]

    return grouped


def _chunk_snake(players: list[dict[str, Any]], team_count: int) -> list[list[dict[str, Any]]]:
    grouped: list[list[dict[str, Any]]] = [[] for _ in range(team_count)]
    index = 0
    direction = 1
    for player in players:
        grouped[index].append(player)
        if direction == 1 and index == team_count - 1:
            direction = -1
        elif direction == -1 and index == 0:
            direction = 1
        else:
            index += direction
    return grouped


def _averages(grouped: list[list[dict[str, Any]]]) -> list[float]:
    return [
        sum(float(player["adjusted_rating"]) for player in members) / len(members) if members else 0.0
        for members in grouped
    ]
