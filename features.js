// Everyday names, shown first everywhere; the medical name and ICD-10 code sit beside them as a reference.
window.PLAIN_NAMES={'I25.10':'Heart Disease','I10':'High Blood Pressure','I63.9':'Stroke','I50.9':'Heart Failure','J44.9':'COPD','J45.909':'Asthma','J11.1':'Flu','J18.9':'Pneumonia','E11.9':'Type 2 Diabetes','E10.9':'Type 1 Diabetes','E03.9':'Underactive Thyroid','A15.0':'Tuberculosis','B20':'HIV','B18.1':'Hepatitis B','B18.2':'Hepatitis C','B50.9':'Malaria','A90':'Dengue Fever','A09':'Stomach Infection','G30.9':'Alzheimer’s Disease','G40.909':'Epilepsy','F32.A':'Depression','F41.9':'Anxiety'};
// Workstation features: scenario model, city comparator, extra charts, saved views, briefs, tour.
// Loaded before app.js, which passes in its shared helpers through makeFeatures().
window.makeFeatures=S=>{
const {useState,useEffect,useMemo,useRef}=React,{html,R,Icon,Code,Empty,Keys,Tip,Badge,CATS,CAT,ICD,REGIONS,int,short,tick,show,sum,val,past,axis,low,inWords,axisWords,round2,GRID,MUTE,topOf,standout,FIRST,NOW,Air,airOf,City,rate,solo}=S;

/* ---------- storage: every read and write may be refused ---------- */
const store={ok:true,get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}};
try{localStorage.setItem('gchdm-test','1');localStorage.removeItem('gchdm-test')}catch{store.ok=false}

/* ---------- what-if model ----------
   new rate = rate x (1 - slider% x cut). "cut" is the assumed fall in the rate at 100%: illustrative, not from a study. */
const LEVERS=[
  {id:'air',name:'Air Quality Improvement',hint:'PM2.5 reduction',cat:'Respiratory',cuts:{'J44.9':.4,'J45.909':.25}},
  {id:'heart',name:'Cardiovascular Prevention & Diet Program',hint:'People reached',cat:'Cardiovascular',cuts:{'I25.10':.35,'I10':.3}},
  {id:'sugar',name:'Metabolic & Diabetes Screening Outreach',hint:'People reached',cat:'Metabolic',cuts:{'E11.9':.3}},
  {id:'vax',name:'Vaccination & Sanitation Coverage',hint:'Coverage gained',cat:'Infectious',cuts:{'J11.1':.45,'A09':.5}}];
const ZERO={air:0,heart:0,sugar:0,vax:0};
const factors=sim=>{const f={};for(const l of LEVERS)if(sim[l.id]>0)for(const [k,c] of Object.entries(l.cuts))f[k]=1-sim[l.id]/100*c;return f};
const project=(cities,sim)=>{const f=factors(sim);if(!Object.keys(f).length)return cities;
  const keys=[...ICD.keys()];return cities.map(c=>{const p=new City(sim.air>0?{...c,pm25:+(c.pm25*(1-sim.air/100)).toFixed(1)}:c,c.r.map((x,i)=>f[keys[i]]?+(x*f[keys[i]]).toFixed(1):x),{...c.how,cuts:f});p.orig=c;return p})};
const prevented=(cities,sim,codes)=>{const f=factors(sim);let t=0;for(const c of cities)for(const k of codes)if(f[k])t+=rate(c,k)*(1-f[k])*c.population/1e5;return t};

