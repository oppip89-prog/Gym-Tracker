'use strict';
// GymTracker 9.9.3: dischi, carico nelle serie successive, riepilogo, storico, preferenze, cablaggio file.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('upgrade_v993.js','utf8');

// Cablaggio: pagina, cache offline, APK.
const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8'),gradle=fs.readFileSync('android/app/build.gradle','utf8');
for(const f of ['upgrade_v993.js','styles_v993.css']){assert.ok(html.includes(f),f);assert.ok(sw.includes(f),'sw '+f);assert.ok(gradle.includes(`include '${f}'`),'gradle '+f);}
assert.ok(html.indexOf('upgrade_v993.js')>html.indexOf('training_v992.js'),'modulo caricato per ultimo');
assert.ok(fs.readFileSync('version.js','utf8').includes("APP_VERSION = '9.9.3'"));

function harness(over={}){
  const calls={render:0,modal:'',toast:''};
  const inputs={};
  const ctx={
    console,Date,Math,Number,String,JSON,Array,Object,Map,Set,setTimeout:(f)=>f(),
    window:{},APP_VERSION:'9.9.3',
    document:{addEventListener(){},querySelector(sel){const m=/updateSetField\((\d+),(\d+),'kg'/.exec(sel);if(m)return inputs[m[1]+'-'+m[2]]||(inputs[m[1]+'-'+m[2]]={value:''});return null;},activeElement:null,createElement:()=>({setAttribute(){}})},
    state:{settings:{},ui:{},history:[],currentSession:null},
    saveState(){},render(){calls.render++;},toast(m){calls.toast=m;},showModal(h){calls.modal=h;},closeModal(){},
    esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
    cleanKey:s=>String(s||'').toLowerCase(),encodedArg:v=>encodeURIComponent(String(v??'')),
    inferLoadMode:ex=>/manubr/.test(String(ex.name).toLowerCase())?'per-hand':'total',isLowerHarder:ex=>/assist/.test(String(ex.name).toLowerCase()),
    effectiveExerciseId:ex=>ex.exerciseId||String(ex.name).toLowerCase(),fmtDate:()=>'oggi',fmtDateShort:()=>'ieri',
    programSplit:()=>[],settingToggle:k=>`<toggle ${k}>`,
    PREF_KEYS990:['autoTimer'],selectedPrefs990:s=>({autoTimer:!!s.autoTimer}),
    beep(){},renderTimer(){},
    updateSetField(exi,si,field,value){const s=ctx.state.currentSession.exercises[exi].sets[si];if(['kg','reps'].includes(field)&&value!=='')value=Number(String(value).replace(',','.'));s[field]=value;},
    completeSet(exi,si){const s=ctx.state.currentSession.exercises[exi].sets[si];s.done=true;},
    finishWorkout(){const s=ctx.state.currentSession;s.volume=100;ctx.state.history.unshift(s);ctx.state.currentSession=null;},
    renderSession:()=>'<main class="content"><div class="set-table"></div><div class="quick-weight"></div></main>',
    renderHistory:()=>'',renderSettings:()=>'<main class="content"></main>',
    programBuilderToolbar:()=>`<div><button onclick="startProgramBuilder('clone')">Copia scheda</button><button>Full</button></div>`,
    renderWelcome990:()=>'<small>PERSONAL EDITION · 9.9</small>',
    ...over
  };
  ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);
  return {ctx,calls,inputs,api:ctx.window.GymTracker993};
}

// Dischi per lato.
{
  const {api}=harness();
  const r=api.platesFor(100,20,[25,20,15,10,5,2.5,1.25]);
  assert.equal(r.ok,true);assert.equal(r.side,40);assert.deepEqual([...r.list],[25,15]);
  const odd=api.platesFor(101,20,[25,20,15,10,5,2.5,1.25]);
  assert.equal(odd.ok,false);assert.equal(odd.rest,1);
  assert.equal(api.platesFor(15,20,[25]).under,true);
  assert.deepEqual([...api.platesFor(20,20,[25]).list],[]);
  assert.deepEqual([...api.platesFor(62.5,20,[20,10,5,2.5,1.25]).list],[20,1.25]);
  assert.equal(api.isBarbell({name:'Panca piana bilanciere'}),true);
  assert.equal(api.isBarbell({name:'Curl EZ in piedi'}),true);
  assert.equal(api.isBarbell({name:'Curl manubri panca 45°'}),false);
  assert.equal(api.isBarbell({name:'Leg curl seduto'}),false);
}

