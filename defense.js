/* Dedicated team defense and pass-protection season analytics. */
(()=>{
"use strict";
const RAW="https://raw.githubusercontent.com/ChuyChente/-gridiron-intel/main/data/";
const teams={ARI:"Arizona Cardinals",ATL:"Atlanta Falcons",BAL:"Baltimore Ravens",BUF:"Buffalo Bills",CAR:"Carolina Panthers",CHI:"Chicago Bears",CIN:"Cincinnati Bengals",CLE:"Cleveland Browns",DAL:"Dallas Cowboys",DEN:"Denver Broncos",DET:"Detroit Lions",GB:"Green Bay Packers",HOU:"Houston Texans",IND:"Indianapolis Colts",JAC:"Jacksonville Jaguars",KC:"Kansas City Chiefs",LAC:"Los Angeles Chargers",LAR:"Los Angeles Rams",LV:"Las Vegas Raiders",MIA:"Miami Dolphins",MIN:"Minnesota Vikings",NE:"New England Patriots",NO:"New Orleans Saints",NYG:"New York Giants",NYJ:"New York Jets",PHI:"Philadelphia Eagles",PIT:"Pittsburgh Steelers",SEA:"Seattle Seahawks",SF:"San Francisco 49ers",TB:"Tampa Bay Buccaneers",TEN:"Tennessee Titans",WAS:"Washington Commanders"};
let year=2026,feed=null,lastRead=0,active="BAL",requestId=0;
const $=id=>document.getElementById(id);
function element(tag,cls,txt){
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(txt!==undefined)node.textContent=String(txt);
 return node;
}
function display(x,places=1){return x==null||!Number.isFinite(Number(x))?"—":Number(x).toLocaleString("en-US",{maximumFractionDigits:places})}
function metric(parent,name,total,perGame,rank,explanation){
 const box=element("article","defense-metric");
 box.append(element("small","",name));
 box.append(element("strong","",display(total)));
 box.append(element("p","",display(perGame,2)+" per game"));
 box.append(element("span","defense-rank",rank==null?"Ranking unavailable":"#"+rank+" most / 32"));
 box.append(element("small","defense-explain",explanation));parent.append(box);
}
function log(parent,title,items,offense){
 const section=element("section","defense-log");
 section.append(element("h3","",title));
 const wrap=element("div","defense-log-scroll");
 const table=element("table","defense-log-table"),header=element("thead");
 const columns=offense?["Week","Opponent defense","Sacks allowed","INT thrown","Passers involved"]:["Week","Opponent offense","Sacks made","INT forced"];
 const tr=element("tr");for(const heading of columns)tr.append(element("th","",heading));header.append(tr);table.append(header);
 const body=element("tbody");
 for(const game of [...items].sort((a,b)=>b.week-a.week)){
  const row=element("tr");
  const values=[game.week,game.opponent,offense?game.sacksAllowed:game.sacksMade,offense?game.interceptionsThrown:game.interceptionsForced];
  for(const value of values)row.append(element("td","",display(value,0)));
  if(offense){
   const td=element("td");
   const details=element("details","defense-passer-details"),summary=element("summary","",(game.players?.length||0)+" reported");
   details.append(summary);
   for(const p of game.players||[])details.append(element("p","",p.name+" · "+display(p.sacksAllowed,0)+" sacks · "+display(p.interceptionsThrown,0)+" INT"));
   td.append(details);row.append(td);
  }
  body.append(row);
 }
 table.append(body);wrap.append(table);section.append(wrap);parent.append(section);
}
function render(){
 const root=$("defenseTeamReport"),status=$("defenseDataStatus");
 if(!root||!status)return;
 root.replaceChildren();
 $("defenseSeason").value=year;
 const data=feed?.teams?.[active];
 if(!data){
  status.textContent="No published sack/interception data available for "+year+". The app will not invent values.";
  return;
 }
 const off=data.offense,def=data.defense;
 status.textContent="Published "+feed.source+" · "+year+" regular season through Week "+feed.throughWeek+" · Updated "+feed.updated.slice(0,16).replace("T"," ")+" UTC · "+teams[active]+".";
 const heading=element("h2","defense-report-title",teams[active]+" — "+year+" overview");
 root.append(heading);
 const intro=element("p","defense-report-intro","Defense stats are credited using opponents' QB/passers' sack and interception totals. Offensive stats show what this team's passers allowed or threw. These are not the same direction of the matchup.");
 root.append(intro);
 const top=element("div","defense-report-grid");
 const a=element("section","defense-scoregroup"),b=element("section","defense-scoregroup");
 a.append(element("h3","","DEFENSIVE PRODUCTION"));
 const ma=element("div","defense-metrics");
 metric(ma,"SACKS MADE",def.sacksMade,def.sacksMadePg,def.sacksMadePgRankMost,"Sacks suffered by opponents when playing this defense");
 metric(ma,"INTERCEPTIONS FORCED",def.interceptionsForced,def.interceptionsForcedPg,def.interceptionsForcedPgRankMost,"Opponent interceptions thrown against this defense");
 a.append(ma);
 const da=element("p","defense-foot",def.games+" defensive games · Last 5: "+display(def.last5?.sacksMade,2)+" sacks/game, "+display(def.last5?.interceptionsForced,2)+" INT/game");
 a.append(da);
 b.append(element("h3","","OFFENSIVE PASS PROTECTION"));
 const mb=element("div","defense-metrics");
 metric(mb,"SACKS ALLOWED",off.sacksAllowed,off.sacksAllowedPg,off.sacksAllowedPgRankMost,"Times this team's passers were sacked");
 metric(mb,"INTERCEPTIONS THROWN",off.interceptionsThrown,off.interceptionsThrownPg,off.interceptionsThrownPgRankMost,"Interceptions thrown by this team's passers");
 b.append(mb);
 b.append(element("p","defense-foot",off.games+" offensive games · Last 5: "+display(off.last5?.sacksAllowed,2)+" sacks/game, "+display(off.last5?.interceptionsThrown,2)+" INT/game"));
 top.append(a,b);root.append(top);
 const gameLogs=element("div","defense-game-logs");
 log(gameLogs,"DEFENSE — OPPONENTS BY WEEK",def.weekly,false);
 log(gameLogs,"OFFENSE — SACKS & INTERCEPTIONS BY WEEK",off.weekly,true);
 root.append(gameLogs);
 const methodology=element("p","defense-foot","Methodology: "+feed.methodology+" Rankings tie for equal values; #1 indicates the most, not the best performance. Player rows support offensive totals; defensive player sack credits are not provided in this source.");
 root.append(methodology);
}
async function load(nextYear){
 const next=Number(nextYear)||2026;
 const now=Date.now();
 if(next===year&&feed&&now-lastRead<300000){render();return;}
 year=next;lastRead=now;const ticket=++requestId;
 const status=$("defenseDataStatus");
 if(status)status.textContent="Loading published sack and interception totals…";
 const path="team-pressure-turnovers-"+year+".json",suffix="?v="+Math.floor(now/300000);
 for(const url of ["/data/"+path+suffix,RAW+path+suffix]){
  try{
   const r=await fetch(url,{cache:"no-store"});
   if(!r.ok)throw Error("HTTP "+r.status);
   const result=await r.json();
   if(result.schemaVersion!==1||result.season!==year||Object.keys(result.teams||{}).length!==32)throw Error("Old/incomplete team stats");
   if(ticket!==requestId)return;
   feed=result;render();return;
  }catch(error){if(ticket!==requestId)return;console.warn("Team pressure feed unavailable:",error);}
 }
 if(ticket===requestId){feed=null;render();}
}
function init(){
 const sel=$("defenseTeam");
 if(!sel)return;
 sel.replaceChildren();
 for(const [abbr,name] of Object.entries(teams).sort((a,b)=>a[1].localeCompare(b[1]))){
  const option=element("option","",name);option.value=abbr;sel.add(option);
 }
 sel.value=active;sel.addEventListener("change",()=>{active=sel.value;render();});
 load(window.GridironNFLSeason||2026);
}
window.GridironDefense={load,selectTeam:abbr=>{if(teams[abbr]){active=abbr;const sel=$("defenseTeam");if(sel)sel.value=abbr;render();}}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();