"""Regression tests: NFL defensive position totals, units and league ranking."""
import unittest
from defense_detail import build_defenses

NAMES = ["ARI","ATL","BAL","BUF","CAR","CHI","CIN","CLE",
         "DAL","DEN","DET","GB","HOU","IND","JAC","KC",
         "LAC","LAR","LV","MIA","MIN","NE","NO","NYG",
         "NYJ","PHI","PIT","SEA","SF","TB","TEN","WAS"]

class DefensiveCalculatorTests(unittest.TestCase):
    def setUp(self):
        rows=[]
        for week in range(1,5):
            for i,team in enumerate(NAMES):
                opponent=NAMES[(i+week)%32]
                for position in ("QB","RB","WR","TE"):
                    row={
                        "season_type":"REG","week":str(week),"recent_team":team,
                        "opponent_team":opponent,"position":position,
                        "player_id":f"{team}-{position}","player_display_name":f"{team} {position}",
                        "passing_yards":"200" if position=="QB" else "0",
                        "passing_tds":"2" if position=="QB" else "0",
                        "completions":"20" if position=="QB" else "0",
                        "attempts":"30" if position=="QB" else "0",
                        "passing_interceptions":"1" if position=="QB" else "0",
                        "rushing_yards":"100" if position=="RB" else "0",
                        "carries":"20" if position=="RB" else "0",
                        "rushing_tds":"1" if position=="RB" else "0",
                        "receiving_yards":("250" if opponent=="NYG" else "100") if position=="WR" else ("30" if position=="TE" else "0"),
                        "receptions":"10" if position=="WR" else "0",
                        "receiving_tds":"1" if position=="WR" else "0",
                        "targets":"15" if position=="WR" else "0",
                    }
                    rows.append(row)
        self.rows=rows

    def test_ranks_aggregation_and_trends(self):
        result=build_defenses(self.rows,2026)
        self.assertEqual(result["schemaVersion"],2)
        self.assertEqual(len(result["teams"]),32)
        self.assertEqual(result["gameRecords"],128)
        giant=result["teams"]["NYG"]
        self.assertEqual(giant["games"],4)
        self.assertEqual(giant["positions"]["WR"]["receivingYardsPg"],250)
        self.assertEqual(giant["positions"]["WR"]["leagueRankMostAllowed"],1)
        self.assertEqual(giant["positions"]["WR"]["last3"]["receivingYardsPg"],250)
        self.assertEqual(giant["positions"]["WR"]["totalReceivingYards"],1000)
        self.assertEqual(giant["positions"]["WR"]["receptionsPg"],10)
        self.assertEqual(giant["positions"]["RB"]["rushingYardsPg"],100)
        self.assertEqual(giant["positions"]["QB"]["passingYardsPg"],200)
        self.assertEqual(giant["allPositionPassingYardsPg"],200)
        self.assertEqual(giant["allPositionReceivingYardsPg"],280)
        self.assertEqual(len(giant["positions"]["WR"]["weekly"]),4)
        # Per-player breakout must add up to the visible weekly group total.
        for game in giant["positions"]["WR"]["weekly"]:
            self.assertEqual(sum(p["yards"] for p in game["players"]),game["yards"])
            self.assertEqual(len(game["players"]),1)
            self.assertEqual(game["players"][0]["yards"],250)
        self.assertEqual(giant["passingReceivingReconciliationGapPg"],80)


    def test_duplicate_player_week_cannot_double_counts(self):
        copy=self.rows+[dict(self.rows[0])]
        data=build_defenses(copy,2026)
        self.assertEqual(data["duplicatePlayerRowsSkipped"],1)
        self.assertEqual(data["teams"]["ATL"]["positions"]["QB"]["passingYardsPg"],200)

    def test_missing_metric_not_invented(self):
        copy=[{k:v for k,v in row.items() if k!="receiving_tds"} for row in self.rows]
        data=build_defenses(copy,2026)
        self.assertIsNone(data["teams"]["NYG"]["positions"]["WR"]["receivingTdsPg"])
        self.assertIn("receiving_tds",data["missingOptionalFields"])

if __name__=="__main__":
    unittest.main()
