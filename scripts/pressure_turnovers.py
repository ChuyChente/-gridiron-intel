"""Build sacks/interceptions team profiles from verified nflverse weekly passer rows.

A defense's sacks made = opposing offense's recorded sacks_suffered.
A defense's picks made = opposing offense's passing_interceptions.
The weekly player release cannot identify which individual defender was credited.
"""
from collections import defaultdict

ALIASES={"LA":"LAR","WSH":"WAS","JAX":"JAC","OAK":"LV","SD":"LAC"}
def team_code(v):
    x=(v or "").strip().upper()
    return ALIASES.get(x,x)

def build_pressure(rows,season):
    if not rows: raise ValueError("No rows")
    fields=set(rows[0])
    needs={"season_type","week","opponent_team","passing_interceptions","sacks_suffered"}
    if not ({"team","recent_team"} & fields):raise ValueError("Missing offensive team")
    if not needs.issubset(fields):raise ValueError("Missing required columns: "+str(sorted(needs-fields)))
    # Player-specific sack/interception rows are summed within each offense/game.
    # Deduplicate player ID/week/season/team to avoid inflated results.
    games=defaultdict(lambda:{"sacksAllowed":0.0,"interceptionsThrown":0.0,"players":[]})
    seen=set()
    for r in rows:
        if (r.get("season_type") or "").upper() not in ("REG","REGULAR"):continue
        try:week=int(r.get("week") or 0)
        except (TypeError,ValueError):continue
        offense=team_code(r.get("recent_team") or r.get("team"))
        defense=team_code(r.get("opponent_team"))
        if not 1<=week<=22 or not offense or not defense or offense==defense:continue
        player_id=str(r.get("player_id") or r.get("player_name") or r.get("player_display_name") or "")
        if not player_id:continue
        identity=(week,offense,player_id)
        if identity in seen:continue
        seen.add(identity)
        try:
            sacks=float(r.get("sacks_suffered") or 0)
            picks=float(r.get("passing_interceptions") or 0)
        except (TypeError,ValueError):
            raise ValueError("Invalid sacks or interceptions for "+offense+" Week "+str(week))
        if sacks<0 or picks<0:raise ValueError("Negative sacks/INT count in source")
        key=(offense,defense,week)
        g=games[key]
        g["sacksAllowed"]+=sacks
        g["interceptionsThrown"]+=picks
        if sacks or picks:
            g["players"].append({"name":r.get("player_display_name") or r.get("player_name") or "Unnamed passer",
                                 "sacksAllowed":sacks,"interceptionsThrown":picks})
    if len(games)<100:raise ValueError("Incomplete league sample: "+str(len(games)))
    offense_games=defaultdict(list)
    defense_games=defaultdict(list)
    for (offense,defense,week),stat in games.items():
        game={"week":week,"opponent":defense,"sacksAllowed":stat["sacksAllowed"],
              "interceptionsThrown":stat["interceptionsThrown"],
              "players":sorted(stat["players"],key=lambda x:(-x["sacksAllowed"],-x["interceptionsThrown"],x["name"]))}
        offense_games[offense].append(game)
        defense_games[defense].append({"week":week,"opponent":offense,
             "sacksMade":stat["sacksAllowed"],"interceptionsForced":stat["interceptionsThrown"]})
    if len(offense_games)!=32 or len(defense_games)!=32:
        raise ValueError("Expected 32 teams; offense="+str(len(offense_games))+" defense="+str(len(defense_games)))
    for code,gameset in offense_games.items():
        if len({x["week"] for x in gameset})!=len(gameset):raise ValueError("Duplicate offense week "+code)
    for code,gameset in defense_games.items():
        if len({x["week"] for x in gameset})!=len(gameset):raise ValueError("Duplicate defense week "+code)
    profiles={}
    for code in sorted(offense_games):
        off=sorted(offense_games[code],key=lambda x:x["week"])
        de=sorted(defense_games[code],key=lambda x:x["week"])
        def roll(items,a,b):
            recent=items[-5:]
            return {"games":len(items),
                    a:round(sum(x[a] for x in items),1),b:round(sum(x[b] for x in items),1),
                    a+"Pg":round(sum(x[a] for x in items)/len(items),2) if items else None,
                    b+"Pg":round(sum(x[b] for x in items)/len(items),2) if items else None,
                    "last5":{a:round(sum(x[a] for x in recent)/len(recent),2) if recent else None,
                             b:round(sum(x[b] for x in recent)/len(recent),2) if recent else None}}
        profiles[code]={"offense":{**roll(off,"sacksAllowed","interceptionsThrown"),"weekly":off},
                        "defense":{**roll(de,"sacksMade","interceptionsForced"),"weekly":de}}
    for mode,k1,k2 in [("offense","sacksAllowedPg","interceptionsThrownPg"),("defense","sacksMadePg","interceptionsForcedPg")]:
        for key in (k1,k2):
            sorted_teams=sorted(profiles,key=lambda c:profiles[c][mode][key],reverse=True)
            for c in profiles:
                val=profiles[c][mode][key]
                profiles[c][mode][key+"RankMost"]=1+sum(profiles[x][mode][key]>val for x in sorted_teams)
    return {"season":season,"schemaVersion":1,"throughWeek":max(k[2] for k in games),
            "source":"nflverse weekly player statistics",
            "methodology":"Sacks suffered and interceptions thrown are summed across each offense's players per completed game. Opposing defensive totals are the same values credited to that opponent, not independently measured defender box scores. Rank 1 means MOST in category.",
            "teams":profiles}
