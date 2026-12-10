/* Historical player yardage research. Descriptive statistics only; not predictions. */
(()=>{"use strict";
 const API="https://site.api.espn.com/apis/site/v2/sports/football/nfl";
 const LOG="https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/athletes/";
 const id=x=>document.getElementById(x);
 const data={games:[],gameId:"",teamId:"",playerId:"",year:2026,roster:[],requests:0};
 const typeNames={passing:"Passing yards",rushing:"Rushing yards",receiving:"Receiving yards"};
 const keywords={passing:["passingyards","passyards","passyds","passyd","pyds","ydspass","passyds","yds"],rushing:["rushingyards","rushyards","rushyds","rushyd","ryds"],receiving:["receivingyards","receivingyds","recyds","recyd","recvyards"]};
 const normal=x=>String(x??"").toLowerCase().replace(/[^a-z0-9]/g,"");
 const labelsFor=(cat,log)=>({names:cat.names?.length?cat.names:log.names||[],labels:cat.labels?.length?cat.labels:log.labels||[]});
 function fieldIndex(cat,log,kind){
  const {names,labels}=labelsFor(cat,log);
  const columns=Math.max(names.length,labels.length);
  // NFL 'YDS' is category-specific: only accept it if the category identifies the stat.
  const category=normal(cat.name||cat.displayName||cat.type||"");
  for(let i=0;i<columns;i++){
   const name=normal(names[i]),label=normal(labels[i]);
   if([name,label].some(x=>keywords[kind].includes(x)&&x!=="yds"))return i;
   if(kind==="passing"&&name==="yds"&&category.includes("pass"))return i;
   if(kind==="rushing"&&name==="yds"&&category.includes("rush"))return i;
   if(kind==="receiving"&&name==="yds"&&(category.includes("receiv")||category.includes("rec")))return i;
   if(kind==="passing"&&label==="yds"&&category.includes("pass"))return i;
   if(kind==="rushing"&&label==="yds"&&category.includes("rush"))return i;
   if(kind==="receiving"&&label==="yds"&&(category.includes("receiv")||category.includes("rec")))return i;
  }
  // Some feeds use only top-level parallel columns without category names.
  const labelsWide=log.labels||[],namesWide=log.names||[];
  if(!category&&columns===Math.max(labelsWide.length,namesWide.length)){
   for(let i=0;i<columns;i++)if([namesWide[i],labelsWide[i]].map(normal).includes(kind==="passing"?"passyds":kind==="rushing"?"rushyds":"recyds"))return i;
  }
  return -1;
 }
 function setStatus(message,error=false){const box=id("playerLabStatus");if(box){box.textContent=message;box.classList.toggle("error",error);}}
 function fillOptions(select,options,placeholder){if(!select)return;select.replaceChildren();const first=document.createElement("option");first.value="";first.textContent=placeholder;select.add(first);for(const item of options){const opt=document.createElement("option");opt.value=String(item.id);opt.textContent=item.label;select.add(opt);}}
 function hideResults(){id("playerLabResults")?.classList.add("hidden");}
 function listGames(games,year){
  data.games=games||[];data.year=Number(year)||2026;
  const select=id("playerMatchup");if(!select)return;
  const old=data.gameId;
  fillOptions(select,data.games.map(g=>({id:g.id,label:g.away.abbr+" @ "+g.home.abbr+" · "+g.kickoff})),"Select a matchup");
  if(data.games.some(g=>g.id===old))select.value=old;
  else{data.gameId="";data.teamId="";data.playerId="";hideResults();fillOptions(id("playerOffense"),[],"Choose a matchup first");fillOptions(id("playerAthlete"),[],"Choose a team first");}
 }
 function gameChanged(){
  data.gameId=id("playerMatchup").value;data.teamId="";data.playerId="";hideResults();
  const game=data.games.find(g=>g.id===data.gameId);
  fillOptions(id("playerOffense"),game?[game.away,game.home].map(t=>({id:t.id,label:t.name})) :[],"Select offensive team");
  fillOptions(id("playerAthlete"),[],"Choose a team first");
  setStatus(game?"Select an offensive team to load its available players.":"Select a matchup and offensive team to load players.");
 }
 async function teamChanged(){
  data.teamId=id("playerOffense").value;data.playerId="";hideResults();
  const ticket=++data.requests;
  fillOptions(id("playerAthlete"),[],"Loading players…");
  if(!data.teamId){fillOptions(id("playerAthlete"),[],"Choose a team first");return;}
  setStatus("Loading active roster from ESPN…");
  try{
   const response=await fetch(API+"/teams/"+encodeURIComponent(data.teamId)+"/roster",{cache:"no-store"});
   if(!response.ok)throw Error("Roster HTTP "+response.status);
   const body=await response.json();if(ticket!==data.requests)return;
   const all=(body.athletes||[]).flatMap(group=>Array.isArray(group.items)?group.items:group.id?[group]:[]);
   const allowed=new Set(["QB","RB","WR","TE"]);
   data.roster=all.filter(p=>allowed.has(p.position?.abbreviation)).map(p=>({id:String(p.id),label:p.displayName+" · "+p.position.abbreviation,position:p.position.abbreviation,name:p.displayName}));
   data.roster.sort((a,b)=>["QB","RB","WR","TE"].indexOf(a.position)-["QB","RB","WR","TE"].indexOf(b.position)||a.name.localeCompare(b.name));
   fillOptions(id("playerAthlete"),data.roster,"Select a skill player");
   setStatus(data.roster.length?data.roster.length+" rostered QB/RB/WR/TE players loaded. Choose a player.":"No position players found in this roster response.");
  }catch(error){if(ticket!==data.requests)return;fillOptions(id("playerAthlete"),[],"Roster unavailable");setStatus("Could not load roster: "+error.message+". This unofficial feed may be unavailable.",true);}
 }
 function parseGames(log,kind){
  const output=new Map(),eventMap=log.events||{};
  const types=(log.seasonTypes||[]).filter(t=>/regular/i.test(t.displayName||t.name||""));
  const seasonTypes=types.length?types:log.seasonTypes||[];
  for(const seasonType of seasonTypes)for(const category of seasonType.categories||[]){
   const index=fieldIndex(category,log,kind);
   if(index<0)continue;
   for(const row of category.events||[]){
    const raw=row.stats?.[index];if(raw==null||raw===""||raw==="-")continue;
    const value=Number(raw);if(!Number.isFinite(value))continue;
    const meta=eventMap[String(row.eventId)]||{};
    const date=Date.parse(meta.gameDate||meta.date||"");
    if(!Number.isFinite(date)||date>Date.now())continue;
    const opponent=meta.opponent?.abbreviation||meta.opponent?.displayName||"NFL";
    const key=String(row.eventId||date);
    // Deduplicate the same game across repeated category blocks.
    if(!output.has(key))output.set(key,{date,value,opponent});
   }
  }
  return [...output.values()].sort((a,b)=>b.date-a.date);
 }
 const round=x=>Math.round(x*10)/10;
 function display(log,player,kind){
  const games=parseGames(log,kind),last=games.slice(0,5),panel=id("playerLabResults");
  if(!games.length){hideResults();setStatus("No completed "+typeNames[kind].toLowerCase()+" logs were found for "+player.name+". The source may not publish this category or season.",true);return;}
  const average=items=>round(items.reduce((sum,x)=>sum+x.value,0)/items.length);
  id("playerName").textContent=player.name;
  const game=data.games.find(g=>g.id===data.gameId),other=game?(String(game.home.id)===data.teamId?game.away:game.home):null;
  id("playerContext").textContent=player.position+" · "+(other?"Next opponent: "+other.name:"Matchup selected")+" · "+typeNames[kind];
  id("playerSeason").textContent=data.year+" SEASON";
  id("playerLast5").textContent=average(last).toFixed(1);
  id("playerSeasonAvg").textContent=average(games).toFixed(1);
  id("playerMax").textContent=Math.max(...last.map(x=>x.value));
  id("playerGames").textContent=games.length;
  const chart=id("playerChart");chart.replaceChildren();
  const max=Math.max(...last.map(x=>x.value),1);
  for(const item of [...last].reverse()){
   const col=document.createElement("div");col.className="player-chart-col";
   const num=document.createElement("b");num.textContent=String(item.value);
   const rail=document.createElement("div");rail.className="player-chart-rail";
   const bar=document.createElement("span");bar.style.height=Math.max(2,(item.value/max)*100)+"%";rail.append(bar);
   const label=document.createElement("small");label.textContent=item.opponent;
   col.append(num,rail,label);chart.append(col);
  }
  const rows=id("playerLogRows");rows.replaceChildren();
  for(const item of games.slice(0,12)){
   const tr=document.createElement("tr");
   for(const val of [new Date(item.date).toLocaleDateString(undefined,{month:"short",day:"numeric"}),item.opponent,String(item.value)]){const td=document.createElement("td");td.textContent=val;tr.append(td);}rows.append(tr);
  }
  panel.classList.remove("hidden");
  setStatus("Showing "+games.length+" historical game logs from ESPN. These are descriptive statistics, not a prediction.");
 }
 async function playerChanged(){
  data.playerId=id("playerAthlete").value;hideResults();
  const player=data.roster.find(p=>p.id===data.playerId);
  if(!player){setStatus("Choose a player to inspect historical game logs.");return;}
  const ticket=++data.requests,kind=id("playerStatType").value;
  setStatus("Loading "+player.name+"'s "+typeNames[kind].toLowerCase()+" game logs…");
  try{
   const endpoint=LOG+encodeURIComponent(player.id)+"/gamelog?season="+encodeURIComponent(data.year);
   const response=await fetch(endpoint,{cache:"no-store"});
   if(!response.ok)throw Error("Game log HTTP "+response.status);
   const body=await response.json();if(ticket!==data.requests)return;
   display(body,player,kind);
  }catch(error){if(ticket!==data.requests)return;setStatus("Could not load game logs. ESPN may block browser access or the feed may be unavailable: "+error.message,true);}
 }
 function openForGame(game){if(!game)return;const dropdown=id("playerMatchup");if(dropdown&&data.games.some(g=>g.id===game.id)){dropdown.value=game.id;gameChanged();}window.GridironOpenView?.("pro");id("overlay")?.classList.add("hidden");document.body.style.overflow="";id("player-lab")?.scrollIntoView({behavior:"smooth",block:"start"});}
 function init(){id("playerMatchup")?.addEventListener("change",gameChanged);id("playerOffense")?.addEventListener("change",teamChanged);id("playerAthlete")?.addEventListener("change",playerChanged);id("playerStatType")?.addEventListener("change",playerChanged);}
 window.GridironPlayerLab={updateGames:listGames,openForGame};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();