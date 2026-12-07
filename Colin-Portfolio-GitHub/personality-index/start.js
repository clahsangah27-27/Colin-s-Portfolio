"use strict";

const testRoot = document.querySelector("#personality-tool");
const guide = document.querySelector("#type-list");
const scale = ["Rarely like me", "Occasionally like me", "Sometimes like me", "Often like me", "Very much like me"];
const prompts = [];
for (let round = 0; round < 3; round++) {
  for (let position = 0; position < 9; position++) {
    const type = (position * 4 + round * 2) % 9;
    prompts.push({type, statement: enneagramTypes[type].prompts[round]});
  }
}
enneagramTypes.forEach((type, i) => {
  const entry = document.createElement("details");
  entry.className = "type-entry";
  entry.id = "type-" + (i + 1);
  entry.style.setProperty("--type-tone", type.color);
  entry.innerHTML = `<summary><span class="type-number">0${i+1}</span><span>The ${type.name}</span><small>${type.theme}</small></summary><p>${type.description}</p><p class="reflection">${type.reflection}</p>`;
  guide.append(entry);
});

let answers = [];
let step = 0;

function begin() {
  answers = []; step = 0;
  document.body.classList.add("taking-quiz");
  renderQuestion();
  testRoot.scrollIntoView({block:"start"});
}
function renderQuestion() {
  const {statement} = prompts[step];
  testRoot.innerHTML = `<div class="test-sheet"><div class="test-kicker">Enneagram self-reflection <span>${step+1} / ${prompts.length}</span></div>
    <progress value="${step+1}" max="${prompts.length}" aria-label="Question progress"></progress>
    <h2 tabindex="-1">${statement}</h2><fieldset><legend>How closely does this describe you?</legend><div class="scale"></div></fieldset>
    <div class="test-actions"><button class="btn outline" id="previous" ${step===0?"disabled":""}>Back</button><button class="btn dark" id="next">${step===prompts.length-1?"See my results":"Next"}</button></div></div>`;
  const next = testRoot.querySelector("#next");
  next.disabled = answers[step] === undefined;
  scale.forEach((label, i) => {
    const option = document.createElement("label");
    option.innerHTML = `<input type="radio" name="rating" value="${i}"><span>${label}</span>`;
    const input = option.firstElementChild;
    input.checked = answers[step] === i;
    input.onchange = () => {answers[step] = i; next.disabled = false;};
    testRoot.querySelector(".scale").append(option);
  });
  testRoot.querySelector("#previous").onclick = () => {step--; renderQuestion();};
  next.onclick = () => {if (answers[step] === undefined) return; if (step === prompts.length-1) renderResults(); else {step++; renderQuestion();}};
  testRoot.querySelector("h2").focus({preventScroll:true});
}
function renderResults() {
  const scores = enneagramTypes.map(() => 0);
  answers.forEach((rating, i) => scores[prompts[i].type] += rating);
  const max = Math.max(...scores);
  const leaders = enneagramTypes.map((_, i) => i).filter(i => scores[i] === max);
  const flat = leaders.length === 9;
  const headline = flat ? "An even profile." : leaders.length === 1 ? "Type "+(leaders[0]+1)+" · The "+enneagramTypes[leaders[0]].name : "A shared lead.";
  testRoot.innerHTML = `<div class="test-sheet"><div class="test-kicker">Your Enneagram profile</div><h2 tabindex="-1">${headline}</h2><div class="interpretation"></div><h3>Your nine scores</h3><p class="score-key">Each type has three prompts worth up to four points each.</p><div class="scores"></div><div class="test-actions"><button id="review" class="btn outline">Review answers</button><button id="retake" class="btn dark">Start again</button></div></div>`;
  const copy = testRoot.querySelector(".interpretation");
  if (flat) copy.textContent = "All nine types received the same score. Browse the type guide and consider which motivation sounds most familiar.";
  else if (leaders.length === 1) copy.textContent = enneagramTypes[leaders[0]].description + " " + enneagramTypes[leaders[0]].reflection;
  else copy.textContent = "Your highest scores are tied for "+leaders.map(i=>"Type "+(i+1)+" ("+enneagramTypes[i].name+")").join(", ")+". Read their profiles below and see which motivation feels more familiar.";
  [...scores.keys()].sort((a,b)=>scores[b]-scores[a]||a-b).forEach(i=>{
    const row = document.createElement("div");row.className="score-row";
    row.innerHTML = `<a href="#type-${i+1}">${i+1} · ${enneagramTypes[i].name}</a><meter min="0" max="12" value="${scores[i]}" aria-label="${enneagramTypes[i].name} score"></meter><span>${scores[i]} / 12</span>`;
    row.querySelector("a").onclick=()=>{document.querySelector("#type-"+(i+1)).open=true;};
    testRoot.querySelector(".scores").append(row);
  });
  testRoot.querySelector("#review").onclick=()=>{step=0;renderQuestion();};
  testRoot.querySelector("#retake").onclick=begin;
  testRoot.querySelector("h2").focus({preventScroll:true});testRoot.scrollIntoView({block:"start"});
}
document.querySelector("#begin").onclick = begin;
