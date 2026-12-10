/* Season-to-date leaders for each side of the chosen matchup.
 * Real weekly NFL player statistics; never individual game box-score leaders.
 * Tries deployed data, then the public source repository if hosting omits /data.
 */
(()=>{
"use strict";
const RAW="https://raw.githubusercontent.com/ChuyChente/-gridiron-intel/main/data/";
const alias={LA:"LAR",WSH:"WAS",JAX:"JAC"};
const categories=[["passing","PASSING"],["rushing","RUSHING"],["receiving","RECEIVING"]];
const escape=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let cache=new Map(),pending=new Map();
async function load(year){
 const existing=cache.get(year);
 if(existing&&Date.now()-existing.time<300000)return existing.data;
 if(pending.has(year))return pending.get(year);
 const promise=(async()=>{
  const file="team-season-leaders-"+year+".json";
  const stamp=Math.floor(Date.now()/300000);
  const urls=["/data/"+file+"?v="+stamp,RAW+file+"?v="+stamp];
  const failures=[];
  for(const url of urls){
   try{
    const res=await fetch(url,{cache:"no-store"});
    if(!res.ok)throw Error("HTTP "+res.status);
    const body=await res.json();
    if(Number(body.season)!==year||Object.keys(body.teams||{}).length<25)throw Error("Incomplete season data");
    cache.set(year,{data:body,time:Date.now()});
    return body;
   }catch(error){failures.push((url.startsWith("/")?"Website":"GitHub fallback")+": "+String(error.message||error));}
  }
  throw Error(failures.join("; "));
 })();
 pending.set(year,promise);
 try{return await promise;}finally{pending.delete(year);}
}
function teamPanel(team,rows){
 const code=alias[team.abbr]||team.abbr;
 const teamData=rows?.[code];
 const content=categories.map(([kind,title])=>{
  const leaders=teamData?.[kind]||[];
  const listing=leaders.length?leaders.map((p,index)=>
   '<div class="team-leader-line"><span>'+(index===0?'<strong>★ </strong>':"")+escape(p.name)+'</span><b>'+Number(p.yards).toLocaleString("en-US",{maximumFractionDigits:1})+' YDS</b></div>'
  ).join(""):'<p class="team-leader-unavailable">No published season yards for this category</p>';
  return '<div class="team-leader-category"><h4>'+title+' · SEASON TOTAL</h4>'+listing+'</div>';
 }).join("");
 return '<section class="panel team-leader-panel"><div class="team-leader-heading"><span class="team-leader-abbr">'+escape(team.abbr)+'</span><div><small>SEASON-TO-DATE LEADERS</small><h3>'+escape(team.name)+'</h3></div></div>'+content+'</section>';
}
async function render(game,season,week,seasonType){
 const root=document.getElementById("seasonTeamLeaders");
 if(!root)return;
 const section=root.closest(".team-leader-section");
 const year=Number(season)||2026;
 const requestedWeek=Number(week);
 const regular=Number(seasonType)===2;
 const title=section?.querySelector(".team-leader-intro h3");
 if(title)title.textContent=year+" Season Leaders — "+game.away.abbr+" vs "+game.home.abbr;
 // Both team panels appear instantly, even if data is delayed or missing.
 root.innerHTML=[game.away,game.home].map(t=>teamPanel(t,null)).join("");
 const old=section?.querySelector(".team-leader-source");if(old)old.remove();
 let data=null,error="";
 try{data=await load(year);}catch(err){error=String(err.message||err);}
 // Do not paint an older game's request over another matchup.
 if(document.getElementById("seasonTeamLeaders")!==root)return;
 let values=null,through=null;
 if(data){
  if(regular&&Number.isInteger(requestedWeek)&&requestedWeek>0&&data.weeks){
   const latest=Number(data.throughWeek)||0;
   const snapshotWeek=Math.min(requestedWeek,latest+1);
   values=data.weeks[String(snapshotWeek)]||null;
   through=snapshotWeek-1;
  }else{
   values=data.teams;through=Number(data.throughWeek)||null;
  }
  if(!values)error="No completed-game season snapshot is published for this week.";
 }
 root.innerHTML=[game.away,game.home].map(t=>teamPanel(t,values)).join("");
 const footer=document.createElement("p");footer.className="team-leader-source";
 footer.textContent=data&&values?
  (year+" regular-season cumulative player yards through Week "+through+" (before the selected game's week) · Source: nflverse · Data updated "+String(data.updated||"").slice(0,10)+". Updates automatically from completed games."):
  ("Season statistics unavailable: "+(error||"The data feed has not published this week's totals.")+". The app will not show invented stats.");
 section?.append(footer);
}
window.GridironSeasonLeaders={render};
})();