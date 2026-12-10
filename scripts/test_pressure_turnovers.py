"""Check that sacks/INT offensive and opposing defensive totals reconcile."""
import unittest
from pressure_turnovers import build_pressure
TEAMS=["ARI","ATL","BAL","BUF","CAR","CHI","CIN","CLE","DAL","DEN","DET","GB","HOU","IND","JAC","KC","LAC","LAR","LV","MIA","MIN","NE","NO","NYG","NYJ","PHI","PIT","SEA","SF","TB","TEN","WAS"]

class PressureTests(unittest.TestCase):
 def make_rows(self):
  rows=[]
  for week in range(1,5):
   for i,team in enumerate(TEAMS):
    opponent=TEAMS[(i+week)%32]
    rows.append({"season_type":"REG","week":str(week),"recent_team":team,"opponent_team":opponent,
       "player_id":team+"_QB","player_display_name":team+" passer","position":"QB",
       "sacks_suffered":"3","passing_interceptions":"1"})
  return rows
 def test_counts_match_opponents(self):
  p=build_pressure(self.make_rows(),2026)
  self.assertEqual(len(p["teams"]),32)
  self.assertEqual(p["teams"]["NYG"]["offense"]["sacksAllowed"],12)
  self.assertEqual(p["teams"]["NYG"]["offense"]["interceptionsThrown"],4)
  self.assertEqual(p["teams"]["NYG"]["defense"]["sacksMade"],12)
  self.assertEqual(p["teams"]["NYG"]["defense"]["interceptionsForced"],4)
  self.assertEqual(p["teams"]["NYG"]["offense"]["sacksAllowedPg"],3)
  self.assertEqual(p["teams"]["NYG"]["offense"]["interceptionsThrownPg"],1)
  self.assertEqual(len(p["teams"]["NYG"]["defense"]["weekly"]),4)
 def test_duplicate_player_is_not_double_counted(self):
  rows=self.make_rows()
  rows.append(dict(rows[0]))
  p=build_pressure(rows,2026)
  self.assertEqual(p["teams"]["ARI"]["offense"]["sacksAllowed"],12)
 def test_invalid_source_rejected(self):
  rows=self.make_rows()
  for r in rows:r.pop("sacks_suffered")
  with self.assertRaises(ValueError):build_pressure(rows,2026)

if __name__=="__main__":unittest.main()
