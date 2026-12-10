/* Gridiron Intel FREE matchup features.
 * Every figure comes from an explicitly labeled published season snapshot.
 * No predictions, bookmaker data, or invented NFL rankings.
 */
(()=>{
"use strict";
const $=id=>document.getElementById(id);
const alias={LA:"LAR",WSH:"WAS",JAX:"JAC"};
const code=t=>alias[t?.abbr]||t?.abbr||"";
const escape=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const val=(x,dp=1)=>x==null||!Number.isFinite(Number(x))?"—":Number(x).toLocaleString("en-US",{maximumFractionDigits:dp});
const currentData=()=>window.GridironStatsSnapshot||null;
const homeData=()=>window.GridironHomeData||null;
function statPeriod(state){
 const db=homeData(),year=Number(state.season);
 if(!db||Number(db.season)!==year)return null;
 const publishedWeek=Number(db.throughWeek)||0;
 const requested=Number(state.week);
 const regular=Number(state.seasonType)===2;
 const week=regular&&requested>=1?Math.min(requested,publishedWeek+1):publishedWeek+1;
 const teams=db.weeks?.[String(week)];
 return teams?{teams,through:week-1,year,updated:db.updated,regular,week}:null;
}
function recordPct(t){
 const m=String(t.record||"").match(/^\s*(\d+)\s*-\s*(\d+)(?:\s*-\s*(\d+))?/);
 if(!m)return null;
 const w=Number(m[1]),l=Number(m[2]),ties=Number(m[3]||0),total=w+l+ties;
 return total>0?(w+ties*.5)/total:null;
}
function pickFeatured(games){
 const upcoming=games.filter(g=>g.status==="upcoming"),pool=upcoming.length?upcoming:games;
 // Highest combined record is a reproducible editorial selection, not a prediction.
 return [...pool].sort((a,b)=>{
  const score=g=>{
   const x=recordPct(g.away),y=recordPct(g.home);
   return x==null||y==null?-1:x+y;
  };
  return score(b)-score(a)||new Date(a.date)-new Date(b.date)||a.id.localeCompare(b.id);
 })[0]||null;
}
function snapshotPlayers(game,period){
 if(!period)return [];
 const groups=[game.away,game.home].map(t=>({team:t,stats:period.teams[code(t)]}));
 if(groups.some(x=>!x.stats))return [];
 const cards=[];
 for(const group of groups){
  const p=group.stats.passing?.[0];
  if(p&&Number(p.yards)>0)cards.push({name:p.name,team:group.team.abbr,category:"Passing",yards:p.yards});
 }
 // Third spotlight is the receiving leader across these two teams, not a projection.
 const options=groups.flatMap(group=>(group.stats.receiving||[]).slice(0,1).map(p=>({name:p.name,team:group.team.abbr,category:"Receiving",yards:p.yards})));
 options.sort((a,b)=>b.yards-a.yards);
 if(options.length&&Number(options[0].yards)>0)cards.push(options[0]);
 return cards.slice(0,3);
}
function playerCardsHTML(players,period){
 if(!period)return '<p class="free-no-data">Season player spotlight data is unavailable for this year. No numbers are being estimated.</p>';
 if(!players.length)return '<p class="free-no-data">No completed-game player yardage is published for this matchup yet.</p>';
 return players.map((p,i)=>'<div class="free-player"><span class="free-player-icon">'+(i+1)+'</span><div class="free-player-copy"><strong>'+escape(p.name)+'</strong><small>'+escape(p.team)+' · '+escape(p.category)+' season yards</small></div><b>'+val(p.yards,0)+' YDS</b></div>').join("");
}
function contextFor(state){
 const snap=currentData(),season=Number(state.season),week=Number(state.week);
 const d=snap?.defense,p=snap?.pressure;
 if(!d||!p||Number(d.season)!==season||Number(p.season)!==season)return null;
 const published=Math.max(Number(d.throughWeek)||0,Number(p.throughWeek)||0);
 // Don't use a future week's stats as if they were known before a past game.
 if(Number(state.seasonType)===2&&week<=published)return null;
 return {defense:d.teams,pressure:p.teams,through:published,updated:d.updated};
}
function comparisons(game,state){
 const data=contextFor(state);
 if(!data)return null;
 const teams=[game.away,game.home].map(t=>({t,abbr:code(t)}));
 if(teams.some(x=>!data.defense[x.abbr]||!data.pressure[x.abbr]))return null;
 const a=teams[0],b=teams[1];
 const metrics=[
  {label:"QB PASS YDS ALLOWED/G",values:[data.defense[a.abbr].positions?.QB?.passingYardsPg,data.defense[b.abbr].positions?.QB?.passingYardsPg],lower:true,unit:"yds"},
  {label:"DEFENSIVE SACKS/G",values:[data.pressure[a.abbr].defense?.sacksMadePg,data.pressure[b.abbr].defense?.sacksMadePg],lower:false,unit:""},
  {label:"INTERCEPTIONS FORCED/G",values:[data.pressure[a.abbr].defense?.interceptionsForcedPg,data.pressure[b.abbr].defense?.interceptionsForcedPg],lower:false,unit:""}
 ];
 const usable=metrics.filter(m=>m.values.every(x=>x!=null&&Number.isFinite(Number(x))));
 if(!usable.length)return null;
 return {teams,rows:usable.map(m=>{
  const diff=Number(m.values[0])-Number(m.values[1]);
  const winner=Math.abs(diff)<0.0001?-1:((diff<0)===m.lower?0:1);
  return {...m,winner};
 }),through:data.through,updated:data.updated};
}
function miniAdvantages(game,state){
 const compare=comparisons(game,state);
 if(!compare)return '<div class="free-card-metrics"><small>Team advantages will show when comparable pregame data is available.</small></div>';
 const available=compare.rows.slice(0,2);
 return '<div class="free-card-metrics">'+available.map(m=>{
  const winner=m.winner===-1?"EVEN":compare.teams[m.winner].abbr;
  return '<div class="free-card-edge"><span>'+escape(m.label)+'</span><strong>'+escape(winner)+'</strong></div>';
 }).join("")+'<small>2026 season data through W'+compare.through+' · More in report</small></div>';
}
function comparisonHTML(game,state){
 const d=comparisons(game,state);
 if(!d)return '<div class="free-no-data">Verified pregame defensive comparisons are unavailable for this matchup and week. Historical data from later games will not be used to imply a pregame advantage.</div>';
 return '<div class="free-comparison-heading"><span>METRIC</span><span>'+escape(d.teams[0].t.abbr)+'</span><span>'+escape(d.teams[1].t.abbr)+'</span></div>'+
 d.rows.map(m=>'<div class="free-comparison-row"><span>'+escape(m.label)+'</span><strong class="'+(m.winner===0?"free-metric-lead":"")+'">'+val(m.values[0])+'</strong><strong class="'+(m.winner===1?"free-metric-lead":"")+'">'+val(m.values[1])+'</strong></div>').join("")+
 '<p class="free-data-caption">Historical regular-season defense metrics through Week '+d.through+'. Highlight marks the better value for this metric, not a predicted winner. Source: nflverse.</p>';
}

/* Matchup-week editorial preview: only comparisons supported by the published snapshot. */
const DIVISIONS={
 ARI:"NFC West",ATL:"NFC South",BAL:"AFC North",BUF:"AFC East",CAR:"NFC South",
 CHI:"NFC North",CIN:"AFC North",CLE:"AFC North",DAL:"NFC East",DEN:"AFC West",
 DET:"NFC North",GB:"NFC North",HOU:"AFC South",IND:"AFC South",JAC:"AFC South",
 KC:"AFC West",LAC:"AFC West",LAR:"NFC West",LV:"AFC West",MIA:"AFC East",
 MIN:"NFC North",NE:"AFC East",NO:"NFC South",NYG:"NFC East",NYJ:"AFC East",
 PHI:"NFC East",PIT:"AFC North",SEA:"NFC West",SF:"NFC West",TB:"NFC South",
 TEN:"AFC South",WAS:"NFC East"
};
function whyGame(game){
 const a=game.away,b=game.home;
 if(DIVISIONS[code(a)]&&DIVISIONS[code(a)]===DIVISIONS[code(b)])
  return "Division matchup: both teams compete in the "+DIVISIONS[code(a)]+".";
 const x=recordPct(a),y=recordPct(b);
 if(x!==null&&y!==null&&x>.5&&y>.5)
  return "Two teams with winning records meet: "+a.abbr+" "+a.record+" and "+b.abbr+" "+b.record+".";
 return "Featured from this week’s slate using the teams’ combined listed win percentages. Upcoming games are prioritized.";
}
function keyBattles(game,state){
 const d=contextFor(state);
 if(!d)return '<p class="free-data-caption">Comparable pregame statistical battles are not available for this selected week. We do not use statistics from later games.</p>';
 const a=code(game.away),b=code(game.home),da=d.defense[a],db=d.defense[b],pa=d.pressure[a],pb=d.pressure[b];
 if(!da||!db||!pa||!pb)return '<p class="free-data-caption">Team-by-team comparisons are not available in the published snapshot.</p>';
 const rows=[];
 function add(title,attack,protect,opponent,oppRate,unit){
  if([attack,protect,opponent,oppRate].some(x=>x==null||!Number.isFinite(Number(x))))return;
  rows.push('<div class="free-battle-row"><span>'+escape(title)+'</span><strong>'+
   escape(game.away.abbr)+' '+val(attack,2)+' vs '+escape(game.home.abbr)+' '+val(protect,2)+'</strong>'+
   '<strong>'+escape(game.home.abbr)+' '+val(opponent,2)+' vs '+escape(game.away.abbr)+' '+val(oppRate,2)+'</strong></div>');
 }
 add("PASS-RUSH BATTLE · OFFENSIVE SACKS ALLOWED / DEFENSIVE SACKS MADE",
   pa.offense?.sacksAllowedPg,pb.defense?.sacksMadePg,pb.offense?.sacksAllowedPg,pa.defense?.sacksMadePg);
 add("BALL SECURITY · OFFENSIVE INT THROWN / DEFENSIVE INT FORCED",
   pa.offense?.interceptionsThrownPg,pb.defense?.interceptionsForcedPg,
   pb.offense?.interceptionsThrownPg,pa.defense?.interceptionsForcedPg);
 const qpA=da.positions?.QB?.passingYardsPg,qpB=db.positions?.QB?.passingYardsPg;
 if(qpA!=null&&qpB!=null)rows.push('<div class="free-battle-row"><span>QB PASS YARDS ALLOWED / GAME</span>'+
   '<strong>'+escape(game.away.abbr)+': '+val(qpA,1)+'</strong><strong>'+escape(game.home.abbr)+': '+val(qpB,1)+'</strong></div>');
 const rbA=da.positions?.RB?.rushingYardsPg,rbB=db.positions?.RB?.rushingYardsPg;
 if(rbA!=null&&rbB!=null)rows.push('<div class="free-battle-row"><span>RB RUSH YARDS ALLOWED / GAME</span>'+
   '<strong>'+escape(game.away.abbr)+': '+val(rbA,1)+'</strong><strong>'+escape(game.home.abbr)+': '+val(rbB,1)+'</strong></div>');
 return rows.length?rows.join("")+
 '<p class="free-data-caption">Published season averages through Week '+d.through+' · nflverse. Each battle lists the away offense against the home defense, then the reverse. Descriptive statistics, not predictions.</p>':
 '<p class="free-data-caption">No verified matchup comparisons currently available.</p>';
}
/* The ESPN team schedule endpoint provides completed game results and opponents.
   Cache per team/season to avoid repeated requests when switching filters. */
const schedules=new Map();
async function teamSchedule(id,season){
 const key=String(id)+":"+String(season);
 if(schedules.has(key))return schedules.get(key);
 const promise=(async()=>{
  const url="https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/"+encodeURIComponent(id)+
   "/schedule?season="+encodeURIComponent(season)+"&seasontype=2";
  const res=await fetch(url,{cache:"no-store"});
  if(!res.ok)throw Error("NFL team schedule HTTP "+res.status);
  const body=await res.json();
  return Array.isArray(body.events)?body.events:[];
 })();
 schedules.set(key,promise);
 try{return await promise;}catch(error){schedules.delete(key);throw error;}
}
function completedGames(events,firstId,cutoff){
 const rows=[];
 for(const ev of events||[]){
  const competition=ev.competitions?.[0]||{};
  const comps=competition.competitors||[];
  const ours=comps.find(c=>String(c.team?.id)===String(firstId));
  const theirs=comps.find(c=>String(c.team?.id)!==String(firstId));
  const date=Date.parse(ev.date);
  const final=ev.status?.type?.completed===true||competition.status?.type?.completed===true;
  if(!final||!ours||!theirs||!Number.isFinite(date)||date>=cutoff)continue;
  function score(c){const n=typeof c.score==="object"?c.score?.value:c.score;return n==null?null:Number(n);}
  const points=score(ours),other=score(theirs);
  if(!Number.isFinite(points)||!Number.isFinite(other))continue;
  rows.push({date,otherId:String(theirs.team?.id),otherName:theirs.team?.displayName||theirs.team?.name||"Opponent",
   points,other,gameId:String(ev.id||""),result:points===other?"T":points>other?"W":"L"});
 }
 return rows.sort((x,y)=>y.date-x.date);
}
function formHTML(rows,team){
 const recent=rows.slice(0,5);
 if(!recent.length)return '<p class="free-data-caption">No verified completed games are available before this matchup.</p>';
 const wins=recent.filter(g=>g.result==="W").length,losses=recent.filter(g=>g.result==="L").length,ties=recent.filter(g=>g.result==="T").length;
 return '<div class="free-form-summary">'+escape(team.abbr)+' · '+wins+'–'+losses+(ties?'–'+ties:"")+' in last '+recent.length+' completed games</div>'+
 '<div class="free-form-games">'+recent.map(g=>
 '<span class="free-form-result '+(g.result==="W"?"win":g.result==="L"?"loss":"tie")+
 '" title="'+escape(g.otherName)+": "+g.points+"-"+g.other+'">'+g.result+'</span>').join("")+'</div>'+
 '<p class="free-data-caption">Most recent on the left · ESPN completed game results</p>';
}
async function loadFeatureHistory(game,state){
 const root=$("freeFeatureHistory");
 if(!root)return;
 const token=game.id+":"+state.season+":"+state.week+":"+state.seasonType;
 root.dataset.previewToken=token;
 const cutoff=Date.parse(game.date);
 if(!Number.isFinite(cutoff)||!/^\d+$/.test(String(game.away.id))||!/^\d+$/.test(String(game.home.id))){
  root.innerHTML='<p class="free-data-caption">Recent game results and previous meetings could not be verified for these teams.</p>';
  return;
 }
 const season=Number(state.season);
 const [away,home,older1,older2]=await Promise.allSettled([
  teamSchedule(game.away.id,season),teamSchedule(game.home.id,season),
  teamSchedule(game.away.id,season-1),teamSchedule(game.away.id,season-2)]);
 if(root.dataset.previewToken!==token)return;
 const a=away.status==="fulfilled"?completedGames(away.value,game.away.id,cutoff):[];
 const b=home.status==="fulfilled"?completedGames(home.value,game.home.id,cutoff):[];
 const recentA='<section class="free-history-cell"><h4>'+escape(game.away.abbr)+' · RECENT FORM</h4>'+formHTML(a,game.away)+'</section>';
 const recentB='<section class="free-history-cell"><h4>'+escape(game.home.abbr)+' · RECENT FORM</h4>'+formHTML(b,game.home)+'</section>';
 const meetings=[...a];
 for(const result of [older1,older2])if(result.status==="fulfilled")
  meetings.push(...completedGames(result.value,game.away.id,cutoff));
 const h2h=meetings.filter(g=>g.otherId===String(game.home.id));
 const unique=[...new Map(h2h.sort((x,y)=>y.date-x.date).map(g=>[g.gameId||g.date,g])).values()].slice(0,3);
 let history;
 if(!unique.length)history='<p class="free-data-caption">No previous completed head-to-head meetings verified in the available current and prior two regular-season schedules.</p>';
 else history=unique.map(g=>'<div class="free-meeting"><span>'+new Date(g.date).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})+'</span>'+
 '<strong>'+escape(game.away.abbr)+' '+g.points+' · '+escape(game.home.abbr)+' '+g.other+'</strong></div>').join("");
 root.innerHTML='<div class="free-history-grid">'+recentA+recentB+'</div>'+
 '<section class="free-history-cell free-head-to-head"><h4>PREVIOUS MEETINGS</h4>'+history+'</section>';
}
function renderHome(state,openGame){
 const root=$("freeHighlights");
 if(!root)return;
 root.replaceChildren();
 const selected=pickFeatured(state.games||[]);
 if(!selected){
  root.innerHTML='<div class="free-feature-empty">Featured matchup and players to watch will appear when this week\'s schedule loads.</div>';
  return;
 }
 const period=statPeriod(state);
 const players=snapshotPlayers(selected,period);
 const shell=document.createElement("div");shell.className="free-feature-grid";
 const feature=document.createElement("section");feature.className="free-feature-game";
 feature.innerHTML='<div class="free-kicker">FEATURED MATCHUP <span>★ THIS WEEK</span></div>'+
 '<h2>'+escape(selected.away.name)+' <em>vs.</em> '+escape(selected.home.name)+'</h2>'+
 '<div class="free-team-records"><span>'+escape(selected.away.abbr)+' · '+escape(selected.away.record)+'</span><span>'+escape(selected.home.abbr)+' · '+escape(selected.home.record)+'</span></div>'+
 '<p>'+escape(selected.kickoff)+' · '+escape(selected.statusText)+'</p>'+
 '<p class="free-data-caption">Selected from this week\'s games by combined available team win percentage, with an upcoming game preferred. Not a game prediction.</p>';
 const button=document.createElement("button");button.className="free-feature-cta";button.type="button";button.textContent="EXPLORE MATCHUP ↗";
 button.addEventListener("click",()=>openGame(selected));feature.append(button);
 const editorial=document.createElement("div");
 editorial.className="free-feature-editorial";
 editorial.innerHTML='<section class="free-editorial-block"><div class="free-editorial-heading"><span>WHY THIS GAME</span><span class="free-editorial-mark">01</span></div>'+
 '<p>'+escape(whyGame(selected))+'</p></section>'+
 '<section class="free-editorial-block"><div class="free-editorial-heading"><span>KEY STATISTICAL BATTLES</span><span class="free-editorial-mark">02</span></div>'+
 '<div class="free-battle-table">'+keyBattles(selected,state)+'</div></section>'+
 '<section class="free-editorial-block"><div class="free-editorial-heading"><span>RECENT FORM & HEAD-TO-HEAD</span><span class="free-editorial-mark">03</span></div>'+
 '<div id="freeFeatureHistory" class="free-feature-history" aria-live="polite"><p class="free-data-caption">Checking completed games and previous meetings…</p></div></section>';
 feature.append(editorial);
 const watch=document.createElement("section");watch.className="free-watch";
 watch.innerHTML='<div class="free-watch-top"><div><span class="free-kicker">PLAYER SPOTLIGHT</span><h3>Players to Watch</h3></div><span class="free-watch-badge">FREE</span></div>'+
 '<p class="free-watch-helper">Season yardage leaders from the featured matchup—not a performance forecast.</p>'+
 playerCardsHTML(players,period)+
 '<p class="free-data-caption">'+(period?'Season totals through Week '+period.through+' · Updated '+String(period.updated||"").slice(0,10):'Player data unavailable')+'</p>';
 shell.append(feature,watch);root.append(shell);
 void loadFeatureHistory(selected,state).catch(error=>{
  const history=$("freeFeatureHistory");
  if(history&&history.dataset.previewToken===selected.id+":"+state.season+":"+state.week+":"+state.seasonType)
   history.innerHTML='<p class="free-data-caption">Recent form and historical meetings are temporarily unavailable from the schedule feed.</p>';
  console.warn("Featured schedule history unavailable",error);
 });
}
function renderReport(game,state){
 const root=$("freeMatchupPreview");if(!root)return;
 const period=statPeriod(state),players=snapshotPlayers(game,period);
 root.innerHTML='<div class="free-report-heading"><span class="free-kicker">FREE MATCHUP INTELLIGENCE</span><h3>Team Advantages & Players to Watch</h3><p>A quick view of published team statistics and season-to-date leaders before the deeper Pro research.</p></div>'+
 '<div class="free-report-grid"><section class="free-report-box"><h4>TEAM ADVANTAGES</h4>'+comparisonHTML(game,state)+'</section>'+
 '<section class="free-report-box"><h4>PLAYERS TO WATCH</h4>'+playerCardsHTML(players,period)+
 '<p class="free-data-caption">'+(period?'Season yardage through Week '+period.through+' · '+String(period.updated||"").slice(0,10):"No verified season data")+'</p></section></div>'+
 '<div class="free-pro-bridge"><p>Looking for complete opponent game logs and positional scouting?</p><a href="#pro" id="freeExplorePro">Explore Gridiron Pro →</a></div>';
 const link=$("freeExplorePro");
 link?.addEventListener("click",()=>{
  document.getElementById("overlay")?.classList.add("hidden");
  document.body.style.overflow="";
  window.GridironOpenView?.("pro");
 });
}
window.GridironHome={renderHome,renderReport,miniAdvantages};
})();