function Simulator({sim,setSim,on,setOn,saved,byLever,label,count}){
  const any=LEVERS.some(l=>sim[l.id]>0);
  return html`<div class="stepbox"><${Step} n="1">Move a slider to imagine a health program reaching more people.<//>
    <div class="levers">${LEVERS.map(l=>html`<div class="lever" key=${l.id} style=${{'--p':sim[l.id]+'%'}}><label for=${'sim-'+l.id}><b>${l.name}</b><output class="num">${sim[l.id]}%</output></label>
        <input type="range" id=${'sim-'+l.id} min="0" max="100" step="5" value=${sim[l.id]} aria-valuetext="${sim[l.id]} percent" onInput=${e=>{setSim({...sim,[l.id]:+e.target.value});setOn(true)}} onChange=${()=>{}}/>
        <div class="meta num"><span>${l.hint}</span>${Object.entries(l.cuts).map(([k,c])=>html`<span key=${k}>${ICD.get(k)?.name} <${Code} c=${k} bare/> ${sim[l.id]?'−'+(sim[l.id]*c).toFixed(1).replace('.0','')+'%':'no change'}</span>`)}</div></div>`)}</div>
    </div><div class="stepbox"><${Step} n="2">Read the result. The globe, charts and rankings change with it.<//>
    <div class="gain" aria-live="polite"><span>Projected Cases Prevented</span><b class="num">${short(saved)}</b><p class="small">${label}, ${int(count)} ${count===1?'city':'cities'} in view</p>${any&&html`<ul class="num">${LEVERS.filter(l=>sim[l.id]>0).map(l=>html`<li key=${l.id}><i class="sw" style=${{background:CAT[l.cat].color}}/>${l.cat==='Infectious'?'Vaccination & sanitation':CAT[l.cat].name}<b>${short(byLever[l.id])}</b></li>`)}</ul>`}</div>
    </div><div class="stepbox"><${Step} n="3">Switch between today’s figures and your projection, or start over.<//>
    <div class="seg fill" role="group" aria-label="Data shown"><button aria-pressed=${!on} onClick=${()=>setOn(false)}>Baseline Data</button><button aria-pressed=${on} disabled=${!any} onClick=${()=>setOn(true)}>Simulated Projection</button></div>
    <button class="btn" disabled=${!any} onClick=${()=>{setSim(ZERO);setOn(false)}}><${Icon} n="reset"/>Reset Simulation</button></div>
    <details class="small mute"><summary>How the projection works</summary><p>Each rate falls in a straight line with its slider. At 100%, the assumed falls are COPD 40%, asthma 25%, heart disease 35%, high blood pressure 30%, type 2 diabetes 30%, flu 45% and stomach infection 50%. These are round teaching assumptions, not results from a study, and they ignore timing, cost and overlap between programs.</p></details>`;
}

/* ---------- the three tools: cards to switch between them, and numbered steps ---------- */
const TOOLS=[['compare','columns','Compare Cities'],['sim','sliders','What-If Simulator'],['views','bookmark','Saved Views']];
const ToolTabs=({at,go})=>html`<div class="tooltabs" role="group" aria-label="Tools">${TOOLS.map(([id,ic,n])=>html`<button key=${id} aria-pressed=${at===id} onClick=${()=>at!==id&&go(id)}><${Icon} n=${ic}/>${n}</button>`)}</div>`;
const Step=({n,children})=>html`<p class="step"><b>Step ${n}:</b><span>${children}</span></p>`;

