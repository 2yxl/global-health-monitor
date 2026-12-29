// Everyday names, shown first everywhere; the medical name and ICD-10 code sit beside them as a reference.
window.PLAIN_NAMES={'I25.10':'Heart Disease','I10':'High Blood Pressure','I63.9':'Stroke','I50.9':'Heart Failure','J44.9':'COPD','J45.909':'Asthma','J11.1':'Flu','J18.9':'Pneumonia','E11.9':'Type 2 Diabetes','E10.9':'Type 1 Diabetes','E03.9':'Underactive Thyroid','A15.0':'Tuberculosis','B20':'HIV','B18.1':'Hepatitis B','B18.2':'Hepatitis C','B50.9':'Malaria','A90':'Dengue Fever','A09':'Stomach Infection','G30.9':'Alzheimer’s Disease','G40.909':'Epilepsy','F32.A':'Depression','F41.9':'Anxiety'};
/* ---------- how rates move over time, and how conditions overlap ----------
   Everything here is a modeling assumption that follows published patterns. None of it is a record of any one city.

   CURVES. A rate in an earlier year = today's rate x level(that year) / level(today).
     drift   window.TRENDS (data.js), the yearly growth of a region and category, carries each rate from 2015 to 2024.
     settle  the slower yearly change in 2025 and 2026. It is below zero where prevention or cleaner air is assumed to pay off.
     shock   what the pandemic years did to one condition, as a multiple of its drift. Order: 2020 to 2026; before that it is 1.
   The shocks follow what health agencies reported. Routine diagnoses dipped and then caught up. Flu almost vanished in 2020-21 (CDC).
   Tuberculosis diagnoses fell 18% in 2020 and later passed their old level (WHO). Pneumonia rises because pneumonia caused by COVID-19
   is counted in it. COVID-19 itself is not one of the 22 conditions. */
window.HEALTH_MODEL=(()=>{
  const FIRST=2015,NOW=2026,CATS=['Cardiovascular','Respiratory','Metabolic','Infectious','Neurological/Mental Health'];
  const SETTLE={ // yearly % change in 2025 and 2026, in the order of CATS
    'North America':[-.4,-.6,.5,-.6,.8],'South America':[.4,-.2,1.2,-.4,.9],Europe:[-.6,-.8,.2,-1.2,.6],Africa:[1.2,.3,2.6,-2,1.4],Asia:[.6,-.7,1.5,-1.3,.8],Oceania:[-.5,-.6,.4,-.8,.7]};
  const SHOCK={
    'I10':[.965,.96,1,1.015,1.02,1.01,1],'I25.10':[.97,.965,1,1.015,1.018,1.008,1],'I63.9':[.985,.98,1,1.005,1.005,1,1],'I50.9':[.97,.97,1,1.01,1.012,1.005,1],
    'E11.9':[.965,.96,1.005,1.022,1.026,1.018,1.01],'E10.9':[1,1.005,1.01,1.01,1.01,1.01,1.01],'E03.9':[.975,.98,1,1.005,1.005,1,1],
    'J44.9':[.96,.95,.97,.985,.99,.985,.98],'J45.909':[.95,.95,.985,1.002,1.006,1,.995],'J11.1':[.6,.15,.72,.98,1.08,1.14,1.02],'J18.9':[1.6,1.7,1.25,1.08,1.04,1.02,1],
    'A15.0':[.82,.86,.97,1.05,1.06,1.05,1.04],'B20':[.99,.99,1,1,1,1,1],'B18.1':[.95,.96,.99,1,1,1,1],'B18.2':[.94,.95,.99,1,1,.99,.98],
    'B50.9':[1.06,1.06,1.07,1.09,1.09,1.07,1.05],'A90':[.75,.5,.8,1.5,2.4,1.4,1.1],'A09':[.74,.82,.96,1.01,1.01,1,1],
    'G30.9':[.96,.95,.97,.99,1,1,1],'G40.909':[.98,.98,1,1,1,1,1],'F32.A':[1.04,1.08,1.09,1.08,1.07,1.05,1.04],'F41.9':[1.07,1.12,1.12,1.1,1.08,1.06,1.05]};
  const memo={};
  // the level of a condition in a region, with 2026 = 1
  function level(region,category,code,year){
    const key=region+code;let line=memo[key];
    if(!line){const T=window.TRENDS||{},i=CATS.indexOf(category),drift=(T[region]||T.Asia||[])[i]||0,settle=(SETTLE[region]||SETTLE.Asia)[i]||0,shock=SHOCK[code];let v=1;line=[];
      for(let y=FIRST;y<=NOW;y++){if(y>FIRST)v*=1+(y>2024?settle:drift)/100;line.push(v*(y<2020?1:shock?shock[y-2020]:1))}
      const last=line[line.length-1];line=memo[key]=line.map(x=>x/last)}
    return line[Math.max(0,Math.min(NOW-FIRST,year-FIRST))]}
  // up, down or steady: 2026 against 2024. Less than 1% either way counts as steady.
  const direction=line=>{const n=line.length,k=line[n-3]?line[n-1]/line[n-3]-1:0;return {change:k,id:k>.01?'up':k<-.01?'down':'flat',text:k>.01?'Rising ↑':k<-.01?'Dropping ↓':'Stabilizing →'}};

  /* OVERLAP. One resident can have several conditions, so adding rates counts that person more than once.
     In a national US survey (NHANES 2003-04; Wong and others, Arch Intern Med 2007) high blood pressure was found in 73% of people
     with coronary disease, 71% with heart failure, 70% with stroke and 77% with diabetes. The shares below are a little lower, because our
     rates describe diagnosed disease worldwide. Conditions that are not named here are treated as unrelated to each other. */
  const SHARE={heartWithBp:.68,diabetesWithBp:.65,heartWithDiabetes:.3,failureWithCoronary:.4,strokeWithHeart:.25,depressionWithAnxiety:.45,copdWithAsthma:.2};
  const {min,max}=Math;
  // shares of residents (0 to 1): h blood pressure, x heart disease, d type 2 diabetes
  function meet(h,x,d){const hx=min(SHARE.heartWithBp*x,.9*h),hd=min(SHARE.diabetesWithBp*d,.9*h),xd=min(SHARE.heartWithDiabetes*x,.6*d),hxd=min(SHARE.heartWithBp*xd,hx,hd);return {hx,hd,xd,hxd,any:max(h,x,d,h+x+d-hx-hd-xd+hxd)}}
  const hearts=(c,f)=>c+f-SHARE.failureWithCoronary*min(c,f);
  const NAMED=['I10','I25.10','I50.9','I63.9','E11.9','F32.A','F41.9','J44.9','J45.909'],OTHER=['E10.9','E03.9','J11.1','J18.9','A15.0','B20','B18.1','B18.2','B50.9','A90','A09','G30.9','G40.909'];
  /* residents per 100,000 with at least one of the conditions. order: the codes in the order of the numbers. The function it gives back
     reads the rates straight from a long list (r, from position o); on[i] is 1 for a condition that is asked for. No objects are made. */
  function solver(order){
    const [H,C,F,K,D,B,X,L,M]=NAMED.map(k=>order.indexOf(k)),rest=OTHER.map(k=>order.indexOf(k)),n=rest.length;
    return (r,o,on)=>{const g=i=>on[i]?min(.98,(r[o+i]||0)/1e5):0,c=g(C),fl=g(F),h=hearts(c,fl),s=g(K),v=h+s-SHARE.strokeWithHeart*min(h,s),d=g(B),x=g(X),l=g(L),m=g(M);
      let none=(1-min(.98,meet(g(H),v,g(D)).any))*(1-(d+x-SHARE.depressionWithAnxiety*min(d,x)))*(1-(l+m-SHARE.copdWithAsthma*min(l,m)));
      for(let i=0;i<n;i++)if(on[rest[i]])none*=1-g(rest[i]);
      return (1-none)*1e5}}
  // residents with high blood pressure, coronary disease, heart failure or type 2 diabetes, split into four groups that do not overlap
  function overlap(get){
    const h=get('I10')/1e5,x=hearts(get('I25.10')/1e5,get('I50.9')/1e5),d=get('E11.9')/1e5,o=meet(h,x,d),alone=max(0,h-o.hx-o.hd+o.hxd),heart=o.hx-o.hxd,sugar=o.hd+o.xd-o.hxd,rest=max(0,o.any-alone-heart-sugar);
    return {any:o.any*1e5,alone:alone*1e5,heart:heart*1e5,sugar:sugar*1e5,rest:rest*1e5}}
  // the first people a program reaches bring most of the gain: half the effort gives about 73% of the full effect
  const BEND=2,effect=s=>(1-Math.exp(-BEND*s))/(1-Math.exp(-BEND));
  return {level,direction,solver,overlap,effect,SHARE};
})();
// Workstation features: scenario model, city comparator, extra charts, saved views, briefs, tour.
// Loaded before app.js, which passes in its shared helpers through makeFeatures().
window.makeFeatures=S=>{
const {useState,useEffect,useMemo,useRef}=React,{html,R,Icon,Code,Empty,Keys,Tip,Badge,CATS,CAT,ICD,REGIONS,int,short,tick,show,sum,val,past,axis,low,inWords,axisWords,round2,GRID,MUTE,topOf,standout,FIRST,NOW,Air,airOf,City,rate,solo}=S;

/* ---------- storage: every read and write may be refused ---------- */
const store={ok:true,get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}};
try{localStorage.setItem('gchdm-test','1');localStorage.removeItem('gchdm-test')}catch{store.ok=false}

