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
async function loadGames(){const id=++state.request;el("grid").innerHTML='<div class="placeholder">Loading this week’s NFL games…</div>';el("dataStatus").textContent="LOADING";try{const response=await fetch(`${API}/scoreboard?dates=${state.season}&seasontype=${state.seasonType}&week=${state.week}`,{cache:"no-store"});if(!response.ok)throw Error("HTTP "+response.status);const data=await response.json();if(id!==state.request)return;state.games=(data.events||[]).map(eventToGame).filter(Boolean).sort((a,b)=>new Date(a.date)-new Date(b.date));el("dataStatus").textContent="CONNECTED";el("updated").textContent="Updated "+new Date().toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});render();window.GridironPro?.updateTeams(state.games);window.GridironPlayerLab?.updateGames(state.games,state.season);}catch(error){if(id!==state.request)return;state.games=[];el("dataStatus").textContent="OFFLINE";el("updated").textContent="Feed unavailable";el("games").textContent=el("live").textContent=el("final").textContent="—";el("grid").innerHTML='<div class="placeholder">Could not connect to the ESPN scoreboard. Verify your internet connection or try Refresh. This feed is unofficial and may change.</div>';console.error("Scoreboard failed",error);}}
const entry=(name,value)=>`<div class="entry"><span>${safe(name)}</span><b>${safe(value)}</b></div>`;
const panel=(title,body)=>`<section class="panel"><h3>${safe(title)}</h3>${body}</section>`;
function showModal(){el("overlay").classList.remove("hidden");document.body.style.overflow="hidden";}
function hideModal(){el("overlay").classList.add("hidden");document.body.style.overflow="";}
function renderMatchupLeaders(summary,game){
 const categories=[
  {key:"passing",title:"Passing",alias:["pass","passing"],fields:["passingyards","passyards","passyds","passyd","pyds"]},
  {key:"rushing",title:"Rushing",alias:["rush","rushing"],fields:["rushingyards","rushyards","rushyds","rushyd","ryds"]},
  {key:"receiving",title:"Receiving",alias:["receiv","receiving"],fields:["receivingyards","receiveyards","receivingyds","recyds","recyd"]}
 ];
 const norm=x=>String(x??"").toLowerCase().replace(/[^a-z0-9]/g,"");
 const valueOf=x=>{
  if(x==null||String(x).trim()==="")return null;
  const n=Number(String(x).replace(/,/g,""));
  return Number.isFinite(n)?n:null;
 };
 const groups=summary.boxscore?.players||[];
 function teamRows(t){
  const row=groups.find(g=>String(g.team?.id||"")===String(t.id)||norm(g.team?.abbreviation)===norm(t.abbr));
  return row?.statistics||[];
 }
 function getLeaders(group,cat){
  const key=norm(group.name||group.displayName||group.type||"");
  if(!cat.alias.some(a=>key.includes(a)))return [];
  const fields=group.names||[],labels=group.labels||[];
  let index=-1;
  // ESPN commonly labels a total-yardage column as YDS inside an identified category.
  for(let i=0;i<Math.max(fields.length,labels.length);i++){
   const name=norm(fields[i]),label=norm(labels[i]);
   if(cat.fields.includes(name)||cat.fields.includes(label)){index=i;break;}
   if(["yds","yards"].includes(name)||["yds","yards"].includes(label)){index=i;break;}
  }
  if(index<0)return [];
  return (group.athletes||group.players||[]).map(p=>{
   const athlete=p.athlete||p.player||{};
   const name=athlete.displayName||athlete.fullName||athlete.name||p.displayName;
   const yards=valueOf(p.stats?.[index]??p.statistics?.[index]);
   return name&&yards!==null?{name,yards}:null;
  }).filter(Boolean).sort((x,y)=>y.yards-x.yards).slice(0,3);
 }
 function teamPanel(t){
  const stats=teamRows(t);
  const sections=categories.map(cat=>{
   const group=stats.find(stat=>cat.alias.some(a=>norm(stat.name||stat.displayName||stat.type||"").includes(a)));
   const leaders=group?getLeaders(group,cat):[];
   const rows=leaders.length?leaders.map((p,i)=>'<div class="team-leader-line"><span>'+(i===0?'<strong>★ </strong>':"")+safe(p.name)+'</span><b>'+safe(p.yards)+' YDS</b></div>').join("")
    :'<p class="team-leader-unavailable">'+(game.status==="upcoming"?"Available after kickoff":"Game stat not provided")+'</p>';
   return '<div class="team-leader-category"><h4>'+cat.title+'</h4>'+rows+'</div>';
  }).join("");
  return '<section class="panel team-leader-panel"><div class="team-leader-heading"><span class="team-leader-abbr">'+safe(t.abbr)+'</span><div><small>TEAM PLAYER LEADERS</small><h3>'+safe(t.name)+'</h3></div></div>'+sections+'</section>';
 }
 return '<section class="team-leader-section" aria-label="Player leaders for each team"><div class="team-leader-intro"><h3>Player Leaders by Team</h3><p>Individual game leaders for each team · Passing / Rushing / Receiving'+(game.status==="upcoming"?" · Pre-game stats not available":"")+'</p></div><div class="team-leader-grid">'+[game.away,game.home].map(teamPanel).join("")+'</div></section>';
}
async function openGame(game,changeUrl=true){showModal();el("dialogTitle").textContent=game.away.abbr+" @ "+game.home.abbr;el("report").innerHTML='<div class="placeholder">Loading scouting report…</div>';if(changeUrl)history.replaceState(null,"",`#game=${encodeURIComponent(game.id)}&season=${state.season}&type=${state.seasonType}&week=${state.week}`);let summary={};try{const response=await fetch(`${API}/summary?event=${encodeURIComponent(game.id)}`);if(response.ok)summary=await response.json();}catch(error){console.warn("Game detail data unavailable",error);}if(el("overlay").classList.contains("hidden"))return;const competition=summary.header?.competitions?.[0]||{};const scoreboard=`<div class="versus"><div><strong>${safe(game.away.abbr)}</strong><small>${safe(game.away.name)}</small><small>${safe(game.away.record)}</small></div><div><strong>${safe(game.away.score)} : ${safe(game.home.score)}</strong><small>${safe(game.statusText)}</small></div><div><strong>${safe(game.home.abbr)}</strong><small>${safe(game.home.name)}</small><small>${safe(game.home.record)}</small></div></div>`;const info=panel("Game information",entry("Kickoff",game.kickoff)+entry("Venue",game.venue)+entry("Broadcast",game.broadcast)+entry("Game status",game.statusText));const overviewHTML=panel("Matchup overview",entry("Away team",game.away.name)+entry("Home team",game.home.name)+entry("Venue",game.venue));const teamPanels=(summary.boxscore?.teams||[]).map(t=>panel(t.team?.displayName||"Team statistics",(t.statistics||[]).slice(0,12).map(s=>entry(s.label||s.name,s.displayValue||s.value)).join("")||"<p>No box-score statistics yet.</p>")).join("");const leaders=renderMatchupLeaders(summary,game);const notes=panel("Scouting notes","<p>Compare team production, player output and injury status using the available data above. Not all advanced metrics are available in this first release.</p><p class='smallNote'>Data from ESPN's unofficial public feed. Statistics and injury updates may be incomplete or delayed.</p>");el("report").innerHTML=scoreboard+leaders+`<div class="reportGrid">${info}${overviewHTML}${teamPanels||panel("Team comparison","<p>Box-score data typically becomes available once the game begins. Pre-game advanced team rankings are planned for a later release.</p>")}${panel("Injury Intelligence",'<div id="injuryReport" class="injury-report"><p>Loading injury reports…</p></div>')}${notes}</div><section id="proGameBlock" class="pro-game-feature"><div class="eyebrow">✦ GRIDIRON PRO PREVIEW</div><h3>Defense vs. Position</h3><p data-pro-game-title></p><p>See how each defense performs against QBs, RBs, WRs, and TEs. Live opponent-allowance data is not connected yet.</p><div data-pro-game-teams class="pro-game-buttons"></div><button type="button" id="openPlayerLab" class="pro-game-button">Explore player game logs</button></section>`; window.GridironInjuries?.renderForGame(game,summary);window.GridironPro?.showGame(game);el("openPlayerLab")?.addEventListener("click",()=>window.GridironPlayerLab?.openForGame(game)); }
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

