"use strict";
const projects={
  flappy:["Flappy Bird","GAME / ARCADE","Keep the bird airborne and beat your best run.",initFlappy],
  atc:["ATC: Rush Hour","GAME / SIMULATION","Take the radar at Bay Approach and manage a 30-minute shift.",root=>{
    root.innerHTML='<div class="atc-links"><a class="btn outline" href="atc/index.html">Open full-size radar</a></div><iframe class="atc-frame" src="atc/index.html" title="ATC: Rush Hour radar simulator"></iframe>';
  }],
  casino:["Casino Club","GAME / CARDS & CHANCE","Play five-card draw or drop a ball through the Plinko board.",initCasino],
};
const id = new URLSearchParams(location.search).get("id");
const websites = {gallery:"flight-frames", persona:"personality-index", career:"pathmatch"};
const project = projects[id];
if (Object.hasOwn(websites, id)) {
  location.replace(websites[id] + "/index.html");
} else if(Array.isArray(project)){
  const [name,category,description,init]=project;
  document.title=name+" — Colin";document.querySelector("#project-title").textContent=name+".";
  document.querySelector("#category").textContent=category;document.querySelector("#project-desc").textContent=description;
  init(document.querySelector("#experience"));
}else{
  document.querySelector("#project-title").textContent="Project unavailable.";
  document.querySelector("#project-desc").textContent="Return to All projects to choose a project.";
}