/* ---------- what-if model ----------
   new rate = rate x (1 - effect(slider) x cut). "cut" is the assumed fall in the rate at 100%: illustrative, not from a study.
   effect() bends: each extra step of effort prevents fewer cases than the one before. */
const {effect,direction,overlap}=window.HEALTH_MODEL;
const LEVERS=[
  {id:'air',name:'Air Quality Improvement',hint:'PM2.5 reduction',cat:'Respiratory',cuts:{'J44.9':.4,'J45.909':.25}},
  {id:'heart',name:'Cardiovascular Prevention & Diet Program',hint:'People reached',cat:'Cardiovascular',cuts:{'I25.10':.35,'I10':.3}},
  {id:'sugar',name:'Metabolic & Diabetes Screening Outreach',hint:'People reached',cat:'Metabolic',cuts:{'E11.9':.3}},
  {id:'vax',name:'Vaccination & Sanitation Coverage',hint:'Coverage gained',cat:'Infectious',cuts:{'J11.1':.45,'A09':.5}}];
const ZERO={air:0,heart:0,sugar:0,vax:0};
const factors=sim=>{const f={};for(const l of LEVERS)if(sim[l.id]>0)for(const [k,c] of Object.entries(l.cuts))f[k]=1-effect(sim[l.id]/100)*c;return f};
// cases prevented, from the estimated cases of each condition now: {code: cases}
const prevented=(cases,sim)=>{const f=factors(sim);let t=0;for(const k in f)t+=(cases[k]||0)*(1-f[k]);return t};
/* A slider that reports at most once per screen refresh. The browser moves the thumb by itself, so nothing waits for React. */
function Range({value,onFrame,...rest}){
  const ref=useRef(),run=useRef({}).current;run.fn=onFrame;
  useEffect(()=>{if(!run.id&&+ref.current.value!==value)ref.current.value=value},[value]);useEffect(()=>()=>cancelAnimationFrame(run.id),[]);
  return html`<input ref=${ref} type="range" defaultValue=${value} ...${rest} onInput=${()=>{run.id||=requestAnimationFrame(()=>{run.id=0;run.fn(+ref.current.value)})}}/>`}
const SETTLE=110; // ms without movement after which the rest of the page follows the map

// the shape of the effect, with a dot where the slider stands
const BENDS=d3.range(0,1.01,.05).map((s,i)=>`${i?'L':'M'}${(s*100).toFixed(1)} ${(30-effect(s)*28).toFixed(1)}`).join('');
const Bend=({s,color})=>html`<svg class="bend" viewBox="0 0 100 32" preserveAspectRatio="none" role="img" aria-label=${`${Math.round(effect(s)*100)}% of the full effect`}><path d="M0 30H100" stroke="#cbd5e1" vector-effect="non-scaling-stroke"/><path d=${BENDS} fill="none" stroke="#94a3b8" stroke-width="1.5" vector-effect="non-scaling-stroke"/>${s>0&&html`<path d="M${s*100} 30V${30-effect(s)*28}" stroke=${color} stroke-width="2.5" vector-effect="non-scaling-stroke"/>`}</svg>`;
function Simulator({sim:set,setSim,on,setOn,cases,preview,label,count}){
  // sim is what the sliders show right now; the page takes it over once they rest
  const [sim,setNow]=useState(set),t=useRef(0);useEffect(()=>{if(!t.current)setNow(set)},[set]);useEffect(()=>()=>clearTimeout(t.current),[]);
  const move=(id,v)=>{const s={...sim,[id]:v};setNow(s);preview(s);clearTimeout(t.current);t.current=setTimeout(()=>{t.current=0;setSim(s);setOn(true)},SETTLE)},saved=prevented(cases,sim);
  const any=LEVERS.some(l=>sim[l.id]>0);
  return html`<div class="stepbox"><${Step} n="1">Move a slider to imagine a health program reaching more people.<//>
    <div class="levers">${LEVERS.map(l=>html`<div class="lever" key=${l.id} style=${{'--p':sim[l.id]+'%'}}><label for=${'sim-'+l.id}><b>${l.name}</b><output class="num">${sim[l.id]}%</output></label>
        <${Range} id=${'sim-'+l.id} min="0" max="100" step="5" value=${sim[l.id]} aria-valuetext="${sim[l.id]} percent" onFrame=${v=>move(l.id,v)}/>
        <${Bend} s=${sim[l.id]/100} color=${CAT[l.cat].color}/><div class="meta num"><span>${l.hint}</span>${Object.entries(l.cuts).map(([k,c])=>html`<span key=${k}>${ICD.get(k)?.name} <${Code} c=${k} bare/> ${sim[l.id]?'−'+(effect(sim[l.id]/100)*100*c).toFixed(1).replace('.0','')+'%':'no change'}</span>`)}</div></div>`)}</div>
    </div><div class="stepbox"><${Step} n="2">Read the result. The globe, charts and rankings change with it.<//>
    <div class="gain" aria-live="polite"><span>Projected Cases Prevented</span><b class="num">${short(saved)}</b><p class="small">${label}, ${int(count)} ${count===1?'city':'cities'} in view</p>${any&&html`<ul class="num">${LEVERS.filter(l=>sim[l.id]>0).map(l=>html`<li key=${l.id}><i class="sw" style=${{background:CAT[l.cat].color}}/>${l.cat==='Infectious'?'Vaccination & sanitation':CAT[l.cat].name}<b>${short(prevented(cases,{[l.id]:sim[l.id]}))}</b></li>`)}</ul>`}</div>
    </div><div class="stepbox"><${Step} n="3">Switch between today’s figures and your projection, or start over.<//>
    <div class="seg fill" role="group" aria-label="Data shown"><button aria-pressed=${!on} onClick=${()=>setOn(false)}>Baseline Data</button><button aria-pressed=${on} disabled=${!any} onClick=${()=>setOn(true)}>Simulated Projection</button></div>
    <button class="btn" disabled=${!any} onClick=${()=>{setSim(ZERO);setOn(false)}}><${Icon} n="reset"/>Reset Simulation</button></div>
    <details class="small mute"><summary>How the projection works</summary><p>The effect bends. The first people a program reaches bring the most benefit, and each further step brings less: half the effort gives about 73% of the full effect. At 100%, the assumed falls are COPD 40%, asthma 25%, heart disease 35%, high blood pressure 30%, type 2 diabetes 30%, flu 45% and stomach infection 50%. These are round teaching assumptions, not results from a study, and they ignore timing, cost and overlap between programs. Prevented cases are counted per condition, so one person can account for two.</p></details>`;
}

/* ---------- the three tools: cards to switch between them, and numbered steps ---------- */
const TOOLS=[['compare','columns','Compare Cities'],['sim','sliders','What-If Simulator'],['views','bookmark','Saved Views']];
const ToolTabs=({at,go})=>html`<div class="tooltabs" role="group" aria-label="Tools">${TOOLS.map(([id,ic,n])=>html`<button key=${id} aria-pressed=${at===id} onClick=${()=>at!==id&&go(id)}><${Icon} n=${ic}/>${n}</button>`)}</div>`;
const Step=({n,children})=>html`<p class="step"><b>Step ${n}:</b><span>${children}</span></p>`;

/* ---------- slide-over drawer for the Tools menu ---------- */
function Slide({back='tools-btn',id,side='right',wide,scrim,title,about,close,children}){
  const ref=useRef();useEffect(()=>{ref.current.focus({preventScroll:true});return()=>document.getElementById(back)?.focus({preventScroll:true})},[]);
  return html`${scrim&&html`<div class="scrim" onClick=${close}/>`}<aside class="slide ${side} ${wide?'wide':''}" id=${id} ref=${ref} tabIndex="-1" role="dialog" aria-modal=${scrim?'true':undefined} aria-label=${title}><header><div><h2>${title}</h2><p class="mute small">${about}</p></div><button class="icon" aria-label="Close ${title}" title="Close (Esc)" onClick=${close}><${Icon} n="x"/></button></header><div class="body">${children}</div></aside>`;
}