// Carico che scorre nelle serie successive, senza toccare serie confermate o diverse.
{
  const {ctx,inputs}=harness();
  const sets=()=>[{kg:'',reps:8},{kg:'',reps:8},{kg:'',reps:8},{kg:'',reps:8}];
  ctx.state.currentSession={exercises:[{name:'Squat bilanciere',sets:sets()}]};
  const ex=ctx.state.currentSession.exercises[0];
  ex.sets[2].done=true;ex.sets[2].kg=50;
  ctx.updateSetField(0,0,'kg','6');ctx.updateSetField(0,0,'kg','60');
  assert.deepEqual(ex.sets.map(s=>s.kg),[60,60,50,60]);
  assert.equal(inputs['0-1'].value,'60');
  // Una serie con carico diverso scelto a mano non viene sovrascritta.
  ctx.updateSetField(0,3,'kg','70');ctx.updateSetField(0,0,'kg','65');
  assert.deepEqual(ex.sets.map(s=>s.kg),[65,65,50,70]);
  // Svuotare e riscrivere mantiene il collegamento.
  ctx.updateSetField(0,0,'kg','');ctx.updateSetField(0,0,'kg','62.5');
  assert.equal(ex.sets[1].kg,62.5);
  // Serie suggerite uguali seguono la prima; la conferma toglie il segno interno.
  const ex2={name:'Rematore bilanciere',sets:[{kg:41},{kg:41},{kg:39}]};ctx.state.currentSession.exercises.push(ex2);
  ctx.updateSetField(1,0,'kg','42');assert.deepEqual(ex2.sets.map(s=>s.kg),[42,42,39]);
  ctx.completeSet(1,1);assert.equal(ex2.sets[1].kgAuto993,undefined);
  // Programmi con carichi pianificati o protocolli speciali restano intatti.
  const planned={name:'Panca bilanciere',plannedSets:[1],sets:[{kg:''},{kg:''}]};ctx.state.currentSession.exercises.push(planned);
  ctx.updateSetField(2,0,'kg','80');assert.equal(planned.sets[1].kg,'');
  // Disattivabile.
  ctx.state.settings.kgFill993=false;const ex3={name:'x bilanciere',sets:[{kg:''},{kg:''}]};ctx.state.currentSession.exercises.push(ex3);
  ctx.updateSetField(3,0,'kg','30');assert.equal(ex3.sets[1].kg,'');
}

// Riga dischi nella sessione, riepilogo dopo la chiusura dal telefono, non dal Watch.
{
  const {ctx,calls}=harness();
  ctx.state.ui.openExercise=0;
  ctx.state.currentSession={id:'a',workout:'A',exercises:[{name:'Panca piana bilanciere',sets:[{kg:100,reps:5}]}]};
  assert.ok(ctx.renderSession().includes('Per lato: 25 + 15'));
  ctx.state.history=[{id:'p',workout:'A',volume:80,exercises:[{name:'Panca piana bilanciere',sets:[{kg:95,reps:5,done:true}]}]}];
  ctx.state.currentSession.exercises[0].sets[0].done=true;ctx.state.currentSession.exercises[0].sets[0].prFlags=['carico'];
  ctx.finishWorkout();
  assert.ok(calls.modal.includes('SEDUTA SALVATA'));assert.ok(calls.modal.includes('Record personali'));assert.ok(calls.modal.includes('+25%'));assert.ok(calls.modal.includes('▲'));
  calls.modal='';ctx.state.currentSession={id:'b',workout:'A',exercises:[]};ctx.finishWorkout(true,null);assert.equal(calls.modal,'');
  // Disattivabile.
  ctx.state.settings.finishSummary993=false;ctx.state.currentSession={id:'c',workout:'A',exercises:[]};ctx.finishWorkout();assert.equal(calls.modal,'');
}

// Storico: segnala gli esercizi oltre i primi quattro.
{
  const base=`<section onclick="showHistoryDetail(decodeURIComponent('x%20y'))"><div class="history-exercises"><div>a</div></div></section>`;
  const {ctx}=harness({renderHistory:()=>base});
  ctx.state.history=[{id:'x y',exercises:Array.from({length:6},(_,i)=>({name:'E'+i,sets:[{done:true}]}))}];
  assert.ok(ctx.renderHistory().includes('<div class="more993">+ 2 altri esercizi</div></div></section>'));
  ctx.state.history[0].exercises.length=4;assert.equal(ctx.renderHistory(),base);
}

// Preferenze esportabili, "Copia scheda" senza scheda, versione reale nella schermata iniziale.
{
  const {ctx}=harness();
  assert.ok(ctx.PREF_KEYS990.includes('kgFill993'));
  const out=ctx.selectedPrefs990({autoTimer:true,barKg993:15,plates993:[20,10,1.25],kgFill993:false});
  assert.equal(out.barKg993,15);assert.deepEqual([...out.plates993],[20,10,1.25]);
  assert.equal(ctx.selectedPrefs990({barKg993:33,plates993:['x']}).barKg993,undefined);
  assert.ok(!ctx.programBuilderToolbar().includes('Copia scheda'));
  assert.ok(ctx.renderWelcome990().includes('9.9.3'));
}
console.log('PASS: wiring, plate math, kg carry-over (empty, same, cleared, planned, disabled), plate line, finish summary phone-only, prefs whitelist, builder and welcome fixes');
