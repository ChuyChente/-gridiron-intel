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
 const snapshot=window.GridironStatsSnapshot||null;
 let feed=snapshot?.defense?.schemaVersion===2?snapshot.defense:null,feedError="",lastFetch=0;
 let feedSource=feed?"bundled snapshot":"";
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
    if(Number(body.season)!==year||body.schemaVersion!==2||!body.teams||Object.keys(body.teams).length!==32)throw Error("Old or incomplete defensive dataset; trying updated source");
    fresh=body;break;
   }catch(err){errors.push(String(err.message||err));}
  }
  if(fresh){feed=fresh;feedSource="live published data";feedError="";}
  else {
   feedError="Live data not reachable: "+errors.join("; ");
   if(feed?.season!==year){feed=null;feedSource="";}
   else feedSource="bundled snapshot";
  }
  render();
 }
 let selectedPosition="QB",selectedTeam="",selectedWindow="season",selectedCode="",teams=[];
 let pressureFeed=snapshot?.pressure?.schemaVersion===1?snapshot.pressure:null,pressureError="",pressureLoading=false,pressureLastAttempt=0;
 let pressureSource=pressureFeed?"bundled snapshot":"";
 const PRESSURE_RAW="https://raw.githubusercontent.com/ChuyChente/-gridiron-intel/main/data/";
 async function loadPressure(season){
  const yr=Number(season)||2026,now=Date.now();
  if(pressureFeed?.season===yr && now-pressureLastAttempt<300000)return;
  if(pressureLoading || (pressureError&&now-pressureLastAttempt<60000))return;
  pressureLastAttempt=now;pressureLoading=true;pressureError="";
  const path="team-pressure-turnovers-"+yr+".json";
  const attempts=["/data/"+path,PRESSURE_RAW+path];
  const problems=[];
  try{
   for(const base of attempts){
    try{
     const response=await fetch(base+"?v="+Math.floor(now/300000),{cache:"no-store"});
     if(!response.ok)throw Error("HTTP "+response.status);
     const data=await response.json();
     if(Number(data.season)!==yr||data.schemaVersion!==1||Object.keys(data.teams||{}).length!==32)throw Error("Dataset incomplete");
     pressureFeed=data;pressureSource="live published data";pressureError="";break;
    }catch(error){problems.push(String(error.message||error));}
   }
   if(pressureFeed?.season!==yr){pressureFeed=null;pressureSource="";pressureError="Pressure data unavailable: "+problems.join("; ");}
   else if(problems.length){pressureSource="bundled snapshot";pressureError="Live updates unavailable. Showing the last published snapshot.";}
  }finally{pressureLoading=false;render();}
 }
 function numberText(value,decimals=1){
  return value==null||!Number.isFinite(Number(value))?"—":Number(value).toLocaleString("en-US",{maximumFractionDigits:decimals});
 }
 function renderTeamPressure(metrics,deep,note,chip,current,code,windowLabel){
  const available=pressureFeed?.teams?.[code];
  const year=Number(window.GridironNFLSeason||2026);
  if(chip)chip.textContent=available?"PUBLISHED TEAM STATS":"DATA UNAVAILABLE";
  if(!available){
   note.textContent=current?(pressureError||"Loading season sacks and interceptions for "+current.name+"…"):"Choose an NFL team to inspect sacks and interceptions.";
   const para=document.createElement("p");
   para.textContent=pressureError||"Team pressure and interception breakdown will appear when the source data loads.";
   deep?.append(para);
   if(current&&!pressureLoading)void loadPressure(year);
   return;
  }
  const off=available.offense,def=available.defense;
  const windowMap={season:0,last5:5,last3:3};
  const recent=windowMap[selectedWindow];
  const segment=(arr)=>recent?arr.slice(-recent):arr;
  const totals=(arr,key)=>segment(arr).reduce((sum,g)=>sum+(Number(g[key])||0),0);
  const perGame=(arr,key)=>{
   const chosen=segment(arr);
   return chosen.length?totals(arr,key)/chosen.length:null;
  };
  const seasonTotals=selectedWindow==="season";
  const report=[
   {name:"SACKS MADE",group:def,key:"sacksMade",rankKey:"sacksMadePgRankMost",desc:"Sacks suffered by opponents when facing this team's defense"},
   {name:"INTERCEPTIONS FORCED",group:def,key:"interceptionsForced",rankKey:"interceptionsForcedPgRankMost",desc:"Passes intercepted against opposing offenses"},
   {name:"SACKS ALLOWED",group:off,key:"sacksAllowed",rankKey:"sacksAllowedPgRankMost",desc:"Times this team's offense has had its passers sacked"},
   {name:"INTERCEPTIONS THROWN",group:off,key:"interceptionsThrown",rankKey:"interceptionsThrownPgRankMost",desc:"Interceptions thrown by this team's passers"}
  ];
  if(chip)chip.textContent=windowLabel.toUpperCase()+" · "+pressureFeed.throughWeek+" WKS";
  note.textContent=current.name+" · "+year+" season through Week "+pressureFeed.throughWeek+" · "+windowLabel+" · "+pressureSource+" (published "+String(pressureFeed.updated||"").slice(0,10)+"). Defensive and offensive categories are separated.";
  for(const item of report){
   const container=document.createElement("article");container.className="pro-metric pro-pressure-metric";
   const label=document.createElement("div");label.className="pro-metric-label";label.textContent=item.name;
   const total=document.createElement("strong");total.textContent=numberText(totals(item.group.weekly,item.key),0);
   const detail=document.createElement("small");detail.textContent=numberText(perGame(item.group.weekly,item.key),2)+" per game · "+segment(item.group.weekly).length+" games";
   const explanation=document.createElement("span");explanation.className="pro-pressure-explain";explanation.textContent=item.desc;
   const rank=document.createElement("span");rank.className="pro-metric-status";
   rank.textContent=seasonTotals?"#"+item.group[item.rankKey]+" MOST / 32 TEAMS · SEASON":"RECENT-GAME SAMPLE · "+windowLabel.toUpperCase();
   container.append(label,total,detail,explanation,rank);metrics.append(container);
  }
  if(!deep)return;
  const header=document.createElement("div");header.className="pro-deep-header";
  const h=document.createElement("h3");h.textContent=current.name+" — Sacks & Interceptions";
  const summary=document.createElement("p");summary.textContent="Compare defensive pressure and turnovers with offensive pass protection. The same team can have high sacks made AND high sacks allowed. Figures are team totals, not individual defender attribution.";
  header.append(h,summary);deep.append(header);
  const panels=document.createElement("div");panels.className="pro-depth-summary";
  const snap=[
   ["DEFENSE LAST 5 SACKS/G",numberText(def.last5?.sacksMade,2)],
   ["DEFENSE LAST 5 INT/G",numberText(def.last5?.interceptionsForced,2)],
   ["OFFENSE LAST 5 SACKS ALLOWED/G",numberText(off.last5?.sacksAllowed,2)],
   ["OFFENSE LAST 5 INT THROWN/G",numberText(off.last5?.interceptionsThrown,2)]
  ];
  for(const [name,val] of snap){const box=document.createElement("div");box.className="pro-depth-stat";const nameNode=document.createElement("small");nameNode.textContent=name;const figure=document.createElement("strong");figure.textContent=val;box.append(nameNode,figure);panels.append(box);}
  deep.append(panels);
  function gameLog(title,arr,teamIsOffense){
   const area=document.createElement("div");area.className="pro-weekly-wrap";
   const sectionTitle=document.createElement("h4");sectionTitle.textContent=title;area.append(sectionTitle);
   const wrap=document.createElement("div");wrap.className="pro-weekly-scroll";
   const table=document.createElement("table");table.className="pro-weekly-table pro-team-pressure-table";
   const thead=document.createElement("thead");const hrow=document.createElement("tr");
   for(const label of ["WEEK","OPPONENT",teamIsOffense?"SACKS ALLOWED":"SACKS MADE",teamIsOffense?"INT THROWN":"INT FORCED",...(teamIsOffense?["PASSERS"]:[])]){
    const th=document.createElement("th");th.textContent=label;hrow.append(th);
   }
   thead.append(hrow);table.append(thead);
   const body=document.createElement("tbody");
   for(const entry of [...segment(arr)].reverse()){
    const row=document.createElement("tr");
    for(const cell of ["W"+entry.week,entry.opponent,teamIsOffense?entry.sacksAllowed:entry.sacksMade,teamIsOffense?entry.interceptionsThrown:entry.interceptionsForced]){
     const td=document.createElement("td");td.textContent=cell==null?"—":String(cell);row.append(td);
    }
    if(teamIsOffense){
     const td=document.createElement("td");
     const details=document.createElement("details");details.className="pro-player-details";
     const label=document.createElement("summary");label.textContent="Passer breakdown";details.append(label);
     if(entry.players?.length){for(const p of entry.players){const line=document.createElement("p");line.textContent=p.name+" · "+p.sacksAllowed+" sacks · "+p.interceptionsThrown+" INT";details.append(line);}}
     else{const line=document.createElement("p");line.textContent="No individual sacks or interceptions listed";details.append(line);}
     td.append(details);row.append(td);
    }
    body.append(row);
   }
   table.append(body);wrap.append(table);area.append(wrap);deep.append(area);
  }
  gameLog("DEFENSE — SACKS MADE & INTERCEPTIONS FORCED BY WEEK",def.weekly,false);
  gameLog("OFFENSE — SACKS ALLOWED & INTERCEPTIONS THROWN BY WEEK",off.weekly,true);
  const disclosure=document.createElement("p");disclosure.className="pro-method";
  disclosure.textContent="Source: "+pressureFeed.source+"; "+pressureFeed.methodology+" Last-three and last-five views select completed games, not calendar weeks. Numbers may differ from official team box scores if upstream records or player attributions are revised. Rankings are season-wide (1 means MOST, not best).";
  deep.append(disclosure);
 }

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
  const previouslyChosenCode=prior?.abbr||selectedCode||(selectedTeam.startsWith("nfl:")?selectedTeam.slice(4):"");
  select.replaceChildren();
  const empty=document.createElement("option");empty.value="";empty.textContent="Choose a defense";select.add(empty);
  for(const t of teams){const option=document.createElement("option");option.value=t.id;option.textContent=t.name;select.add(option);}
  if(!teams.some(t=>t.id===selectedTeam)){
   selectedTeam=teams.find(t=>t.abbr===previouslyChosenCode)?.id||teams[0]?.id||"";
  }
  selectedCode=teams.find(t=>t.id===selectedTeam)?.abbr||"";
  select.value=selectedTeam;
  render();
 }
 function updateTeamChoices(games){
  lastGames=games||[];
  rebuildTeams();
  loadDefenseFeed(window.GridironNFLSeason||2026);
  loadPressure(window.GridironNFLSeason||2026);
 }
 function render(){
  const metrics=byId("proMetrics"),note=byId("proDataStatus"),deep=byId("proDeepDive");
  if(!metrics||!note)return;
  metrics.replaceChildren();
  if(deep)deep.replaceChildren();
  const current=teams.find(t=>t.id===selectedTeam);
  const heading=byId("proPositionTitle");
  if(heading)heading.textContent=selectedPosition==="TEAM"?"TEAM SACKS & INTERCEPTIONS":({QB:"QUARTERBACK",RB:"RUNNING BACK",WR:"WIDE RECEIVER",TE:"TIGHT END"})[selectedPosition]+" ANALYSIS";
  const code=current?(TEAM_CODES[current.abbr]||current.abbr):null;
  if(selectedPosition==="TEAM"){
   const windowLabel=selectedWindow==="season"?"Full season":selectedWindow==="last5"?"Last 5 games":"Last 3 games";
   document.querySelectorAll("[data-pro-pos]").forEach(button=>{
    const active=button.dataset.proPos===selectedPosition;
    button.classList.toggle("selected",active);
    button.setAttribute("aria-pressed",String(active));
   });
   document.querySelectorAll("[data-pro-window]").forEach(button=>{
    const active=button.dataset.proWindow===selectedWindow;
    button.classList.toggle("selected",active);
    button.setAttribute("aria-pressed",String(active));
   });
   renderTeamPressure(metrics,deep,note,document.querySelector(".pro-data-chip"),current,code,windowLabel);
   return;
  }
  const info=code&&feed?.teams?.[code];
  const season=info?.positions?.[selectedPosition];
  const rows=selectedWindow==="season"?season:season?.[selectedWindow];
  const windowLabel=selectedWindow==="season"?"Full season":selectedWindow==="last5"?"Last 5 games":"Last 3 games";
  const chip=document.querySelector(".pro-data-chip");
  if(chip)chip.textContent=rows?"PUBLISHED "+windowLabel.toUpperCase()+" DATA":"NO VERIFIED DATA";
  const fresh=feed?.updated&&Number.isFinite(Date.parse(feed.updated))&&Date.now()-Date.parse(feed.updated)<8*86400000;
  if(current&&rows){
   note.textContent=current.name+" · "+selectedPosition+" · "+windowLabel+" · "+info.games+" games · Through Week "+info.throughWeek+" · "+feedSource+" (source updated "+feed.updated.slice(0,10)+")."+(fresh?"":" Data may be out of date.")+" Combined opponent position totals, not single-player averages.";
  }else if(feedError){
   note.textContent="Unable to retrieve the detailed dataset: "+feedError+"; older/incomplete values will not be presented as verified.";
  }else note.textContent=current?"Loading detailed league data for "+current.name+"…":"Select a defense to see verified per-game position-group averages.";
  for(const [name,key,description,suffix] of positions[selectedPosition]){
   const card=document.createElement("article");card.className="pro-metric";
   const label=document.createElement("div");label.className="pro-metric-label";label.textContent=name;
   const value=document.createElement("strong");const raw=rows?.[key];
   const valid=raw!==undefined&&raw!==null&&Number.isFinite(Number(raw));
   value.textContent=valid?String(raw)+(suffix||""):"—";
   const desc=document.createElement("small");desc.textContent=description;
   const status=document.createElement("span");status.className="pro-metric-status";
   status.textContent=valid?windowLabel.toUpperCase()+" · SOURCE: NFLVERSE":"NOT PROVIDED BY SOURCE";
   card.append(label,value,desc,status);metrics.append(card);
  }
  document.querySelectorAll("[data-pro-pos]").forEach(button=>{
   const active=button.dataset.proPos===selectedPosition;
   button.classList.toggle("selected",active);
   button.setAttribute("aria-pressed",String(active));
  });
  document.querySelectorAll("[data-pro-window]").forEach(button=>{
   const active=button.dataset.proWindow===selectedWindow;
   button.classList.toggle("selected",active);
   button.setAttribute("aria-pressed",String(active));
  });
  if(!deep)return;
  if(!season||!info){
   const msg=document.createElement("p");msg.textContent=feedError?"Detailed game statistics unavailable. "+feedError:"Detailed opponent logs appear after data loads and a team is selected.";
   deep.append(msg);return;
  }
  const primary=season.primaryKey;
  const leagueAvg=season.leagueAverageYardsPg;
  const leagueRank=season.leagueRankMostAllowed;
  const currentAvg=season[primary];
  const recent3=season.last3?.[primary],recent5=season.last5?.[primary];
  const codeLabel=({QB:"quarterbacks",RB:"running backs",WR:"wide receivers",TE:"tight ends"})[selectedPosition];
  const intro=document.createElement("div");intro.className="pro-deep-header";
  intro.innerHTML='<div><span class="pro-kicker">SCOUTING REPORT / OPPONENT PRODUCTION</span><h3>'+safe(current.name)+' vs '+safe(codeLabel)+'</h3><p>Statistics are the total for ALL opposing '+safe(codeLabel)+' combined in each game, not the expected output of one player. Game lists and seasonal ranks use published regular-season player stats.</p></div>';
  deep.append(intro);
  const summary=document.createElement("div");summary.className="pro-depth-summary";
  const depth=[
    ["FULL SEASON AVG",currentAvg==null?"—":currentAvg+" YDS/G",info.games+" games"],
    ["LAST 3 GAMES",recent3==null?"—":recent3+" YDS/G","Position-group yards"],
    ["LAST 5 GAMES",recent5==null?"—":recent5+" YDS/G","Position-group yards"],
    ["LEAGUE AVG",leagueAvg==null?"—":leagueAvg+" YDS/G","32 defenses; unweighted mean"],
    ["MOST YARDS ALLOWED RANK",leagueRank==null?"—":"#"+leagueRank+" / 32","#1 allows most, not best"]
  ];
  for(const [name,value,help] of depth){
   const item=document.createElement("div");item.className="pro-depth-stat";
   const label=document.createElement("small");label.textContent=name;
   const strong=document.createElement("strong");strong.textContent=value;
   const note=document.createElement("span");note.textContent=help;item.append(label,strong,note);summary.append(item);
  }
  deep.append(summary);
  const explanation=document.createElement("p");explanation.className="pro-depth-explain";
  const comparison=season.vsLeagueAveragePct;
  explanation.textContent="This defense has allowed "+(comparison==null?"an unavailable comparison":Math.abs(comparison)+"% "+(comparison>0?"more":comparison<0?"fewer":"the same number of")+" "+codeLabel+" yards/game than the league average")+" (season). Median single-game allowance: "+season.medianYards+" yards. Low: "+season.lowestYards+". High: "+season.highestYards+".";
  deep.append(explanation);
  if(selectedPosition==="WR"||selectedPosition==="TE"||selectedPosition==="RB"){
   const distinction=document.createElement("p");distinction.className="pro-stat-definition";
   distinction.textContent="Important: "+selectedPosition+" receiving yards are only the yards caught by players listed at that position. This is not the defense's total passing yards allowed. Across QB/RB/WR/TE the dataset records "+info.allPositionReceivingYardsPg+" receiving yards per game; opposing QB passing total is "+info.allPositionPassingYardsPg+" per game. The player-stat source has a passing-versus-receiving reconciliation difference of "+(info.passingReceivingReconciliationGapPg==null?"unknown":info.passingReceivingReconciliationGapPg+" yards per game")+". Some differences can arise from unusual position assignments or NFL accounting rules.";
   deep.append(distinction);
  }
  const table=document.createElement("div");table.className="pro-weekly-wrap";
  const label=document.createElement("h4");label.textContent="EVERY COMPLETED OPPONENT GAME · "+selectedPosition+" POSITION PRODUCTION";
  table.append(label);
  const hint=document.createElement("p");hint.textContent="Values are combined across ALL opposing "+codeLabel+". This table makes it possible to audit the season average and spot outliers.";
  table.append(hint);
  const scroll=document.createElement("div");scroll.className="pro-weekly-scroll";
  const grid=document.createElement("table");grid.className="pro-weekly-table";
  const header=document.createElement("thead");
  header.innerHTML="<tr><th>WEEK</th><th>OPPONENT</th><th>GROUP YARDS</th><th>CATCHES</th><th>TARGETS</th><th>RUSHES</th><th>PASS ATT.</th><th>TDs</th><th>PLAYER BREAKDOWN</th></tr>";
  grid.append(header);
  const tbody=document.createElement("tbody");
  const values=[...(season.weekly||[])].sort((x,y)=>y.week-x.week);
  for(const entry of values){
   const tr=document.createElement("tr");
   for(const val of ["W"+entry.week,entry.opponent,entry.yards,entry.receptions,entry.targets,entry.carries,entry.passingAttempts,entry.tds]){
    const cell=document.createElement("td");cell.textContent=val==null?"—":String(val);tr.append(cell);
   }
   const cell=document.createElement("td");
   const detail=document.createElement("details");detail.className="pro-player-details";
   const trigger=document.createElement("summary");trigger.textContent="View players ("+(entry.players?.length||0)+")";detail.append(trigger);
   if(Array.isArray(entry.players)&&entry.players.length){
    const list=document.createElement("ul");list.className="pro-opponent-players";
    for(const player of entry.players){
     const line=document.createElement("li");
     const name=document.createElement("strong");name.textContent=player.name||"Unknown player";
     const yards=document.createElement("span");yards.textContent=player.yards+" yards";
     const meta=document.createElement("small");
     meta.textContent=selectedPosition==="QB"?"Attempts: "+(player.passAttempts??"—"):selectedPosition==="RB"?"Carries: "+(player.carries??"—")+" · Targets: "+(player.targets??"—"):"Catches: "+(player.receptions??"—")+" · Targets: "+(player.targets??"—");
     line.append(name,yards,meta);list.append(line);
    }
    detail.append(list);
   }else{
    const msg=document.createElement("p");msg.textContent="Player-level details not available for this source update.";detail.append(msg);
   }
   cell.append(detail);tr.append(cell);
   tbody.append(tr);
  }
  grid.append(tbody);scroll.append(grid);table.append(scroll);deep.append(table);
  const method=document.createElement("div");method.className="pro-method";
  method.textContent="Method: One player-game row is allocated to its listed opposing defense, regular-season week, and QB/RB/WR/TE position. We add production from every player at the selected position, then divide by that defense's "+info.games+" recorded games. The last 3 and last 5 use the same method. If a metric is missing from the source, it is shown as unavailable—not zero. Data source: nflverse weekly player stats; coverage through Week "+feed.throughWeek+". Position labels and advanced metrics may not match different providers' accounting conventions.";
  deep.append(method);
 }
 function selectTeam(id){selectedTeam=String(id||"");const dropdown=byId("proTeam");if(dropdown){if([...dropdown.options].some(o=>o.value===selectedTeam))dropdown.value=selectedTeam;else selectedTeam="";}selectedCode=teams.find(t=>t.id===selectedTeam)?.abbr||"";render();}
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
  loadDefenseFeed(window.GridironNFLSeason||2026);
  loadPressure(window.GridironNFLSeason||2026);
  byId("proTeam")?.addEventListener("change",e=>selectTeam(e.target.value));
  byId("proRefreshStats")?.addEventListener("click",()=>{
   lastFetch=0;pressureLastAttempt=0;pressureError="";feedError="";
   const year=window.GridironNFLSeason||2026;
   const status=byId("proDataStatus");if(status)status.textContent="Checking published NFL data…";
   void loadDefenseFeed(year);
   void loadPressure(year);
  });
  document.querySelectorAll("[data-pro-pos]").forEach(button=>button.addEventListener("click",()=>{selectedPosition=button.dataset.proPos;render();}));
  document.querySelectorAll("[data-pro-window]").forEach(button=>button.addEventListener("click",()=>{selectedWindow=button.dataset.proWindow;render();}));
  document.querySelectorAll("[data-open-pro-team]").forEach(link=>link.addEventListener("click",()=>{selectedPosition="TEAM";render();}));

  render();
 }
 window.GridironPro={updateTeams:updateTeamChoices,showGame:showGamePro,selectTeam,openTeamDefense:()=>{
   selectedPosition="TEAM";render();byId("pro-workspace")?.scrollIntoView({block:"start",behavior:"smooth"});
  }};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();