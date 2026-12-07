"use strict";

function initFlappy(root) {
  root.innerHTML = `<div class="game-panel"><div class="game-toolbar"><strong>Flappy Bird</strong><span id="scoreboard">Score 0 · Best 0</span></div><canvas id="flight" class="flight" width="720" height="380" tabindex="0" aria-label="Flappy Bird. Press Space, click, or tap to flap."></canvas><div class="game-controls"><p id="flight-status" role="status">Fly through the gaps. Tap the sky or press Space to flap.</p><button class="game-button" id="fly">Start flight</button></div></div>`;
  const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d");
  const action = root.querySelector("#fly"), status = root.querySelector("#flight-status");
  const sprite = new Image(); sprite.src = "assets/bird.png";
  let state = "ready", birdY = 170, vel = 0, gates = [], score = 0, last = 0, frame = 0;
  let best = 0;
  try { best = Number(localStorage.getItem("colin.flappy.best")) || 0; } catch {}
  function scoreText() { root.querySelector("#scoreboard").textContent = `Score ${score} · Best ${best}`; }
  function gate(x) { return {x, y: 42 + Math.random() * 139, passed: false}; }
  function draw() {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#d5d7ce"; ctx.fillRect(0,0,720,380);
    ctx.fillStyle = "#eceee5";
    for (let i=0;i<6;i++) {
      let x=i*145-15;
      ctx.fillRect(x,65+(i%3)*27,65,13); ctx.fillRect(x+16,56+(i%3)*27,30,13);
    }
    for(let i=0;i<42;i++) {
      const h=17+((i*37)%43);ctx.fillStyle="#b2b6aa";ctx.fillRect(i*19,350-h,15,h);
      ctx.fillStyle="#d1d4c9";for(let j=0;j<h-8;j+=10)ctx.fillRect(i*19+3,355-h+j,4,4);
    }
    for (const g of gates) {
      for (const [top,h,lip] of [[0,g.y,g.y-13],[g.y+125,350-g.y-125,g.y+125]]) {
        ctx.fillStyle="#2f332d";ctx.fillRect(g.x,top,51,h);ctx.fillStyle="#848c7b";ctx.fillRect(g.x+4,top,43,h);
        ctx.fillStyle="#bbc1b3";ctx.fillRect(g.x+7,top,7,h);ctx.fillStyle="#626b5b";ctx.fillRect(g.x+35,top,9,h);
        ctx.fillStyle="#30352d";ctx.fillRect(g.x-4,lip,59,14);ctx.fillStyle="#9da592";ctx.fillRect(g.x-1,lip+3,53,8);
      }
    }
    ctx.fillStyle="#41463c";ctx.fillRect(0,350,720,5);ctx.fillStyle="#a0a994";ctx.fillRect(0,355,720,25);
    for(let i=0;i<50;i++){ctx.fillStyle="#66705e";ctx.fillRect(i*16,358,8,4);}
    ctx.save();ctx.translate(152,birdY);ctx.rotate(Math.max(-.25,Math.min(.7,vel/600)));
    if(sprite.complete&&sprite.naturalWidth)ctx.drawImage(sprite,-18,-13,36,27);
    else{ctx.fillStyle="#20251d";ctx.fillRect(-15,-10,30,20);}ctx.restore();
    if(state!=="running"){
      ctx.fillStyle="#171815dd";ctx.fillRect(229,135,262,84);ctx.fillStyle="white";ctx.textAlign="center";
      ctx.font="bold 28px monospace";ctx.fillText(state==="over"?"FLIGHT OVER":state==="paused"?"PAUSED":"FLAPPY BIRD",360,172);
      ctx.font="14px monospace";ctx.fillText(state==="over"?`Score ${score} · Try again`:state==="paused"?"Tap to resume":"Tap to take off",360,199);
    }
  }
  function end() {
    state="over"; best=Math.max(best,score);try{localStorage.setItem("colin.flappy.best",String(best));}catch{}
    scoreText();action.textContent="Play again";status.textContent=`Flight over. You passed ${score} gates.`;
  }
  function tick(time){
    if(state!=="running")return;
    const dt=Math.min((time-last)/1000,.033);last=time;vel+=680*dt;birdY+=vel*dt;
    for(const g of gates){
      g.x-=159*dt;
      if(g.x+50<137&&!g.passed){g.passed=true;score++;scoreText();}
      if(164>g.x-3&&140<g.x+54&&(birdY-9<g.y||birdY+9>g.y+125))end();
    }
    if(gates[0].x < -60){gates.shift();gates.push(gate(gates[gates.length-1].x+240));}
    if(state==="running"&&(birdY+10>=350||birdY-9<=0))end();
    draw();if(state==="running")frame=requestAnimationFrame(tick);
  }
  function flap(){
    if(state!=="running"){
      if(state!=="paused"){score=0;birdY=170;gates=[gate(390),gate(630),gate(870)];scoreText();}
      state="running";last=performance.now();action.textContent="Flap";status.textContent="Tap, click, or press Space to climb.";frame=requestAnimationFrame(tick);
    }
    vel=-260;
  }
  canvas.addEventListener("pointerdown",e=>{e.preventDefault();canvas.focus({preventScroll:true});flap();});
  action.addEventListener("click",()=>{canvas.focus({preventScroll:true});flap();});
  document.addEventListener("keydown",e=>{
    if(e.code==="Space"&&!e.repeat&&(e.target===canvas||e.target===document.body)){e.preventDefault();flap();}
  });
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&state==="running"){state="paused";cancelAnimationFrame(frame);action.textContent="Resume";status.textContent="Flight paused.";draw();}
  });
  gates=[gate(390),gate(630),gate(870)];sprite.onload=draw;scoreText();draw();
}

