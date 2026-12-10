"""Auditable defensive position allowances from nflverse player-game rows.
Only published REG games; no inferred live stats or future projections.
All numeric metrics derive from per-game aggregates, never a league-wide denominator.
"""
from collections import defaultdict
from statistics import median

POSITIONS = ("QB", "RB", "WR", "TE")
ALIASES = {"LA":"LAR", "WSH":"WAS", "JAX":"JAC", "OAK":"LV", "SD":"LAC"}
FIELDS = ("passing_yards", "passing_tds", "completions", "attempts",
          "passing_interceptions", "rushing_yards", "carries", "rushing_tds",
          "receiving_yards", "receptions", "receiving_tds", "targets")
PRIMARY = {"QB":"passingYardsPg", "RB":"rushingYardsPg",
           "WR":"receivingYardsPg", "TE":"receivingYardsPg"}

def canonical(code):
    code = (code or "").strip().upper()
    return ALIASES.get(code, code)

def metric_number(row, name):
    raw = row.get(name)
    if raw is None or raw == "":
        return 0.0
    try:
        return float(raw)
    except (TypeError, ValueError):
        raise ValueError(f"Invalid numeric field {name}={raw!r}")

def round1(value):
    return round(value + 1e-9, 1)

def build_defenses(rows, season):
    if not rows:
        raise ValueError("No player statistics")
    columns = set(rows[0])
    mandatory = {"season_type","week","opponent_team","position","recent_team",
                 "rushing_yards","receiving_yards","passing_yards","receptions",
                 "targets","carries","attempts","completions"}
    if "recent_team" not in columns and "team" in columns:
        mandatory.remove("recent_team")
        mandatory.add("team")
    missing = mandatory - columns
    if missing:
        raise ValueError(f"Missing required NFL player data: {sorted(missing)}")
    # Missing optional columns are not interpreted as verified zeroes:
    optional = {"passing_tds", "rushing_tds", "receiving_tds", "passing_interceptions"}
    available = {k for k in FIELDS if k in columns}
    # nflverse has one player/week row. Track this identity to prevent double counting.
    game_map = {}
    visited = set()
    observed_duplicates = 0
    for row in rows:
        if str(row.get("season_type","")).upper() not in {"REG","REGULAR"}:
            continue
        try:
            week = int(row.get("week") or 0)
        except (TypeError,ValueError):
            continue
        if not 1 <= week <= 22:
            continue
        team = canonical(row.get("recent_team") or row.get("team"))
        opponent = canonical(row.get("opponent_team"))
        pos = str(row.get("position") or "").upper()
        if not team or not opponent or team == opponent or pos not in POSITIONS:
            continue
        identity = str(row.get("player_id") or row.get("player_name") or row.get("player_display_name") or "")
        if not identity:
            continue
        key = (season,week,opponent,team)
        ident = (key,identity)
        if ident in visited:
            observed_duplicates += 1
            continue
        visited.add(ident)
        if key not in game_map:
            game_map[key] = {"week":week,"opponent":team,"defense":opponent,
                             "positions":{p:defaultdict(float) for p in POSITIONS},
                             "players":{p:[] for p in POSITIONS}}
        stats = game_map[key]["positions"][pos]
        primary_raw = {"QB":"passing_yards","RB":"rushing_yards",
                       "WR":"receiving_yards","TE":"receiving_yards"}[pos]
        game_map[key]["players"][pos].append({
            "name": str(row.get("player_display_name") or row.get("player_name") or identity),
            "yards": round1(metric_number(row, primary_raw)),
            "receptions": round1(metric_number(row, "receptions")) if "receptions" in available else None,
            "targets": round1(metric_number(row, "targets")) if "targets" in available else None,
            "carries": round1(metric_number(row, "carries")) if "carries" in available else None,
            "passAttempts": round1(metric_number(row, "attempts")) if "attempts" in available else None
        })
        for field in available:
            stats[field] += metric_number(row,field)
    if len(game_map) < 100:
        raise ValueError(f"Too few completed game records: {len(game_map)}")
    defenses = defaultdict(list)
    for game in game_map.values():
        defenses[game["defense"]].append(game)
    if len(defenses) != 32:
        raise ValueError(f"Expected 32 defenses but got {len(defenses)}")
    totals_for_rank = {}
    result = {}
    for defense, games in sorted(defenses.items()):
        games.sort(key=lambda g:g["week"])
        # One team opposition match for each game week; duplicated opponents would bias means.
        if len({g["week"] for g in games}) != len(games):
            raise ValueError(f"Duplicate defensive week for {defense}")
        n = len(games)
        position_results = {}
        for pos in POSITIONS:
            def stat_rows(selection):
                values = [g["positions"][pos] for g in selection]
                def total(k):
                    return sum(v[k] for v in values)
                def pg(k):
                    return round1(total(k)/len(values)) if values and k in available else None
                def ratio(top,bottom):
                    if top not in available or bottom not in available:
                        return None
                    denom=total(bottom)
                    return round1(total(top)/denom*100) if denom else None
                def per(top,bottom):
                    if top not in available or bottom not in available:
                        return None
                    denom=total(bottom)
                    return round(total(top)/denom,2) if denom else None
                return {
                  "passingYardsPg":pg("passing_yards"),
                  "passingTdsPg":pg("passing_tds"),
                  "completionsPg":pg("completions"),
                  "attemptsPg":pg("attempts"),
                  "completionPctAllowed":ratio("completions","attempts"),
                  "yardsPerAttempt":per("passing_yards","attempts"),
                  "passingInterceptionsPg":pg("passing_interceptions"),
                  "rushingYardsPg":pg("rushing_yards"),
                  "rushingTdsPg":pg("rushing_tds"),
                  "carriesPg":pg("carries"),
                  "yardsPerCarry":per("rushing_yards","carries"),
                  "receivingYardsPg":pg("receiving_yards"),
                  "receivingTdsPg":pg("receiving_tds"),
                  "receptionsPg":pg("receptions"),
                  "targetsPg":pg("targets"),
                  "catchPct":ratio("receptions","targets"),
                  "yardsPerTarget":per("receiving_yards","targets"),
                  "totalRushingYards":round1(total("rushing_yards")) if "rushing_yards" in available else None,
                  "totalReceivingYards":round1(total("receiving_yards")) if "receiving_yards" in available else None,
                  "totalPassingYards":round1(total("passing_yards")) if "passing_yards" in available else None
                }
            season_stats=stat_rows(games)
            recent3=stat_rows(games[-3:])
            recent5=stat_rows(games[-5:])
            primary=PRIMARY[pos]
            raw_metric={"QB":"passing_yards","RB":"rushing_yards","WR":"receiving_yards","TE":"receiving_yards"}[pos]
            values=[g["positions"][pos][raw_metric] for g in games]
            weekly=[]
            for g in games:
                p=g["positions"][pos]
                weekly.append({
                  "week":g["week"],"opponent":g["opponent"],
                  "players":sorted(g["players"][pos], key=lambda x:(-x["yards"],x["name"])),
                  "yards":round1(p[raw_metric]),
                  "receptions":round1(p["receptions"]) if "receptions" in available else None,
                  "targets":round1(p["targets"]) if "targets" in available else None,
                  "carries":round1(p["carries"]) if "carries" in available else None,
                  "passingAttempts":round1(p["attempts"]) if "attempts" in available else None,
                  "tds":round1(p["passing_tds"] if pos=="QB" else
                     p["rushing_tds"] if pos=="RB" else p["receiving_tds"]) if
                     ({"QB":"passing_tds","RB":"rushing_tds","WR":"receiving_tds","TE":"receiving_tds"}[pos] in available) else None
                })
            stats=dict(season_stats)
            stats.update({"last3":recent3,"last5":recent5,
                "medianYards":round1(median(values)),"highestYards":round1(max(values)),
                "lowestYards":round1(min(values)),"weekly":weekly,
                "games":n,"primaryKey":primary})
            position_results[pos]=stats
            totals_for_rank[(defense,pos)]=season_stats.get(primary)
        all_receiver_yards=sum(sum(g["positions"][p]["receiving_yards"] for p in POSITIONS) for g in games)
        all_passing_yards=sum(sum(g["positions"][p]["passing_yards"] for p in POSITIONS) for g in games)
        result[defense]={
          "games":n,"throughWeek":max(g["week"] for g in games),
          "allPositionReceivingYardsPg":round1(all_receiver_yards/n),
          "allPositionPassingYardsPg":round1(all_passing_yards/n),
          "passingReceivingReconciliationGapPg":round1(abs(all_receiver_yards-all_passing_yards)/n),
          "positions":position_results
        }
    for pos in POSITIONS:
        values=[v for (team,p),v in totals_for_rank.items() if p==pos and v is not None]
        if len(values)!=32:
            raise ValueError(f"Missing main position yardage for {pos}")
        avg=round1(sum(values)/len(values))
        for team in result:
            stats=result[team]["positions"][pos]
            mine=totals_for_rank[(team,pos)]
            # Rank 1 is MOST yards allowed (NOT strongest defense).
            rank=1+sum(v>mine for v in values)
            stats["leagueRankMostAllowed"]=rank
            stats["leagueAverageYardsPg"]=avg
            stats["vsLeagueAveragePct"]=round1((mine/avg-1)*100) if avg else None
    week_max=max(g["week"] for g in game_map.values())
    return {
      "season":season,"schemaVersion":2,"source":"nflverse weekly player statistics",
      "scope":"Regular season, QB/RB/WR/TE position group totals",
      "throughWeek":week_max,"gameRecords":len(game_map),
      "duplicatePlayerRowsSkipped":observed_duplicates,
      "availableFields":sorted(available),
      "missingOptionalFields":sorted(optional-available),
      "methodology":"Aggregate each offensive player-game row by opposing defense, opponent and week. Sum all players at each position before dividing by the defensive team's completed games. Every position-group yardage total is COMBINED across players, not an individual matchup. Rank 1 means MOST allowed.",
      "teams":result
    }
