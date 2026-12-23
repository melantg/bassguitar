const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');
const script=html.split('<script>')[1].split('</script>')[0];

// Exercise the mobile navigation and audio unlock without a device or browser.
function setup(){
 const listeners={},nodes=new Map();
 let width=390;
 class Element{
  constructor(){this.children=[];this.dataset={};this.attrs={};this.events={};this.className='';this.scrollLeft=0;this.scrollWidth=1500;this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}};}
  get clientWidth(){return width}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items}
  setAttribute(k,v){this.attrs[k]=v}
  addEventListener(k,fn){this.events[k]=fn}
  querySelector(selector){const n=selector.match(/data-fret="(\d+)"/);return n?this.children.find(c=>+c.dataset.fret===+n[1]):null}
  querySelectorAll(){return this.children}
  getBoundingClientRect(){
   if(this.dataset.fret!==undefined){const left=+this.dataset.fret*50-node('.neckscroll').scrollLeft;return {left,right:left+50,width:50}}
   return {left:0,right:width,width};
  }
  scrollTo({left}){this.scrollLeft=left}
 }
 function node(id){if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)}
 const media={matches:true,addEventListener(k,fn){this[k]=fn}};
 class AudioContext{
  constructor(){this.state='suspended';this.sampleRate=44100;this.destination={}}
  createBuffer(){return {}}
  createBufferSource(){return {connect(){},start(){},disconnect(){}}}
  resume(){this.state='running';return Promise.resolve()}
 }
 const document={getElementById:node,querySelector:node,querySelectorAll:()=>[],
  createElement:()=>new Element(),createTextNode:t=>t,
  addEventListener:(k,fn)=>{listeners['document:'+k]=fn}};
 const window={AudioContext,matchMedia:q=>q.includes('max-width')?media:{matches:false},
  addEventListener:(k,fn)=>{listeners[k]=fn}};
 const ctx=vm.createContext({document,window,console,setTimeout,clearTimeout,
  requestAnimationFrame:fn=>{fn();return 1},cancelAnimationFrame(){}});
 vm.runInContext(script,ctx);
 return {node,ctx,listeners,media,resize:w=>{width=w},run:s=>vm.runInContext(s,ctx)};
}

test('phone navigation covers the selected fret count',()=>{
 const app=setup();
 assert.equal(app.node('fretJump').children.length,13);
 app.run('setRange(24)');
 assert.equal(app.node('fretJump').children.length,25);
 app.node('fretJump').value='20';
 app.node('fretJump').events.change();
 assert.ok(app.node('.neckscroll').scrollLeft>0);
 app.run('updateFretWindow()');
 assert.match(app.node('fretWindow').textContent,/of 24/);
 app.run('setRange(12)');
 assert.equal(app.node('fretJump').children.length,13);
});

test('orientation changes retain the current fret window',()=>{
 const app=setup();
 app.run('setRange(24);scrollToFret(8,"auto");updateFretWindow()');
 const before=app.run('firstVisibleFret');
 app.resize(844);
 app.listeners.orientationchange();
 assert.ok(Math.abs(app.run('firstVisibleFret')-before)<=2);
});

test('a touch end unlocks suspended audio',async()=>{
 const app=setup();
 app.listeners['document:touchend']();
 assert.equal(app.run('audioContext.state'),'running');
 assert.ok(app.run('audioContext.sampleRate')>0);
});

test('note quiz advances automatically and marks each tenth correct answer',()=>{
 const app=setup(),timers=[];
 app.ctx.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length};
 app.ctx.clearTimeout=()=>{};
 app.run('play=()=>{}; celebrate=group=>{globalThis.groupCelebration=group}; level=2; question(); answer(target.m%12)');
 assert.equal(app.run('groupCelebration'),false);
 assert.equal(timers.at(-1).ms,2600);
 timers.at(-1).fn();
 assert.equal(app.run('answered'),false);
 app.run('correct=9; answer(target.m%12)');
 assert.equal(app.run('groupCelebration'),true);
 assert.equal(timers.at(-1).ms,3600);
 for(const milestone of [20,30,40]){
  app.run('answered=false;correct='+ (milestone-1) +';answer(target.m%12)');
  assert.equal(app.run('groupCelebration'),true);
  assert.equal(timers.at(-1).ms,3600);
 }
});

test('leaving the quiz prevents a pending advance',()=>{
 const app=setup(),timers=[];
 app.ctx.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length};
 app.ctx.clearTimeout=()=>{};
 app.run('play=()=>{}; celebrate=()=>{}; level=2; question(); answer((target.m+1)%12); level=1');
 const target=app.run('target');
 timers.at(-1).fn();
 assert.equal(app.run('target'),target);
});

