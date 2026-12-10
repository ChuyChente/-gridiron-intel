#!/usr/bin/env python3
"""Build defensive position allowances from nflverse weekly player statistics.
Source: nflverse-data stats_player_week_YEAR.csv (CC BY 4.0; attribution in UI).
Only completed regular-season game weeks; no predictions.
"""
import csv
import io
import json
import os
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

SEASON = int(os.getenv("NFL_SEASON") or (
    datetime.now(timezone.utc).year -
    (1 if datetime.now(timezone.utc).month < 8 else 0)
))
URL = ("https://github.com/nflverse/nflverse-data/releases/download/"
       f"stats_player/stats_player_week_{SEASON}.csv")
DEST = Path("data") / f"defense-vs-position-{SEASON}.json"
TEAM_ALIASES = {"LA": "LAR", "WSH": "WAS", "JAX": "JAC", "OAK": "LV", "SD": "LAC"}
POSITIONS = ("QB", "RB", "WR", "TE")


def num(row, key):
    try:
        return float(row.get(key) or 0)
    except (ValueError, TypeError):
        return 0.0


def canonical(team):
    code = (team or "").strip().upper()
    return TEAM_ALIASES.get(code, code)


def main():
    request = urllib.request.Request(
        URL, headers={"User-Agent": "GridironIntel-StatsUpdater/1.0"}
    )
    with urllib.request.urlopen(request, timeout=100) as res:
        text = io.TextIOWrapper(res, encoding="utf-8-sig", newline="")
        rows = list(csv.DictReader(text))
    if not rows:
        raise RuntimeError("nflverse returned no player rows")
    print("Source rows:", len(rows))
    required = {"opponent_team", "week", "season_type", "position", "passing_yards",
                "rushing_yards", "receiving_yards", "receptions"}
    if not ({"recent_team", "team"} & set(rows[0])):
        raise RuntimeError("Missing team field; expected recent_team or team")
    if not required.issubset(rows[0]):
        raise RuntimeError("Unexpected dataset columns: " + str(sorted(required - set(rows[0]))))
    # Season leaders and immutable pregame weekly snapshots from completed games.
    # For week W, use ONLY rows from weeks < W, so the chosen game's
    # later/final statistics cannot leak into its pregame season leaders.
    # The latest "teams" value reflects all published regular-season games.
    weekly_players = defaultdict(lambda: defaultdict(lambda: defaultdict(dict)))
    played_weeks = set()
    for row in rows:
        if (row.get("season_type") or "").upper() not in {"REG", "REGULAR"}:
            continue
        try:
            week = int(row.get("week") or 0)
        except ValueError:
            continue
        if week < 1 or week > 22:
            continue
        team_code = canonical(row.get("recent_team") or row.get("team"))
        player_id = (row.get("player_id") or row.get("player_name") or
                     row.get("player_display_name") or "").strip()
        player_name = (row.get("player_display_name") or row.get("player_name") or "").strip()
        if not team_code or not player_id or not player_name:
            continue
        played_weeks.add(week)
        bucket = weekly_players[week][team_code][player_id]
        bucket["name"] = player_name
        for key, source in (("passing", "passing_yards"), ("rushing", "rushing_yards"),
                            ("receiving", "receiving_yards")):
            bucket[key] = bucket.get(key, 0.0) + num(row, source)

    def top_three(players):
        answer = {}
        for kind in ("passing", "rushing", "receiving"):
            ordered = sorted(
                ({"name": p["name"], "yards": round(p[kind], 1)}
                 for p in players.values() if p.get(kind, 0) > 0),
                key=lambda p: (-p["yards"], p["name"])
            )
            answer[kind] = ordered[:3]
        return answer

    running = defaultdict(lambda: defaultdict(lambda: {
        "name": "", "passing": 0.0, "rushing": 0.0, "receiving": 0.0
    }))
    season_teams = set()
    for records in weekly_players.values():
        season_teams.update(records.keys())
    weekly_snapshots = {}
    last_completed_week = max(played_weeks) if played_weeks else 0
    for upcoming_week in range(1, last_completed_week + 2):
        # Before this week, aggregate only games in earlier weeks.
        if upcoming_week > 1:
            for team_code, players in weekly_players.get(upcoming_week - 1, {}).items():
                for player_id, row in players.items():
                    dest = running[team_code][player_id]
                    dest["name"] = row["name"]
                    for kind in ("passing", "rushing", "receiving"):
                        dest[kind] += row.get(kind, 0.0)
        weekly_snapshots[str(upcoming_week)] = {
            team_code: top_three(running.get(team_code, {}))
            for team_code in sorted(season_teams)
        }
    team_leaders = weekly_snapshots[str(last_completed_week + 1)]
    if len(team_leaders) < 25:
        raise RuntimeError("Incomplete team-season leader dataset: " + str(len(team_leaders)))

    leaders_path = Path("data") / f"team-season-leaders-{SEASON}.json"
    leaders_payload = {
        "season": SEASON,
        "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "nflverse weekly player statistics",
        "sourceUrl": URL,
        "scope": "regular season completed games",
        "throughWeek": last_completed_week,
        "weeks": weekly_snapshots,
        "teams": team_leaders
    }
    leaders_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        existing_leaders = json.loads(leaders_path.read_text()) if leaders_path.exists() else {}
    except (ValueError, OSError):
        existing_leaders = {}
    if any(existing_leaders.get(key) != leaders_payload[key]
           for key in ("teams", "weeks", "throughWeek")):
        leaders_path.write_text(
            json.dumps(leaders_payload, indent=2, sort_keys=True) + "\n",
            encoding="utf-8")
        print("Wrote", leaders_path, "with pregame snapshots for", len(weekly_snapshots), "weeks")
    else:
        print("Player season totals unchanged")
    # Each opponent/week is ONE game; aggregate ALL players at each position
    # before averaging. NFL team names are canonicalized for ESPN mapping.
    by_game = defaultdict(lambda: {p: defaultdict(float) for p in POSITIONS})
    for row in rows:
        if (row.get("season_type") or "").upper() not in {"REG", "REGULAR"}:
            continue
        try:
            week = int(row.get("week") or 0)
        except ValueError:
            continue
        defense = canonical(row.get("opponent_team"))
        offense = canonical(row.get("recent_team") or row.get("team"))
        position = (row.get("position") or "").upper()
        if not defense or not offense or not week or position not in POSITIONS:
            continue
        if defense == offense:
            continue
        bucket = by_game[(defense, week)][position]
        for key in ("passing_yards", "passing_tds", "completions", "attempts",
                    "rushing_yards", "carries", "receiving_yards", "receptions",
                    "receiving_tds", "targets"):
            bucket[key] += num(row, key)
    if not by_game:
        raise RuntimeError("No regular season team games found in dataset")
    defenses = defaultdict(list)
    for (defense, week), positions in by_game.items():
        defenses[defense].append({"week": week, "positions": positions})
    result = {}
    for defense, weeks in sorted(defenses.items()):
        total_games = len(weeks)
        categories = {}
        for position in POSITIONS:
            sums = defaultdict(float)
            for game in weeks:
                for key, value in game["positions"][position].items():
                    sums[key] += value
            def pg(key):
                return round(sums[key] / total_games, 1)
            if position == "QB":
                metrics = {"passingYardsPg": pg("passing_yards"),
                           "passingTdsPg": pg("passing_tds"),
                           "completionsPg": pg("completions"),
                           "attemptsPg": pg("attempts")}
            elif position == "RB":
                metrics = {"rushingYardsPg": pg("rushing_yards"),
                           "yardsPerCarry": round(sums["rushing_yards"] / sums["carries"], 2) if sums["carries"] else None,
                           "receivingYardsPg": pg("receiving_yards"),
                           "receptionsPg": pg("receptions")}
            else:
                metrics = {"receivingYardsPg": pg("receiving_yards"),
                           "receptionsPg": pg("receptions"),
                           "receivingTdsPg": pg("receiving_tds"),
                           "targetsPg": pg("targets")}
            categories[position] = metrics
        result[defense] = {"games": total_games, "positions": categories}
    payload = {"season": SEASON,
               "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
               "source": "nflverse weekly player statistics",
               "sourceUrl": URL,
               "scope": f"{SEASON} regular season completed game weeks",
               "teams": result}
    DEST.parent.mkdir(parents=True, exist_ok=True)
    output = json.dumps(payload, indent=2, sort_keys=True) + "\n"
    if DEST.exists():
        try:
            prev = json.loads(DEST.read_text())
            if prev.get("teams") == payload["teams"]:
                print("No new games or stat revisions; unchanged")
                return
        except (ValueError, OSError):
            pass
    DEST.write_text(output, encoding="utf-8")
    print("Wrote", DEST, "with", len(result), "defenses")


if __name__ == "__main__":
    main()