/* ---------- comparator ---------- */
const AZ=new Intl.Collator('en').compare,HUES=['#d1432f','#2f6fd0','#c08a10','#0b8f78'],DASH=['','7 4','2 4','10 3 2 3'],MAX=4;
function Compare({year,trendLabel,all,pins,setPins,cat,codes,label,metric,data,onOpen,onCode,simOn}){
  const [more,setMore]=useState(false),[deep,setDeep]=useState(false);
  const picks=pins.map(id=>all.find(c=>c.id===id)).filter(Boolean),keys=picks.map((c,i)=>[c.name,HUES[i]]);
  const catCodes=useMemo(()=>Object.fromEntries(CATS.map(k=>[k.id,[...ICD.values()].filter(m=>m.category===k.id).map(m=>m.code)])),[data]);
  // thousands of options are built once, not on every slider move
  const names=useMemo(()=>all.map(c=>({id:c.id,t:`${c.name}, ${c.country}`})).sort((a,b)=>AZ(a.t,b.t)),[data]),opts=useMemo(()=>names.filter(c=>!pins.includes(c.id)).map(c=>({v:c.id,t:c.t})),[names,pins]);
  const add=picks.length<MAX&&html`<${S.Pick} id="add-city" label="Pin a city" value="" find="Type a city or country" options=${opts} onChange=${v=>setPins([...picks.map(c=>c.id),v])}/>`;
  if(!picks.length)return html`<div class="view"><div class="stepbox" id="compare-empty"><h3>No cities pinned yet.</h3><p class="mute">Click any city on the globe or search above to pin up to 4 cities side by side.</p><div class="compare">${add}</div></div></div>`;
  const narrow=codes.length<[...ICD.keys()].length&&codes.length>2;
  const axes=narrow?codes.map(k=>({name:ICD.get(k).name,full:ICD.get(k).name,cs:[k]})):CATS.map(k=>({name:k.name.split(' & ')[0],full:k.name,cs:catCodes[k.id]}));
  const radar=axes.map(a=>{const m=d3.max(all,c=>sum(c.orig||c,a.cs))||1;return {name:a.name,...Object.fromEntries(picks.map(c=>[c.id,sum(c,a.cs)/m*100]))}});
  const rows=codes.map(k=>({code:k,name:ICD.get(k).name,top:d3.max(picks,c=>val(c,[k],metric)),...Object.fromEntries(picks.map(c=>[c.id,val(c,[k],metric)]))})).sort((a,b)=>b.top-a.top),shown=more?rows:rows.slice(0,7);
  const conv=(c,r)=>metric==='rate'?r:r*c.population/1e5;
  const series=d3.range(FIRST,NOW+1).map(y=>({x:String(y),...Object.fromEntries(picks.map(c=>[c.id,conv(c,past(c,codes,y))]))}));
  const tips=p=>html`<${Tip} ...${p} metric=${metric}/>`;
  return html`<div class="view"><div class="stepbox"><${Step} n="1">Pick up to 4 cities to compare side-by-side. You have ${picks.length}.<//><div class="compare">${add}<button class="btn" onClick=${()=>setPins([])}>Unpin all</button></div>
    <div class="pins" style=${{'--n':picks.length}}>${picks.map((c,i)=>{const t=topOf(c,codes),o=standout(c,S.median);return html`<article class="pin" key=${c.id} style=${{'--c':HUES[i]}}><button class="clr" aria-label="Unpin ${c.name}" onClick=${()=>setPins(pins.filter(x=>x!==c.id))}><${Icon} n="x"/></button><button class="nmb" onClick=${()=>onOpen(c.id)}><i class="sw" style=${{background:HUES[i]}}/>${c.name}</button><span class="mute small">${c.country}, population ${short(c.population)}</span><p class="big">${show(val(c,codes,metric),metric)}</p><span class="mute small">${label}, ${codes.length>1?metric==='rate'?'affected per 100k':'residents affected':metric==='rate'?'per 100k':'est. cases'}</span><span><${Air} v=${c.pm25}/></span>
        ${t&&html`<div class="cx"><span class="mute small">Top condition</span><b>${t.condition_name}</b><${Code} c=${t.icd10_code} onPick=${onCode}/></div>`}${o&&html`<div class="cx"><span class="mute small">Stands out for</span><b>${o.x.condition_name}</b><${Code} c=${o.x.icd10_code} onPick=${onCode}/></div>`}</article>`})}</div></div>
    ${picks.length>1?html`<section class="stepbox"><${Step} n="2">See which city is lowest and highest for each kind of condition.<//><p class="mute small">Rate per 100,000 among the pinned cities. “Highest risk” means the highest modeled rate here, not a clinical risk score.</p>
      <div class="calls num">${CATS.map(k=>{const s=picks.map(c=>[sum(c,catCodes[k.id]),c]).sort((a,b)=>a[0]-b[0]),lo=s[0],hi=s[s.length-1],same=(a,b)=>s.filter(x=>Math.abs(x[0]-a)<.5).map(x=>x[1].name).join(', ');const tie=hi[0]-lo[0]<.5;return html`<div key=${k.id}><h3><i class="sw" style=${{background:k.color}}/>${k.name}</h3>${tie?html`<p class="mute">Same rate in all pinned cities: ${int(lo[0])}</p>`:html`<div class="call"><span class="lab">Lowest burden</span><b>${same(lo[0])}</b><span>${int(lo[0])}</span></div><div class="call"><span class="lab hi">Highest risk</span><b>${same(hi[0])}</b><span>${int(hi[0])}</span></div><p class="mute small">${lo[0]>0?(hi[0]/lo[0]).toFixed(1)+' times apart':''}</p>`}</div>`})}</div></section>`:html`<p class="mute">Pin one more city to see who has the lowest and highest rate in each category.</p>`}
    <div class="stepbox"><${Step} n="3">Want more detail? Open the charts.<//><button class="btn" id="more-charts" aria-expanded=${deep} onClick=${()=>setDeep(!deep)}>${deep?'Hide the charts':'Show 3 detailed charts'}</button></div>
    ${deep&&html`<div class="charts"><section class="box"><header><div><h2>Disease profile</h2><p class="mute small">Each axis is a share of the highest baseline rate among all cities (100% = highest). ${narrow?'Axes are the conditions you filtered to.':'Pick a disease category to see its conditions as axes.'}</p></div></header><${Keys} items=${keys}/>
      <${R.ResponsiveContainer} width="100%" height=${Math.min(560,Math.max(360,shown.length*(picks.length*11+18)+60))}><${R.RadarChart} data=${radar} outerRadius="66%"><${R.PolarGrid} stroke="#cbd5e1"/><${R.PolarAngleAxis} dataKey="name" tick=${{fill:'#0f172a',fontSize:13}}/><${R.PolarRadiusAxis} domain=${[0,100]} tick=${false} axisLine=${false} tickCount=${5}/><${R.Tooltip} content=${p=>html`<${Tip} ...${p} label=${p.label} metric="rate" suffix="%"/>`}/>
      ${picks.map((c,i)=>html`<${R.Radar} key=${c.id} dataKey=${c.id} name=${c.name} stroke=${HUES[i]} strokeWidth=${2.2} strokeDasharray=${DASH[i]} fill=${HUES[i]} fillOpacity=${.1} isAnimationActive=${false}/>`)}<//><//></section>
    <section class="box"><header><div><h2>Condition by condition</h2><p class="mute small">${label}, ${metric==='rate'?'rate per 100,000':'estimated cases'}. Hover a group for its ICD-10 code.</p></div></header><${Keys} items=${keys}/>
      <${R.ResponsiveContainer} width="100%" height=${shown.length*(picks.length*11+18)+36}><${R.BarChart} layout="vertical" data=${shown} margin=${{top:0,right:18,left:0,bottom:0}} barSize=${9} barGap=${2}><${R.CartesianGrid} horizontal=${false} stroke=${GRID}/><${R.XAxis} type="number" ...${axis} tickFormatter=${tick} tickCount=${5}/><${R.YAxis} type="category" dataKey="name" width=${128} interval=${0} ...${axis}/><${R.Tooltip} cursor=${{fill:'#0f172a0a'}} wrapperStyle=${{zIndex:5}} content=${p=>{const r=p.payload?.[0]?.payload;return r?html`<${Tip} ...${p} label=${html`${ICD.get(r.code).name} <${Code} c=${r.code}/>`} metric=${metric}/>`:null}}/>
      ${picks.map((c,i)=>html`<${R.Bar} key=${c.id} dataKey=${c.id} name=${c.name} fill=${HUES[i]} radius=${0} isAnimationActive=${false}/>`)}<//><//>${rows.length>7&&html`<button class="btn" onClick=${()=>setMore(!more)}>${more?'Show fewer':`Show all ${rows.length} conditions`}</button>`}</section></div>
    <section class="box"><header><div><h2>Trend</h2><p class="mute small">${trendLabel}, ${metric==='rate'?'per 100,000 residents':'estimated totals at today’s population'}. Modeled curves for each region, not local records${simOn&&year===NOW?'; the last point is your projection':''}.</p></div></header><${Keys} items=${keys}/>
      <${R.ResponsiveContainer} width="100%" height=${300}><${R.LineChart} data=${series} margin=${{top:8,right:20,left:0,bottom:0}}><${R.CartesianGrid} vertical=${false} stroke=${GRID}/><${R.XAxis} dataKey="x" ...${axis} minTickGap=${18}/><${R.YAxis} ...${axis} axisLine=${false} width=${56} tickFormatter=${tick} domain=${['auto','auto']}/><${R.Tooltip} cursor=${{stroke:MUTE}} content=${tips}/>
      ${picks.map((c,i)=>html`<${R.Line} key=${c.id} dataKey=${c.id} name=${c.name} stroke=${HUES[i]} strokeWidth=${2.4} strokeDasharray=${DASH[i]} dot=${series.length<4?{r:4,fill:HUES[i]}:false} activeDot=${{r:5}} connectNulls isAnimationActive=${false}/>`)}${year<NOW&&html`<${R.ReferenceLine} x=${String(year)} stroke="#0f172a" strokeDasharray="3 3"/>`}<//><//></section>`}</div>`;
}

/* ---------- pages of 50 for long tables ---------- */
const PAGE=50;
function usePages(items,onTurn){
  const [page,setPage]=useState(0),last=Math.max(0,Math.ceil(items.length/PAGE)-1),at=Math.min(page,last);
  useEffect(()=>{setPage(0);onTurn?.()},[items]); // a new filter or sort starts at the top again
  return {rows:items.slice(at*PAGE,(at+1)*PAGE),total:items.length,at,last,turn:n=>{setPage(Math.max(0,Math.min(last,at+n)));onTurn?.()}}}
const Pager=({total,at,last,turn})=>{const near=[...new Set([0,at-1,at,at+1,last])].filter(n=>n>=0&&n<=last).sort((a,b)=>a-b);
  return html`<nav class="acts pager num" aria-label="Table pages"><span aria-live="polite">Showing ${int(at*PAGE+1)}–${int(Math.min(total,(at+1)*PAGE))} of ${int(total)}</span>
  ${last>0&&html`<div class="nums"><button class="btn" disabled=${at===0} onClick=${()=>turn(-1)}>Previous</button>${near.map((n,i)=>html`${i>0&&n-near[i-1]>1&&html`<span key=${'g'+n} class="mute">…</span>`}<button key=${n} class="btn" aria-current=${n===at?'page':undefined} aria-label=${'Page '+(n+1)} onClick=${()=>n!==at&&turn(n-at)}>${int(n+1)}</button>`)}<button class="btn" disabled=${at===last} onClick=${()=>turn(1)}>Next</button></div>`}</nav>`};