test('sight reading advances after success and celebrates each tenth correct pitch',()=>{
 const app=setup(),timers=[];
 app.ctx.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length};
 app.ctx.clearTimeout=()=>{};
 app.run('play=()=>{};drawStaff=()=>{};celebrate=(group,count)=>{globalThis.celebrationResult=[group,count]};level=6;sightQuestion()');
 app.run('sightAnswer(cells.find(c=>c.m!==sightTarget))');
 assert.equal(app.run('sightCorrect'),0);
 app.run('sightAnswer(cells.find(c=>c.m===sightTarget))');
 assert.equal(app.run('sightCorrect'),1);
 assert.equal(app.run('celebrationResult[0]'),false);
 assert.equal(timers.at(-1).ms,2600);
 app.run('sightAnswer(cells.find(c=>c.m===sightTarget))');
 assert.equal(app.run('sightCorrect'),1);
 timers.at(-1).fn();
 assert.equal(app.run('sightSolved'),false);
 for(const count of [10,20,30]){
  app.run('sightCorrect='+(count-1)+';sightAnswer(cells.find(c=>c.m===sightTarget))');
  assert.equal(app.run('celebrationResult[0]'),true);
  assert.equal(app.run('celebrationResult[1]'),count);
  assert.equal(timers.at(-1).ms,3600);
  timers.at(-1).fn();
 }
});

test('ear training plays ascending pairs and accepts either answer style',()=>{
 const app=setup(),timers=[],played=[];
 app.ctx.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length};
 app.ctx.clearTimeout=()=>{};
 app.ctx.record=m=>played.push(m);
 app.run('play=m=>record(m);celebrate=()=>{};level=7;earQuestion()');
 const root=app.run('earRoot.m'),step=app.run('earStep');
 assert.ok(step>=1&&step<=12);
 assert.equal(app.run('earReady'),false);
 app.run('answerEar(earStep)');
 assert.equal(app.run('earTotal'),0);
 assert.deepEqual(played,[root]);
 assert.equal(timers.at(-1).ms,500);
 timers.at(-1).fn();
 assert.deepEqual(played,[root,root+step]);
 app.run('answerEar(earStep)');
 assert.equal(app.run('earCorrect'),1);
 assert.equal(app.run('earAnswered'),true);
 timers.at(-1).fn();
 assert.equal(app.run('earAnswered'),false);
 app.run('setEarMode("note");earReady=true;answerEar((earRoot.m+earStep)%12)');
 assert.equal(app.run('earCorrect'),2);
 assert.equal(app.run('earTotal'),2);
});

test('ear questions have playable targets for every tuning and fret range',()=>{
 const app=setup();
 app.run('play=()=>{};level=7');
 for(const count of [4,5,6]){
  for(const frets of [12,24]){
   app.run('updateTuning('+count+');setRange('+frets+')');
   for(let i=0;i<20;i++){
    app.run('earQuestion()');
    assert.equal(app.run('cells.some(c=>c.m===earRoot.m+earStep)'),true);
   }
  }
 }
});

test('interval exercise defaults to interval answers and replays from the root',()=>{
 const app=setup(),timers=[],played=[];
 app.ctx.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length};
 app.ctx.clearTimeout=()=>{};
 app.ctx.record=m=>played.push(m);
 app.run('play=m=>record(m);switchLevel(7)');
 assert.equal(app.run('earMode'),'interval');
 const root=app.run('earRoot.m');
 assert.deepEqual(played,[root]);
 app.run('choose(earRoot)');
 assert.deepEqual(played,[root,root]);
 timers.at(-1).fn();
 assert.equal(played.length,3);
});

test('note labels show enharmonic equivalents without changing pitch',()=>{
 const app=setup();
 assert.equal(app.run('noteName(34)'),'A♯/B♭');
 assert.equal(app.run('pitch(34)'),'A♯1/B♭1');
 assert.equal(app.run('noteName(33)'),'A');
 assert.equal(app.run('displaySpelling("B♭",34)'),'B♭/A♯');
 assert.equal(app.run('displaySpelling("E♯",41)'),'E♯');
});

test('triads and scales play up and back down without repeating the octave',()=>{
 for(const kind of ['triad','scale']){
  const app=setup(),timers=[],played=[];
  app.ctx.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length};
  app.ctx.clearTimeout=()=>{};
  app.ctx.record=m=>played.push(m);
  app.run('play=m=>record(m);level='+(kind==='triad'?3:4)+';selected=cells.find(c=>c.s===3&&c.f===3);'+(kind==='triad'?'startTriad()':'startScale()'));
  for(let i=0;timers.length&&i<30;i++)timers.shift().fn();
  const ascent=kind==='triad'?4:8;
  assert.equal(played.length,ascent*2-1);
  assert.equal(played[ascent-1]-played[0],12);
  assert.deepEqual(played.slice(ascent),played.slice(0,ascent-1).reverse());
 }
});

test('high selected roots still produce an ascending scale when possible',()=>{
 const app=setup();
 app.run('level=4;selected=cells.find(c=>c.s===0&&c.f===maxFrets);startScale(false)');
 assert.equal(app.run('scaleDescending'),false);
 assert.equal(app.run('scaleSequence.length'),8);
 assert.equal(app.run('scaleSequence[7].m-scaleSequence[0].m'),12);
 assert.equal(app.run('scaleSequence[0].m%12===selected.m%12'),true);
});

