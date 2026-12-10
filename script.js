const API="https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const DEFAULT_SEASON=2026;
const CALENDAR_URL=API+"/scoreboard";
const el=id=>document.getElementById(id);
const state={season:DEFAULT_SEASON,seasonType:2,week:1,calendar:[],games:[],filter:"all",request:0};
const safe=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function kickoff(date){return new Date(date).toLocaleString(undefined,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});}
function status(event){const name=event.status?.type?.name||"";if(name.includes("IN_PROGRESS")||event.status?.type?.state==="in")return"live";if(name.includes("FINAL")||event.status?.type?.state==="post")return"final";return"upcoming";}
function team(row){const t=row?.team||{};return{id:t.id,abbr:t.abbreviation||"NFL",name:t.displayName||"Unknown Team",record:row.records?.[0]?.summary||"Record unavailable",score:row.score??"—"};}
function eventToGame(event){const contest=event.competitions?.[0]||{};const rows=contest.competitors||[];const home=rows.find(c=>c.homeAway==="home");const away=rows.find(c=>c.homeAway==="away");if(!home||!away)return null;return{id:String(event.id),date:event.date,kickoff:kickoff(event.date),status:status(event),statusText:event.status?.type?.shortDetail||"Scheduled",home:team(home),away:team(away),venue:contest.venue?.fullName||"Venue not listed",broadcast:contest.broadcasts?.flatMap(b=>b.names||[])?.join(", ")||"Not listed"};}
function teamHTML(t){return `<div class="team"><div class="teamInfo"><div class="abbr">${safe(t.abbr)}</div><div style="min-width:0"><div class="teamName">${safe(t.name)}</div><div class="record">${safe(t.record)}</div></div></div><span class="score">${safe(t.score)}</span></div>`;}
function render(){const games=state.games.filter(g=>state.filter==="all"||g.status===state.filter);el("games").textContent=state.games.length;el("live").textContent=state.games.filter(g=>g.status==="live").length;el("final").textContent=state.games.filter(g=>g.status==="final").length;const grid=el("grid");grid.replaceChildren();if(!games.length){grid.innerHTML='<div class="placeholder">No matchups found for this filter and week. Select another filter or week.</div>';return;}games.forEach(g=>{const card=document.createElement("article");card.className="game";card.tabIndex=0;card.role="button";card.setAttribute("aria-label",g.away.name+" at "+g.home.name+" matchup details");card.innerHTML=`<div class="meta"><span>${safe(g.kickoff)}</span><span class="pill ${g.status}">${safe(g.statusText)}</span></div>${teamHTML(g.away)}${teamHTML(g.home)}<div class="bottom"><span>${safe(g.venue)}</span><span class="action">VIEW REPORT ↗</span></div>`;card.addEventListener("click",()=>openGame(g));card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openGame(g);}});grid.append(card);});}
async function loadGames(){const id=++state.request;el("grid").innerHTML='<div class="placeholder">Loading this week’s NFL games…</div>';el("dataStatus").textContent="LOADING";try{const response=await fetch(`${API}/scoreboard?dates=${state.season}&seasontype=${state.seasonType}&week=${state.week}`,{cache:"no-store"});if(!response.ok)throw Error("HTTP "+response.status);const data=await response.json();if(id!==state.request)return;state.games=(data.events||[]).map(eventToGame).filter(Boolean).sort((a,b)=>new Date(a.date)-new Date(b.date));el("dataStatus").textContent="CONNECTED";el("updated").textContent="Updated "+new Date().toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});render();}catch(error){if(id!==state.request)return;state.games=[];el("dataStatus").textContent="OFFLINE";el("updated").textContent="Feed unavailable";el("games").textContent=el("live").textContent=el("final").textContent="—";el("grid").innerHTML='<div class="placeholder">Could not connect to the ESPN scoreboard. Verify your internet connection or try Refresh. This feed is unofficial and may change.</div>';console.error("Scoreboard failed",error);}}
const entry=(name,value)=>`<div class="entry"><span>${safe(name)}</span><b>${safe(value)}</b></div>`;
const panel=(title,body)=>`<section class="panel"><h3>${safe(title)}</h3>${body}</section>`;
function showModal(){el("overlay").classList.remove("hidden");document.body.style.overflow="hidden";}
function hideModal(){el("overlay").classList.add("hidden");document.body.style.overflow="";}
function renderMatchupLeaders(summary,game){
 const byStat=[];
 const validPlayer=(p)=>{
  if(!p||typeof p!=="object")return null;
  const athlete=p.athlete||p.player;
  const name=athlete?.displayName||athlete?.fullName||athlete?.name;
  const raw=p.displayValue??p.value??p.statistics?.[0]?.displayValue;
  if(!name||raw==null||String(raw).trim()===""||String(raw)==="—")return null;
  return {name:String(name),value:String(raw)};
 };
 const visit=(node,depth=0)=>{
  if(!node||depth>5)return;
  if(Array.isArray(node)){node.forEach(n=>visit(n,depth+1));return;}
  if(typeof node!=="object")return;
  if(Array.isArray(node.leaders)){
   const matches=node.leaders.map(validPlayer).filter(Boolean);
   if(matches.length)byStat.push({label:node.displayName||node.name||"Game leaders",rows:matches});
   else visit(node.leaders,depth+1);
  }
 };
 visit(summary.leaders||[]);
 // ESPN sometimes publishes the leaders inside the competition instead of at top level.
 if(!byStat.length)visit(summary.header?.competitions?.[0]?.leaders||[]);
 if(byStat.length)return byStat.slice(0,8).map(group=>
  panel(group.label,group.rows.slice(0,5).map(player=>entry(player.name,player.value)).join(""))
 ).join("");
 const status=game?.status||"upcoming";
 const message=status==="upcoming"?
 "Game leaders will appear after kickoff once ESPN publishes player statistics. Use the Player Leaders tab for season rankings.":
 "ESPN has not published individual game leaders for this matchup. Use the Player Leaders tab for season rankings.";
 return panel("Game player leaders","<p>"+message+"</p>");
}
async function openGame(game,changeUrl=true){showModal();el("dialogTitle").textContent=game.away.abbr+" @ "+game.home.abbr;el("report").innerHTML='<div class="placeholder">Loading scouting report…</div>';if(changeUrl)history.replaceState(null,"",`#game=${encodeURIComponent(game.id)}&season=${state.season}&type=${state.seasonType}&week=${state.week}`);let summary={};try{const response=await fetch(`${API}/summary?event=${encodeURIComponent(game.id)}`);if(response.ok)summary=await response.json();}catch(error){console.warn("Game detail data unavailable",error);}if(el("overlay").classList.contains("hidden"))return;const competition=summary.header?.competitions?.[0]||{};const scoreboard=`<div class="versus"><div><strong>${safe(game.away.abbr)}</strong><small>${safe(game.away.name)}</small><small>${safe(game.away.record)}</small></div><div><strong>${safe(game.away.score)} : ${safe(game.home.score)}</strong><small>${safe(game.statusText)}</small></div><div><strong>${safe(game.home.abbr)}</strong><small>${safe(game.home.name)}</small><small>${safe(game.home.record)}</small></div></div>`;const info=panel("Game information",entry("Kickoff",game.kickoff)+entry("Venue",game.venue)+entry("Broadcast",game.broadcast)+entry("Game status",game.statusText));const overviewHTML=panel("Matchup overview",entry("Away team",game.away.name)+entry("Home team",game.home.name)+entry("Venue",game.venue));const teamPanels=(summary.boxscore?.teams||[]).map(t=>panel(t.team?.displayName||"Team statistics",(t.statistics||[]).slice(0,12).map(s=>entry(s.label||s.name,s.displayValue||s.value)).join("")||"<p>No box-score statistics yet.</p>")).join("");const injuries=summary.injuries||[];let injuryHTML="<p>Injury listings aren't available in this game feed. Confirm final statuses with official NFL or team injury reports.</p>";if(injuries.length){injuryHTML=injuries.map(group=>{const players=group.injuries||[];return`<h4>${safe(group.team?.displayName||"Team")}</h4>`+players.slice(0,12).map(p=>entry(p.athlete?.displayName||"Player",p.status||p.type?.description||"Listed")).join("");}).join("");}const leaders=renderMatchupLeaders(summary,game);const notes=panel("Scouting notes","<p>Compare team production, player output and injury status using the available data above. Not all advanced metrics are available in this first release.</p><p class='smallNote'>Data from ESPN's unofficial public feed. Statistics and injury updates may be incomplete or delayed.</p>");el("report").innerHTML=scoreboard+`<div class="reportGrid">${info}${overviewHTML}${teamPanels||panel("Team comparison","<p>Box-score data typically becomes available once the game begins. Pre-game advanced team rankings are planned for a later release.</p>")}${panel("Injury tracker",injuryHTML)}${leaders}${notes}</div>`; }
function setSeasonLabel(){const tag=document.querySelector(".tag");if(tag)tag.textContent=state.season+" SEASON";}
function entriesFromFeed(data){
 const seasons=data.leagues?.[0]?.calendar||[];
 const result=[];
 for(const seasonType of [1,2,3]){
  const category=seasons.find(c=>Number(c.value)===seasonType);
  for(const item of category?.entries||[]){
   const week=Number(item.value);
   if(!Number.isInteger(week))continue;
   result.push({type:seasonType,week,label:(seasonType===1?"Preseason · ":seasonType===3?"Playoffs · ":"")+item.label,start:Date.parse(item.startDate),end:Date.parse(item.endDate)});
  }
 }
 return result;
}
function chooseCurrentEntry(entries,now=Date.now()){
 if(!entries.length)return null;
 const current=entries.find(x=>Number.isFinite(x.start)&&Number.isFinite(x.end)&&now>=x.start&&now<x.end);
 if(current)return current;
 const later=entries.filter(x=>Number.isFinite(x.start)&&x.start>now).sort((a,b)=>a.start-b.start);
 if(later.length)return later[0];
 return [...entries].filter(x=>Number.isFinite(x.start)).sort((a,b)=>b.start-a.start)[0]||entries[0];
}
function updateWeekOptions(){
 const control=el("week");control.replaceChildren();
 for(const entry of state.calendar){
  const option=document.createElement("option");option.value=entry.type+":"+entry.week;option.textContent=entry.label;control.append(option);
 }
 control.value=state.seasonType+":"+state.week;
}
async function updateScheduleContext(preferHash=true){
 const response=await fetch(CALENDAR_URL,{cache:"no-store"});
 if(!response.ok)throw Error("Could not load the NFL calendar");
 const data=await response.json();
 const season=Number(data.leagues?.[0]?.season?.year||data.season?.year);
 if(Number.isInteger(season)&&season>2000)state.season=season;
 state.calendar=entriesFromFeed(data);
 const hash=new URLSearchParams(location.hash.slice(1));
 const requestedSeason=Number(hash.get("season"));
 const requestedType=Number(hash.get("type"));
 const requestedWeek=Number(hash.get("week"));
 const validTypes=[1,2,3];
 const requestedEntry=preferHash&&(!hash.has("season")||requestedSeason===state.season)&&validTypes.includes(requestedType)&&state.calendar.find(e=>e.type===requestedType&&e.week===requestedWeek);
 const selected=requestedEntry||chooseCurrentEntry(state.calendar);
 if(preferHash&&requestedEntry&&hash.has("season"))state.season=requestedSeason;
 if(selected){state.seasonType=selected.type;state.week=selected.week;}
 else{state.seasonType=2;state.week=1;state.calendar=Array.from({length:18},(_,i)=>({type:2,week:i+1,label:"Week "+(i+1)}));}
 setSeasonLabel();updateWeekOptions();
}