function openView(view,updateHash=true){
 const chosen=["matchups","pro","about"].includes(view)?view:"matchups";
 for(const name of ["matchups","pro","about"])el(name).classList.toggle("hidden",name!==chosen);
 document.body.classList.toggle("pro-mode",chosen==="pro");
 document.querySelector(".stats").classList.toggle("hidden",chosen!=="matchups");
 document.querySelector(".select").classList.toggle("hidden",chosen!=="matchups");
 const title={matchups:"Weekly Matchups",pro:"Gridiron Pro",about:"About Gridiron Intel"};
 const subtitle={matchups:"Every game. One dashboard. Click a matchup for the full available breakdown.",pro:"Defensive matchup intelligence, organized by offensive skill position.",about:"Football analysis and available data sources."};
 document.querySelector(".intro h1").textContent=title[chosen];
 document.querySelector(".intro p").textContent=subtitle[chosen];
 document.querySelectorAll("[data-view]").forEach(link=>link.classList.toggle("active",link.dataset.view===chosen));
 if(updateHash)history.replaceState(null,"",location.pathname+location.search+(chosen==="matchups"?"":"#"+chosen));
}
window.GridironOpenView=openView;
function setupNavigation(){
 document.querySelectorAll("[data-view]").forEach(link=>link.addEventListener("click",e=>{e.preventDefault();openView(link.dataset.view);}));
 if(location.hash==="#pro")openView("pro",false);
 else if(location.hash==="#about")openView("about",false);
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
 setupNavigation();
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

 },120000);
}
init();