/* ---------- population vs prevalence ---------- */
const RC={Africa:['#2f6fd0','circle'],Asia:['#c08a10','square'],Europe:['#0b8f78','triangle'],'North America':['#d1432f','diamond'],'South America':['#8e55b5','star'],Oceania:['#6f7f1a','wye']};
const SYM={circle:d3.symbolCircle,square:d3.symbolSquare,triangle:d3.symbolTriangle,diamond:d3.symbolDiamond,star:d3.symbolStar,wye:d3.symbolWye};
const sym=(k,s)=>d3.symbol(SYM[k],s)();
/* Thousands of points: each region is one path instead of one element per city, and the nearest point to the pointer is found by hand. */
const trace=(k,size,pts)=>{const o=d3.path(),kind=SYM[k];let x=0,y=0;const c={moveTo:(a,b)=>o.moveTo(a+x,b+y),lineTo:(a,b)=>o.lineTo(a+x,b+y),arc:(a,b,...r)=>o.arc(a+x,b+y,...r),rect:(a,b,w,h)=>o.rect(a+x,b+y,w,h),closePath:()=>o.closePath()};for(const p of pts){x=p.px;y=p.py;kind.draw(c,size)}return String(o)};
function Cloud({yWords,groups,size,height,margin,xDomain,xAxis,extra,deps,tip,onOpen}){
  const at=useRef([]),box=useRef(),[h,setH]=useState(null);useEffect(()=>setH(null),deps);
  const chart=useMemo(()=>{const all=groups.flatMap(g=>g[1]),[a,b]=d3.extent(all,d=>d.y),y=d3.scaleLinear([a===b?a-1:a,a===b?b+1:b],[0,1]).nice(6),yt=y.ticks(6),yd=y.domain(),ends=[{x:xDomain[0],y:yd[0]},{x:xDomain[1],y:yd[1]}];
    const dots=({xAxisMap,yAxisMap})=>{const X=Object.values(xAxisMap)[0].scale,Y=Object.values(yAxisMap)[0].scale;for(const d of all){d.px=X(d.x);d.py=Y(d.y)}at.current=all;
      return html`<g class="cloud">${groups.map(([r,pts])=>html`<path key=${r} d=${trace(RC[r][1],size,pts)} fill=${RC[r][0]} fillOpacity=${all.length>1200?.72:.85} stroke=${all.length>1200?"none":"#fff"}/>`)}</g>`};
    return html`<${R.ResponsiveContainer} width="100%" height=${height}><${R.ScatterChart} margin=${margin}><${R.CartesianGrid} stroke=${GRID}/><${R.XAxis} type="number" dataKey="x" domain=${xDomain} allowDataOverflow ...${axis} ...${xAxis}/><${R.YAxis} type="number" dataKey="y" width=${56} domain=${yd} ticks=${yt} tickFormatter=${tick} ...${axis} axisLine=${false}/>
      <${R.Scatter} data=${ends} shape=${()=>html`<g/>`} isAnimationActive=${false}/><${R.Customized} component=${dots}/>${extra}<//><//>`},deps);
  const find=e=>{const b=(box.current.querySelector('svg.recharts-surface')||box.current).getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let best=null,bd=e.pointerType==='touch'?26:16;for(const d of at.current){const n=Math.hypot(d.px-x,d.py-y);if(n<bd){bd=n;best=d}}return best&&{d:best,x:Math.min(e.clientX+16,innerWidth-300),y:Math.min(e.clientY+14,innerHeight-190)}};
  return html`<div ref=${box} style=${{position:'relative',cursor:h?'pointer':'default'}} onPointerMove=${e=>setH(find(e))} onPointerLeave=${()=>setH(null)} onClick=${e=>{const f=h||find(e);if(f)onOpen(f.d.id)}}><p class="ylab">↑ ${yWords}</p>${chart}
    ${h&&html`<svg width="24" height="24" viewBox="-12 -12 24 24" aria-hidden="true" style=${{position:'absolute',left:h.d.px-12,top:h.d.py-12+(box.current?.querySelector('.ylab')?.offsetHeight||0),pointerEvents:'none'}}><circle r="9" fill="none" stroke="#0f172a" strokeWidth="2.2"/></svg><div class="ctip float num" style=${{left:h.x,top:h.y}}>${tip(h.d)}</div>`}</div>`}
const RegionKeys=({g,children})=>html`<ul class="keys">${g.map(([r])=>html`<li key=${r}><svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true"><path d=${sym(RC[r][1],60)} fill=${RC[r][0]}/></svg>${r}</li>`)}${children}</ul>`;
const dotSize=n=>n>1200?26:n>250?48:95;
function Scatter({list,codes,label,onOpen}){
  const g=useMemo(()=>REGIONS.map(r=>[r,list.filter(c=>c.region===r).map(c=>({id:c.id,c,x:c.population,y:sum(c,codes)}))]).filter(x=>x[1].length),[list,codes]);
  const lx=list.length?d3.extent(list,c=>c.population):[1e5,1e7],dom=[lx[0]*.85,lx[1]*1.2];
  const link=useMemo(()=>{const p=list.map(c=>({x:Math.log10(c.population),y:sum(c,codes)}));return p.length>=20?pearson(p)?.r||0:null},[list,codes]);
  const line=link==null?'How city size and disease rates line up':Math.abs(link)<.15?'City size says little about disease rates':`Bigger cities tend to have ${link>0?'higher':'lower'} rates${Math.abs(link)<.35?', but only slightly':''}`;
  return html`<section class="box" id="scatter"><header><div><p class="over">City size</p><h2>Do Bigger Cities Have Higher Rates?</h2><p class="answer">${line}.</p><p class="mute small">Each point is a city. Further right means more residents; higher up means more disease. Select a point to open that city.</p></div></header><${RegionKeys} g=${g}/>
    ${list.length?html`<${Cloud} groups=${g} size=${dotSize(list.length)} height=${540} margin=${{top:8,right:20,left:0,bottom:18}} xDomain=${dom} deps=${[g]} onOpen=${onOpen} yWords=${axisWords(codes)}
      xAxis=${{scale:'log',ticks:[2e5,5e5,1e6,2e6,5e6,1e7,2e7,4e7].filter(t=>t>=dom[0]&&t<=dom[1]),tickFormatter:tick,label:{value:'People living in the city',position:'insideBottom',offset:-12,fill:MUTE,fontSize:12}}}
      tip=${d=>{const t=topOf(d.c,codes);return html`<b>${d.c.name}, ${d.c.country}</b><div class="row"><span>Population</span><b>${short(d.x)}</b></div><div class="row"><span>Per 100,000 residents</span><b>${int(d.y)}</b></div><p class="plainly">${inWords(d.y,codes)}</p>${t&&html`<p style=${{marginTop:8}}><span class="mute">Top condition</span><br/>${t.condition_name} <${Code} c=${t.icd10_code}/></p>`}`}}/>`:html`<${Empty} title="No cities to plot">Clear the search or pick another region.<//>`}</section>`;
}

/* ---------- timeline ---------- */
function Timeline({year,setYear,playing,play,scrub}){
  // the map follows the thumb on every frame (scrub); figures, charts and lists follow once it rests (setYear)
  const [at,setAt]=useState(year),t=useRef(0);useEffect(()=>{if(!t.current)setAt(year)},[year]);useEffect(()=>()=>clearTimeout(t.current),[]);
  const go=y=>{setAt(y);scrub(y);clearTimeout(t.current);t.current=setTimeout(()=>{t.current=0;setYear(y)},SETTLE)};
  return html`<div class="dock" role="group" aria-label="Timeline"><button class="icon play" id="time-play" aria-label=${playing?'Pause timeline':'Play timeline'} title=${playing?'Pause':'Play'} onClick=${play}><${Icon} n=${playing?'pause':'play'}/></button>
    <div class="when"><output class="yr num" for="year">${at}</output><small>${at<NOW?'Modeled':'Current'}</small></div>
    <span class="end num">${FIRST}</span><${Range} id="year" aria-label="Year" min=${FIRST} max=${NOW} step="1" value=${at} style=${{'--p':(at-FIRST)/(NOW-FIRST)*100+'%'}} onFrame=${go}/><span class="end num">${NOW}</span>
    ${at<NOW&&!playing&&html`<button class="icon now" aria-label="Back to ${NOW}" title="Back to ${NOW}" onClick=${()=>setYear(NOW)}><${Icon} n="reset"/></button>`}</div>`}