function pokerRank(hand) {
  const values=hand.map(c=>c.value).sort((a,b)=>a-b);
  const counts=new Map();values.forEach(n=>counts.set(n,(counts.get(n)||0)+1));
  const groups=[...counts.values()].sort((a,b)=>b-a);
  const straight=counts.size===5&&(values[4]-values[0]===4||values.join(",")==="2,3,4,5,14");
  const flush=hand.every(c=>c.suit===hand[0].suit);
  if(straight&&flush)return values[0]===10?["Royal flush",250]:["Straight flush",50];
  if(groups[0]===4)return ["Four of a kind",25];
  if(groups[0]===3&&groups[1]===2)return ["Full house",9];
  if(flush)return ["Flush",6];if(straight)return ["Straight",4];if(groups[0]===3)return ["Three of a kind",3];
  if(groups[0]===2&&groups[1]===2)return ["Two pair",2];
  if([...counts].some(([value,count])=>value>=11&&count===2))return ["Jacks or better",1];
  return ["No paying hand",0];
}
function initCasino(root){
  root.innerHTML=`<div class="game-panel"><div class="game-toolbar"><strong>Casino Club</strong><span id="balance"></span></div><div class="casino-content"><div class="tabs" role="group" aria-label="Choose game"><button data-mode="Poker" aria-pressed="true">Draw poker</button><button data-mode="Plinko" aria-pressed="false">Plinko</button></div><div id="table"></div><div class="casino-actions"><label>Bet <select id="bet"><option>10</option><option>25</option><option>50</option></select></label><button class="game-button" id="play"></button><button id="refill" class="btn outline" hidden>Refill credits</button></div><p id="round" class="round" role="status"></p><small>Virtual credits for this session. Each multiplier includes the stake.</small></div></div>`;
  let credits=1000,mode="Poker",phase="ready",hand=[],deck=[],stake=0,held=new Set(),frame=0;
  const table=root.querySelector("#table"),play=root.querySelector("#play"),bet=root.querySelector("#bet"),round=root.querySelector("#round");
  const payouts=[8,3,1.5,1,.5,.25,.5,1,1.5,3,8];
  function update(){
    const busy=phase==="drawing"||phase==="dropping";
    root.querySelector("#balance").textContent=credits.toLocaleString()+" credits";
    bet.disabled=busy;root.querySelector("#refill").hidden=credits>=10||busy;
    root.querySelectorAll("[data-mode]").forEach(b=>{b.disabled=busy;b.setAttribute("aria-pressed",String(b.dataset.mode===mode));});
    play.textContent=mode==="Plinko"?"Drop ball":phase==="drawing"?"Draw cards":"Deal hand";
    play.disabled=phase==="dropping"||(!busy&&credits<Number(bet.value));
  }
  function cards(){
    const cardRow=table.querySelector(".playing-hand");cardRow.replaceChildren();
    for(let i=0;i<5;i++){
      const c=hand[i],b=document.createElement("button");b.className="playing-card"+(!c?" reverse":"");b.disabled=phase!=="drawing";
      if(c){const rank=({11:"J",12:"Q",13:"K",14:"A"})[c.value]||c.value;
        b.innerHTML=`<span>${rank}</span><em>${c.suit}</em><small>${held.has(i)?"HELD":""}</small>`;
        b.setAttribute("aria-label",`${rank} of ${{"♠":"spades","♣":"clubs","♥":"hearts","♦":"diamonds"}[c.suit]}`);b.setAttribute("aria-pressed",String(held.has(i)));
        b.onclick=()=>{held.has(i)?held.delete(i):held.add(i);cards();cardRow.children[i].focus();};
      }else{b.textContent="♠";b.setAttribute("aria-label","Face-down card");}
      cardRow.append(b);
    }
  }
  function board(ball){
    const canvas=table.querySelector("canvas"),c=canvas.getContext("2d");c.fillStyle="#23251f";c.fillRect(0,0,540,350);
    for(let row=0;row<10;row++)for(let j=0;j<=row;j++){
      c.beginPath();c.arc(270+(j-row/2)*43,35+row*26,3.7,0,2*Math.PI);c.fillStyle="#d9dbd1";c.fill();
    }
    payouts.forEach((m,i)=>{const x=270+(i-5)*43;c.fillStyle=i===0||i===10?"#e0e0d7":"#494d41";c.fillRect(x-20,303,40,31);
      c.textAlign="center";c.font="12px monospace";c.fillStyle=i===0||i===10?"#171815":"#fff";c.fillText(m+"×",x,323);});
    if(ball){c.beginPath();c.arc(ball.x,ball.y,7,0,2*Math.PI);c.fillStyle="#fff";c.fill();}
  }
  function render(){
    phase="ready";hand=[];held.clear();round.textContent="";
    if(mode==="Poker"){table.innerHTML='<p>Deal five cards. Select the cards to hold, then draw once.</p><div class="playing-hand"></div><details><summary>Payout table</summary><p>Jacks or better 1× · Two pair 2× · Three of a kind 3× · Straight 4× · Flush 6× · Full house 9× · Four of a kind 25× · Straight flush 50× · Royal flush 250×</p></details>';cards();}
    else{table.innerHTML='<p>Drop a ball through ten rows of pegs. Its final slot sets the payout.</p><canvas class="plinko-board" width="540" height="350" aria-label="Plinko board with payout slots from 0.25 to 8 times the stake"></canvas>';board();}
    update();
  }
  function drop(){
    phase="dropping";update();round.textContent="Ball in play…";
    const path=[{x:270,y:9},{x:270,y:35}];let rights=0;
    for(let i=0;i<10;i++){rights+=Math.random()<.5?0:1;path.push({x:270+(rights-(i+1)/2)*43,y:i===9?296:35+(i+1)*26});}
    const start=performance.now();
    function animate(t){const pos=Math.min((t-start)/120,path.length-1),j=Math.min(Math.floor(pos),path.length-2),f=pos-j;
      board({x:path[j].x+(path[j+1].x-path[j].x)*f,y:path[j].y+(path[j+1].y-path[j].y)*f-6*Math.sin(f*Math.PI)});
      if(pos<path.length-1)frame=requestAnimationFrame(animate);else{const win=stake*payouts[rights];credits+=win;phase="ready";round.textContent=`${payouts[rights]}× slot · ${win} credits returned.`;update();}
    }frame=requestAnimationFrame(animate);
  }
  play.onclick=()=>{
    if(phase==="dropping")return;
    if(phase==="drawing"){hand=hand.map((c,i)=>held.has(i)?c:deck.pop());const [label,m]=pokerRank(hand);credits+=stake*m;phase="ready";cards();round.textContent=label+" · "+stake*m+" credits returned.";update();return;}
    stake=Number(bet.value);if(stake>credits)return;credits-=stake;
    if(mode==="Plinko"){drop();return;}
    deck=[];for(const suit of ["♠","♥","♦","♣"])for(let value=2;value<=14;value++)deck.push({suit,value});
    for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
    hand=deck.splice(-5);held.clear();phase="drawing";cards();round.textContent="Choose your holds.";update();
  };
  root.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{mode=b.dataset.mode;render();});
  bet.onchange=update;root.querySelector("#refill").onclick=()=>{credits=1000;render();};render();
}
