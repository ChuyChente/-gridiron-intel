/* Gridiron Pro: interactive analytics-preview UI.
   No invented statistical values and no billing or entitlement claims. */
(() => {
 "use strict";
 const positions={
  QB:[
   ["Opposing QB passing yards / game","passingYardsPg","Total QB passing yards against this defense, divided by games"],
   ["Opposing QB passing TDs / game","passingTdsPg","Passing touchdowns by opposing quarterbacks"],
   ["Opposing QB completions / game","completionsPg","Completed passes by all opposing quarterbacks"],
   ["Opposing QB pass attempts / game","attemptsPg","All opposing quarterback pass attempts"],
   ["Opposing QB completion rate","completionPctAllowed","Completed passes divided by attempts","%"],
   ["Opposing QB yards / attempt","yardsPerAttempt","Passing yards divided by attempts"],
   ["Opposing QB rushing yards / game","rushingYardsPg","Quarterback rushing only; not RB carries"],
   ["Opposing QB interceptions / game","passingInterceptionsPg","Opposing quarterback interceptions, if published"]
  ],
  RB:[
   ["RB rushing yards allowed / game","rushingYardsPg","Combined yards rushed by all opposing RBs"],
   ["RB carries faced / game","carriesPg","Combined rushing attempts by opposing RBs"],
   ["RB rushing yards / carry","yardsPerCarry","Combined RB rushing yards divided by RB carries"],
   ["RB rushing TDs / game","rushingTdsPg","Combined rushing touchdowns by opposing RBs"],
   ["RB receiving yards allowed / game","receivingYardsPg","Combined receiving yards by opposing RBs"],
   ["RB receptions allowed / game","receptionsPg","Combined catches by opposing RBs"],
   ["RB targets faced / game","targetsPg","Combined targets to opposing RBs"],
   ["RB catch rate","catchPct","RB receptions divided by targets","%"]
  ],
  WR:[
   ["WR receiving yards allowed / game","receivingYardsPg","Combined receiving yards by all opposing WRs—not total passing yards"],
   ["WR catches allowed / game","receptionsPg","Combined receptions by all opposing WRs"],
   ["WR targets faced / game","targetsPg","Combined targets to opposing WRs"],
   ["WR yards / target","yardsPerTarget","Combined receiver yards divided by receiver targets"],
   ["WR catch percentage","catchPct","WR receptions divided by receiver targets","%"],
   ["WR receiving TDs allowed / game","receivingTdsPg","Combined touchdown catches by opposing WRs"]
  ],
  TE:[
   ["TE receiving yards allowed / game","receivingYardsPg","Combined receiving yards by all opposing TEs"],
   ["TE catches allowed / game","receptionsPg","Combined receptions by all opposing TEs"],
   ["TE targets faced / game","targetsPg","Combined targets to opposing TEs"],
   ["TE yards / target","yardsPerTarget","Combined TE receiving yards divided by TE targets"],
   ["TE catch percentage","catchPct","TE receptions divided by TE targets","%"],
   ["TE receiving TDs allowed / game","receivingTdsPg","Combined touchdown catches by opposing TEs"]
  ]
 };
 const FULL_LEAGUE={
  ARI:"Arizona Cardinals",ATL:"Atlanta Falcons",BAL:"Baltimore Ravens",BUF:"Buffalo Bills",CAR:"Carolina Panthers",CHI:"Chicago Bears",CIN:"Cincinnati Bengals",CLE:"Cleveland Browns",
  DAL:"Dallas Cowboys",DEN:"Denver Broncos",DET:"Detroit Lions",GB:"Green Bay Packers",HOU:"Houston Texans",IND:"Indianapolis Colts",JAC:"Jacksonville Jaguars",KC:"Kansas City Chiefs",
  LAC:"Los Angeles Chargers",LAR:"Los Angeles Rams",LV:"Las Vegas Raiders",MIA:"Miami Dolphins",MIN:"Minnesota Vikings",NE:"New England Patriots",NO:"New Orleans Saints",NYG:"New York Giants",
  NYJ:"New York Jets",PHI:"Philadelphia Eagles",PIT:"Pittsburgh Steelers",SEA:"Seattle Seahawks",SF:"San Francisco 49ers",TB:"Tampa Bay Buccaneers",TEN:"Tennessee Titans",WAS:"Washington Commanders"
 };
 const TEAM_CODES={LA:"LAR",WSH:"WAS",JAX:"JAC"};
 let feed=null,feedError="",lastFetch=0;
 async function loadDefenseFeed(season=2026){
  const year=Number(season)||2026,now=Date.now();
  if(feed?.season===year&&now-lastFetch<300000)return;
  if(!feed&&now-lastFetch<60000)return;
  lastFetch=now;feedError="";
  const filename="defense-vs-position-"+year+".json";
  const urls=["/data/"+filename,"https://raw.githubusercontent.com/ChuyChente/-gridiron-intel/main/data/"+filename];
  const errors=[];
  let fresh=null;
  for(const base of urls){
   try{
    const response=await fetch(base+"?v="+Math.floor(now/300000),{cache:"no-store"});
    if(!response.ok)throw Error("HTTP "+response.status);
    const body=await response.json();
    if(Number(body.season)!==year||!body.teams||Object.keys(body.teams).length<25)throw Error("Incomplete dataset");
    fresh=body;break;
   }catch(err){errors.push(String(err.message||err));}
  }
  if(fresh)feed=fresh;
  else {feedError="Website and public GitHub data unavailable: "+errors.join("; ");if(feed?.season!==year)feed=null;}
  render();
 }
 let selectedPosition="QB",selectedTeam="",teams=[];
 const byId=id=>document.getElementById(id);
 const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let lastGames=[];
 function rebuildTeams(){
  const map=new Map(Object.entries(FULL_LEAGUE).map(([code,name])=>[code,{id:"nfl:"+code,name,abbr:code}]));
  for(const game of lastGames)for(const t of [game.away,game.home]){
   if(!t?.id)continue;
   const code=TEAM_CODES[t.abbr]||t.abbr;
   if(!Object.prototype.hasOwnProperty.call(FULL_LEAGUE,code))continue;
   map.set(code,{id:String(t.id),name:t.name,abbr:code});
  }
  teams=[...map.values()].sort((a,b)=>a.name.localeCompare(b.name));
  const select=byId("proTeam");if(!select)return;
  const prior=teams.find(t=>t.id===selectedTeam);
  const previouslyChosenCode=prior?.abbr||(selectedTeam.startsWith("nfl:")?selectedTeam.slice(4):"");
  select.replaceChildren();
  const empty=document.createElement("option");empty.value="";empty.textContent="Choose a defense";select.add(empty);
  for(const t of teams){const option=document.createElement("option");option.value=t.id;option.textContent=t.name;select.add(option);}
  if(!teams.some(t=>t.id===selectedTeam)){selectedTeam=teams.find(t=>t.abbr===previouslyChosenCode)?.id||"";}
  select.value=selectedTeam;
  render();
 }
 function updateTeamChoices(games){
  lastGames=games||[];
  rebuildTeams();
  loadDefenseFeed(window.GridironNFLSeason||2026);
 }
 function render(){
  const metrics=byId("proMetrics"),note=byId("proDataStatus");
  if(!metrics||!note)return;
  metrics.replaceChildren();
  const current=teams.find(t=>t.id===selectedTeam);
  const heading=byId("proPositionTitle");
  if(heading)heading.textContent=({QB:"QUARTERBACK",RB:"RUNNING BACK",WR:"WIDE RECEIVER",TE:"TIGHT END"})[selectedPosition]+" ANALYSIS";
  const code=current?(TEAM_CODES[current.abbr]||current.abbr):null;
  const info=code&&feed?.teams?.[code];
  const rows=info?.positions?.[selectedPosition];
  const chip=document.querySelector(".pro-data-chip");
  if(chip)chip.textContent=rows?"PUBLISHED SEASON DATA":"DATA NOT YET LOADED";
  if(current&&rows)note.textContent=current.name+" · "+selectedPosition+" · "+info.games+" regular-season games analyzed. Data file updated "+feed.updated.slice(0,10)+". Based on completed games; newer games may not be included until nflverse publishes them.";
  else if(feedError)note.textContent="Historical data not available yet: "+feedError+". The daily dataset build must complete before statistics appear.";
  else note.textContent=current?current.name+" · "+selectedPosition+" · Loading available defensive statistics…":"Select a defense to examine its real opponent position allowances.";
  for(const [name,key,description] of positions[selectedPosition]){
   const card=document.createElement("article");card.className="pro-metric";
   const label=document.createElement("div");label.className="pro-metric-label";label.textContent=name;
   const value=document.createElement("strong");const actual=rows?.[key];const valid=actual!==undefined&&actual!==null&&Number.isFinite(Number(actual));
   value.textContent=valid?String(actual):"—";
   const desc=document.createElement("small");desc.textContent=description;
   const status=document.createElement("span");status.className="pro-metric-status";status.textContent=valid?"NFLVERSE · "+info.games+" GAMES":"DATA UNAVAILABLE";
   card.append(label,value,desc,status);metrics.append(card);
  }
  document.querySelectorAll("[data-pro-pos]").forEach(button=>{const active=button.dataset.proPos===selectedPosition;button.classList.toggle("selected",active);button.setAttribute("aria-pressed",String(active));});
 }
 function selectTeam(id){selectedTeam=String(id||"");const dropdown=byId("proTeam");if(dropdown){if([...dropdown.options].some(o=>o.value===selectedTeam))dropdown.value=selectedTeam;else selectedTeam="";}render();}
 function showGamePro(game){
  const side=byId("proGameBlock");if(!side)return;
  const title=side.querySelector("[data-pro-game-title]");
  if(title)title.textContent=game.away.name+" at "+game.home.name;
  const buttons=side.querySelector("[data-pro-game-teams]");
  if(!buttons)return;
  buttons.replaceChildren();
  for(const defense of [game.away,game.home]){
   const button=document.createElement("button");button.className="pro-game-button";button.type="button";
   button.textContent="Explore "+defense.name+" defense";
   button.addEventListener("click",()=>{selectTeam(defense.id);window.GridironOpenView?.("pro");const overlay=byId("overlay");if(overlay)overlay.classList.add("hidden");document.body.style.overflow="";history.replaceState(null,"",location.pathname+location.search+"#pro");});
   buttons.append(button);
  }
 }
 function init(){
  rebuildTeams();
  loadDefenseFeed(2026);
  byId("proTeam")?.addEventListener("change",e=>selectTeam(e.target.value));
  document.querySelectorAll("[data-pro-pos]").forEach(button=>button.addEventListener("click",()=>{selectedPosition=button.dataset.proPos;render();}));
  render();
 }
 window.GridironPro={updateTeams:updateTeamChoices,showGame:showGamePro,selectTeam};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();