const LEADER_FEED="https://site.api.espn.com/apis/site/v3/sports/football/nfl/leaders";
const leaderAliases={passingYards:["passingYards"],passingTouchdowns:["passingTouchdowns"],rushingYards:["rushingYards"],rushingTouchdowns:["rushingTouchdowns"],receivingYards:["receivingYards"],receivingTouchdowns:["receivingTouchdowns"],totalTackles:["totalTackles","tackles"],sacks:["sacks"],interceptions:["interceptions","defensiveInterceptions"]};
let leaderCategories=[],loadedLeadersSeason=0,leaderRequest=0;
function getLeaderCategories(data){const root=data.leaders||data;return Array.isArray(root)?root:Array.isArray(root.categories)?root.categories:Array.isArray(data.categories)?data.categories:[];}
function showLeaderCategory(){
 const key=el("leaderCategory").value,aliases=leaderAliases[key]||[key],grid=el("leaderGrid");grid.replaceChildren();
 const category=leaderCategories.find(c=>aliases.some(name=>String(c.name).toLowerCase()===name.toLowerCase()));
 if(!category){el("leadersStatus").textContent="This category is unavailable from ESPN.";grid.innerHTML='<div class="placeholder">No stats for that category. Try selecting a different statistic.</div>';return;}
 el("leadersStatus").textContent=(category.displayName||category.name)+" · "+state.season+" season";
 const rows=(category.leaders||[]).filter(p=>p&&p.athlete);
 if(!rows.length){grid.innerHTML='<div class="placeholder">No players have been listed in this category yet.</div>';return;}
 rows.forEach((p,i)=>{
  const card=document.createElement("div");card.className="leaderCard";
  const athlete=p.athlete||{},team=athlete.team||p.team||{};
  card.innerHTML='<span class="leaderRank">#'+(i+1)+'</span><div class="leaderIdentity"><strong>'+safe(athlete.displayName||athlete.fullName||"Unknown player")+'</strong><small>'+safe(team.abbreviation||team.displayName||"NFL")+'</small></div><span class="leaderNumber">'+safe(p.displayValue??p.value??"—")+'</span>';
  grid.append(card);
 });
}
async function loadLeaders(force=false){
 if(!force&&loadedLeadersSeason===state.season&&leaderCategories.length){showLeaderCategory();return;}
 const request=++leaderRequest;
 el("leadersStatus").textContent="Loading "+state.season+" NFL leaders…";
 el("leaderGrid").innerHTML='<div class="placeholder">Loading player rankings…</div>';
 try{
  const response=await fetch(LEADER_FEED+"?season="+encodeURIComponent(state.season)+"&seasontype=2",{cache:"no-store"});
  if(!response.ok)throw Error("HTTP "+response.status);
  const data=await response.json();
  if(request!==leaderRequest)return;
  const categories=getLeaderCategories(data).filter(c=>Array.isArray(c.leaders));
  if(!categories.length)throw Error("No leader categories returned");
  leaderCategories=categories;loadedLeadersSeason=state.season;showLeaderCategory();
 }catch(error){
  if(request!==leaderRequest)return;
  console.warn("Leader feed failed",error);
  el("leadersStatus").textContent="Live player rankings unavailable.";
  el("leaderGrid").innerHTML='<div class="placeholder">The NFL leaders feed is unavailable right now. Try Refresh leaders, or <a href="https://www.espn.com/nfl/stats/player" target="_blank" rel="noopener noreferrer" style="color:var(--lime)">view NFL leaders on ESPN</a>.</div>';
 }
}
function setPage(view,updateUrl=true){
 if(!["matchups","leaders","about"].includes(view))view="matchups";
 document.querySelectorAll("[data-view]").forEach(a=>a.classList.toggle("active",a.dataset.view===view));
 for(const id of ["matchups","leaders","about"])el(id).classList.toggle("hidden",id!==view);
 document.querySelector(".stats").classList.toggle("hidden",view!=="matchups");
 document.querySelector(".select").classList.toggle("hidden",view!=="matchups");
 document.querySelector(".intro h1").textContent=view==="leaders"?"Player Leaders":view==="about"?"About Gridiron Intel":"Weekly Matchups";
 document.querySelector(".intro p").textContent=view==="leaders"?"NFL season-long player rankings across key statistical categories.":view==="about"?"Football analysis and data sources.":"Every game. One dashboard. Click a matchup for the full available breakdown.";
 if(updateUrl)history.replaceState(null,"",location.pathname+location.search+(view==="matchups"?"":"#"+view));
 if(view==="leaders")loadLeaders();
}
function setupLeaders(){
 document.querySelectorAll("[data-view]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();setPage(a.dataset.view);}));
 el("leaderCategory").addEventListener("change",showLeaderCategory);
 el("leadersRefresh").addEventListener("click",()=>loadLeaders(true));
 if(location.hash==="#leaders")setPage("leaders",false);
 else if(location.hash==="#about")setPage("about",false);
}

async function init(){
 const weekControl=el("week");
 try{await updateScheduleContext(true);}
 catch(error){
  console.warn("NFL calendar lookup unavailable; using fallback",error);
  state.season=new Date().getMonth()>=7?new Date().getFullYear():new Date().getFullYear()-1;
  state.seasonType=2;state.week=1;
  state.calendar=Array.from({length:18},(_,i)=>({type:2,week:i+1,label:"Week "+(i+1)}));
  setSeasonLabel();updateWeekOptions();
 }
 weekControl.addEventListener("change",()=>{const [type,week]=weekControl.value.split(":").map(Number);state.seasonType=type;state.week=week;history.replaceState(null,"",location.pathname+location.search);loadGames();});
 document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-filter]").forEach(x=>x.classList.remove("on"));b.classList.add("on");state.filter=b.dataset.filter;render();}));
 el("refresh").addEventListener("click",async()=>{try{await updateScheduleContext(false);}catch(e){console.warn("Calendar refresh unavailable",e);}loadGames();});
 el("close").addEventListener("click",()=>{hideModal();history.replaceState(null,"",location.pathname+location.search);});
 el("overlay").addEventListener("click",e=>{if(e.target===el("overlay")){hideModal();history.replaceState(null,"",location.pathname+location.search);}});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!el("overlay").classList.contains("hidden")){hideModal();history.replaceState(null,"",location.pathname+location.search);}});
 setupLeaders();
 await loadGames();
 const hash=new URLSearchParams(location.hash.slice(1));
 const requested=hash.get("game");
 if(requested){const match=state.games.find(g=>g.id===requested);if(match)openGame(match,false);}
 setInterval(async()=>{
  if(document.hidden)return;
  try{
   const old=state.season+":"+state.seasonType+":"+state.week;
   await updateScheduleContext(false);
   const current=state.season+":"+state.seasonType+":"+state.week;
   if(old!==current)history.replaceState(null,"",location.pathname+location.search);
  }catch(e){console.warn("Unable to refresh NFL calendar",e);}
  await loadGames();
  if(!el('leaders').classList.contains('hidden'))await loadLeaders(true);
 },120000);
}
init();