/* ---------- trend, 2015 to 2026 ---------- */
const TONE={up:'up',down:'down',flat:'flat'};
const TrendBadge=({d})=>html`<span class=${'trendtag '+TONE[d.id]}>Trend: ${d.text}</span>`;
const NOTES={2020:'Pandemic year',2021:'Pandemic year',2025:'Assumed',2026:'Assumed'};
function TrendBlock({line,last,codes,name,place,year,height,full}){
  const d=direction(line),pc=Math.abs(d.change*100),data=line.map((v,i)=>({year:FIRST+i,v:last!=null&&i===line.length-1?last:v})),peak=data.reduce((m,x)=>x.v>m.v?x:m),one=codes.length===1;
  const ax=d3.nice(d3.min(data,x=>x.v)*.98,d3.max(data,x=>x.v)*1.02,4);
  const say=d.id==='flat'?`About the same as two years ago (${d.change>=0?'up':'down'} ${pc.toFixed(1)}%).`:`${d.id==='up'?'Up':'Down'} ${pc.toFixed(1)}% since ${NOW-2}.`,top=peak.year<NOW&&peak.year>FIRST?` The highest point was ${peak.year}.`:'';
  const chart=useMemo(()=>html`<${R.ResponsiveContainer} width="100%" height=${height}><${R.LineChart} data=${data} margin=${{top:18,right:12,left:0,bottom:0}}><${R.CartesianGrid} vertical=${false} stroke=${GRID}/>
      <${R.ReferenceArea} x1=${2020} x2=${2021} fill="#e2e8f0" fillOpacity=${.75} stroke="none" label=${{value:'Pandemic',position:'insideTop',fill:MUTE,fontSize:11}}/>
      <${R.XAxis} dataKey="year" type="number" domain=${[FIRST,NOW]} ticks=${full?S.YEARS.filter(y=>innerWidth>700||y%2):[2015,2018,2020,2022,2024,2026]} ...${axis} padding=${{left:6,right:6}}/><${R.YAxis} width=${50} ...${axis} axisLine=${false} tickFormatter=${tick} domain=${ax} ticks=${d3.ticks(ax[0],ax[1],4)}/>
      <${R.Tooltip} cursor=${{stroke:MUTE}} wrapperStyle=${{zIndex:5}} content=${p=>{const x=p.active&&p.payload?.[0]?.payload;if(!x)return null;const b=data.find(o=>o.year===x.year-1);return html`<div class="ctip num"><b>${x.year}</b><p class="plainly">${inWords(x.v,codes)}</p><div class="row"><span>Per 100,000</span><b>${int(x.v)}</b></div>${b&&html`<div class="row"><span>Against ${b.year}</span><b>${S.signed((x.v/b.v-1)*100)}</b></div>`}${NOTES[x.year]&&html`<p class="mute small">${NOTES[x.year]}</p>`}</div>`}}/>
      ${year<NOW&&html`<${R.ReferenceLine} x=${year} stroke="#0f172a" strokeDasharray="3 3"/>`}
      <${R.Line} dataKey="v" type="monotone" name="Rate" stroke="#1d4ed8" strokeWidth=${2.4} dot=${{r:full?3:2.2,fill:'#fff',stroke:'#1d4ed8',strokeWidth:1.6}} activeDot=${{r:5}} isAnimationActive=${false}/><//><//>`,[line.join(),last,year,height]);
  const flu=codes.includes('J11.1')||codes.includes('J18.9'),what=one?name:`Residents with any of ${codes.length===22?'the 22 conditions':'these conditions'}`;
  return html`<div class="trend" aria-label="Trend, ${FIRST} to ${NOW}"><div class="trendhead">${full?html`<div><p class="over">Over time</p><h2>Is It Getting Better or Worse?</h2></div>`:html`<h3>Trend, ${FIRST} to ${NOW}</h3>`}<${TrendBadge} d=${d}/></div>
    <p class=${full?'answer':'small'}>${say}${top}</p><p class="mute small">${what}, per 100,000. ${place}.</p>${chart}
    <p class="mute small">A <${S.Hint} k="model">modeled curve<//> for the region, not local records. The years 2025 and 2026 are assumptions. The scale does not start at zero.${last!=null?' The last point is your projection.':''}${full?` Routine diagnoses dipped when checkups were missed in 2020 and 2021, then caught up.${flu?' Flu almost vanished in those years, while pneumonia rose because it includes pneumonia caused by COVID-19.':''}`:''}</p></div>`}