test('sight reading reports correct attempts and resets streak on mistakes',()=>{
 const app=setup(),timers=[];
 app.ctx.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length};
 app.ctx.clearTimeout=()=>{};
 app.run('play=()=>{};drawStaff=()=>{};celebrate=()=>{};level=6;sightQuestion()');
 app.run('sightAnswer(cells.find(c=>c.m===sightTarget))');
 assert.equal(app.node('sightScore').textContent,'1 / 1');
 assert.equal(app.node('sightStreak').textContent,1);
 app.run('sightAnswer(cells.find(c=>c.m===sightTarget))');
 assert.equal(app.node('sightScore').textContent,'1 / 1');
 timers.at(-1).fn();
 app.run('sightAnswer(cells.find(c=>c.m!==sightTarget))');
 assert.equal(app.node('sightScore').textContent,'1 / 2');
 assert.equal(app.node('sightStreak').textContent,0);
 app.run('sightAnswer(cells.find(c=>c.m===sightTarget))');
 assert.equal(app.node('sightScore').textContent,'2 / 3');
 assert.equal(app.node('sightStreak').textContent,1);
 app.node('sightReset').events.click();
 assert.equal(app.node('sightScore').textContent,'0 / 0');
 assert.equal(app.node('sightStreak').textContent,0);
 assert.equal(app.run('sightSolved'),false);
});

test('interval hints last through the second note and stay off after a ten-answer streak',()=>{
 const app=setup(),timers=new Map();let id=0;
 app.ctx.setTimeout=(fn,ms)=>{timers.set(++id,{fn,ms});return id};
 app.ctx.clearTimeout=key=>timers.delete(key);
 function fire(key){const timer=timers.get(key);assert.ok(timer);timers.delete(key);timer.fn();}
 app.run('play=()=>{};celebrate=()=>{};level=7;earQuestion()');
 assert.equal(app.run('earHint'),null);
 fire(app.run('earPlayTimer'));
 assert.equal(app.run('earHint.m===earRoot.m+earStep'),true);
 assert.equal(timers.get(app.run('earHintTimer')).ms,1350);
 fire(app.run('earHintTimer'));
 assert.equal(app.run('earHint'),null);
 app.run('answerEar(earStep)');
 fire(app.run('earAdvanceTimer'));
 fire(app.run('earPlayTimer'));
 app.run('answerEar(0)');
 assert.equal(app.run('earStreak'),0);
 fire(app.run('earAdvanceTimer'));
 for(let i=0;i<10;i++){
  fire(app.run('earPlayTimer'));
  assert.ok(app.run('earHint'));
  app.run('answerEar(earStep)');
  fire(app.run('earAdvanceTimer'));
 }
 assert.equal(app.run('earHintsComplete'),true);
 fire(app.run('earPlayTimer'));
 assert.equal(app.run('earHint'),null);
 app.run('answerEar(0)');
 assert.equal(app.run('earStreak'),0);
 fire(app.run('earAdvanceTimer'));
 fire(app.run('earPlayTimer'));
 assert.equal(app.run('earHint'),null);
});

test('interval hints stay within four frets and prefer another string',()=>{
 const app=setup();
 for(const count of [4,5,6]){
  for(const frets of [12,24]){
   app.run('updateTuning('+count+');setRange('+frets+')');
   for(let step=1;step<=12;step++){
    assert.equal(app.run('cells.some(c=>earHintPosition(c,'+step+'))'),true);
    assert.equal(app.run(`cells.every(root=>{
     const hint=earHintPosition(root,${step});
     const candidates=cells.filter(c=>c.m===root.m+${step}&&Math.abs(c.f-root.f)<=4);
     return !candidates.length ? !hint :
      hint&&Math.abs(hint.f-root.f)<=4&&
      (!candidates.some(c=>c.s!==root.s)||hint.s!==root.s);
    })`),true);
   }
  }
 }
});

test('three consecutive misses restore hints until another ten correct in a row',()=>{
 const app=setup();
 app.ctx.setTimeout=()=>1;app.ctx.clearTimeout=()=>{};
 app.run('play=()=>{};celebrate=()=>{};level=7;earQuestion()');
 function answer(right){
  app.run('earReady=true;earAnswered=false;answerEar('+(right?'earStep':'0')+')');
 }
 for(let i=0;i<10;i++)answer(true);
 assert.equal(app.run('earHintsComplete'),true);
 answer(false);answer(false);
 assert.equal(app.run('earHintsComplete'),true);
 answer(true);
 assert.equal(app.run('earWrongStreak'),0);
 for(let i=0;i<3;i++)answer(false);
 assert.equal(app.run('earHintsComplete'),false);
 app.run('showEarHint()');
 assert.ok(app.run('earHint'));
 for(let i=0;i<9;i++)answer(true);
 assert.equal(app.run('earHintsComplete'),false);
 answer(true);
 assert.equal(app.run('earHintsComplete'),true);
 assert.equal(app.run('earHint'),null);
});

test('landscape suggestion can be dismissed',()=>{
 const app=setup();
 app.node('dismissLandscape').events.click();
 assert.equal(app.node('landscapeNotice').hidden,true);
});
