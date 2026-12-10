/* Matchup season leaders, from the daily-updated nflverse team totals. */
(()=>{
 "use strict";
 const alias={LA:"LAR",WSH:"WAS",JAX:"JAC"};
 const categories=[["passing","PASSING"],["rushing","RUSHING"],["receiving","RECEIVING"]];
 const escape=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let cached=null,cachedSeason=null,cachedAt=0,pending=null;
 async function load(season){
  if(cached&&cachedSeason===season&&Date.now()-cachedAt<300000)return cached;
  if(pending&&cachedSeason===season)return pending;
  cachedSeason=season;
  const url="/data/team-season-leaders-"+encodeURIComponent(season)+".json";
  pending=(async()=>{
   const r=await fetch(url+"?refresh="+Math.floor(Date.now()/300000),{cache:"no-store"});
   if(!r.ok)throw Error("Season leader dataset is not published yet (HTTP "+r.status+").");
   const json=await r.json();
   if(Number(json.season)!==Number(season)||Object.keys(json.teams||{}).length<25)throw Error("Season totals are incomplete.");
   cached=json;cachedAt=Date.now();return json;
  })();
  try{return await pending;}finally{pending=null;}
 }
 function teamPanel(team,feed){
  const code=alias[team.abbr]||team.abbr;
  const values=feed?.teams?.[code];
  const sections=categories.map(([key,title])=>{
   const leaders=values?.[key]||[];
   const body=leaders.length?leaders.map((p,i)=>
    '<div class="team-leader-line"><span>'+(i===0?'<strong>★ </strong>':"")+escape(p.name)+'</span><b>'+Number(p.yards).toLocaleString("en-US",{maximumFractionDigits:1})+' SEASON YDS</b></div>'
   ).join(""):'<p class="team-leader-unavailable">Season totals not available</p>';
   return '<div class="team-leader-category"><h4>'+title+'</h4>'+body+'</div>';
  }).join("");
  return '<section class="panel team-leader-panel"><div class="team-leader-heading"><span class="team-leader-abbr">'+escape(team.abbr)+'</span><div><small>2026 SEASON · TEAM LEADERS</small><h3>'+escape(team.name)+'</h3></div></div>'+sections+'</section>';
 }
 async function render(game,season){
  const root=document.getElementById("seasonTeamLeaders");
  if(!root)return;
  const parent=root.closest(".team-leader-section");
  const year=Number(season)||2026;
  const title=parent?.querySelector(".team-leader-intro h3");
  if(title)title.textContent=year+" Team Season Leaders";
  root.innerHTML='<p class="team-leader-loading">Loading '+year+' season statistics…</p>';
  let feed=null,error="";
  try{feed=await load(year);}catch(e){error=e.message||"Season totals unavailable";}
  if(document.getElementById("seasonTeamLeaders")!==root)return;
  root.innerHTML=[game.away,game.home].map(t=>teamPanel(t,feed)).join("");
  const existing=parent?.querySelector(".team-leader-source");if(existing)existing.remove();
  const footer=document.createElement("p");
  footer.className="team-leader-source";
  footer.textContent=feed?("Source: nflverse weekly player statistics · Regular season · Updated "+String(feed.updated||"").slice(0,10)+" · These are season-to-date player totals, never individual game totals."):("Season data unavailable: "+error+" Team panels will populate when the dataset is published.");
  parent?.append(footer);
 }
 window.GridironSeasonLeaders={render};
})();