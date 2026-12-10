/* Injury Intelligence – most consequential reported statuses + expandable full list.
 * Uses ESPN league injuries when available; game-summary listings as fallback.
 * Prioritization is a transparent heuristic, NOT a verified injury impact forecast.
 */
(()=>{
"use strict";
const API="https://site.api.espn.com/apis/site/v2/sports/football/nfl/injuries";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let cached=null,cachedAt=0,requestToken=0;
const norm=x=>String(x??"").toLowerCase().replace(/[^a-z0-9]/g,"");
function statusText(p){
 const raw=p.status?.description||p.status?.name||p.status?.displayName||p.status||
 p.type?.description||p.injury?.status?.description||p.injury?.status||p.details?.status||"Status not listed";
 return typeof raw==="string"?raw:"Status not listed";
}
function normalizePlayer(raw,team){
 if(!raw||typeof raw!=="object")return null;
 const injury=raw.injury||raw.injuries?.[0]||raw;
 const athlete=raw.athlete||raw.player||raw;
 const name=athlete.displayName||athlete.fullName||athlete.name||raw.displayName||raw.name;
 if(!name||typeof name!=="string")return null;
 const position=athlete.position?.abbreviation||athlete.position?.displayName||raw.position?.abbreviation||raw.position||"";
 const status=statusText(raw)==="Status not listed"?statusText(injury):statusText(raw);
 const detail=injury.type?.description||raw.type?.description||injury.details?.type||injury.description||raw.description||"";
 const note=injury.shortComment||injury.longComment||raw.shortComment||raw.longComment||"";
 const id=String(athlete.id||raw.id||"");
 return {name,position:String(position),status:String(status),detail:String(detail),note:String(note),id,team};
}
function teamIdentity(group){
 const t=group?.team||group?.teamInfo||{};
 return {id:String(t.id||group?.teamId||""),abbr:String(t.abbreviation||t.abbrev||group?.abbreviation||""),name:String(t.displayName||t.name||group?.displayName||"")};
}
function extractGroups(feed){
 const arr=Array.isArray(feed)?feed:
 Array.isArray(feed?.injuries)?feed.injuries:
 Array.isArray(feed?.teams)?feed.teams:[];
 return arr.map(g=>{
  const team=teamIdentity(g);
  const members=Array.isArray(g.injuries)?g.injuries:Array.isArray(g.athletes)?g.athletes:Array.isArray(g.players)?g.players:[];
  return {team,players:members.flatMap(p=>{
    if(p?.injuries?.length&&p?.athlete==null&&p?.player==null){
      return p.injuries.map(i=>normalizePlayer({...i,athlete:p},team)).filter(Boolean);
    }
    const item=normalizePlayer(p,team);
    return item?[item]:[];
  })};
 }).filter(g=>g.players.length);
}
function groupFor(groups,team){
 const abbrev=norm(team.abbr),id=String(team.id),name=norm(team.name);
 return groups.find(g=>(id&&g.team.id===id)||
 (abbrev&&norm(g.team.abbr)===abbrev)||
 (name&&norm(g.team.name)===name));
}
function uniquePlayers(players){
 const seen=new Set();
 return players.filter(p=>{
   const key=(p.id||norm(p.name))+"|"+norm(p.status)+"|"+norm(p.detail);
   if(seen.has(key))return false;
   seen.add(key);return true;
 });
}
function statusRank(s){
 const x=norm(s);
 if(x.startsWith("out")||x==="ir"||x.startsWith("inactive")||x.includes("injuredreserve")||x.includes("seasonending")||x.includes("ruledout"))return 4;
 if(x.includes("doubtful"))return 3;
 if(x.includes("questionable"))return 2;
 if(x.includes("probable")||x.includes("daytoday"))return 1;
 return 0;
}
function priority(p){
 const position=norm(p.position);
 const role={qb:9,wr:7,rb:7,te:6,lt:6,rt:6,ol:5,de:5,dt:5,dl:5,lb:6,cb:7,s:5,ss:5,fs:5,k:2,p:1}[position]||3;
 return statusRank(p.status)*100+role;
}
function badgeClass(status){const rank=statusRank(status);return rank>=3?"injury-out":rank===2?"injury-questionable":"injury-other";}
function row(p){
 const injury=[p.detail,p.note].filter(Boolean).join(" · ");
 return '<div class="injury-player"><div class="injury-player-top"><strong>'+esc(p.name)+'</strong><small>'+esc(p.position||"Position unavailable")+'</small><span class="injury-status '+badgeClass(p.status)+'">'+esc(p.status)+'</span></div>'+(injury?'<p>'+esc(injury)+'</p>':"")+'</div>';
}
function render(root,game,groups,origin,error){
 if(!root)return;
 const sides=[game.away,game.home].map(t=>{
  const found=groupFor(groups,t);
  return {team:t,players:uniquePlayers(found?.players||[])};
 });
 const total=sides.reduce((n,x)=>n+x.players.length,0);
 if(!total){
  root.innerHTML='<div class="injury-empty">No injury entries were supplied for these teams.'+(error?' League report request was unavailable.':'')+' Verify the official game injury report for a complete and current status.</div>';
  return;
 }
 const combined=sides.flatMap(g=>g.players.map(p=>({...p,teamName:g.team.name})));
 // Label as a watchlist, since position alone is NOT a validated measure of player value.
 const prioritized=combined.filter(p=>statusRank(p.status)>=2).sort((a,b)=>priority(b)-priority(a)).slice(0,6);
 const highlight=prioritized.length?prioritized:combined.sort((a,b)=>priority(b)-priority(a)).slice(0,4);
 const featured=highlight.map(p=>'<div class="injury-highlight"><div class="injury-highlight-top"><strong>'+esc(p.name)+'</strong><span class="injury-status '+badgeClass(p.status)+'">'+esc(p.status)+'</span></div><small>'+esc(p.teamName)+' · '+esc(p.position||"Position not listed")+'</small>'+(p.detail?'<p>'+esc(p.detail)+'</p>':"")+'</div>').join("");
 const lists=sides.map(g=>{
  const entries=[...g.players].sort((a,b)=>priority(b)-priority(a)||a.name.localeCompare(b.name));
  return '<details class="injury-team-details"><summary><span>'+esc(g.team.name)+'</span><b>'+entries.length+' reported</b><span aria-hidden="true">⌄</span></summary><div class="injury-team-list">'+(entries.length?entries.map(row).join(""):'<p>No entries supplied for this team.</p>')+'</div></details>';
 }).join("");
 root.innerHTML='<div class="injury-headline"><strong>Key injury watch</strong><span>'+total+' total reported entries</span></div><p class="injury-help">Prioritized by reported availability status and position—not a medical assessment or verified player impact ranking. All listed injuries are available below.</p><div class="injury-highlight-grid">'+featured+'</div><div class="injury-full-title"><strong>Full reported injury list</strong><span>Expand either team</span></div>'+lists+'<p class="injury-footnote">Source: '+esc(origin)+'. Feed may be incomplete or delayed; official team/NFL game-status reports are authoritative.'+(error?' Supplemental league data was unavailable.':'')+'</p>';
}
async function loadLeague(){
 if(cached&&Date.now()-cachedAt<120000)return cached;
 const r=await fetch(API,{cache:"no-store"});
 if(!r.ok)throw Error("HTTP "+r.status);
 const json=await r.json();
 const groups=extractGroups(json);
 if(!groups.length)throw Error("No team injury groups in the league feed");
 cached=groups;cachedAt=Date.now();return groups;
}
async function renderForGame(game,summary){
 const token=++requestToken;
 const root=document.getElementById("injuryReport");
 if(!root)return;
 root.innerHTML='<p class="injury-loading">Loading current injury reports…</p>';
 const fallback=extractGroups({injuries:summary?.injuries||[]});
 try{
  const league=await loadLeague();
  if(token!==requestToken||document.getElementById("injuryReport")!==root)return;
  const hasMatch=[game.home,game.away].some(team=>groupFor(league,team)?.players?.length);
  if(hasMatch)render(root,game,league,"ESPN league injury feed",false);
  else render(root,game,fallback,"ESPN matchup summary",false);
 }catch(err){
  if(token!==requestToken||document.getElementById("injuryReport")!==root)return;
  render(root,game,fallback,"ESPN matchup summary",true);
 }
}
window.GridironInjuries={renderForGame};
})();