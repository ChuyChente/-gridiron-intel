/* Free Gridiron Intel scouting notes — source-derived observations, not forecasts. */
(()=>{
"use strict";
const byId=id=>document.getElementById(id);
const codes={LA:"LAR",WSH:"WAS",JAX:"JAC"};
const code=t=>codes[t?.abbr]||t?.abbr||"";
const num=(n,dec=1)=>n==null||!Number.isFinite(Number(n))?"—":Number(n).toLocaleString("en-US",{maximumFractionDigits:dec});
const known=n=>n!=null&&Number.isFinite(Number(n));
const make=(tag,cls,content)=>{
 const e=document.createElement(tag);
 if(cls)e.className=cls;
 if(content!=null)e.textContent=String(content);
 return e;
};
const percent=t=>{
 const match=String(t?.record||"").match(/^\s*(\d+)\s*-\s*(\d+)(?:\s*-\s*(\d+))?/);
 if(!match)return null;
 const wins=Number(match[1]),losses=Number(match[2]),ties=Number(match[3]||0),games=wins+losses+ties;
 return games?(wins+.5*ties)/games:null;
};
function createNote(title,text,kind){
 const li=make("li","scouting-item");
 const icon=make("span","scouting-item-icon",kind||"•");
 const copy=make("div","scouting-item-copy");
 copy.append(make("strong","",title),make("p","",text));
 li.append(icon,copy);return li;
}
function build(game,state){
 const host=byId("scoutingNotesBody");
 if(!host)return;
 host.replaceChildren();
 const year=Number(state.season);
 const week=Number(state.week);
 const regular=Number(state.seasonType)===2;
 const away=game.away,home=game.home;
 const a=code(away),h=code(home);
 const snapshot=window.GridironStatsSnapshot;
 const defense=snapshot?.defense,pressure=snapshot?.pressure;
 const latestWeek=Math.min(Number(defense?.throughWeek)||0,Number(pressure?.throughWeek)||0);
 const historical=regular&&week<=latestWeek;
 const permitted=(Number(defense?.season)===year&&Number(pressure?.season)===year&&
   defense?.teams?.[a]&&defense?.teams?.[h]&&pressure?.teams?.[a]&&pressure?.teams?.[h]&&!historical);
 const notes=[];
 // Team record comes from the selected ESPN scoreboard — do not convert it into a forecast.
 const ap=percent(away),hp=percent(home);
 if(ap!=null&&hp!=null){
  const leader=Math.abs(ap-hp)<.0001?null:ap>hp?away:home;
  notes.push(createNote("Record comparison",
   leader?leader.name+" has the higher listed win percentage ("+away.abbr+" "+away.record+"; "+home.abbr+" "+home.record+").":"Both teams have the same listed win percentage ("+away.abbr+" "+away.record+"; "+home.abbr+" "+home.record+").",
   "▤"));
 }
 if(permitted){
  const da=defense.teams[a],dh=defense.teams[h],pa=pressure.teams[a].defense,ph=pressure.teams[h].defense;
  const aPass=da.positions?.QB?.passingYardsPg,hPass=dh.positions?.QB?.passingYardsPg;
  if(known(aPass)&&known(hPass)){
   const difference=Math.abs(aPass-hPass);
   notes.push(createNote("Pass-defense comparison",
    difference<0.1?"Both defenses have allowed approximately "+num(aPass)+" opposing QB passing yards per game.":(Number(aPass)<Number(hPass)?away:home).name+
    " has allowed fewer opposing QB passing yards per game ("+away.abbr+" "+num(aPass)+"; "+home.abbr+" "+num(hPass)+").",
    "◈"));
  }
  if(known(pa.sacksMadePg)&&known(ph.sacksMadePg)){
   const more=Number(pa.sacksMadePg)===Number(ph.sacksMadePg)?null:Number(pa.sacksMadePg)>Number(ph.sacksMadePg)?away:home;
   notes.push(createNote("Pass-rush pressure",
    (more?more.name+" has recorded more defensive sacks per game. ":"Both defenses have the same recorded sacks-per-game rate. ")+
    away.abbr+": "+num(pa.sacksMadePg,2)+"; "+home.abbr+": "+num(ph.sacksMadePg,2)+".",
    "↗"));
  }
  if(known(pa.interceptionsForcedPg)&&known(ph.interceptionsForcedPg)){
   notes.push(createNote("Takeaway watch",
    "Defensive interceptions forced per game — "+away.abbr+": "+num(pa.interceptionsForcedPg,2)+
    "; "+home.abbr+": "+num(ph.interceptionsForcedPg,2)+". These are historical rates, not a prediction.",
    "◎"));
  }
 }
 // Week snapshots only use completed game weeks before the selected regular season matchup.
 const source=window.GridironHomeData;
 const period=regular?week:Math.min(18,(Number(source?.throughWeek)||0)+1);
 const safeWeek=regular&&period>0&&period<=Number(source?.throughWeek||0)+1;
 const leaders=(Number(source?.season)===year&&safeWeek)?source.weeks?.[String(period)]:null;
 const p1=leaders?.[a]?.passing?.[0],p2=leaders?.[h]?.passing?.[0];
 if(p1&&p2&&Number(p1.yards)>0&&Number(p2.yards)>0){
  notes.push(createNote("Quarterbacks to watch",
   away.abbr+" passing leader "+p1.name+" ("+num(p1.yards,0)+" season passing yards); "+
   home.abbr+" passing leader "+p2.name+" ("+num(p2.yards,0)+" yards) before this week.",
   "★"));
 }
 if(!notes.length)notes.push(createNote("Matchup preview",
  "Detailed scouting metrics have not been published for this matchup yet. Check the matchup report for available records, injury listings and game details.",
  "ℹ"));
 const list=make("ul","scouting-list");for(const note of notes.slice(0,5))list.append(note);
 host.append(list);
 const disclosure=make("p","scouting-disclosure");
 let desc="Records: ESPN scoreboard.";
 if(permitted)desc+=" Defensive averages: nflverse, through Week "+latestWeek+" ("+String(defense.updated||"").slice(0,10)+").";
 else if(historical)desc+=" Season-ending defensive averages are hidden for this past matchup to avoid using future results.";
 else desc+=" Comparable defensive averages are not available.";
 if(p1&&p2)desc+=" Player totals: nflverse before Week "+period+".";
 desc+=" Historical observations only; no outcome is predicted. Scouting Notes v2.";
 disclosure.textContent=desc;host.append(disclosure);
}
window.GridironScouting={render:build};
})();