"use strict";

function questionFlow(root,questions,done,label){
  const answers=[];let step=0;
  function display(moveFocus){
    const q=questions[step];
    root.innerHTML=`<div class="quiz-panel"><div class="quiz-top"><span class="tag"></span><span class="count"></span></div><progress value="${step+1}" max="${questions.length}" aria-label="Question progress"></progress><h2 tabindex="-1"></h2><div class="answers"></div><div class="quiz-bottom"><button class="btn outline prev">Back</button><button class="btn dark next">${step===questions.length-1?"See results":"Next"}</button></div></div>`;
    root.querySelector(".tag").textContent=label;root.querySelector(".count").textContent=(step+1)+" / "+questions.length;
    const heading=root.querySelector("h2");heading.textContent=q.q;if(moveFocus)heading.focus({preventScroll:true});
    const next=root.querySelector(".next");next.disabled=answers[step]===undefined;
    q.options.forEach((o,i)=>{
      const b=document.createElement("button");b.className="answer";b.textContent=o.label;b.setAttribute("aria-pressed",String(answers[step]===i));
      b.onclick=()=>{answers[step]=i;root.querySelectorAll(".answer").forEach((el,j)=>el.setAttribute("aria-pressed",String(i===j)));next.disabled=false;};
      root.querySelector(".answers").append(b);
    });
    const prev=root.querySelector(".prev");prev.disabled=step===0;prev.onclick=()=>{step--;display(true);};
    next.onclick=()=>{if(answers[step]===undefined)return;if(step===questions.length-1)done(questions.map((q,i)=>q.options[answers[i]]));else{step++;display(true);}};
  }display(false);
}
function initCareer(root){
  let matches=[],draft={};let mode="quiz";
  root.innerHTML='<div class="tabs career-tabs" role="group" aria-label="PathMatch tools"><button data-tool="quiz">Career finder</button><button data-tool="resume">Résumé builder</button></div><div id="career-body"></div>';
  const body=root.querySelector("#career-body");
  function switchTo(name){mode=name;root.querySelectorAll("[data-tool]").forEach(b=>b.setAttribute("aria-pressed",String(name===b.dataset.tool)));if(name==="resume")resume();else if(matches.length)results();else quiz();}
  function quiz(){questionFlow(body,QUIZ,answers=>{
    const counts={};answers.forEach(a=>a.tags.forEach(tag=>counts[tag]=(counts[tag]||0)+1));
    matches=CAREERS.map(c=>({...c,score:c.tagKeys.reduce((sum,tag)=>sum+(counts[tag]||0),0)/c.tagKeys.length})).sort((a,b)=>b.score-a.score).slice(0,3);
    results();
  },"PATHMATCH · CAREER FINDER");}
  function results(){
    body.innerHTML='<div class="quiz-panel result"><span class="tag">YOUR CAREER MATCHES</span><h2 tabindex="-1">Three paths to explore.</h2><p>Ranked by the interests you chose in the quiz. Pick a role to start your résumé.</p><div class="matches"></div><button class="btn outline retake">Retake career quiz</button></div>';
    body.querySelector("h2").focus({preventScroll:true});
    matches.forEach(c=>{const row=document.createElement("div");row.className="match-row";const meta=document.createElement("div"),title=document.createElement("h3"),tags=document.createElement("p");title.textContent=c.role;tags.textContent=c.tags.map(t=>t.label).join(" · ");meta.append(title,tags);
      const b=document.createElement("button");b.className="btn outline";b.textContent="Use role";b.onclick=()=>{draft.role=c.role;switchTo("resume");};row.append(meta,b);body.querySelector(".matches").append(row);});
    body.querySelector(".retake").onclick=()=>{matches=[];quiz();};
  }
  const fields=[["name","Full name","Jamie Lee"],["contact","Contact details","Email, phone, or portfolio URL"],["role","Target role","Role you’re applying for"],["summary","Profile","A few sentences about your background and goals"],["experience","Experience & projects","Role or project, dates, and what you accomplished"],["education","Education","School, program, and graduation date"],["skills","Skills","Tools, languages, or strengths"]];
  function resume(){
    body.innerHTML='<div class="resume-layout"><form class="resume-form quiz-panel"><span class="tag">RÉSUMÉ BUILDER</span><h2>Your details.</h2></form><div class="resume-side"><article class="resume-paper" aria-label="Résumé preview"></article><div class="resume-actions"><button class="btn dark print">Print / Save PDF</button><button class="btn outline download">Download text</button></div></div></div>';
    function preview(){const paper=body.querySelector(".resume-paper");paper.replaceChildren();
      fields.forEach(([key,label])=>{if(!draft[key]?.trim()&&key!=="name")return;if(["summary","experience","education","skills"].includes(key)){let h=document.createElement("h4");h.textContent=label;paper.append(h);}
        const line=document.createElement(key==="name"?"h2":key==="role"?"h3":"p");line.textContent=draft[key]?.trim()||"Your name";paper.append(line);});
      body.querySelectorAll(".resume-actions button").forEach(b=>b.disabled=!draft.name?.trim());}
    fields.forEach(([key,title,placeholder],i)=>{const label=document.createElement("label");label.textContent=title;const field=document.createElement(i<3?"input":"textarea");field.name=key;field.value=draft[key]||"";field.placeholder=placeholder;if(i>=3)field.rows=3;field.oninput=()=>{draft[key]=field.value;preview();};label.append(field);body.querySelector("form").append(label);});
    body.querySelector("form").onsubmit=e=>e.preventDefault();body.querySelector(".print").onclick=()=>window.print();
    body.querySelector(".download").onclick=()=>{const text=fields.filter(([k])=>draft[k]?.trim()).map(([k,label])=>["name","contact","role"].includes(k)?draft[k].trim():label.toUpperCase()+"\n"+draft[k].trim()).join("\n\n");
      const url=URL.createObjectURL(new Blob([text+"\n"],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="resume.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};preview();
  }
  // Keep an unfinished quiz mounted when switching to the résumé tool.
  let quizView=null;
  root.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>{
    if(mode===b.dataset.tool)return;
    if(mode==="quiz"&&!matches.length){quizView=document.createElement("div");while(body.firstChild)quizView.append(body.firstChild);}
    if(b.dataset.tool==="quiz"&&quizView){mode="quiz";root.querySelectorAll("[data-tool]").forEach(t=>t.setAttribute("aria-pressed",String(t===b)));body.replaceChildren(...quizView.childNodes);quizView=null;}
    else switchTo(b.dataset.tool);
  });switchTo("quiz");
}