/* ---------- who has more than one condition ---------- */
const PARTS=[['alone','High blood pressure alone','I10 only','#d1432f'],['heart','High blood pressure and heart disease','I10 with I25.10 or I50.9','#7c3f98'],['sugar','Diabetes with either of them','Cardio-metabolic overlap: E11.9 with I10 or heart disease','#c08a10'],['rest','Other single conditions','Heart disease or diabetes, without the others','#64748b']];
function Overlap({parts,place,full}){
  const [at,setAt]=useState(null),data=PARTS.map(([k,name,codes,color])=>({k,name,codes,color,v:parts[k]})),pct=v=>parts.any?v/parts.any*100:0,shown=at&&data.find(x=>x.k===at),both=pct(parts.heart+parts.sugar);
  return html`<div class="overlap">${full?html`<header><div><p class="over"><${S.Hint} k="overlap">Overlapping conditions<//></p><h2>How Often Do Heart Conditions and Diabetes Go Together?</h2><p class="answer">In ${place}, about ${Math.round(both/10)} in 10 people with one of these conditions have a second one too.</p></div></header>`:html`<h3><${S.Hint} k="overlap">Condition Overlap<//> Breakdown</h3><p class="small">About ${Math.round(both/10)} in 10 people here with one of these conditions have a second one too.</p>`}
    <div class="pie"><div class="ring"><${R.ResponsiveContainer} width="100%" height="100%"><${R.PieChart}><${R.Pie} data=${data} dataKey="v" nameKey="name" innerRadius="62%" outerRadius="98%" startAngle=${90} endAngle=${-270} stroke="#fff" strokeWidth=${2} isAnimationActive=${false} onMouseEnter=${d=>setAt(d.k)} onMouseLeave=${()=>setAt(null)} onClick=${d=>setAt(a=>a===d.k?null:d.k)}>${data.map(d=>html`<${R.Cell} key=${d.k} fill=${d.color} fillOpacity=${at&&at!==d.k?.35:1}/>`)}<//><//><//>
        <p class="hub" aria-live="polite"><b class="fig">${shown?Math.round(pct(shown.v))+'%':int(parts.any)}</b><span>${shown?int(shown.v)+' per 100k':'per 100k have at least one'}</span></p></div>
      <ul>${data.map(d=>html`<li key=${d.k} class=${at===d.k?'on':''} onPointerEnter=${e=>e.pointerType!=='touch'&&setAt(d.k)} onPointerLeave=${e=>e.pointerType!=='touch'&&setAt(null)}><i class="sw" style=${{background:d.color}}/><span><b>${d.name}</b><small>${d.codes}</small></span><span class="fig">${Math.round(pct(d.v))}%</span></li>`)}</ul></div>
    <p class="mute small">Each person is in one group. The overlap shares are our assumptions, not local counts. They follow the approach of the <a href="https://www.heart.org/en/about-us/heart-and-stroke-association-statistics" target="_blank" rel="noopener">AHA Heart Disease & Stroke Statistics</a> and the <a href="https://www.cdc.gov/pcd/issues/2025/24_0539.htm" target="_blank" rel="noopener">CDC’s work on multiple chronic conditions</a>, with rates from a US survey (NHANES 2003–04). Neither agency has reviewed them. Stroke is left out of this chart.</p></div>`}

/* ---------- key insights: three answers before any chart ---------- */
function Insights({regions,inCat,codes,metric,year,regional,label}){
  const one=codes.length===1,total=r=>d3.sum(inCat,k=>r[k.id]),A=regions[0],Z=regions[regions.length-1];
  // change since 2015, along the curves of each region
  const growth=useMemo(()=>inCat.map(k=>{const l=S.lineOfAll(regional,k.codes);return {k,up:l[0]?l[l.length-1]/l[0]-1:0}}).sort((a,b)=>b.up-a.up),[regional,inCat]);
  const air=useMemo(()=>{const lung=['J44.9','J45.909'],clean=regional.filter(c=>c.pm25<15),dirty=regional.filter(c=>c.pm25>35);return clean.length>=5&&dirty.length>=5?{clean:d3.mean(clean,c=>sum(c,lung)),dirty:d3.mean(dirty,c=>sum(c,lung)),n:clean.length,m:dirty.length}:null},[regional]);
  const top=growth[0],pc=x=>Math.round(Math.abs(x)*100),name=one?ICD.get(codes[0]).name:top?.k.name,more=air&&air.clean>=air.dirty,times=air&&Math.max(air.clean,air.dirty)/Math.min(air.clean,air.dirty);
  const card=(id,over,big,say)=>html`<div key=${id} id=${'insight-'+id}><p class="over">${over}</p><p class="find-big">${big}</p><p class="say">${say}</p></div>`;
  return html`<section class="insights" aria-label="Key insights at a glance"><h2>Key Insights at a Glance</h2>
    ${card('region',`Highest-burden region${year<NOW?`, ${year}`:''}`,A?A.name:'No data',!A?'Pick another filter.':metric==='rate'?html`${inWords(total(A),codes)}.${Z&&Z!==A?` That is ${total(A)/total(Z)>=2?`${(total(A)/total(Z)).toFixed(1).replace('.0','')} times the rate in`:`${pc(total(A)/total(Z)-1)}% more than in`} ${Z.name}, the lowest.`:''}`:html`About ${short(total(A))} ${one?'estimated cases':'residents affected'}${Z&&Z!==A?`, against ${short(total(Z))} in ${Z.name}`:''}. Regions with more people come out higher.`)}
    ${card('growth',one||growth.length===1?`Change, ${FIRST} to ${NOW}`:`Fastest-growing, ${FIRST} to ${NOW}`,name||'No data',!top?'Pick another filter.':pc(top.up)===0?`About the same as in ${FIRST}.`:html`${top.up>0?'Up':'Down'} about ${pc(top.up)}% since ${FIRST} in the model.${growth.length>1?` ${growth[growth.length-1].up<0?`${growth[growth.length-1].k.name} went the other way, down ${pc(growth[growth.length-1].up)}%.`:''}`:''}`)}
    ${card('air','Clean air and polluted air',!air?'Not enough cities':`${times.toFixed(1)} times as common in ${more?'clean-air':'polluted'} cities`,!air?'This choice has too few cities with clean air (PM2.5 under 15) or with polluted air (over 35) to compare.':more?html`In clean-air cities, about ${int(round2(air.clean))} of every 100,000 residents have asthma or COPD; in polluted cities, about ${int(round2(air.dirty))}. <b>This does not make dirty air safe.</b> It harms lungs, but wealthier, cleaner cities diagnose far more people.`:html`In clean-air cities, about ${int(round2(air.clean))} of every 100,000 residents have asthma or COPD; in polluted cities, about ${int(round2(air.dirty))}.`)}</section>`}

/* ---------- PM2.5 vs respiratory burden ---------- */
const LUNG={both:['COPD + Asthma',['J44.9','J45.909']],copd:['COPD',['J44.9']],asthma:['Asthma',['J45.909']]};
const pearson=p=>{const mx=d3.mean(p,d=>d.x),my=d3.mean(p,d=>d.y),a=d3.sum(p,d=>(d.x-mx)*(d.y-my)),b=Math.sqrt(d3.sum(p,d=>(d.x-mx)**2)*d3.sum(p,d=>(d.y-my)**2));return b?{r:a/b,m:a/d3.sum(p,d=>(d.x-mx)**2),my,mx}:null};
function AirScatter({list,year,onOpen}){
  const [kind,setKind]=useState('both'),[name,cs]=LUNG[kind];
  const {pts,fit,g}=useMemo(()=>{const pts=list.map(c=>({id:c.id,name:c.name,country:c.country,region:c.region,x:c.pm25,y:sum(c,cs),copd:rate(c,'J44.9'),asthma:rate(c,'J45.909')}));return {pts,fit:pts.length>=5?pearson(pts):null,g:REGIONS.map(r=>[r,pts.filter(d=>d.region===r)]).filter(x=>x[1].length)}},[list,kind]);
  const max=d3.max(pts,d=>d.x)||50,top=Math.max(20,Math.ceil(max/10)*10),lo=d3.min(pts,d=>d.x)||0;
  const how=fit&&(Math.abs(fit.r)<.1?'almost no':Math.abs(fit.r)<.3?'a weak':Math.abs(fit.r)<.6?'a moderate':'a strong')+(Math.abs(fit.r)<.1?' link':fit.r>0?' upward link':' downward link');
  const what=kind==='both'?'asthma and COPD':name==='Asthma'?'asthma':name,airLine=!fit||Math.abs(fit.r)<.1?`Dirtier air shows almost no link with ${what} rates here`:fit.r>0?`Cities with dirtier air tend to have higher ${what} rates`:`Cities with dirtier air show lower ${what} rates here${g.length>3?', most likely because richer, cleaner places diagnose more':''}`;
  return html`<section class="box wide" id="air-scatter"><header><div><p class="over">Air quality</p><h2>How Air Pollution (PM2.5) Connects to ${kind==='both'?'Asthma & COPD':name}</h2><p class="answer">${airLine}.</p><p class="mute small">Each point is a city. Further right means dirtier air (<${S.Hint} k="air">PM2.5<//>); higher up means more people diagnosed${year<NOW?` in ${year}`:''}. The blue line shows the overall direction. Select a point to open that city.</p></div>
      <div class="seg" role="group" aria-label="Respiratory condition">${Object.entries(LUNG).map(([k,[n]])=>html`<button key=${k} aria-pressed=${kind===k} onClick=${()=>setKind(k)}>${n}</button>`)}</div></header>
    <${RegionKeys} g=${g}><li>${cs.map(k=>html`<${Code} key=${k} c=${k}/>`)}</li><//>
    ${pts.length?html`<${Cloud} groups=${g} size=${dotSize(pts.length)} height=${440} margin=${{top:22,right:20,left:0,bottom:18}} xDomain=${[0,top]} deps=${[g]} onOpen=${onOpen} yWords=${axisWords(cs)}
      xAxis=${{tickCount:6,label:{value:innerWidth<600?'Fine dust in the air (PM2.5)':'Fine dust in the air, yearly average (PM2.5 in µg/m³). Further right is dirtier.',position:'insideBottom',offset:-12,fill:MUTE,fontSize:12}}}
      extra=${[...[[5,innerWidth<600?'5':'WHO limit: 5'],[15,innerWidth<600?'15':'Clean: under 15'],[35,innerWidth<600?'35':'Polluted: over 35']].filter(x=>x[0]<=top).map(([x,l])=>html`<${R.ReferenceLine} key=${x} x=${x} stroke="#0f172a" strokeOpacity=${x===5?.8:.35} strokeDasharray="4 4" label=${{value:l,position:'top',fill:MUTE,fontSize:12}}/>`),fit&&html`<${R.ReferenceLine} key="fit" isFront segment=${[lo,max].map(x=>({x,y:fit.my+fit.m*(x-fit.mx)}))} stroke="#1d4ed8" strokeWidth=${2.2} ifOverflow="hidden"/>`]}
      tip=${d=>html`<b>${d.name}, ${d.country}</b><${Air} v=${d.x}/><div class="row" style=${{marginTop:8}}><span>Asthma</span><b>${int(d.asthma)}</b></div><p class="plainly">${inWords(d.asthma,['J45.909'])}</p><div class="row"><span>COPD</span><b>${int(d.copd)}</b></div><p class="plainly">${inWords(d.copd,['J44.9'])}</p>`}/>
      ${fit&&html`<p class="fit"><b>${fit.r<-.1?'Does this mean dirty air is harmless? No.':'What to keep in mind.'}</b> ${fit.r<-.1?'Asthma is diagnosed far more often in richer countries, which also tend to have cleaner air, and COPD rises as people live longer.':'How often doctors diagnose, how old people are and how many smoke also differ between places, so this alone does not show a cause.'} Both numbers are modeled estimates, so read this as a lesson about data, not as evidence. <span class="mute">For the curious: correlation r = ${fit.r.toFixed(2)}, ${how}, ${int(pts.length)} cities.</span></p>`}`:html`<${Empty} title="No cities to plot">Clear the search or pick another region.<//>`}</section>`;
}

/* ---------- ICD-10 chapter treemap ---------- */
function Chapters({list,codes,label,onCode}){
  const tree=useMemo(()=>{const m=new Map(),once=solo(list);for(const k of codes){const i=ICD.get(k),v=d3.sum(once,c=>rate(c,k)*c.population/1e5);if(!v)continue;const [,num,title,range]=i.chapter.match(/^Chapter (\w+): (.*) \((.*)\)$/)||[,'?',i.chapter,''];if(!m.has(num))m.set(num,{name:range||num,num,title,range,cat:i.category,children:[]});m.get(num).children.push({name:i.name,code:k,size:Math.round(v),num,title,range,cat:i.category})}
    return [...m.values()].map(c=>({...c,total:d3.sum(c.children,x=>x.size),children:c.children.sort((a,b)=>b.size-a.size)})).sort((a,b)=>b.total-a.total)},[list,codes]);
  const all=d3.sum(tree,c=>c.total),fill=(cat,num)=>d3.interpolateRgb(CAT[cat].color,'#0f172a')(num==='VI'?.45:.22);
  const cell=p=>{const {x,y,width:w,height:h,depth,code,name,cat,num,size}=p;if(depth!==2||w<=0||h<=0)return html`<g/>`;const fits=t=>w>t.length*7.4+14,words=name.split(' '),lines=fits(name)&&h>26?[name]:words.every(fits)&&h>12+words.length*16?words:null; // the everyday name, on two lines if need be; otherwise the tooltip has it
    return html`<g style=${{cursor:'pointer'}} onClick=${()=>onCode(code)}><rect x=${x+1} y=${y+1} width=${Math.max(0,w-2)} height=${Math.max(0,h-2)} rx="0" fill=${fill(cat,num)} stroke="none"/>${lines&&lines.map((t,i)=>html`<text key=${t} x=${x+9} y=${y+20+i*16} fill="#fff" stroke="none" fontSize="13" fontWeight="600">${t}</text>`)}${lines&&h>30+lines.length*16&&html`<text x=${x+9} y=${y+22+lines.length*16} fill="#f1f5f9" stroke="none" fontSize="13">${w>(code.length+short(size).length+2)*7.8+16?code+'  ':''}${short(size)}</text>`}</g>`};
  const big=d3.greatest(tree.flatMap(c=>c.children),x=>x.size),caseLine=!big?'Where the cases come from':codes.length===1?`${big.name} affects about ${short(big.size)} people${ICD.get(codes[0]).yearly?' a year':''} in these cities`:`${big.name} alone makes up ${Math.round(big.size/all*100)}% of all estimated diagnoses${codes.length<ICD.size?' shown':''}`;
  return html`<section class="box" id="chapters"><header><div><p class="over">Case numbers</p><h2>What Are People Living With Most?</h2><p class="answer">${caseLine}.</p><p class="mute small">The bigger the tile, the more cases across ${list.length===1?'this city':`these ${int(list.length)} cities`}. Someone with two conditions is in two tiles. Select a tile to see that condition on its own.</p></div></header>
    ${tree.length?html`<${R.ResponsiveContainer} width="100%" height=${330}><${R.Treemap} data=${tree} dataKey="size" nameKey="name" aspectRatio=${1.5} stroke="none" isAnimationActive=${false} content=${cell}><${R.Tooltip} content=${({active,payload})=>{const d=active&&payload?.[0]?.payload;return d?.code?html`<div class="ctip num"><b>${d.name}</b><${Code} c=${d.code}/><p class="mute" style=${{margin:'8px 0'}}>Chapter ${d.num}: ${d.title} (${d.range})</p><div class="row"><span>Estimated cases</span><b>${short(d.size)}</b></div><div class="row"><span>Share of all shown</span><b>${(d.size/all*100).toFixed(1)}%</b></div>${d.size<all&&html`<p class="plainly">About 1 in ${int(round2(all/d.size))} of all cases shown</p>`}</div>`:null}}/><//><//>
    <ul class="chap num">${tree.map(c=>html`<li key=${c.num}><i class="sw" style=${{background:fill(c.cat,c.num)}}/><span class="icd">${c.range}</span><span>${c.title}</span><b>${short(c.total)}</b><span class="mute">${(c.total/all*100).toFixed(1)}%</span></li>`)}</ul>`:html`<${Empty} title="No cases to show">Clear the search or pick another region.<//>`}</section>`;
}

/* ---------- saved views ---------- */
const STARTERS=[{name:'Heart Disease Rates in Europe',v:{cat:'Cardiovascular',code:'',region:'Europe',metric:'rate',q:''}},{name:'Infectious burden in Africa',v:{cat:'Infectious',code:'',region:'Africa',metric:'rate',q:''}},{name:'Most type 2 diabetes cases',v:{cat:'All',code:'E11.9',region:'All',metric:'total',q:''}}];
function Views({saved,setSaved,current,suggest,apply}){
  const [name,setName]=useState('');
  const add=e=>{e.preventDefault();const n=(name.trim()||suggest).slice(0,60);setSaved([...saved.filter(s=>s.name!==n),{name:n,v:current}]);setName('')};
  return html`<div class="stepbox"><${Step} n="1">Set the filters you like on the globe, Analysis or Rankings page.<//><${Step} n="2">Give them a name and save.<//><form class="saveform" onSubmit=${add}><label class="sr" for="view-name">Name for the current filters</label><div><input class="in" id="view-name" maxlength="60" value=${name} placeholder=${suggest} onChange=${e=>setName(e.target.value)}/><button class="btn main">Save</button></div></form></div>
    <div class="stepbox"><${Step} n="3">Select a saved view to go back to it.<//>${saved.length?html`<div>${saved.map(s=>html`<div class="sv1" key=${s.name}><button onClick=${()=>apply(s.v)}>${s.name}</button><button class="del" aria-label="Delete ${s.name}" onClick=${()=>setSaved(saved.filter(x=>x!==s))}><${Icon} n="x"/></button></div>`)}</div>`:html`<p class="mute small">Nothing saved yet. Try an example:</p>`}
    <div>${STARTERS.map(s=>html`<div class="sv1" key=${s.name}><button onClick=${()=>apply(s.v)}>${s.name}</button></div>`)}</div></div>
    ${!store.ok&&html`<p class="mute">This browser is blocking storage, so saved views last only until you close the page.</p>`}`;
}

/* ---------- city brief: screen, print and PDF from the same content ---------- */
const catRates=c=>CATS.map(k=>({name:k.name,rate:sum(c,CATCODES[k.id])})),CATCODES=Object.fromEntries(CATS.map(k=>[k.id,[...ICD.values()].filter(m=>m.category===k.id).map(m=>m.code)])),ALLCODES=[...ICD.keys()];
const DISC='For education only. These figures are modeled estimates, not official city statistics, and were not taken from the databases of the reference organizations. Do not use them for diagnosis, treatment, coding, billing or policy decisions. Residents affected counts each person once, using assumed overlaps between conditions; the rate of each single condition counts everyone who has it.';
const chapShort=s=>(s.match(/\(([^)]*)\)$/)||[,''])[1];
// "Modeled (ref. AHA / WHO)" and "Modeled (ref. CDC / IHME)" become one line
const srcOf=a=>{const refs=new Set(),rest=new Set();let sim=false;a.forEach(x=>{if(x.startsWith('What-if'))sim=true;const p=x.replace(/^What-if projection of: /,'').replace(/^Back-cast to \d+ from: /,'');const m=p.match(/^Modeled \(ref\. (.*)\)$/);m?m[1].split(' / ').forEach(o=>refs.add(o)):rest.add(p)});return [refs.size&&'Modeled estimates, with reference to '+[...refs].sort().join(', '),...rest,sim&&'Some rates are what-if projections'].filter(Boolean)};
function briefOf(c,data,simOn,year,url){
  const cat=catRates(c),tot=sum(c,ALLCODES),o=standout(c,S.median);
  return {c,cat,tot,o,url,air:`${c.pm25.toFixed(1)} µg/m³ (${airOf(c.pm25)[1]})`,scen:[simOn?'What-if projection':data.kind,year<NOW?`Back-cast to ${year}`:''].filter(Boolean).join(', '),at:S.when(data.at),srcs:srcOf(c.conditions.map(x=>x.source))};
}
const Sheet=({b})=>html`<article class="sheet num"><header><div><h1>${b.c.name}</h1><p>${b.c.country}, ${b.c.region}</p></div><p class="r">City health brief<br/>${b.at}<br/>${b.scen}</p></header>
  <dl><div><dt>Population</dt><dd>${int(b.c.population)}</dd></div><div><dt>Residents affected per 100,000</dt><dd>${int(b.tot)}</dd></div><div><dt>Residents affected</dt><dd>${int(b.tot*b.c.population/1e5)}</dd></div><div><dt>Air quality, PM2.5</dt><dd>${b.air}</dd></div></dl>
  <p>${b.c.conditions[0].condition_name} (${b.c.conditions[0].icd10_code}) has the highest rate here.${b.o?` Compared with the median city, ${b.o.x.condition_name} (${b.o.x.icd10_code}) stands out most, at ${S.times(b.o.k)} times the rate.`:''}</p>
  <h2>Rate by category, per 100,000</h2><div class="hb">${b.cat.map(k=>html`<div key=${k.name}><span>${k.name}</span><i><u style=${{width:k.rate/(d3.max(b.cat,x=>x.rate)||1)*100+'%'}}/></i><b>${int(k.rate)}</b></div>`)}</div>
  <h2>ICD-10 breakdown</h2><table><thead><tr><th>Code</th><th>Condition</th><th>Chapter</th><th class="r">Per 100,000</th><th class="r">Est. cases</th></tr></thead><tbody>${b.c.conditions.map(x=>html`<tr key=${x.icd10_code}><td>${x.icd10_code}</td><td>${x.condition_name}</td><td>${chapShort(x.icd10_chapter)}</td><td class="r">${int(x.rate_per_100k)}</td><td class="r">${int(x.cases_total)}</td></tr>`)}</tbody></table>
  <h2>Sources and limits</h2><p>${b.srcs.join('; ')}. Reference organizations: ${(window.ORGS||[]).map(o=>o[0]).join('; ')}.</p><p>${DISC}</p><p>Open this city online: <a href=${b.url}>${b.url}</a></p></article>`;
let pdfLib=null;const loadPdf=()=>pdfLib??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js';s.onload=()=>ok(window.jspdf.jsPDF);s.onerror=()=>{pdfLib=null;no(Error('load'))};document.head.append(s)});
async function pdfOf(b){
  const J=await loadPdf(),d=new J({unit:'pt',format:'letter'}),L=48,W=516,E=L+W;let y=60;
  const cl=s=>String(s).replace(/[’]/g,"'").replace(/[“”]/g,'"').replace(/−/g,'-').replace(/[^\x20-\x7e\xa0-\xff–]/g,ch=>{const n=ch.replace('ł','l').replace('Ł','L').normalize('NFD').replace(/[\u0300-\u036f]/g,'');return /^[\x20-\x7e]+$/.test(n)?n:'?'});
  const T=(s,x,o={})=>{d.setFont('helvetica',o.b?'bold':'normal');d.setFontSize(o.s||10);d.setTextColor(...(o.c||[25,30,46]));d.text(cl(s),x,y,{align:o.a||'left'})};
  const need=h=>{if(y+h>756){d.addPage();y=56}},G=[90,98,118];
  const para=(s,z=10,c)=>{d.setFont('helvetica','normal');d.setFontSize(z);const ls=d.splitTextToSize(cl(s),W);ls.forEach(l=>{need(z*1.4);T(l,L,{s:z,c});y+=z*1.4})};
  const head=s=>{y+=9;need(50);T(s,L,{b:1,s:12});y+=15};
  T(b.c.name,L,{b:1,s:24});T('City health brief',E,{a:'right',c:G});y+=14;T(b.at,E,{a:'right',c:G});y+=3;T(`${b.c.country}, ${b.c.region}`,L,{s:12,c:G});y+=10;T(b.scen,E,{a:'right',c:G});y+=12;d.setDrawColor(232,140,90);d.setLineWidth(1.5);d.line(L,y,E,y);y+=22;
  [['Population',int(b.c.population)],['Affected per 100,000',int(b.tot)],['Residents affected',int(b.tot*b.c.population/1e5)],['Air quality, PM2.5',b.air]].forEach(([k,v],i)=>{const x=L+i*130;T(k,x,{s:9,c:G});y+=16;T(v,x,{b:1,s:v.length>14?11:14});y-=16});y+=38;
  const t=b.c.conditions[0];para(`${t.condition_name} (${t.icd10_code}) has the highest rate here.${b.o?` Compared with the median city, ${b.o.x.condition_name} (${b.o.x.icd10_code}) stands out most, at ${S.times(b.o.k)} times the rate.`:''}`);
  head('Rate by category, per 100,000');const mx=d3.max(b.cat,k=>k.rate)||1;b.cat.forEach(k=>{T(k.name,L);d.setFillColor(230,233,240);d.rect(L+150,y-8,290,9,'F');d.setFillColor(62,84,130);d.rect(L+150,y-8,290*k.rate/mx,9,'F');T(int(k.rate),E,{a:'right',b:1});y+=16});
  head('ICD-10 breakdown');const row=(a,o)=>{T(a[0],L,o);T(a[1],L+58,o);T(a[2],L+300,o);T(a[3],L+440,{...o,a:'right'});T(a[4],E,{...o,a:'right'})};const hd=()=>{row(['Code','Condition','Chapter','Per 100,000','Est. cases'],{b:1,s:9,c:G});y+=5;d.setDrawColor(200,205,216);d.setLineWidth(.5);d.line(L,y,E,y);y+=12};hd();
  b.c.conditions.forEach(x=>{if(y>738){d.addPage();y=56;hd()}row([x.icd10_code,ICD.get(x.icd10_code).formal===x.condition_name?x.condition_name:`${x.condition_name} (${ICD.get(x.icd10_code).formal.replace(' (COPD)','')})`,chapShort(x.icd10_chapter),int(x.rate_per_100k),int(x.cases_total)],{s:9.5});y+=12.6});
  head('Sources and limits');para(b.srcs.join('; ')+'.',9,G);para('Reference organizations: '+(window.ORGS||[]).map(o=>o[0]).join('; ')+'.',9,G);para(DISC,9);if(y>752)need(14);d.setFont('helvetica','normal');d.setFontSize(9);d.setTextColor(30,70,160);d.textWithLink(cl('Open this city online: '+b.url),L,y,{url:b.url});y+=12;
  const n=d.getNumberOfPages();for(let i=1;i<=n;i++){d.setPage(i);y=772;T(`${b.c.name}, page ${i} of ${n}`,E,{a:'right',s:8,c:G})}
  return d.output('blob');
}
const textOf=b=>[`${b.c.name}, ${b.c.country}: city health brief`,`${b.at}, ${b.scen}`,`Population ${int(b.c.population)}. ${int(b.tot)} residents affected per 100,000.`,'',...b.c.conditions.map(x=>`${x.icd10_code}\t${x.condition_name}\t${int(x.rate_per_100k)} per 100,000\t${int(x.cases_total)} cases`),'',b.srcs.join('; '),DISC,b.url].join('\n');
function Brief({year,url,city,data,simOn,close,saveFile}){
  const ref=useRef(),[note,setNote]=useState(''),[busy,setBusy]=useState(false),b=useMemo(()=>city&&briefOf(city,data,simOn,year,url),[city,data,simOn,year,url]);
  useEffect(()=>{const d=ref.current;if(city&&!d.open){setNote('');d.showModal()}else if(!city&&d.open)d.close()},[city]);
  const pdf=async()=>{setBusy(true);setNote('Preparing the PDF…');try{const blob=await pdfOf(b),r=await saveFile(S.fold(city.name).replace(/[^a-z0-9]+/g,'-')+'-health-brief.pdf',blob);setNote(r==='saved'?'PDF saved.':r==='declined'?'The save was cancelled.':'This view cannot save files. Copy the text instead.')}catch{setNote('The PDF could not be made. Check your connection and try again.')}setBusy(false)};
  const print=()=>{let ran=false;const f=()=>{ran=true};addEventListener('beforeprint',f,{once:true});try{window.print()}catch{}setTimeout(()=>{removeEventListener('beforeprint',f);if(!ran)setNote('Printing is blocked in this view. Choose Save PDF, then print that file.')},400)};
  const copy=async()=>setNote(await S.copyText(textOf(b))?'Copied.':'Copying was blocked in this view.');
  return html`<dialog ref=${ref} class="briefbox" onClose=${close} aria-label="City health brief">${b&&html`<div class="briefbar"><button class="btn main" disabled=${busy} onClick=${pdf}><${Icon} n="download"/>Save PDF</button><button class="btn" onClick=${print}><${Icon} n="printer"/>Print</button><button class="btn" onClick=${copy}><${Icon} n="copy"/>Copy text</button><button class="icon" aria-label="Close brief" onClick=${close}><${Icon} n="x"/></button>${note&&html`<p role="status">${note}</p>`}</div><${Sheet} b=${b}/>`}</dialog>${b&&ReactDOM.createPortal(html`<div class="printonly"><${Sheet} b=${b}/></div>`,document.body)}`;
}

/* ---------- tour ---------- */
const STEPS=[['.stage','The globe','Deeper red means more disease per person. Drag to turn, scroll to zoom, and click anywhere to open the nearest city.'],['.find','Search','Type a city or an everyday condition such as asthma. Medical codes such as E11 work too. Everything follows what you type. Press / to jump here.'],['.stories','Stories','Not sure where to begin? One click sets up the whole view for you.'],['.dock','The timeline','Drag or press Play to see 2015 to 2026. Earlier years are modeled.'],['.toolbox','Tools','The what-if simulator, city comparison, saved views and share links are in here.']];
function Tour({step,setStep}){
  const [r,setR]=useState(null),btn=useRef(),s=step===2&&document.getElementById('open-filters')?['#open-filters','Filters and stories','Pick a condition or region, change the map, or start from one of four questions.']:STEPS[step];
  useEffect(()=>{if(!s)return;const el=document.querySelector(s[0]);if(!el)return;el.scrollIntoView({block:step?'center':'nearest'});const f=()=>{const b=el.getBoundingClientRect();setR({x:b.x-6,y:b.y-6,w:b.width+12,h:b.height+12})};f();const t=setInterval(f,200);btn.current?.focus({preventScroll:true});addEventListener('resize',f);addEventListener('scroll',f,true);return()=>{clearInterval(t);removeEventListener('resize',f);removeEventListener('scroll',f,true)}},[step]);
  if(!s||!r)return null;const W=Math.min(340,innerWidth-24),big=r.h>innerHeight*.45,x=Math.max(12,Math.min(innerWidth-W-12,big?r.x+r.w/2-W/2:r.x)),below=r.y+r.h+240<innerHeight;
  const y=big?Math.max(12,Math.min(innerHeight-250,r.y+r.h-250)):below?r.y+r.h+12:Math.max(12,r.y-232);
  return html`<div class="tour" role="dialog" aria-modal="true" aria-label="Guided tour"><div class="hole" style=${{left:r.x,top:r.y,width:r.w,height:r.h}}/><div class="tcard" key=${step} style=${{left:x,top:y,width:W}} onKeyDown=${e=>{if(e.key==='Tab'){const b=[...e.currentTarget.querySelectorAll('button')],i=b.indexOf(document.activeElement);e.preventDefault();b[(i+(e.shiftKey?-1:1)+b.length)%b.length].focus()}}}><span class="mute small">${step+1} of ${STEPS.length}</span><h3>${s[1]}</h3><p>${s[2]}</p><div class="acts"><button class="btn main" ref=${btn} onClick=${()=>setStep(step<STEPS.length-1?step+1:-1)}>${step<STEPS.length-1?'Next':'Start exploring'}</button>${step>0&&html`<button class="btn" onClick=${()=>setStep(step-1)}>Back</button>`}${step<STEPS.length-1&&html`<button class="btn" onClick=${()=>setStep(-1)}>Skip</button>`}</div></div></div>`;
}
/* ---------- twin cities ----------
   Every city becomes a point: its rate in each disease category plus PM2.5, each divided by how much it varies between cities,
   so that no measure counts more than another. The closest points are the most alike. Smaller cities are modeled from their
   neighbors, so the closest would nearly always be next door: the city's own country and anything within 150 km are left out,
   and each twin comes from a different country. */
const POINTS=new WeakMap();
function twinsOf(city,all,n=3){
  let P=POINTS.get(all);
  if(!P){const groups=S.CATS.map(k=>[...S.ICD.values()].filter(m=>m.category===k.id).map(m=>m.code)),raw=all.map(c=>[...groups.map(g=>S.sum(c,g)),c.pm25]),sd=raw[0].map((_,j)=>d3.deviation(raw,v=>v[j])||1);
    POINTS.set(all,P=new Map(all.map((c,i)=>[c.id,raw[i].map((v,j)=>v/sd[j])])))}
  const me=P.get(city.id);if(!me)return [];
  const best=new Map();
  for(const c of all){if(c.country===city.country||S.kmBetween(c,city)<150)continue;const p=P.get(c.id);let d=0;for(let j=0;j<me.length;j++)d+=(p[j]-me[j])**2;const b=best.get(c.country);if(!b||d<b.d)best.set(c.country,{c,d})}
  return [...best.values()].sort((a,b)=>a.d-b.d).slice(0,n).map(x=>x.c);
}
function Twins({city,all,onVisit}){
  const list=useMemo(()=>twinsOf(city,all),[city.id,all]),codes=[...S.ICD.keys()];if(!list.length)return null;
  return html`<section class="twins" aria-label="Similar health profiles"><div class="sheethead"><h3>Similar Health Profiles</h3><span class="lab">Per 100,000</span></div>
    <ul>${list.map(c=>html`<li key=${c.id}><button onClick=${()=>onVisit(c.id)} aria-label=${`Open ${c.name}, ${c.country}`}><span><b>${c.name}</b><small>${c.country}</small></span><span class="fig">${S.int(S.sum(c,codes))}<small>PM2.5 ${+c.pm25.toFixed(1)}</small></span><${S.Icon} n="right"/></button></li>`)}</ul>
    <p class="mute small">The closest match in three other countries, across ${S.CATS.length} disease categories and PM2.5. Based on modeled rates.</p></section>`;
}
return {TrendBlock,TrendBadge,Overlap,Insights,ToolTabs,Twins,srcOf,Slide,usePages,Pager,Timeline,AirScatter,store,LEVERS,ZERO,factors,prevented,Simulator,Compare,Scatter,Chapters,Views,Brief,Tour,MAX};
};
