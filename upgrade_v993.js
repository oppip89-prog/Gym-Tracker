/* GymTracker 9.9.3 - miglioramenti d'uso.
   Modulo caricato per ultimo: avvolge le funzioni esistenti senza riscriverle.
   - Riempimento automatico del carico nelle serie successive ancora vuote.
   - Calcolo dischi per lato sugli esercizi con bilanciere.
   - Riepilogo a fine seduta con confronto e record.
   - Timer: tasto -15 s, suono affidabile (un solo AudioContext riutilizzato).
   - Correzioni minori: storico con esercizi nascosti, "Copia scheda" senza scheda,
     versione nella schermata iniziale.
   Nessun dato esistente viene riscritto; i campi nuovi sono facoltativi. */
(function(){
  'use strict';
  const S993={kgFill993:true,finishSummary993:true,barKg993:20,plates993:[25,20,15,10,5,2.5,1.25]};
  const ALL_PLATES993=[25,20,15,10,5,2.5,1.25,0.5];
  const BAR_CHOICES993=[20,15,10,7.5];

  function settings993(){
    state.settings=state.settings||{};
    for(const [k,v] of Object.entries(S993))if(state.settings[k]===undefined)state.settings[k]=Array.isArray(v)?[...v]:v;
    const p=state.settings.plates993;
    if(!Array.isArray(p)||!p.every(x=>ALL_PLATES993.includes(Number(x))))state.settings.plates993=[...S993.plates993];
    if(!BAR_CHOICES993.includes(Number(state.settings.barKg993)))state.settings.barKg993=20;
    return state.settings;
  }
  settings993();

  /* ---------- Preferenze esportabili: aggiunge le nuove chiavi alla whitelist ---------- */
  if(typeof PREF_KEYS990!=='undefined'&&Array.isArray(PREF_KEYS990)){
    for(const k of ['kgFill993','finishSummary993'])if(!PREF_KEYS990.includes(k))PREF_KEYS990.push(k);
  }
  if(typeof selectedPrefs990==='function'){
    const prefs990=selectedPrefs990;
    selectedPrefs990=function(source){
      const out=prefs990(source);
      const bar=Number(source?.barKg993);if(BAR_CHOICES993.includes(bar))out.barKg993=bar;
      const pl=source?.plates993;if(Array.isArray(pl)&&pl.length&&pl.length<=ALL_PLATES993.length&&pl.every(x=>ALL_PLATES993.includes(Number(x))))out.plates993=pl.map(Number);
      return out;
    };
  }

  /* ---------- Suono di fine recupero ---------- */
  // Prima: un nuovo AudioContext a ogni recupero, mai chiuso. Dopo molte serie il
  // browser può rifiutarne altri e il segnale sparisce. Ora un solo contesto,
  // sbloccato al primo tocco (i browser lo tengono sospeso senza un gesto).
  let audio993=null;
  function audioCtx993(){
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;
    if(!audio993){try{audio993=new C();}catch(e){return null;}}
    if(audio993.state==='suspended')audio993.resume().catch(()=>{});
    return audio993;
  }
  document.addEventListener('pointerdown',()=>{if(!audio993||audio993.state==='suspended')audioCtx993();},{passive:true});
  beep=function(){
    try{
      const ctx=audioCtx993();if(!ctx)return;
      const t=ctx.currentTime;
      [0,.22].forEach(off=>{const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=880;g.gain.setValueAtTime(.05,t+off);g.gain.exponentialRampToValueAtTime(.001,t+off+.18);o.connect(g).connect(ctx.destination);o.start(t+off);o.stop(t+off+.2);});
    }catch(e){}
  };

  /* ---------- Timer: -15 s ---------- */
  window.subTimer993=function(sec){
    if(!state.timer)return;
    const minEnd=Date.now()+1000;
    state.timer.end=Math.max(minEnd,state.timer.end-sec*1000);
    state.timer.total=Math.max(1,(Number(state.timer.total)||0)-sec);
    saveState();renderTimer();
  };
  const renderTimer992=renderTimer;
  renderTimer=function(){
    renderTimer992();
    const actions=document.querySelector('#timerDock .timer-actions');
    if(actions&&!actions.querySelector('.timer-minus993')){
      const b=document.createElement('button');b.className='timer-minus993';b.textContent='−15';b.setAttribute('aria-label','Togli 15 secondi');
      b.setAttribute('onclick','subTimer993(15)');actions.insertBefore(b,actions.firstChild);
    }
  };

  /* ---------- Carico che scorre nelle serie successive ---------- */
  function fillable993(ex){return ex&&!ex.special&&!Array.isArray(ex.plannedSets)&&Array.isArray(ex.sets);}
  function kgInput993(exi,si){return document.querySelector(`input[oninput="updateSetField(${exi},${si},'kg',this.value)"]`);}
  const updateField992=updateSetField;
  updateSetField=function(exi,si,field,value){
    const ex=state.currentSession?.exercises?.[exi],st=ex?.sets?.[si];
    const old=st?st.kg:undefined;
    if(field==='kg'&&st)delete st.kgAuto993;
    updateField992(exi,si,field,value);
    if(field!=='kg'||!st||!fillable993(ex)||state.settings.kgFill993===false)return;
    const kg=st.kg,oldNum=Number(old),hadOld=old!==''&&old!=null&&Number.isFinite(oldNum);
    for(let j=si+1;j<ex.sets.length;j++){
      const nx=ex.sets[j];if(nx.done)continue;
      const empty=nx.kg===''||nx.kg==null;
      // Segue la serie modificata se era vuota, se era stata riempita da qui,
      // oppure se aveva lo stesso carico che la serie modificata aveva prima.
      const same=hadOld&&!empty&&Number(nx.kg)===oldNum;
      if(!empty&&!nx.kgAuto993&&!same)continue;
      if(kg===''||kg==null){if(nx.kgAuto993){nx.kg='';delete nx.kgAuto993;}else if(same)nx.kgAuto993=true;}
      else{nx.kg=kg;nx.kgAuto993=true;}
      const inp=kgInput993(exi,j);if(inp&&document.activeElement!==inp)inp.value=nx.kg===''?'':String(nx.kg);
    }
    saveState();
    refreshPlateLine993(exi);
  };
  const complete993=completeSet;
  completeSet=function(exi,si){
    const st=state.currentSession?.exercises?.[exi]?.sets?.[si];
    if(st&&st.kgAuto993)delete st.kgAuto993;
    return complete993(exi,si);
  };

  /* ---------- Dischi per lato ---------- */
  function isBarbell993(ex){
    if(!ex)return false;
    const mode=ex.loadMode||(typeof inferLoadMode==='function'?inferLoadMode(ex):'total');
    if(mode!=='total')return false;
    const n=(typeof cleanKey==='function'?cleanKey:(x=>String(x).toLowerCase()))(`${ex.name||''} ${ex.equipment||''}`);
    return /bilanciere|barbell|\bez\b|trap bar|esagonale/.test(n);
  }
  function activeKg993(ex){
    const sets=ex.sets||[];const cur=sets.find(s=>!s.done)||sets[sets.length-1];
    const kg=Number(cur?.kg);return Number.isFinite(kg)&&kg>0?kg:0;
  }
  function platesFor993(total,bar,available){
    const plates=[...available].map(Number).sort((a,b)=>b-a);
    let side=(total-bar)/2;
    if(side<0)return {ok:false,under:true,side:0,list:[],rest:0};
    const list=[];
    for(const p of plates){while(side+1e-9>=p){list.push(p);side=Math.round((side-p)*1000)/1000;}}
    return {ok:side<1e-6,side:(total-bar)/2,list,rest:Math.round(side*2*100)/100};
  }
  function fmt993(n){const v=Number(n);return Number.isFinite(v)?v.toLocaleString('it-IT',{maximumFractionDigits:2}):String(n);}
  function plateSummary993(ex){
    const kg=activeKg993(ex),s=settings993(),bar=Number(s.barKg993)||20;
    if(!kg)return 'Inserisci il carico per vedere i dischi';
    const r=platesFor993(kg,bar,s.plates993);
    if(r.under)return `${fmt993(kg)} kg è meno del bilanciere da ${fmt993(bar)} kg`;
    if(!r.list.length&&r.ok)return `Solo bilanciere (${fmt993(bar)} kg)`;
    const grouped=groupPlates993(r.list).map(([p,n])=>n>1?`${n}×${fmt993(p)}`:fmt993(p)).join(' + ');
    return `Per lato: ${grouped}${r.ok?'':` · mancano ${fmt993(r.rest)} kg`}`;
  }
  function groupPlates993(list){const m=new Map();for(const p of list)m.set(p,(m.get(p)||0)+1);return [...m.entries()];}
  function refreshPlateLine993(exi){
    const el=document.querySelector(`[data-plates993="${exi}"] span`);
    const ex=state.currentSession?.exercises?.[exi];
    if(el&&ex)el.textContent=plateSummary993(ex);
  }
  const PLATE_COLORS993={25:'#e5484d',20:'#3e7bfa',15:'#f2cc60',10:'#46a758',5:'#f5f7fa',2.5:'#6b7684',1.25:'#9aa6b4',0.5:'#c9d1da'};
  function plateBar993(list){
    const h=p=>Math.round(26+Math.min(1,p/25)*58);
    const w=p=>p>=10?14:p>=5?11:8;
    return `<div class="plate-viz993" aria-hidden="true"><i class="bar993"></i>${list.map(p=>`<i class="plate993" style="height:${h(p)}px;width:${w(p)}px;background:${PLATE_COLORS993[p]||'#93a4b8'}"></i>`).join('')}<i class="collar993"></i></div>`;
  }
  window.showPlates993=function(exi){
    const ex=state.currentSession?.exercises?.[exi];if(!ex)return;
    const s=settings993(),kg=activeKg993(ex),bar=Number(s.barKg993)||20,r=kg?platesFor993(kg,bar,s.plates993):null;
    const grouped=r?groupPlates993(r.list):[];
    let body='';
    if(!kg)body=`<p class="subtle">Inserisci il carico della serie in corso: il calcolo si aggiorna da solo.</p>`;
    else if(r.under)body=`<p class="subtle">${fmt993(kg)} kg è meno del solo bilanciere (${fmt993(bar)} kg).</p>`;
    else body=`<div class="plate-total993"><b>${fmt993(kg)} kg</b><small>bilanciere ${fmt993(bar)} kg + ${fmt993(r.side)} kg per lato</small></div>${plateBar993(r.list)}${grouped.length?`<div class="plate-list993">${grouped.map(([p,n])=>`<span><b>${n}×</b> ${fmt993(p)} kg</span>`).join('')}</div>`:'<p class="subtle">Solo bilanciere, nessun disco.</p>'}${r.ok?'':`<p class="warn993">Con i dischi selezionati mancano ${fmt993(r.rest)} kg in totale. Aggiungi un formato di disco qui sotto oppure arrotonda il carico.</p>`}`;
    showModal(`<h2>Dischi per lato</h2><p class="subtle" style="margin-top:-6px">${esc(ex.name)}</p>${body}
      <div class="plate-config993"><b>Bilanciere</b><div class="chip-row993">${BAR_CHOICES993.map(b=>`<button class="${b===bar?'on':''}" onclick="setBar993(${b},${exi})">${fmt993(b)} kg</button>`).join('')}</div>
      <b>Dischi disponibili</b><div class="chip-row993">${ALL_PLATES993.map(p=>`<button class="${s.plates993.map(Number).includes(p)?'on':''}" onclick="togglePlate993(${p},${exi})">${fmt993(p)}</button>`).join('')}</div>
      <small class="subtle">Impostazioni salvate sul dispositivo e incluse nel backup.</small></div>
      <button class="secondary-btn" style="margin-top:12px" onclick="closeModal()">Chiudi</button>`);
  };
  window.setBar993=function(b,exi){settings993().barKg993=Number(b);saveState();showPlates993(exi);refreshPlateLine993(exi);};
  window.togglePlate993=function(p,exi){
    const s=settings993();const cur=s.plates993.map(Number);
    if(cur.includes(p)){if(cur.length<=1){toast('Serve almeno un formato di disco');return;}s.plates993=cur.filter(x=>x!==p);}
    else s.plates993=[...cur,p].sort((a,b)=>b-a);
    saveState();showPlates993(exi);refreshPlateLine993(exi);
  };

  /* ---------- Sessione: inserisce la riga dischi ---------- */
  const renderSession993=renderSession;
  renderSession=function(){
    let html=renderSession993();
    const ss=state.currentSession;if(!ss)return html;
    const i=state.ui.openExercise,ex=ss.exercises?.[i];
    if(ex&&ex.sets?.length&&isBarbell993(ex)){
      const marker=`<div class="quick-weight">`;
      const at=html.indexOf(marker);
      if(at>=0)html=html.slice(0,at)+`<button class="plate-line993" data-plates993="${i}" onclick="showPlates993(${i})"><b>Dischi</b><span>${esc(plateSummary993(ex))}</span><em>›</em></button>`+html.slice(at);
    }
    return html;
  };

  /* ---------- Riepilogo a fine seduta ---------- */
  function e1993(kg,reps){kg=Number(kg)||0;reps=Number(reps)||0;return kg>0&&reps>0&&reps<=12?kg*(1+reps/30):0;}
  function bestSet993(ex){
    const done=(ex.sets||[]).filter(s=>s.done&&!s.warmup);if(!done.length)return null;
    const lower=typeof isLowerHarder==='function'&&isLowerHarder(ex);
    let best=null;
    for(const s of done){
      const kg=Number(s.kg)||0,reps=Number(s.reps)||0;
      const score=lower?(kg>0?-kg:0)*1000+reps:kg>0?(e1993(kg,reps)||kg)*1000+reps:reps;
      if(!best||score>best.score)best={kg,reps,score,lower};
    }
    return best;
  }
  function key993(ex){return typeof effectiveExerciseId==='function'?(effectiveExerciseId(ex)||cleanKey(ex.name)):String(ex.name).toLowerCase();}
  function finishSummaryHtml993(s){
    const prev=(state.history||[]).slice(1).find(x=>x.workout===s.workout);
    const doneSets=(s.exercises||[]).reduce((n,e)=>n+(e.sets||[]).filter(x=>x.done).length,0);
    const minutes=s.trainingDurationMin!=null?s.trainingDurationMin:s.durationMin;
    const vol=Number(s.volume)||0,pvol=Number(prev?.volume)||0;
    const dv=pvol?Math.round((vol-pvol)/pvol*100):null;
    const prs=[];const rows=[];
    for(const ex of s.exercises||[]){
      const now=bestSet993(ex);if(!now)continue;
      const flags=[...new Set((ex.sets||[]).flatMap(x=>x.done&&Array.isArray(x.prFlags)?x.prFlags:[]))];
      if(flags.length)prs.push(`<li><b>${esc(ex.name)}</b><span>${flags.map(f=>f==='carico'?'carico':f==='reps'?'ripetizioni':f==='assistenza'?'meno assistenza':'e1RM').join(' · ')}</span></li>`);
      const pex=prev?(prev.exercises||[]).find(e=>key993(e)===key993(ex)||e.name===ex.name):null,before=pex?bestSet993(pex):null;
      let arrow='nuovo',cls='new';
      if(before){arrow=now.score>before.score+1e-6?'▲':now.score<before.score-1e-6?'▼':'=';cls=arrow==='▲'?'up':arrow==='▼'?'down':'same';}
      const fmtSet=b=>b?`${b.kg?fmt993(b.kg)+' kg × ':''}${b.reps}`:'—';
      rows.push(`<div class="cmp-row993"><span>${esc(ex.name)}</span><small>${before?fmtSet(before)+' → ':''}<b>${fmtSet(now)}</b></small><i class="${cls}">${arrow}</i></div>`);
    }
    return `<div class="summary993"><span class="badge green">SEDUTA SALVATA</span><h2 style="margin:8px 0 2px">${esc(s.workout)}</h2><p class="subtle" style="margin:0">${typeof fmtDate==='function'?fmtDate(s.startedAt):''}${s.gymName?' · '+esc(s.gymName):''}</p>
      <div class="kpi993"><div><b>${minutes!=null?Math.round(minutes):'—'}</b><small>min allenanti</small></div><div><b>${doneSets}</b><small>serie</small></div><div><b>${vol>=1000?(Math.round(vol/100)/10).toLocaleString('it-IT')+' t':vol+' kg'}</b><small>volume${dv!=null?`<br><em class="${dv>=0?'up':'down'}">${dv>0?'+':''}${dv}% sulla precedente</em>`:''}</small></div></div>
      ${prs.length?`<div class="pr993"><b>Record personali</b><ul>${prs.join('')}</ul></div>`:''}
      ${rows.length?`<div class="cmp993"><b>${prev?`Migliore serie rispetto al ${typeof fmtDateShort==='function'?fmtDateShort(prev.startedAt):'precedente'}`:'Migliore serie di oggi'}</b>${rows.join('')}</div>`:''}
      <button class="primary-btn" style="margin-top:14px" onclick="closeModal()">Fatto</button></div>`;
  }
  window.showFinishSummary993=function(id){
    const s=(state.history||[]).find(x=>x.id===id)||state.history?.[0];if(!s)return;
    showModal(finishSummaryHtml993(s));
  };
  const finish993=finishWorkout;
  finishWorkout=function(confirmedOnWatch=false,watchEndedAt=null){
    const before=state.currentSession?.id;
    const out=finish993(confirmedOnWatch,watchEndedAt);
    // Il riepilogo compare solo quando la chiusura parte dal telefono e la seduta è stata davvero salvata.
    if(!confirmedOnWatch&&before&&!state.currentSession&&state.history?.[0]?.id===before&&state.settings.finishSummary993!==false){
      setTimeout(()=>showFinishSummary993(before),60);
    }
    return out;
  };

  /* ---------- Storico: indica gli esercizi non mostrati nella scheda ---------- */
  const renderHistory993=renderHistory;
  renderHistory=function(){
    let html=renderHistory993();
    try{
      for(const s of state.history||[]){
        const done=(s.exercises||[]).filter(e=>(e.sets||[]).some(x=>x.done)).length;if(done<=4)continue;
        const tag=`showHistoryDetail(decodeURIComponent('${encodedArg(s.id)}'))`;
        const at=html.indexOf(tag);if(at<0)continue;
        const start=html.indexOf('<div class="history-exercises">',at);if(start<0)continue;
        const end=html.indexOf('</div></section>',start);if(end<0)continue;
        const extra=done-4;
        html=html.slice(0,end)+`<div class="more993">+ ${extra} ${extra===1?'altro esercizio':'altri esercizi'}</div>`+html.slice(end);
      }
    }catch(e){console.warn('history 9.9.3',e);}
    return html;
  };

  /* ---------- Scheda: "Copia scheda" solo se esiste una scheda ---------- */
  if(typeof programBuilderToolbar==='function'){
    const toolbar993=programBuilderToolbar;
    programBuilderToolbar=function(){
      const html=toolbar993();
      return programSplit().length?html:html.replace(`<button onclick="startProgramBuilder('clone')">Copia scheda</button>`,'').replace('class="builder-template-grid"','class="builder-template-grid no-clone993"');
    };
  }

  /* ---------- Schermata iniziale: versione reale ---------- */
  if(typeof renderWelcome990==='function'){
    const welcome993=renderWelcome990;
    renderWelcome990=function(){return welcome993().replace('PERSONAL EDITION · 9.9<',`PERSONAL EDITION · ${APP_VERSION}<`);};
  }

  /* ---------- Impostazioni ---------- */
  const settings992=renderSettings;
  renderSettings=function(){
    settings993();
    return settings992().replace('</main>',`<section class="card"><h2 style="margin-top:0">Comodità in palestra</h2>${settingToggle('kgFill993','Carico nelle serie successive','Quando cambi i kg di una serie, li ripete nelle serie seguenti non ancora confermate che erano vuote o avevano lo stesso carico. Le serie con un carico diverso e quelle già confermate non cambiano.')}${settingToggle('finishSummary993','Riepilogo a fine seduta','Mostra durata, serie, volume, record e confronto con la seduta precedente.')}<div class="setting-row"><div><h4>Bilanciere e dischi</h4><p>Bilanciere ${fmt993(Number(state.settings.barKg993)||20)} kg · dischi ${state.settings.plates993.map(fmt993).join(', ')}</p></div><button class="chip-btn" onclick="showPlateSettings993()">Modifica</button></div></section></main>`);
  };
  window.showPlateSettings993=function(){
    const s=settings993(),bar=Number(s.barKg993)||20;
    showModal(`<h2>Bilanciere e dischi</h2><div class="plate-config993"><b>Bilanciere</b><div class="chip-row993">${BAR_CHOICES993.map(b=>`<button class="${b===bar?'on':''}" onclick="settings993Bar(${b})">${fmt993(b)} kg</button>`).join('')}</div><b>Dischi disponibili</b><div class="chip-row993">${ALL_PLATES993.map(p=>`<button class="${s.plates993.map(Number).includes(p)?'on':''}" onclick="settings993Plate(${p})">${fmt993(p)}</button>`).join('')}</div></div><button class="secondary-btn" style="margin-top:12px" onclick="closeModal();render()">Chiudi</button>`);
  };
  window.settings993Bar=function(b){settings993().barKg993=Number(b);saveState();showPlateSettings993();};
  window.settings993Plate=function(p){const s=settings993(),cur=s.plates993.map(Number);if(cur.includes(p)){if(cur.length<=1){toast('Serve almeno un formato di disco');return;}s.plates993=cur.filter(x=>x!==p);}else s.plates993=[...cur,p].sort((a,b)=>b-a);saveState();showPlateSettings993();};

  window.GymTracker993={platesFor:platesFor993,isBarbell:isBarbell993,bestSet:bestSet993,summaryHtml:finishSummaryHtml993};
  render();
})();