/* ---------- slide-over drawer for the Tools menu ---------- */
function Slide({id,side='right',wide,scrim,title,about,close,children}){
  const ref=useRef();useEffect(()=>{ref.current.focus({preventScroll:true});return()=>document.getElementById('tools-btn')?.focus({preventScroll:true})},[]);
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
  if(!picks.length)return html`<div class="view"><div class="stepbox"><${Step} n="1">Pick up to 4 cities to compare side-by-side.<//><div class="compare">${add}</div></div></div>`;
  const narrow=codes.length<[...ICD.keys()].length&&codes.length>2;
  const axes=narrow?codes.map(k=>({name:ICD.get(k).name,full:ICD.get(k).name,cs:[k]})):CATS.map(k=>({name:k.name.split(' & ')[0],full:k.name,cs:catCodes[k.id]}));
  const radar=axes.map(a=>{const m=d3.max(all,c=>sum(c.orig||c,a.cs))||1;return {name:a.name,...Object.fromEntries(picks.map(c=>[c.id,sum(c,a.cs)/m*100]))}});
  const rows=codes.map(k=>({code:k,name:ICD.get(k).name,top:d3.max(picks,c=>val(c,[k],metric)),...Object.fromEntries(picks.map(c=>[c.id,val(c,[k],metric)]))})).sort((a,b)=>b.top-a.top),shown=more?rows:rows.slice(0,7);
  const conv=(c,r)=>metric==='rate'?r:r*c.population/1e5;
  const series=d3.range(FIRST,NOW+1).map(y=>({x:String(y),...Object.fromEntries(picks.map(c=>[c.id,conv(c,past(c,codes,y))]))}));
  const tips=p=>html`<${Tip} ...${p} metric=${metric}/>`;
  return html`<div class="view"><div class="stepbox"><${Step} n="1">Pick up to 4 cities to compare side-by-side. You have ${picks.length}.<//><div class="compare">${add}<button class="btn" onClick=${()=>setPins([])}>Unpin all</button></div>
    <div class="pins" style=${{'--n':picks.length}}>${picks.map((c,i)=>{const t=topOf(c,codes),o=standout(c,S.median);return html`<article class="pin" key=${c.id} style=${{'--c':HUES[i]}}><button class="clr" aria-label="Unpin ${c.name}" onClick=${()=>setPins(pins.filter(x=>x!==c.id))}><${Icon} n="x"/></button><button class="nmb" onClick=${()=>onOpen(c.id)}><i class="sw" style=${{background:HUES[i]}}/>${c.name}</button><span class="mute small">${c.country}, population ${short(c.population)}</span><p class="big">${show(val(c,codes,metric),metric)}</p><span class="mute small">${label}, ${metric==='rate'?'per 100k':'est. cases'}</span><span><${Air} v=${c.pm25}/></span>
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
    <section class="box"><header><div><h2>Trend</h2><p class="mute small">${trendLabel}, ${metric==='rate'?'per 100,000 residents':'estimated cases at today’s population'}. Earlier years are modeled back-casts${simOn&&year===NOW?'; the last point is your projection':''}.</p></div></header><${Keys} items=${keys}/>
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
function Timeline({year,setYear,playing,play}){
  return html`<div class="dock" role="group" aria-label="Timeline"><button class="icon play" id="time-play" aria-label=${playing?'Pause timeline':'Play timeline'} title=${playing?'Pause':'Play'} onClick=${play}><${Icon} n=${playing?'pause':'play'}/></button>
    <div class="when"><output class="yr num" for="year">${year}</output><small>${year<NOW?'Modeled':'Current'}</small></div>
    <span class="end num">${FIRST}</span><input type="range" id="year" aria-label="Year" min=${FIRST} max=${NOW} step="1" value=${year} style=${{'--p':(year-FIRST)/(NOW-FIRST)*100+'%'}} onInput=${e=>setYear(+e.target.value)} onChange=${()=>{}}/><span class="end num">${NOW}</span>
    ${year<NOW&&!playing&&html`<button class="icon now" aria-label="Back to ${NOW}" title="Back to ${NOW}" onClick=${()=>setYear(NOW)}><${Icon} n="reset"/></button>`}</div>`}

/* ---------- key insights: three answers before any chart ---------- */
function Insights({regions,inCat,codes,metric,year,regional,label}){
  const one=codes.length===1,total=r=>d3.sum(inCat,k=>r[k.id]),A=regions[0],Z=regions[regions.length-1];
  // growth since 2015: the yearly trends of each region, weighted by how many cases it has. A group of conditions shares one trend.
  const growth=useMemo(()=>inCat.map(k=>{let now=0,then=0;for(const c of solo(regional))for(const x of k.codes){const v=rate(c,x)*c.population;now+=v}for(const c of solo(regional))then+=past(c,k.codes,FIRST)*c.population;return {k,up:then?now/then-1:0}}).sort((a,b)=>b.up-a.up),[regional,inCat]);
  const air=useMemo(()=>{const lung=['J44.9','J45.909'],clean=regional.filter(c=>c.pm25<15),dirty=regional.filter(c=>c.pm25>35);return clean.length>=5&&dirty.length>=5?{clean:d3.mean(clean,c=>sum(c,lung)),dirty:d3.mean(dirty,c=>sum(c,lung)),n:clean.length,m:dirty.length}:null},[regional]);
  const top=growth[0],pc=x=>Math.round(Math.abs(x)*100),name=one?ICD.get(codes[0]).name:top?.k.name,more=air&&air.clean>=air.dirty,times=air&&Math.max(air.clean,air.dirty)/Math.min(air.clean,air.dirty);
  const card=(id,over,big,say)=>html`<div key=${id} id=${'insight-'+id}><p class="over">${over}</p><p class="find-big">${big}</p><p class="say">${say}</p></div>`;
  return html`<section class="insights" aria-label="Key insights at a glance"><h2>Key Insights at a Glance</h2>
    ${card('region',`Highest-burden region${year<NOW?`, ${year}`:''}`,A?A.name:'No data',!A?'Pick another filter.':metric==='rate'?html`${inWords(total(A),codes)}.${Z&&Z!==A?` That is ${total(A)/total(Z)>=2?`${(total(A)/total(Z)).toFixed(1).replace('.0','')} times the rate in`:`${pc(total(A)/total(Z)-1)}% more than in`} ${Z.name}, the lowest.`:''}`:html`About ${short(total(A))} estimated cases${Z&&Z!==A?`, against ${short(total(Z))} in ${Z.name}`:''}. Regions with more people have more cases.`)}
    ${card('growth',one||growth.length===1?`Change, ${FIRST} to ${NOW}`:`Fastest-growing, ${FIRST} to ${NOW}`,name||'No data',!top?'Pick another filter.':pc(top.up)===0?`About the same as in ${FIRST}.`:html`${top.up>0?'Up':'Down'} about ${pc(top.up)}% since ${FIRST} in the model.${growth.length>1?` ${growth[growth.length-1].up<0?`${growth[growth.length-1].k.name} went the other way, down ${pc(growth[growth.length-1].up)}%.`:''}`:''}`)}
    ${card('air','Clean air and polluted air',!air?'Not enough cities':`${times.toFixed(1)} times as many diagnoses in ${more?'clean-air':'polluted'} cities`,!air?'This choice has too few cities with clean air (PM2.5 under 15) or with polluted air (over 35) to compare.':more?html`Clean-air cities show about ${int(round2(air.clean))} asthma and COPD diagnoses per 100,000 residents; polluted cities about ${int(round2(air.dirty))}. <b>This does not make dirty air safe.</b> It harms lungs, but wealthier, cleaner cities diagnose far more people.`:html`Clean-air cities show about ${int(round2(air.clean))} asthma and COPD diagnoses per 100,000 residents; polluted cities about ${int(round2(air.dirty))}.`)}</section>`}

/* ---------- PM2.5 vs respiratory burden ---------- */
const LUNG={both:['COPD + Asthma',['J44.9','J45.909']],copd:['COPD',['J44.9']],asthma:['Asthma',['J45.909']]};
const pearson=p=>{const mx=d3.mean(p,d=>d.x),my=d3.mean(p,d=>d.y),a=d3.sum(p,d=>(d.x-mx)*(d.y-my)),b=Math.sqrt(d3.sum(p,d=>(d.x-mx)**2)*d3.sum(p,d=>(d.y-my)**2));return b?{r:a/b,m:a/d3.sum(p,d=>(d.x-mx)**2),my,mx}:null};
function AirScatter({list,year,onOpen}){
  const [kind,setKind]=useState('both'),[name,cs]=LUNG[kind];
  const {pts,fit,g}=useMemo(()=>{const pts=list.map(c=>({id:c.id,name:c.name,country:c.country,region:c.region,x:c.pm25,y:sum(c,cs),copd:rate(c,'J44.9'),asthma:rate(c,'J45.909')}));return {pts,fit:pts.length>=5?pearson(pts):null,g:REGIONS.map(r=>[r,pts.filter(d=>d.region===r)]).filter(x=>x[1].length)}},[list,kind]);
  const max=d3.max(pts,d=>d.x)||50,top=Math.max(20,Math.ceil(max/10)*10),lo=d3.min(pts,d=>d.x)||0;
  const how=fit&&(Math.abs(fit.r)<.1?'almost no':Math.abs(fit.r)<.3?'a weak':Math.abs(fit.r)<.6?'a moderate':'a strong')+(Math.abs(fit.r)<.1?' link':fit.r>0?' upward link':' downward link');
  const what=kind==='both'?'asthma and COPD':name==='Asthma'?'asthma':name,airLine=!fit||Math.abs(fit.r)<.1?`Dirtier air shows almost no link with ${what} rates here`:fit.r>0?`Cities with dirtier air tend to have higher ${what} rates`:`Cities with dirtier air show lower ${what} rates here${g.length>3?', most likely because richer, cleaner places diagnose more':''}`;
  return html`<section class="box wide" id="air-scatter"><header><div><p class="over">Air quality</p><h2>How Air Pollution (PM2.5) Connects to ${kind==='both'?'Asthma & COPD':name}</h2><p class="answer">${airLine}.</p><p class="mute small">Each point is a city. Further right means dirtier air; higher up means more people diagnosed${year<NOW?` in ${year}`:''}. The blue line shows the overall direction. Select a point to open that city.</p></div>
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
  const big=d3.greatest(tree.flatMap(c=>c.children),x=>x.size),caseLine=!big?'Where the cases come from':codes.length===1?`${big.name} affects about ${short(big.size)} people${ICD.get(codes[0]).yearly?' a year':''} in these cities`:`${big.name} alone makes up ${Math.round(big.size/all*100)}% of all estimated cases${codes.length<ICD.size?' shown':''}`;
  return html`<section class="box" id="chapters"><header><div><p class="over">Case numbers</p><h2>What Are People Living With Most?</h2><p class="answer">${caseLine}.</p><p class="mute small">The bigger the tile, the more cases across ${list.length===1?'this city':`these ${int(list.length)} cities`}. Select a tile to see that condition on its own.</p></div></header>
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
const DISC='For education only. These figures are modeled estimates, not official city statistics, and were not taken from the databases of the reference organizations. Do not use them for diagnosis, treatment, coding, billing or policy decisions. A person with two conditions is counted in both.';
const chapShort=s=>(s.match(/\(([^)]*)\)$/)||[,''])[1];
// "Modeled (ref. AHA / WHO)" and "Modeled (ref. CDC / IHME)" become one line
const srcOf=a=>{const refs=new Set(),rest=new Set();let sim=false;a.forEach(x=>{if(x.startsWith('What-if'))sim=true;const p=x.replace(/^What-if projection of: /,'').replace(/^Back-cast to \d+ from: /,'');const m=p.match(/^Modeled \(ref\. (.*)\)$/);m?m[1].split(' / ').forEach(o=>refs.add(o)):rest.add(p)});return [refs.size&&'Modeled estimates, with reference to '+[...refs].sort().join(', '),...rest,sim&&'Some rates are what-if projections'].filter(Boolean)};
function briefOf(c,data,simOn,year,url){
  const cat=CATS.map(k=>({name:k.name,rate:d3.sum(c.conditions.filter(x=>x.category===k.id),x=>x.rate_per_100k)})),tot=d3.sum(cat,k=>k.rate),o=standout(c,S.median);
  return {c,cat,tot,o,url,air:`${c.pm25.toFixed(1)} µg/m³ (${airOf(c.pm25)[1]})`,scen:[simOn?'What-if projection':data.kind,year<NOW?`Back-cast to ${year}`:''].filter(Boolean).join(', '),at:S.when(data.at),srcs:srcOf(c.conditions.map(x=>x.source))};
}
const Sheet=({b})=>html`<article class="sheet num"><header><div><h1>${b.c.name}</h1><p>${b.c.country}, ${b.c.region}</p></div><p class="r">City health brief<br/>${b.at}<br/>${b.scen}</p></header>
  <dl><div><dt>Population</dt><dd>${int(b.c.population)}</dd></div><div><dt>Diagnoses per 100,000</dt><dd>${int(b.tot)}</dd></div><div><dt>Estimated cases</dt><dd>${int(b.tot*b.c.population/1e5)}</dd></div><div><dt>Air quality, PM2.5</dt><dd>${b.air}</dd></div></dl>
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
  [['Population',int(b.c.population)],['Diagnoses per 100,000',int(b.tot)],['Estimated cases',int(b.tot*b.c.population/1e5)],['Air quality, PM2.5',b.air]].forEach(([k,v],i)=>{const x=L+i*130;T(k,x,{s:9,c:G});y+=16;T(v,x,{b:1,s:v.length>14?11:14});y-=16});y+=38;
  const t=b.c.conditions[0];para(`${t.condition_name} (${t.icd10_code}) has the highest rate here.${b.o?` Compared with the median city, ${b.o.x.condition_name} (${b.o.x.icd10_code}) stands out most, at ${S.times(b.o.k)} times the rate.`:''}`);
  head('Rate by category, per 100,000');const mx=d3.max(b.cat,k=>k.rate)||1;b.cat.forEach(k=>{T(k.name,L);d.setFillColor(230,233,240);d.rect(L+150,y-8,290,9,'F');d.setFillColor(62,84,130);d.rect(L+150,y-8,290*k.rate/mx,9,'F');T(int(k.rate),E,{a:'right',b:1});y+=16});
  head('ICD-10 breakdown');const row=(a,o)=>{T(a[0],L,o);T(a[1],L+58,o);T(a[2],L+300,o);T(a[3],L+440,{...o,a:'right'});T(a[4],E,{...o,a:'right'})};const hd=()=>{row(['Code','Condition','Chapter','Per 100,000','Est. cases'],{b:1,s:9,c:G});y+=5;d.setDrawColor(200,205,216);d.setLineWidth(.5);d.line(L,y,E,y);y+=12};hd();
  b.c.conditions.forEach(x=>{if(y>738){d.addPage();y=56;hd()}row([x.icd10_code,ICD.get(x.icd10_code).formal===x.condition_name?x.condition_name:`${x.condition_name} (${ICD.get(x.icd10_code).formal.replace(' (COPD)','')})`,chapShort(x.icd10_chapter),int(x.rate_per_100k),int(x.cases_total)],{s:9.5});y+=12.6});
  head('Sources and limits');para(b.srcs.join('; ')+'.',9,G);para('Reference organizations: '+(window.ORGS||[]).map(o=>o[0]).join('; ')+'.',9,G);para(DISC,9);if(y>752)need(14);d.setFont('helvetica','normal');d.setFontSize(9);d.setTextColor(30,70,160);d.textWithLink(cl('Open this city online: '+b.url),L,y,{url:b.url});y+=12;
  const n=d.getNumberOfPages();for(let i=1;i<=n;i++){d.setPage(i);y=772;T(`${b.c.name}, page ${i} of ${n}`,E,{a:'right',s:8,c:G})}
  return d.output('blob');
}
const textOf=b=>[`${b.c.name}, ${b.c.country}: city health brief`,`${b.at}, ${b.scen}`,`Population ${int(b.c.population)}. ${int(b.tot)} diagnoses per 100,000.`,'',...b.c.conditions.map(x=>`${x.icd10_code}\t${x.condition_name}\t${int(x.rate_per_100k)} per 100,000\t${int(x.cases_total)} cases`),'',b.srcs.join('; '),DISC,b.url].join('\n');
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
  const [r,setR]=useState(null),btn=useRef(),s=STEPS[step];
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
return {Insights,ToolTabs,Twins,srcOf,Slide,usePages,Pager,Timeline,AirScatter,store,LEVERS,ZERO,project,prevented,Simulator,Compare,Scatter,Chapters,Views,Brief,Tour,MAX};
};
