/* Gridiron Pro: interactive analytics-preview UI.
   No invented statistical values and no billing or entitlement claims. */
(() => {
 "use strict";
 const positions={
  QB:[["Passing yards allowed / game","Opponent passing production"],["Passing touchdowns allowed","Scoring production through the air"],["Completion percentage allowed","Passing efficiency"],["Sack rate","Defensive pass-pressure results"]],
  RB:[["RB rushing yards allowed / game","Production by opposing running backs"],["Yards per carry allowed","Rushing efficiency"],["RB targets / game","Receiving opportunities for running backs"],["RB rushing touchdowns allowed","Rushing scores conceded"]],
  WR:[["WR receiving yards allowed / game","Combined wide-receiver production"],["WR receptions allowed / game","Completed passes to wide receivers"],["WR receiving touchdowns allowed","Scores conceded to receivers"],["Explosive WR receptions","Long gains conceded to wide receivers"]],
  TE:[["TE receiving yards allowed / game","Tight-end receiving production"],["TE receptions allowed / game","Completed passes to tight ends"],["TE receiving touchdowns allowed","Scores conceded to tight ends"],["Yards per TE target","Receiving efficiency allowed"]]
 };
 let selectedPosition="QB",selectedTeam="",teams=[];
 const byId=id=>document.getElementById(id);
 const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function updateTeamChoices(games){
  const map=new Map();
  for(const g of games||[])for(const team of [g.away,g.home])if(team?.id)map.set(String(team.id),{id:String(team.id),name:team.name,abbr:team.abbr});
  teams=[...map.values()].sort((a,b)=>a.name.localeCompare(b.name));
  const select=byId("proTeam");
  if(!select)return;
  select.replaceChildren();
  const placeholder=document.createElement("option");placeholder.value="";placeholder.textContent="Choose a defense";select.add(placeholder);
  for(const team of teams){const option=document.createElement("option");option.value=team.id;option.textContent=team.name;select.add(option);}
  if(!map.has(selectedTeam))selectedTeam="";
  select.value=selectedTeam;
  render();
 }
 function render(){
  const metrics=byId("proMetrics"),note=byId("proDataStatus");
  if(!metrics||!note)return;
  metrics.replaceChildren();
  const heading=byId("proPositionTitle");
  if(heading)heading.textContent=({QB:"QUARTERBACK",RB:"RUNNING BACK",WR:"WIDE RECEIVER",TE:"TIGHT END"})[selectedPosition]+" ANALYSIS";
  const current=teams.find(t=>t.id===selectedTeam);
  note.textContent=current?current.name+" · "+selectedPosition+" · Full opponent-allowance dataset not yet connected.":"Choose a defense to explore available metric categories.";
  for(const [name,description] of positions[selectedPosition]){
   const card=document.createElement("article");card.className="pro-metric";
   const nameElement=document.createElement("div");nameElement.className="pro-metric-label";nameElement.textContent=name;
   const value=document.createElement("strong");value.textContent="—";
   const desc=document.createElement("small");desc.textContent=description;
   const unavailable=document.createElement("span");unavailable.className="pro-metric-status";unavailable.textContent="DATA PENDING";
   card.append(nameElement,value,desc,unavailable);metrics.append(card);
  }
  document.querySelectorAll("[data-pro-pos]").forEach(b=>{let active=b.dataset.proPos===selectedPosition;b.classList.toggle("selected",active);b.setAttribute("aria-pressed",String(active));});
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
  byId("proTeam")?.addEventListener("change",e=>selectTeam(e.target.value));
  document.querySelectorAll("[data-pro-pos]").forEach(button=>button.addEventListener("click",()=>{selectedPosition=button.dataset.proPos;render();}));
  render();
 }
 window.GridironPro={updateTeams:updateTeamChoices,showGame:showGamePro,selectTeam};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();