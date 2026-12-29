(()=>{
/* ---------- start-up checks ----------
   A library or data.js can fail to load (a blocker, a dropped connection, a bad edit). Say so in plain words instead of loading forever. */
const lost=['React','ReactDOM','htm','d3','makeFeatures','ICD_ROWS','COUNTRY_ROWS','CITY_ROWS','PROFILES','PROFILE_CODES'].filter(k=>!window[k]);
const sorry=()=>{const b=document.getElementById('boot')||document.getElementById('root');b.innerHTML='<p>Part of this page did not load. Check your connection, then try again.</p><button class="btn" type="button">Reload the page</button>';b.querySelector('button').onclick=()=>location.reload()};
if(lost.length){console.warn('Global City Health Monitor could not start. Missing: '+lost.join(', '));return sorry()}
const {ICD_ROWS,COUNTRY_ROWS,CITY_ROWS,PROFILES,PROFILE_CODES}=window; // needed
const TRENDS=window.TRENDS||{},COUNTRY_PM25=window.COUNTRY_PM25||{},REGION_PM25=window.REGION_PM25||{},ORGS=Array.isArray(window.ORGS)?window.ORGS:[],BASELINE_AT=window.BASELINE_AT||null,PLAIN_NAMES=window.PLAIN_NAMES||{}; // the page works without these
const GlobeGL=window.Globe; // the globe.gl library, kept before this file's own Globe component takes the name
const {useState,useEffect,useLayoutEffect,useMemo,useRef,useCallback}=React;
const html=htm.bind(React.createElement);
const R=new Proxy({},{get:(_,k)=>window.Recharts?.[k]}), still=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- categories, ICD-10 registry ---------- */
const CATS=[['Cardiovascular','#d1432f'],['Respiratory','#2f6fd0'],['Metabolic','#c08a10'],['Infectious','#0b8f78'],['Neurological/Mental Health','#8e55b5']].map(([id,color])=>({id,color,name:({Cardiovascular:'Heart & Circulation',Respiratory:'Lungs & Breathing',Metabolic:'Diabetes & Thyroid',Infectious:'Infections','Neurological/Mental Health':'Brain & Mental Health'})[id]})); // id is the medical name, name the everyday one
const CAT=Object.fromEntries(CATS.map(c=>[c.id,c])),CATI=Object.fromEntries(CATS.map((c,i)=>[c.id,i]));
// WHO ICD-10 chapters by first letter; D, H, U and others are resolved in chapterOf
const CHAPTERS=[['A00','B99','I','Certain infectious and parasitic diseases'],['C00','D48','II','Neoplasms'],['D50','D89','III','Diseases of the blood and blood-forming organs and certain disorders involving the immune mechanism'],['E00','E90','IV','Endocrine, nutritional and metabolic diseases'],['F00','F99','V','Mental and behavioural disorders'],['G00','G99','VI','Diseases of the nervous system'],['H00','H59','VII','Diseases of the eye and adnexa'],['H60','H95','VIII','Diseases of the ear and mastoid process'],['I00','I99','IX','Diseases of the circulatory system'],['J00','J99','X','Diseases of the respiratory system'],['K00','K93','XI','Diseases of the digestive system'],['L00','L99','XII','Diseases of the skin and subcutaneous tissue'],['M00','M99','XIII','Diseases of the musculoskeletal system and connective tissue'],['N00','N99','XIV','Diseases of the genitourinary system'],['O00','O99','XV','Pregnancy, childbirth and the puerperium'],['P00','P96','XVI','Certain conditions originating in the perinatal period'],['Q00','Q99','XVII','Congenital malformations, deformations and chromosomal abnormalities'],['R00','R99','XVIII','Symptoms, signs and abnormal clinical and laboratory findings, not elsewhere classified'],['S00','T98','XIX','Injury, poisoning and certain other consequences of external causes'],['V01','Y98','XX','External causes of morbidity and mortality'],['Z00','Z99','XXI','Factors influencing health status and contact with health services'],['U00','U99','XXII','Codes for special purposes']];
const chapterOf=code=>{const k=code.slice(0,3),c=CHAPTERS.find(c=>k>=c[0]&&k<=c[1]);return c?`Chapter ${c[2]}: ${c[3]} (${c[0]}–${c[1]})`:'Unclassified'};
const ICD=new Map(); // code -> meta
const addCode=(code,who,name,category,kind,ref,words='')=>ICD.set(code,{code,who,name:PLAIN_NAMES[code]||name,formal:name,category,yearly:kind==='y',ref,words,chapter:chapterOf(code)});
ICD_ROWS.split('\n').forEach(l=>addCode(...l.split('|')));

const REGIONS=['Africa','Asia','Europe','North America','South America','Oceania'];
const CENTER={All:[20,18],Africa:[18,4],Asia:[95,22],Europe:[14,50],'North America':[-95,35],'South America':[-62,-18],Oceania:[150,-30]};
const GRID='#e2e8f0',MUTE='#334155',NOW=2026,FIRST=2015,SITE='https://globalhealthmonitor.org';
const ICONS={
menu:'<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',locate:'<circle cx="12" cy="12" r="7"/><path d="M12 1.5V8"/><path d="M12 16v6.5"/><path d="M1.5 12H8"/><path d="M16 12h6.5"/>',left:'<path d="m15 18-6-6 6-6"/>',right:'<path d="m9 18 6-6-6-6"/>',
globe:'<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
chart:'<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
list:'<path d="M11 5h10"/><path d="M11 12h10"/><path d="M11 19h10"/><path d="M4 4h1v5"/><path d="M4 9h2"/><path d="M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02"/>',
download:'<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',search:'<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',minus:'<path d="M5 12h14"/>',
reset:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
play:'<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
pause:'<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
check:'<path d="M20 6 9 17l-5-5"/>',copy:'<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
pin:'<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
bookmark:'<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
printer:'<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
columns:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>',
sliders:'<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
thumb:'<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
moon:'<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
route:'<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
down:'<path d="m6 9 6 6 6-6"/>'}; // Lucide (ISC)
const Icon=({n})=>html`<svg class="i" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML=${{__html:ICONS[n]}}/>`;

/* ---------- charts arrive a little later ----------
   Recharts is not needed for the globe, so index.html loads it after the page. Until it is there, a chart's place says so. */
let chartState=window.Recharts?1:0;const chartWaiters=new Set(),chartsAre=n=>{if(chartState!==1){chartState=n;chartWaiters.forEach(f=>f(n))}};
{const s=document.getElementById('charts-js');if(!chartState){if(s){s.addEventListener('load',()=>chartsAre(window.Recharts?1:-1));s.addEventListener('error',()=>chartsAre(-1));if(window.Recharts)chartState=1}else chartState=-1}addEventListener('load',()=>{if(window.Recharts)chartsAre(1);else if(chartState===0)chartsAre(-1)})}
const withCharts=(C,high=220)=>props=>{const [ok,set]=useState(chartState);useEffect(()=>{set(chartState);chartWaiters.add(set);return()=>chartWaiters.delete(set)},[]);return ok===1?html`<${C} ...${props}/>`:html`<p class="mute small chartwait" style=${{minHeight:high}} role="status">${ok?'The charts could not load. Check your connection and reload the page.':'Loading the chart'}</p>`};

/* ---------- formatting ---------- */
const int=n=>n>0&&n<10?String(+n.toFixed(1)):Math.round(n).toLocaleString('en-US');
const short=n=>n>=1e9?(n/1e9).toFixed(2)+'B':n>=1e6?(n/1e6).toFixed(n>=1e8?0:1)+'M':n>=1e4?Math.round(n/1e3)+'K':int(n);
const tick=n=>d3.format('.3~s')(n).replace('k','K').replace('G','B');
const when=t=>t==null||isNaN(new Date(t))?'date not available':new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const signed=p=>p==null?'–':Math.abs(p)<.005?'0.00%':(p>0?'+':'−')+Math.abs(p).toFixed(2)+'%';
const times=k=>k>100?'more than 100':k>=10?String(Math.round(k)):k.toFixed(1);
const show=(v,m)=>m==='rate'?int(v):short(v);
const fold=s=>/^[\x20-\x7e]*$/.test(s=String(s))?s.toLowerCase().trim():s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’]/g,"'").replace(/ł/gi,"l").toLowerCase().trim();
const idOf=(a,b)=>fold(a)+'|'+fold(b);
const ISO=Object.fromEntries(COUNTRY_ROWS.split('\n').map(l=>l.split('|')).map(p=>[fold(p[0]),p[1]]));
const flag=c=>{const i=ISO[fold(c)];return i?String.fromCodePoint(...[...i].map(x=>127397+x.charCodeAt(0))):''};

/* ---------- city model ----------
   city = {id,name,country,region,lat,lng,population,conditions:[full ICD-10 records],by:{code:record}} */
const rnd=r=>r<10?Math.round(r*10)/10:r<1000?Math.round(r):Math.round(r/10)*10;
const record=(code,rate,pop,chg,source)=>{const m=ICD.get(code);return {category:m.category,condition_name:m.name,icd10_code:code,icd10_chapter:m.chapter,cases_total:Math.round(rate*pop/1e5),rate_per_100k:rate,daily_change_pct:chg,source}};
// annual mean PM2.5 for a city without its own value: its country's typical urban level, else its region's
const pmOf=b=>COUNTRY_PM25[b.country]??REGION_PM25[b.region]??20;
// status against the WHO 2021 guideline (5) and its interim targets (15 and 35)
const AIR=[[5,'Good','a0','meets the WHO guideline of 5'],[15,'Moderate','a1','above the WHO guideline of 5'],[35,'Elevated','a2','at least 3 times the WHO guideline of 5'],[Infinity,'Unhealthy','a3','more than 7 times the WHO guideline of 5']];
const airOf=v=>AIR.find(a=>v<=a[0]);
/* 12,000 cities times 22 conditions is too much to keep as objects, so the rates of all cities stand in one long list of numbers per year,
   22 for each city, in the order of CODES.
   The full records, conditions and by, are worked out the first time a city is opened. */
const CODES=[...ICD.keys()],IX=Object.fromEntries(CODES.map((k,i)=>[k,i])),CODE_CAT=CODES.map(k=>CATI[ICD.get(k).category]),K=CODES.length;
class City{
  constructor(b,figures,i,pack,how={}){Object.assign(this,{i,id:b.id,name:b.name,country:b.country,region:b.region,lat:b.lat,lng:b.lng,population:b.population,pm25:b.pm25,part:b.part,up:b.up,m:figures,o:i*K,pack,how})} // m: the shared list of rates, from position o; how: {year, cuts} when it is not today's baseline
  get r(){return this.m.subarray(this.o,this.o+K)}
  get conditions(){const {year,cuts}=this.how,r=this.r,v=CODES.map((k,i)=>record(k,r[i],this.population,year?null:drift(k,this.region,this.lat),(cuts?.[k]?'What-if projection of: ':'')+(year?`Back-cast to ${year} from: `:'')+'Modeled (ref. '+ICD.get(k).ref+')')).sort((a,b)=>b.rate_per_100k-a.rate_per_100k);Object.defineProperty(this,'conditions',{value:v});return v}
  get by(){const v=Object.fromEntries(this.conditions.map(x=>[x.icd10_code,x]));Object.defineProperty(this,'by',{value:v});return v}}
const rate=(c,k)=>c.m[c.o+IX[k]]||0;
// a suburb that is also inside its big neighbor's metro population is left out of totals when both are in the list, so nobody is counted twice
const solo=list=>{const here=new Uint8Array(BASE.length);for(const c of list)here[c.i]=1;return list.filter(c=>c.up==null||!here[c.up])};
/* sum(city, codes) is the rate of one condition. For several, it is the residents who have at least one of them, with the overlap between
   conditions taken out (window.HEALTH_MODEL in features.js), so nobody is counted twice. Each city remembers its last answer. */
const MODEL=window.HEALTH_MODEL,solve=MODEL.solver(CODES),MASKS=new WeakMap(),NAMES=new WeakMap();
const maskOf=codes=>{let m=MASKS.get(codes);if(!m){MASKS.set(codes,m=new Uint8Array(K));for(const k of codes)m[IX[k]]=1}return m};
const nameOf=codes=>{let n=NAMES.get(codes);if(!n)NAMES.set(codes,n=codes.join());return n};
const residentsOf=(r,codes)=>codes.length===1?r[IX[codes[0]]]||0:solve(r,0,maskOf(codes));
// a small memory: the entries that were used last stay
const memory=max=>{const m=new Map();return {get(k){const v=m.get(k);if(v!==undefined){m.delete(k);m.set(k,v)}return v},has:k=>m.has(k),set(k,v){m.set(k,v);if(m.size>max)m.delete(m.keys().next().value);return v}}};
/* ----- every figure is worked out once -----
   tableOf(year)                    the rates of all cities and conditions in a year, one list of numbers
   figures(codes,metric,year,sim)   one number per city for what is on screen, kept under figKey(...)
   packOf(year,sim)                 the city list for a year or a projection; its cities share the lists above */
const TABLES={},FIGURES=memory(140),PACKS=memory(6),one=x=>Math.round(x*10)/10;
function tableOf(year){
  if(year>=NOW)year=NOW;if(TABLES[year])return TABLES[year];
  const from=TABLES[NOW],t=new Float64Array(from.length),G=Object.fromEntries(REGIONS.map(g=>[g,Float64Array.from(CODES,(_,i)=>levelOf(g,i,year))]));
  for(const c of BASE){const g=G[c.region]||G.Asia;for(let i=0,o=c.o;i<K;i++,o++)t[o]=rnd(from[o]*g[i])}
  return TABLES[year]=t}
const simKey=sim=>sim?F.LEVERS.map(l=>sim[l.id]||0).join():'',cutsOf=sim=>{const f=sim?F.factors(sim):{};return Object.keys(f).length?f:null};
const figKey=(codes,metric,year,sim)=>nameOf(codes)+'|'+metric+'|'+Math.min(NOW,year)+'|'+(cutsOf(sim)?simKey(sim):'');
function figures(codes,metric,year,sim){
  const key=figKey(codes,metric,year,sim),had=FIGURES.get(key);if(had)return had;
  const n=BASE.length,out=new Float64Array(n);
  if(metric!=='rate'){const v=figures(codes,'rate',year,sim);for(let i=0;i<n;i++)out[i]=v[i]*BASE[i].population/1e5;return FIGURES.set(key,out)}
  const t=tableOf(year),cuts=cutsOf(sim),on=maskOf(codes);
  if(codes.length===1){const j=IX[codes[0]],f=cuts?.[codes[0]];for(let i=0;i<n;i++)out[i]=f?one(t[i*K+j]*f):t[i*K+j]}
  else if(!cuts||!codes.some(k=>cuts[k]))for(let i=0;i<n;i++)out[i]=solve(t,i*K,on);
  else{const f=CODES.map(k=>cuts[k]||0),row=new Float64Array(K);for(let i=0;i<n;i++){for(let j=0,o=i*K;j<K;j++,o++)row[j]=f[j]?one(t[o]*f[j]):t[o];out[i]=solve(row,0,on)}}
  return FIGURES.set(key,out)}
function packOf(year,sim){
  year=Math.min(NOW,year);const cuts=cutsOf(sim);if(year===NOW&&!cuts)return BASE;
  const key=year+'|'+(cuts?simKey(sim):''),had=(cuts?PACKS.get(key):PACKS[year]);if(had)return had;
  const pack={year,sim:cuts?sim:null},how={...(year<NOW?{year}:{}),...(cuts?{cuts}:{})},was=cuts&&packOf(year,null);let t=tableOf(year);
  if(cuts){t=t.slice();const f=CODES.map(k=>cuts[k]||0);for(let o=0;o<t.length;o+=K)for(let j=0;j<K;j++)if(f[j])t[o+j]=one(t[o+j]*f[j])}
  const list=BASE.map((b,i)=>{const c=new City(b,t,i,pack,how);if(cuts){c.orig=was[i];if(sim.air>0)c.pm25=+(b.pm25*(1-sim.air/100)).toFixed(1)}return c});
  return cuts?PACKS.set(key,list):PACKS[year]=list}
const sum=(c,codes)=>{if(codes.length===1)return c.m[c.o+IX[codes[0]]]||0;const p=c.pack;if(p.codes!==codes){p.list=figures(codes,'rate',p.year,p.sim);p.codes=codes}return p.list[c.i]};
// the middle value of each condition over all cities, worked out when it is first read
const middle=v=>{v=Float64Array.from(v).sort();const n=v.length;return n?(v[(n-1)>>1]+v[n>>1])/2:undefined},MEDIANS=new WeakMap();
const mediansOf=all=>{let m=MEDIANS.get(all);if(!m){m={};CODES.forEach((k,i)=>{let v;Object.defineProperty(m,k,{enumerable:true,get:()=>v??=middle(all.map(c=>c.m[c.o+i]))})});MEDIANS.set(all,m)}return m};
// small jobs for moments when the browser has nothing else to do
const whenIdle=window.requestIdleCallback?f=>requestIdleCallback(f,{timeout:3000}):f=>setTimeout(f,60);
const overlapOf=c=>MODEL.overlap(k=>rate(c,k));
const val=(c,codes,metric)=>metric==='rate'?sum(c,codes):sum(c,codes)*c.population/1e5;
const DRIFT={},driftAt=(k,c)=>DRIFT[k+c.region+(c.lat>20?1:c.lat<-20?-1:0)]??=drift(k,c.region,c.lat);
const move=(c,codes)=>{if(c.how.year)return null;let a=0,b=0;for(const k of codes){const x=rate(c,k);a+=x*driftAt(k,c);b+=x}return b?a/b:null};
const headOf=(c,k)=>({icd10_code:k,condition_name:ICD.get(k).name,rate_per_100k:rate(c,k),source:'Modeled (ref. '+ICD.get(k).ref+')'}); // the few fields that lists and tooltips need
const topOf=(c,codes)=>{let b=null,m=0;for(const k of codes){const x=rate(c,k);if(x>m){m=x;b=k}}return b&&headOf(c,b)};
const levelOf=(region,i,year)=>MODEL.level(region,CATS[CODE_CAT[i]].id,CODES[i],year);
// modeled day-to-day drift: the change over the latest year spread over its days, plus flu season
const drift=(code,region,lat)=>{const m=ICD.get(code);return +((1/levelOf(region,IX[code],NOW-1)-1)*100/365+(code==='J11.1'?(lat>20?.6:lat<-20?-.4:.05):0)).toFixed(3)};

let BASE=null,INDEX=null; // all cities as they are today, and the place of each in the list
function baseCities(){
  if(BASE)return BASE;const LANDS={};
  COUNTRY_ROWS.split('\n').forEach(l=>{const [n,,region,pf,inf]=l.split('|');LANDS[n]={region,pf:PROFILES[pf],inf:inf.split(',').map(Number)}});
  const INF=['A15.0','B20','B18.1','B18.2','B50.9','A90'],order=CODES.map(k=>[PROFILE_CODES.indexOf(k),INF.indexOf(k)]),seen=new Set(),metros=[],added=[];
  BASE=CITY_ROWS.split('\n').flatMap(l=>{const i=l.indexOf(':'),country=l.slice(0,i),k=LANDS[country];if(!k?.pf)return []; // a damaged row is left out rather than stopping the page
    const first=!seen.has(country);seen.add(country);
    return l.slice(i+1).split(';').map(s=>{const [name,lat,lng,pop,...m]=s.split(',');
      const c={id:idOf(name,country),name,country,region:k.region,lat:+lat,lng:+lng,population:Math.round(pop*1e6),own:+m[4],rates:order.map(([p,n],i)=>rnd((p<0?k.inf[n]:k.pf[p])*(CODE_CAT[i]<4?+(m[CODE_CAT[i]]??1):1)))};c.pm25=Number.isFinite(c.own)?c.own:pmOf(c);
      (first?metros:added).push(c);return c}).filter(c=>Number.isFinite(c.lat+c.lng+c.population))});
  // a country's first line holds metro areas; the places inside them came later, from GeoNames
  const grid=new Map();for(const c of added){const g=Math.floor(c.lat);(grid.get(g)||grid.set(g,[]).get(g)).push(c)}
  for(const m of metros){const reach=Math.min(80,20+25*Math.sqrt(m.population/1e6));for(let y=Math.floor(m.lat)-1;y<=Math.floor(m.lat)+1;y++)for(const c of grid.get(y)||[])if(!c.part&&c.country===m.country&&Math.abs(c.lng-m.lng)<3&&c.population<m.population&&kmBetween(c,m)<reach)c.part=m.id}
  // from text to numbers, once: one long list of rates, and cities that point into it
  INDEX=new Map(BASE.map((c,i)=>[c.id,i]));const t=TABLES[NOW]=new Float64Array(BASE.length*K),pack={year:NOW,sim:null};
  BASE.forEach((c,i)=>{t.set(c.rates,i*K);if(c.part)c.up=INDEX.get(c.part)});BASE=BASE.map((c,i)=>new City(c,t,i,pack));
  // the other years are prepared in quiet moments, so the first pull on the timeline finds them ready
  const years=d3.range(FIRST,NOW),next=()=>{const y=years.pop();if(y){tableOf(y);whenIdle(next)}};setTimeout(()=>whenIdle(next),1500);
  return BASE}
// today's version of a city, whatever year or projection is on screen
const today=c=>BASE[c.i];
const dataset=()=>({cities:baseCities(),at:BASELINE_AT,kind:'Modeled baseline'});

/* ---------- codes, cities and files ---------- */
const cleanCode=v=>{let c=String(v).toUpperCase().replace(/^ICD-?10(-CM)?:?\s*/,'').replace(/\s/g,'');if(/^[A-Z]\d[0-9A-Z][0-9A-Z]+$/.test(c))c=c.slice(0,3)+'.'+c.slice(3);if(ICD.has(c))return c;for(const m of ICD.values())if(m.who===c)return m.code;return c};
const named=x=>({...x,condition_name:ICD.get(x.icd10_code).formal,common_name:ICD.get(x.icd10_code).name}); // files carry both names
const plain=c=>({city:c.name,country:c.country,region:c.region,lat:c.lat,lng:c.lng,population:c.population,pm25:c.pm25,conditions:c.conditions.map(named)});
const jsonOf=(cities,at)=>JSON.stringify({schema:'city-health-icd10/2',updatedAt:at||new Date().toISOString(),cities},null,2);
const plainCity=c=>({name:c.name,country:c.country,region:c.region,lat:c.lat,lng:c.lng,population:c.population,pm25:c.pm25});
const csvOf=cs=>d3.csvFormat(cs.flatMap(c=>c.conditions.map(x=>({city:c.name,country:c.country,region:c.region,lat:c.lat,lng:c.lng,population:c.population,pm25:c.pm25,...named(x)}))));

/* ---------- search ---------- */
// every name is folded once, as the word endings a search can start from: 'new york' and 'york'
const TAILS=new Map(),tails=x=>{let t=TAILS.get(x);if(!t){const a=fold(x).split(/[\s(/,]+/);TAILS.set(x,t=a.map((w,i)=>a.slice(i).join(' ')))}return t};
function search(q,cities){
  const s=fold(q),none={cities:[],codes:[]};if(s.length<2)return none;
  const metas=[...ICD.values()],asCode=s.replace(/^icd-?10:?\s*/,'');
  if(/^[a-z]\d/.test(asCode))return {isCode:true,cities:[],codes:metas.filter(m=>fold(m.code).startsWith(asCode)||fold(m.who).startsWith(asCode)||fold(m.code).replace('.','').startsWith(asCode)).map(m=>m.code)};
  const starts=x=>tails(x).some(t=>t.startsWith(s));
  return {codes:metas.filter(m=>starts(m.name)||starts(m.formal)||starts(m.category)||starts(m.words)).map(m=>m.code),cities:cities.filter(c=>starts(c.name)||starts(c.country)).map(c=>[starts(c.name)?tails(c.name)[0]===s?2:1:0,c]).sort((a,b)=>b[0]-a[0]||b[1].population-a[1].population).map(x=>x[1].id)};
}

/* ---------- small shared parts ---------- */
const HEAT=d3.scaleLinear([0,.33,.67,1],['#f4e7cb','#e5ae55','#cd6842','#98192f']).interpolate(d3.interpolateLab).clamp(true); // ivory, amber, terracotta, crimson: each step is equally darker than the last
const SCALES={};
function useScale(codes,metric){return SCALES[nameOf(codes)+metric]??=(()=>{const all=Float64Array.from(figures(codes,metric,NOW,null)).sort(),a=all[0]||0,b=all[all.length-1]??1,s=d3.scaleSqrt([a,b],[0,1]).clamp(true),t=v=>a===b?.5:s(v),lo=d3.quantileSorted(all,.05)||0,hi=d3.quantileSorted(all,.95)||1;return {a,b,lo,hi,mid:s.invert(.5),t,color:v=>HEAT(t(v)),tier:v=>t(v)<.34?'lo':t(v)<.67?'mid':'hi'}})()}
const TIER={lo:'Lower',mid:'Moderate',hi:'Higher'};
// plain-English help for the technical words
const HELP={
  rate:['Estimated people affected out of every 100,000 residents.','rate'],
  rates:['Residents with at least one of these conditions, out of every 100,000. Nobody is counted twice.','rate'],
  overlap:['Many people have more than one condition, so rates cannot simply be added up.','comorbidity'],
  total:['Estimated people affected in the whole city. Bigger cities usually have more.','rate'],
  burden:['The share of residents with at least one of the conditions shown.','burden'],
  air:['PM2.5 is fine dust in the air. WHO advises a yearly average of 5 µg/m³ or less.','pm25'],
  icd:['ICD-10 is the international list of codes for diseases. I10, for example, is high blood pressure.','icd-10'],
  change:['The modeled day-to-day drift in the rate. It is not a count of new cases.','baseline'],
  median:['The middle city: half of all cities are higher and half are lower.','rate'],
  people:['Everyone living in the cities shown. Suburbs of a big city are counted once.','rate'],
  cases:['Estimated residents with at least one of these conditions. Nobody is counted twice.','comorbidity'],
  model:['An estimate made by a model, not a record of what was measured.','baseline']}; // one line each, and its place in glossary.html
// a word with a dotted line: point at it, tab to it or tap it to read what it means, with a link to the glossary
let hintId=0;
const helpFor=(metric,codes)=>metric==='total'?codes.length>1?'cases':'total':codes.length>1?'rates':'rate';
function Hint({k,children}){
  const [at,setAt]=useState(null),id=useMemo(()=>'hint-'+ ++hintId,[]),ref=useRef(),box=useRef(),timer=useRef(0),[text,place]=HELP[k];
  const open=()=>{clearTimeout(timer.current);const b=ref.current.getBoundingClientRect(),w=Math.min(264,innerWidth-24),up=b.top>innerHeight*.6;setAt({width:w,left:Math.max(12,Math.min(b.left,innerWidth-w-12)),...(up?{bottom:innerHeight-b.top+6}:{top:b.bottom+6})})},close=()=>{clearTimeout(timer.current);setAt(null)};
  const soon=()=>{clearTimeout(timer.current);timer.current=setTimeout(close,220)},stay=()=>clearTimeout(timer.current); // time to move the pointer onto the link
  useEffect(()=>{if(!at)return;const out=e=>{if(!ref.current?.contains(e.target)&&!box.current?.contains(e.target))close()};document.addEventListener('pointerdown',out,true);document.addEventListener('scroll',close,true);return()=>{clearTimeout(timer.current);document.removeEventListener('pointerdown',out,true);document.removeEventListener('scroll',close,true)}},[!at]);
  return html`<button type="button" class="hint" ref=${ref} aria-describedby=${at?id:undefined} onPointerEnter=${e=>e.pointerType!=='touch'&&open()} onPointerLeave=${e=>e.pointerType!=='touch'&&soon()} onFocus=${open} onBlur=${e=>{if(!box.current?.contains(e.relatedTarget))soon()}} onClick=${e=>{e.stopPropagation();open()}} onKeyDown=${e=>{if(e.key==='Escape'&&at){e.stopPropagation();close()}else if(e.key==='Tab'&&!e.shiftKey&&at&&box.current){e.preventDefault();box.current.querySelector('a').focus()}}}>${children}</button>${at&&ReactDOM.createPortal(html`<div class="hintbox" ref=${box} style=${at} onPointerEnter=${stay} onPointerLeave=${e=>e.pointerType!=='touch'&&soon()} onClick=${e=>e.stopPropagation()} onKeyDown=${e=>{if(e.key==='Escape'||e.key==='Tab'){e.stopPropagation();e.preventDefault();ref.current.focus();close()}}}><span id=${id} role="tooltip">${text}</span> <a href=${'/glossary.html#'+place} target="_blank" rel="noopener">Glossary</a></div>`,document.body)}`}
const Badge=({t,small})=>html`<span class="badge ${t}">${TIER[t]}${small?'':' burden'}</span>`;
const Code=({c,onPick,bare})=>{const m=ICD.get(c),txt=(bare?'':'ICD-10 ')+c;return onPick?html`<button class="icd" title="${m.formal}, ICD-10 code ${c}. ${m.chapter}. Select to show it on the map." onClick=${e=>{e.stopPropagation();onPick(c)}}>${txt}</button>`:html`<span class="icd" title="Medical reference code for ${m.formal}">${txt}</span>`};
const Air=({v,note})=>{const a=airOf(v);return html`<span class="air ${a[2]}" title="Average fine dust (PM2.5) in the air over a year, ${a[3]} µg/m³. Modeled estimate.">${note?'':'PM2.5 '}${+v.toFixed(1)} µg/m³ <b>${a[1]}</b></span>`};

/* ---------- shareable links ---------- */
const slugOf=t=>fold(t).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
// when cities share a name, the largest keeps the short link and the others add their country: london, london-canada
const slugsFor=cities=>{const top=new Map();for(const c of cities){const s=slugOf(c.name),t=top.get(s);if(!t||c.population>t.population)top.set(s,c)}return new Map(cities.map(c=>{const s=slugOf(c.name);return [c.id,top.get(s)===c?s:slugOf(c.name+' '+c.country)]}))};
const cityBySlug=(cities,slug)=>{const s=slugOf(slug||'');if(!s)return null;return cities.find(c=>slugOf(c.name+' '+c.country)===s)||cities.filter(c=>slugOf(c.name)===s).sort((a,b)=>b.population-a.population)[0]||null};
const linkOf=({city,icd,compare,year},hash='')=>{const q=[];if(city)q.push('city='+city);if(icd)q.push('icd='+encodeURIComponent(icd));if(compare?.length)q.push('compare='+compare.join(','));if(year&&year!==NOW)q.push('year='+year);return (q.length?'?'+q.join('&'):'')+hash};
function readLink(cities){
  const p=new URLSearchParams(location.search),o={};
  const c=cityBySlug(cities,p.get('city'));if(c)o.sel=c.id;
  if(p.get('icd')){const k=cleanCode(p.get('icd'));if(ICD.has(k))o.code=k}
  const m=(p.get('compare')||'').split(',').map(x=>cityBySlug(cities,x)?.id).filter(Boolean);if(m.length)o.pins=[...new Set(m)];
  const y=parseInt(p.get('year'),10);if(y>=FIRST&&y<=NOW)o.year=y;
  return o}
async function copyText(t){
  try{await navigator.clipboard.writeText(t);return true}catch{}
  try{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.append(a);a.select();const ok=document.execCommand('copy');a.remove();return ok}catch{return false}}
// nothing to show: say why, suggest something that works, and offer one way back
const NoMatch=({q,elsewhere,region,reset})=>html`<div class="none nomatch" role="status"><h3>${elsewhere?`“${q}” is outside ${region}`:q?`No cities match “${q}”`:'No cities match these filters'}</h3><p>${elsewhere?'The search found something, but the Region filter is hiding it.':'Check the spelling, or try a city like Tokyo, a condition like Asthma, or a code like I25.10.'}</p><button class="btn main" id="reset-all" onClick=${reset}>Reset All Filters</button></div>`;
const Empty=({title,children})=>html`<div class="none"><h3>${title}</h3><div>${children}</div></div>`;

/* ---------- dropdown menu ----------
   The system's own menus look different on every platform (white on Windows), so this one is drawn by the page.
   options: [{v, t, g}] = value, text, optional group heading. "find" adds a filter box for very long lists.
   Focus stays on the button, or in the filter box; aria-activedescendant tells screen readers which row is current. */
const MOST=80; // rows drawn at once in a list with a filter box
let closeOther=null; // only one list is open at a time
const GUARD=100; // ms after opening in which a list ignores taps outside it and movements of the page
function Pick({id,label,value,options,onChange,on,title,find}){
  const [open,setOpen]=useState(false),[at,setAt]=useState(0),[q,setQ]=useState(''),[box,setBox]=useState(null),btn=useRef(),pop=useRef(),list=useRef(),since=useRef(0),typed=useRef({s:'',t:0});
  const rows=useMemo(()=>{if(!find||!open)return options;const s=fold(q);if(!s)return options.slice(0,MOST);const first=o=>fold(o.t).startsWith(s)?0:1;return options.filter(o=>tails(o.t).some(t=>t.startsWith(s))).sort((a,b)=>first(a)-first(b)).slice(0,MOST)},[options,q,find,open]);
  const now=options.find(o=>o.v===value),shown=now?now.t:label;
  const show=i=>{const k=options.findIndex(o=>o.v===value);setQ('');setAt(i??Math.max(0,find?0:k));since.current=performance.now();closeOther?.();closeOther=()=>{setOpen(false);setBox(null)};setOpen(true)};
  const hide=back=>{closeOther=null;setOpen(false);setBox(null);if(back)btn.current?.focus({preventScroll:true})};
  const choose=o=>{hide(true);if(o&&o.v!==value)onChange(o.v)};
  // below the button, or above it when there is more room there; never past the edge of the screen
  const place=()=>{const b=btn.current?.getBoundingClientRect(),m=pop.current;if(!b||!m)return;const w=Math.min(innerWidth-16,Math.max(b.width,m.offsetWidth)),under=innerHeight-b.bottom-12,over=b.top-12,up=under<220&&over>under;
    setBox({left:Math.max(8,Math.min(b.left,innerWidth-w-8)),minWidth:b.width,maxHeight:Math.min(440,up?over:under),...(up?{bottom:innerHeight-b.top+4}:{top:b.bottom+4})})};
  useLayoutEffect(()=>{if(!open)return;place();
    // phones scroll and resize by themselves right after a tap (address bar, keyboard), so then the list follows its button instead of closing
    const fresh=()=>performance.now()-since.current<GUARD,from=btn.current.getBoundingClientRect(),out=e=>{if(!fresh()&&!pop.current?.contains(e.target)&&!btn.current?.contains(e.target))hide()};
    const move=e=>{if(pop.current?.contains(e.target))return;const b=btn.current?.getBoundingClientRect();if(!b)return;if(!fresh()&&!find&&Math.abs(b.top-from.top)+Math.abs(b.left-from.left)>48)hide();else place()};
    document.addEventListener('pointerdown',out,true);document.addEventListener('scroll',move,true);addEventListener('resize',place);
    return()=>{document.removeEventListener('pointerdown',out,true);document.removeEventListener('scroll',move,true);removeEventListener('resize',place)}},[open]);
  useEffect(()=>{if(open&&box)list.current?.querySelector('[data-at]')?.scrollIntoView({block:'nearest'})},[open,at,!box]);
  const step=n=>setAt(i=>Math.max(0,Math.min(rows.length-1,i+n)));
  const key=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key,letter=k.length===1&&k!==' ',mine=()=>{e.preventDefault();e.stopPropagation()}; // the page's own shortcuts must not fire from here
    if(!open){if(['ArrowDown','ArrowUp','Enter',' '].includes(k)){mine();show()}else if(k==='Home'){mine();show(0)}else if(k==='End'){mine();show(options.length-1)}else if(letter&&!find){mine();const i=seek(k,-1);if(i>=0)show(i)}else if(letter)e.stopPropagation();return}
    if(k==='Escape'){mine();hide(true)}else if(k==='Tab')hide();
    else if(k==='ArrowDown'){mine();step(1)}else if(k==='ArrowUp'){mine();step(-1)}else if(k==='PageDown'){mine();step(8)}else if(k==='PageUp'){mine();step(-8)}
    else if(k==='Enter'||k===' '&&!find){mine();choose(rows[at])}
    else if(!find&&k==='Home'){mine();setAt(0)}else if(!find&&k==='End'){mine();setAt(rows.length-1)}
    else if(letter){e.stopPropagation();if(!find){e.preventDefault();const i=seek(k,at);if(i>=0)setAt(i)}}};
  // typing a few letters jumps to the row that starts with them; one letter again and again steps through its matches
  const seek=(k,from)=>{const t=typed.current,n=Date.now();t.s=n-t.t>700?k:t.s+k;t.t=n;const s=fold(t.s),one=[...s].every(c=>c===s[0])?s[0]:s,start=one.length===1?from+1:Math.max(0,from),order=[...options.keys()].map(i=>(i+start)%options.length);return order.find(i=>tails(options[i].t).some(w=>w.startsWith(one))||options[i].c&&fold(options[i].c).startsWith(one))??-1};
  const groups=[];rows.forEach((o,i)=>{const g=groups[groups.length-1];g&&g.g===o.g?g.items.push([o,i]):groups.push({g:o.g,items:[[o,i]]})});
  const row=([o,i])=>html`<div key=${o.v} id=${`${id}-${i}`} class="opt" role="option" aria-selected=${o.v===value} data-at=${i===at?'':undefined} onPointerMove=${()=>i!==at&&setAt(i)} onClick=${()=>choose(o)}><svg viewBox="0 0 12 12" aria-hidden="true">${o.v===value&&html`<path d="M2 6.5l2.8 3L10 2.8"/>`}</svg><span>${o.t}</span>${o.c&&html`<small>${o.c}</small>`}</div>`;
  const aria={'aria-haspopup':'listbox','aria-expanded':open,'aria-controls':open?id+'-list':undefined,'aria-activedescendant':open&&rows[at]?`${id}-${at}`:undefined};
  return html`<button ref=${btn} type="button" id=${id} class=${'pick'+(on?' set':'')} role="combobox" aria-label="${label}: ${shown}" title=${title||label} data-value=${value} ...${find?{...aria,'aria-activedescendant':undefined}:aria} onClick=${e=>{e.stopPropagation();open?hide():show()}} onKeyDown=${key}><span>${shown}${now?.c&&now.badge&&html` <small>${now.c}</small>`}</span></button>
    ${open&&ReactDOM.createPortal(html`<div ref=${pop} class="picklist" style=${{...box,visibility:box?'visible':'hidden'}}>
      ${find&&html`<input class="in" type="text" autocomplete="off" spellcheck="false" placeholder=${find} aria-label=${find} role="combobox" aria-autocomplete="list" ...${aria} value=${q} ref=${el=>{if(el&&box&&!el.dataset.ready){el.dataset.ready=1;el.focus({preventScroll:true})}}} onChange=${e=>{setQ(e.target.value);setAt(0)}} onKeyDown=${key}/>`}
      <div ref=${list} class="opts" id=${id+'-list'} role="listbox" aria-label=${label}>${groups.map((g,i)=>g.g?.trim()?html`<div key=${g.g} role="group" aria-label=${g.g}><p aria-hidden="true">${g.g}</p>${g.items.map(row)}</div>`:html`<div key=${'x'+i} role="presentation">${g.items.map(row)}</div>`)}${!rows.length&&html`<p>No match</p>`}${find&&rows.length===MOST&&html`<p>Type to narrow the list</p>`}</div></div>`,document.body)}`;
}

// a few choices side by side in one box, like a toolbar
const Seg=({id,label,value,options,onChange})=>html`<div class="seg" id=${id} role="group" aria-label=${label} data-value=${value}>${options.map(([v,t])=>html`<button key=${v} type="button" data-v=${v} aria-pressed=${v===value} onClick=${()=>v!==value&&onChange(v)}>${t}</button>`)}</div>`;

/* ---------- globe ---------- */
let WORLD=null,worldTried=false;const worldReady=fetch('world.json').then(r=>r.json()).then(w=>{WORLD={land:topojson.feature(w,w.objects.land),countries:topojson.feature(w,w.objects.countries).features,borders:topojson.mesh(w,w.objects.countries,(a,b)=>a!==b)}}).catch(()=>{}).then(()=>{worldTried=true});
const asideW=w=>w>1100?300:0; // on the flat map a region is centered in what the story list and legend leave free
const BLEED=innerWidth<=820?88:184; // the canvas reaches half of this past the free area above and below, so the Earth runs behind the controls while its middle stays put
const baseOf=(w,h)=>Math.min(w*.94,(h-BLEED)*.97)/2;
const RAD=Math.PI/180;
/* ---------- flat map ----------
   Leaflet shows the satellite tiles and takes care of dragging and pinching. Two canvases lie on top and are redrawn in the same frame as
   every move, so nothing swims: one draws the heat with the graphics card, from the same field and in the same colors as the 3D globe; the
   other draws borders, markers and names. All of it repeats sideways without end. Positions are parts of the width of one world. */
const FLAT={most:11,city:5.3,edge:85.0511};
const mercY=lat=>-Math.asinh(Math.tan(Math.max(-FLAT.edge,Math.min(FLAT.edge,lat))*RAD))/(2*Math.PI),flatAt=c=>[c.lng/360,mercY(c.lat)];
// the camera height above the globe that shows the ground equally large, so both maps bring in cities and clear the color at the same point
const flatAlt=(z,h)=>156.543*.8/2**z*h/(2*6371*Math.tan(25*RAD));
let FLAT_LINES=null;const flatLines=()=>FLAT_LINES??=WORLD&&new Path2D(d3.geoPath(d3.geoMercator().scale(1000/(2*Math.PI)).translate([0,0]).precision(.1))(WORLD.borders)||'');
// Leaflet comes after the page, like the charts: 1 ready, 0 on its way, -1 not available
const leafletNow=()=>window.L?.map?1:0,leafletReady=new Promise(done=>{const s=document.getElementById('leaflet-js'),end=()=>done(leafletNow()||-1);if(leafletNow()||!s)return end();s.addEventListener('load',end);s.addEventListener('error',end);addEventListener('load',end)});
function makeFlat(el,night){
  const L=window.L,size=()=>Math.max(el.clientWidth,el.clientHeight,256),least=()=>Math.log2(size()/256)+.001; // one world always fills the frame, so there is no empty edge
  const map=L.map(el,{center:[24,11],zoom:least(),minZoom:least(),maxZoom:FLAT.most,zoomSnap:0,zoomControl:false,attributionControl:false,scrollWheelZoom:false,doubleClickZoom:false,boxZoom:false,keyboard:false,bounceAtZoomLimits:false,inertia:!still,inertiaDeceleration:2600,
    maxBounds:[[-FLAT.edge,-36e3],[FLAT.edge,36e3]],maxBoundsViscosity:1}); // north and south end at the edge of the map; sideways it goes on around the world
  // a flight may not rise above the smallest zoom or slip past the poles
  const move=L.Map.prototype._move;map._move=function(c,z,data,quiet){if(data?.flyTo){z=Math.max(this.getMinZoom(),z);c=this._limitCenter(L.latLng(c),z,this.options.maxBounds)}return move.call(this,c,z,data,quiet)};
  // a rough picture of the whole Earth lies under the tiles, so there is something to see at once, and offline
  const Under=L.GridLayer.extend({createTile(o){const t=document.createElement('canvas'),n=2**o.z,s=1024/n;t.width=t.height=256;const p=flatPicture();if(p)t.getContext('2d').drawImage(p,((o.x%n+n)%n)*s,o.y*s,s,s,0,0,256,256);return t}});
  // tiles overlap by a pixel, or hairlines would show between them at zooms in between
  const snug=l=>l.on('tileloadstart',({tile})=>{const n=l.getTileSize().x+1;tile.style.width=tile.style.height=n+'px'});
  const under=new Under({maxNativeZoom:2,maxZoom:7,zIndex:0,keepBuffer:1}),pic=window.earthPicture;snug(under);under.addTo(map);if(pic&&!pic.complete)pic.addEventListener('load',()=>under.redraw(),{once:true});
  const Tiles=L.TileLayer.extend({getTileUrl(o){return this.options.from(o.x,o.y,this._getZoomForUrl())}});let tiles=null;
  const skin=night=>{const look=night?NIGHT:DAY,old=tiles;el.classList.toggle('dim',look.look===1);if(old?.options.from===look.url)return;
    tiles=new Tiles('',{from:look.url,detectRetina:look.px===256,maxZoom:FLAT.most,maxNativeZoom:18,keepBuffer:2,updateWhenIdle:false,updateWhenZooming:false,zIndex:1});
    tiles.on('tileerror',({tile})=>{const n=tile.tries=(tile.tries||0)+1;if(n<5)setTimeout(()=>{if(!tile.isConnected)return;const u=other(tile.src);tile.src='';tile.src=u},n<2?200:900*n)}); // a tile that failed is asked for again, at the other address
    snug(tiles);tiles.addTo(map);if(old)old.remove()};skin(night);
  return {map,skin,least,fit(){map.invalidateSize({animate:false,pan:true});map.setMinZoom(least())},
    // where the middle of the world lies on the screen, to a fraction of a pixel, and how wide the world is
    view(){const z=map.getZoom(),S=256*2**z,o=map.getPixelOrigin(),q=map._getMapPanePos();return {z,S,ox:S/2-o.x+q.x,oy:S/2-o.y+q.y}}}}
// the Earth picture of the globe in the projection of web maps
let FLAT_PICTURE=null;function flatPicture(){const i=window.earthPicture;if(FLAT_PICTURE||!i?.complete||!i.naturalWidth)return FLAT_PICTURE;const c=document.createElement('canvas'),N=c.width=c.height=1024,g=c.getContext('2d'),H=i.naturalHeight,at=y=>(90-Math.atan(Math.sinh(Math.PI*(1-2*y/N)))/RAD)/180*H;for(let y=0;y<N;y++)g.drawImage(i,0,at(y),i.naturalWidth,Math.max(1,at(y+1)-at(y)),0,y,N,1);return FLAT_PICTURE=c}
// every size and color of pin is painted once and then stamped
const PINS=new Map(),PIN_PX=3,pinOf=(t,r)=>{const k=t*1000+r;let cv=PINS.get(k);if(!cv){cv=document.createElement('canvas');cv.width=cv.height=Math.ceil((2*r+6)*PIN_PX);const g=cv.getContext('2d'),m=cv.width/2/PIN_PX;g.scale(PIN_PX,PIN_PX);for(const [c,l] of [['rgba(4,6,10,.5)',r+2.2],['#fff',r+1.5],[HEAT(t/20),r]]){g.beginPath();g.arc(m,m,l,0,7);g.fillStyle=c;g.fill()}PINS.set(k,cv)}return cv};
/* the grid cell of a city in the heat field */
const cellOf=c=>Math.min(359,Math.floor((90-c.lat)/180*360))*720+Math.min(719,Math.floor((c.lng+180)/360*720));

/* ---------- 3D satellite Earth (globe.gl) ----------
   One WebGL globe is kept for the whole visit and moved in and out of the page, so changing views never leaks a context. */
const IMG='https://unpkg.com/three-globe@2.45.7/example/img/',NEAREST=104,FARTHEST=480,ALT_MAX=FARTHEST/100-1; // how close and how far the camera may go, from the middle of an Earth 100 wide
// day and night looks: ground picture, air colour and glow, and strength of the country shading
const SKINS={day:{img:IMG+'earth-blue-marble.jpg',air:'#5a9bff',glow:.15},night:{img:IMG+'earth-night.jpg',air:'#4a78c4',glow:.12}};

const tint=(c,a)=>{const x=d3.rgb(c);return `rgba(${Math.round(x.r)},${Math.round(x.g)},${Math.round(x.b)},${a})`};
// country names in world.json that differ from data.js
const ATLAS={'United States of America':'United States','Dem. Rep. Congo':'DR Congo','Congo':'Republic of the Congo','Dominican Rep.':'Dominican Republic','Central African Rep.':'Central African Republic','Eq. Guinea':'Equatorial Guinea','eSwatini':'Eswatini','Turkey':'Türkiye','Solomon Is.':'Solomon Islands','Bosnia and Herz.':'Bosnia and Herzegovina','Macedonia':'North Macedonia','S. Sudan':'South Sudan'};
// travel hubs and the example routes between them (pairs of positions in HUBS)
const HUBS=['New York','London','Tokyo','Dubai','Singapore','São Paulo','Johannesburg','Frankfurt','Sydney','Los Angeles'];
const ROUTES=[[0,1],[0,9],[0,5],[0,7],[1,3],[1,4],[1,6],[1,7],[2,9],[2,4],[2,8],[3,4],[3,6],[3,7],[4,8],[5,7],[5,6],[8,9]];
const spreads=codes=>codes.length>0&&codes.every(k=>k==='J11.1'||ICD.get(k)?.category==='Infectious');
// keep only the warm, bright pixels of the night picture: the city lights
const lightsOf=map=>{const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(map.image,0,0,2048,1024);const d=g.getImageData(0,0,2048,1024),x=d.data;
  for(let i=0;i<x.length;i+=4){const k=Math.max(0,Math.min(1,(x[i]-x[i+2]*.75+4)/26));x[i]=255*k;x[i+1]=205*k;x[i+2]=130*k}
  g.putImageData(d,0,0);const t=map.clone();t.source=new map.source.constructor(c);t.needsUpdate=true;return t};
/* ---------- satellite tiles ----------
   The globe streams map tiles at every height, sharper and sharper on the way down. One picture of the whole Earth stays just
   underneath, so there is never a black hole while tiles load, when a provider is down, or offline.
   The engine asks for every tile of every level that a zoom passes through, which can be thousands, and never asks twice for one that
   failed. So its wishes go into a queue here: tiles that the view needs now come first, a rough layer before the sharp one and the middle
   before the edges; the rest wait and cost nothing; a failed or stuck tile is tried again at the other address. */
const ESRI_KEY='';  // optional: ArcGIS Location Platform key, then the same imagery comes from Esri's signed-in service
const CARTO_KEY=''; // optional: free key from carto.com/basemaps/apikey, then night uses CARTO's Dark Matter map without labels
const esri=(x,y,l)=>ESRI_KEY?`https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/${l}/${y}/${x}?token=${ESRI_KEY}`:`https://${(x+y)%2?'server':'services'}.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${l}/${y}/${x}`; // two addresses of the same service, each with its own connections
const carto=(x,y,l)=>`https://${'abcd'[(x+y)%4]}.basemaps.cartocdn.com/rastertiles/dark_nolabels/${l}/${x}/${y}@2x.png?key=${CARTO_KEY}`;
const DAY={url:esri,px:256,look:0},NIGHT=CARTO_KEY?{url:carto,px:512,look:2}:{url:esri,px:256,look:1}; // without a CARTO key, night is the same sharp imagery, darkened: no labels either way
const MAX_LEVEL=10, // the finest level. 10 is what a sharp screen can show at the lowest height; 8 loads about 4 times fewer tiles there, but looks soft
  MAX_TILES=innerWidth<800?300:560;
const LOOK={uLook:{value:0},uNear:{value:0},uLights:{value:null},uGlow:{value:1}}; // shared by the picture and every tile
// by day the imagery keeps its natural colors, a touch darker from afar, and the pale sea of the tiles is brought back to deep blue; by night it is dark, with the city lights laid over it
const dress=(m,tile)=>{if(m.userData.dressed)return;m.userData.dressed=true;m.onBeforeCompile=s=>{Object.assign(s.uniforms,LOOK);
  s.vertexShader=(tile?'varying vec3 vAt;\n':'')+'varying vec3 vWorld;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWorld=(modelMatrix*vec4(position,1.)).xyz;'+(tile?'vAt=position;':''));
  s.fragmentShader=(tile?'varying vec3 vAt;\n':'')+'varying vec3 vWorld;uniform float uLook,uNear,uGlow;uniform sampler2D uLights;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  {float g=dot(diffuseColor.rgb,vec3(.3,.59,.11));vec3 day=mix(vec3(g),diffuseColor.rgb,1.08)*mix(1.3,1.08,uNear);
  ${tile?'vec3 dark=vec3(.62,.72,.92)*pow(g,1.2)*mix(.34,.3,uNear);float sea=smoothstep(.01,.07,diffuseColor.b-diffuseColor.r)*(1.-.45*uNear);day*=mix(vec3(1.),vec3(.5,.45,.72),sea);diffuseColor.rgb=uLook<.5?day:uLook<1.5?dark:diffuseColor.rgb;':'if(uLook<.5)diffuseColor.rgb=day;'}
  // the air: seen at a slant from space, the ground turns blue toward the rim
  float slant=1.-clamp(dot(normalize(vWorld),normalize(cameraPosition-vWorld)),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,uLook<.5?vec3(.3,.52,.95):vec3(.05,.1,.22),(.03+.85*pow(slant,3.))*(1.-uNear)*(uLook<.5?1.:.6));}`);
  if(tile)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  if(uLook>.5){vec3 n=normalize(vAt);vec2 at=vec2(fract(.75-atan(n.z,n.x)/6.2831853),asin(n.y)/3.14159265+.5);totalEmissiveRadiance+=textureLod(uLights,at,0.).rgb*mix(1.,min(1.,dot(diffuseColor.rgb,vec3(5.))),uNear)*uGlow;}`)};
  m.customProgramCacheKey=()=>'look'+(tile?1:0);m.needsUpdate=true};
// how many tile pixels the screen can show decides the tile level, so Retina screens get one level more
const sharpness=E=>{if(E.tiles)E.tiles.thresholds.forEach((_,i,a)=>{a[i]=.0158*(E.el.clientHeight||700)*Math.min(devicePixelRatio||1,1.5)*256/(E.night?NIGHT:DAY).px/2**i})};
const other=url=>url.includes('//services.arc')?url.replace('//services.arc','//server.arc'):url.replace('//server.arc','//services.arc');
const TILES=(()=>{
  const MOST=12,STUCK=7000,waiting=new Set(),busy=new Set();let view=null,last=null;
  // which tile an address belongs to is noted when the engine asks for it
  const note=(x,y,l,url)=>{last={x,y,l,url};return url};
  // how much a tile is wanted: less than 0 is not now
  const want=j=>{if(!view)return 0;const off=Math.acos(Math.max(-1,Math.min(1,j.u[0]*view.u[0]+j.u[1]*view.u[1]+j.u[2]*view.u[2])));if(off>view.wide+j.size)return -1;return j.l===view.l?100-off:j.l<view.l&&j.l>=view.l-3&&(view.l-j.l)%3===0?200-off:-1};
  const free=j=>{busy.delete(j);clearTimeout(j.timer);pump()};
  const start=j=>{waiting.delete(j);busy.add(j);j.tries++;const url=j.tries%2?j.url:other(j.url);j.timer=setTimeout(()=>again(j),STUCK);delete j.img.src;j.img.src=url};
  const again=j=>{busy.delete(j);clearTimeout(j.timer);if(j.tries<6){j.after=performance.now()+(j.tries<2?150:900*j.tries);waiting.add(j);setTimeout(pump,j.after-performance.now()+20)}pump()};
  function pump(){while(busy.size<MOST&&waiting.size){let best=null,most=-1;const now=performance.now();for(const j of waiting){if(j.after>now)continue;const w=want(j);if(w>=0&&w>most){most=w;best=j}}if(!best)return;start(best)}}
  // the engine makes an image element and sets its address; the address is held back until it is this tile's turn
  const hold=img=>{let j=null;img.addEventListener('error',e=>{if(!j||j.tries>=6)return j&&free(j);e.stopImmediatePropagation();again(j)});img.addEventListener('load',()=>j&&free(j));
    Object.defineProperty(img,'src',{configurable:true,get:()=>last?.url||'',set(url){delete img.src;if(!last||last.url!==url){img.src=url;return}
      const {x,y,l}=last,n=2**l,lat=y2=>Math.atan(Math.sinh(Math.PI*(1-2*y2/n)))/RAD;j={x,y,l,url,img,tries:0,after:0,u:polar(lat(y+.5),(x+.5)/n*360-180),size:Math.PI/n*1.45};LEVELS.set(img,l);waiting.add(j)}})};
  return {note,
    // runs the engine's own search for tiles, with new images held back
    watch(run){const make=document.createElementNS;document.createElementNS=function(ns,tag,...o){const el=make.call(document,ns,tag,...o);if(tag==='img')hold(el);return el};try{run()}finally{delete document.createElementNS}pump()},
    look(v){view=v;pump()},clear(){waiting.clear()},get left(){return busy.size}}})();
const LEVELS=new WeakMap(); // image -> level, so that a sharper tile is always drawn over a rougher one
function findTiles(E){
  let t=null,ball=null;E.g.scene().traverse(o=>{if(o.thresholds&&o.updatePov)t=o;if(o.isMesh&&o.parent?.__globeObjType==='globe'&&o.material===E.g.globeMaterial()&&!o.under)ball=o});
  if(!t||!ball?.geometry?.getAttribute?.('position'))return;E.tiles=t;sharpness(E);
  const under=new ball.constructor(ball.geometry,ball.material);under.under=true;under.rotation.copy(ball.rotation);under.scale.setScalar(.997);under.raycast=()=>{};ball.parent.add(under);
  const add=t.add,look=t.updatePov,most=E.g.renderer().capabilities.getMaxAnisotropy();let eye=null,last=0,later=0;
  t.add=o=>{if(o.material?.map){o.renderOrder=(LEVELS.get(o.material.map.image)||0)/100;dress(o.material,true);o.material.map.anisotropy=Math.min(8,most)}o.raycast=()=>{};return add.call(t,o)};
  // tiles are chosen from a camera that sees no farther than the horizon, so the far side of the Earth is never downloaded, and at most 8 times a second
  const now=cam=>{last=performance.now();eye??=cam.clone();eye.position.copy(cam.position);eye.quaternion.copy(cam.quaternion);eye.fov=cam.fov*1.15;eye.aspect=cam.aspect;eye.near=cam.near;const d=cam.position.length();eye.far=Math.sqrt(Math.max(1,d*d-1e4))*1.05;eye.updateProjectionMatrix();TILES.watch(()=>look.call(t,eye));
    // the part of the Earth in view: a circle around the middle, out to the corners of the screen or to the horizon
    const p=cam.position,s=Math.atan(Math.tan(cam.fov*RAD/2)*Math.hypot(1,cam.aspect)),q=d/100*Math.sin(s);TILES.look({u:[p.x/d,p.y/d,p.z/d],l:t.level,wide:q<1?Math.asin(q)-s:Math.acos(Math.min(1,100/d))})};
  const wipe=t.clearTiles;t.clearTiles=()=>{TILES.clear();wipe()};
  t.updatePov=cam=>{if(!cam?.isCamera)return;clearTimeout(later);const wait=(E.c.state===-1?125:250)-(performance.now()-last);wait<=0?now(cam):later=setTimeout(()=>now(cam),wait)};
  E.trim=()=>{if(t.children.length>MAX_TILES){E.g.globeTileEngineClearCache();now(E.g.camera())}}; // phones have little memory; what is in view comes straight back from the browser's cache
}
// called whenever the camera height or day and night change
function tile(E,alt){
  if(!E.tiles)findTiles(E);if(!E.tiles)return;
  const near=Math.max(0,Math.min(1,(1.2-alt)/1));LOOK.uNear.value=near;LOOK.uGlow.value=1.3-.75*near;
  const on=navigator.onLine!==false,want=on?(E.night?NIGHT:DAY):null,look=E.night?1:0;if(E.on===on&&E.look===look)return;
  if(E.look!==look)E.g.globeTileEngineClearCache();E.on=on;E.look=look;sharpness(E);
  E.g.globeTileEngineMaxLevel(MAX_LEVEL).globeTileEngineUrl(want?(x,y,l)=>TILES.note(x,y,l,want.url(x,y,l)):null);E.onTiles?.(on)}
function setSkin(E,night){
  if(E.night===night)return;E.night=night;clearInterval(E.wait);const s=SKINS[night?'night':'day'],m=E.g.globeMaterial();
  const glow=map=>{m.emissiveMap=map;m.emissive.set(map?'#ffffff':'#000000');m.emissiveIntensity=map?1.5:1;m.needsUpdate=true};
  dress(m,false);LOOK.uLook.value=(night?NIGHT:DAY).look;glow(null);E.g.globeImageUrl(s.img).atmosphereColor(s.air).atmosphereAltitude(s.glow);
  if(night)E.wait=setInterval(()=>{if(m.map?.image?.src?.endsWith('earth-night.jpg')){clearInterval(E.wait);try{glow(E.lights??=lightsOf(m.map));LOOK.uLights.value=E.lights}catch{}}},80); // only the lights glow, not the land
  tile(E,E.g.pointOfView().altitude);
}

/* ---------- 3D heatmap ----------
   Rates:  every place takes the average of the cities around it, nearer ones counting more, so a color always means a rate and reads against
           the legend. (Adding cities up, as globe.gl's own heatmap layer does, would only show where there are many cities.)
   Cases:  here nearby cities do add up, because a total is what is asked for.
   The field is a small map of the world, worked out in a few milliseconds and handed to the graphics card, which draws the color, the relief,
   the contour lines and the 400 ms blend from one field to the next. */
const FIELD={w:720,h:360,far:3.4,base:.0012,top:.018,low:.002,blend:still?1:180};
// smoothing in degrees: broad from space, tighter closer in, in four steps so that a zoom works out at most three new fields
const bandAt=alt=>alt>1.5?FIELD.far:alt>.95?2.4:alt>.5?2:1.6;
// the relief is kept low on purpose: a tall surface slides away from the coastlines beneath it when seen at a slant. Full from space, almost flat from .6 down
const topAt=alt=>FIELD.low+(FIELD.top-FIELD.low)*Math.max(0,Math.min(1,(alt-.6)/.9));
// the color clears like haze on the way down to a city: all of it above .45, two thirds at .25, none at .1, where the bare satellite picture shows
const hazeAt=alt=>{const x=Math.max(0,Math.min(1,(alt-.1)/.35));return x*(2-x)};
/* The arithmetic of the field. It runs in a worker, away from the page, so a slider or a spinning globe never waits for it. The text of
   this function is sent there, so it may only use what it is given.
   job: {cells: grid cell of each city, weights, band, rateMode, lo, hi, set: name of the city list}
   answer: strength and opacity as 16-bit numbers, for the globe and the flat map alike */
function heatWork({w,h,far}){
  const N=w*h,D=Math.PI/180,f1=new Float32Array(1),u1=new Uint32Array(f1.buffer),half=v=>{f1[0]=v;const x=u1[0],e=(x>>>23&255)-112;return e<=0?0:e<<10|x>>>13&1023}; // values from 0 to 1 as 16-bit numbers
  let crowds={};
  function spread(cells,weights,band){
    // each city spreads along its own row, wider toward the poles where the columns stand closer together; then the rows spread up and down
    const at=new Float32Array(N),s=new Float32Array(N),out=new Float32Array(N),used=new Uint8Array(h);for(let i=0;i<cells.length;i++)at[cells[i]]+=weights?weights[i]:1;
    for(let y=0;y<h;y++){const step=.5*Math.max(.08,Math.cos((90-(y+.5)/2)*D))/band,R=Math.min(w/2-1,Math.ceil(3/step));let g=null;
      for(let x=0;x<w;x++){const v=at[y*w+x];if(!v)continue;if(!g){g=new Float32Array(2*R+1);for(let i=-R;i<=R;i++)g[i+R]=Math.exp(-((i*step)**2)/2);used[y]=1}for(let i=-R;i<=R;i++){let c=x+i;if(c<0)c+=w;else if(c>=w)c-=w;s[y*w+c]+=g[i+R]*v}}}
    const R=Math.ceil(3*band/.5);for(let j=-R;j<=R;j++){const g=Math.exp(-((j*.5/band)**2)/2);for(let y=Math.max(0,-j);y<Math.min(h,h-j);y++){if(!used[y+j])continue;const from=(y+j)*w,to=y*w;for(let x=0;x<w;x++)out[to+x]+=g*s[from+x]}}
    return out}
  return job=>{
    const {cells,weights,band,rateMode,lo,hi}=job,key=job.set+'|'+band,n=crowds[key]||(Object.keys(crowds).length>7&&(crowds={}),crowds[key]=spread(cells,null,band)),s=spread(cells,weights,band); // where cities stand does not change with the year
    let max=0;if(!rateMode)for(let i=0;i<N;i++)if(s[i]>max)max=s[i];const span=hi-lo||1,T=new Float32Array(N),A=new Float32Array(N);
    for(let i=0;i<N;i++){if(n[i]<.004)continue;const near=1-Math.exp(-Math.max(0,n[i]-.12)*1.5);T[i]=rateMode?Math.max(0,Math.min(1,(s[i]/n[i]-lo)/span)):Math.sqrt(s[i]/max);A[i]=rateMode?near:near*Math.min(1,T[i]*2.5)}
    const d=new Uint16Array(N*2);for(let i=0;i<N;i++){d[i*2]=half(T[i]);if(A[i])d[i*2+1]=half(A[i])}return d}}
/* The queue in front of it. Finished fields are kept, so scrubbing back over a year costs nothing. One job runs at a time: what is on
   screen goes first, and a newer wish replaces an older one that has not started. Neighboring years are prepared when nothing is asked. */
const HEATER=(()=>{
  const kept=memory(30),setup={w:FIELD.w,h:FIELD.h,far:FIELD.far};
  let worker=null,here=null,busy=null,wish=null,later=[],timer=0;
  const done=data=>{const j=busy;busy=null;if(!j)return;kept.set(j.key,data);j.then?.(data);pump()};
  const local=()=>{here??=heatWork(setup);setTimeout(()=>{if(busy)done(here(busy.job))})};
  try{const url=URL.createObjectURL(new Blob([`const run=(${heatWork})(${JSON.stringify(setup)});onmessage=e=>{const d=run(e.data);postMessage(d,[d.buffer])}`],{type:'text/javascript'}));
    worker=new Worker(url);worker.onmessage=e=>done(e.data);worker.onerror=e=>{e.preventDefault?.();worker=null;if(busy)local()}}catch{worker=null} // without a worker the same work is done here
  const run=x=>{busy=x;x.job??=x.make();worker?worker.postMessage(x.job):local()};
  const pump=()=>{if(busy)return;if(wish){const x=wish;wish=null;return run(x)}clearTimeout(timer);if(later.length)timer=setTimeout(()=>whenIdle(()=>{if(busy||wish)return pump();const x=later.shift();if(x)kept.has(x.key)?pump():run(x)}),worker?20:200)};
  return {ask(x){const v=kept.get(x.key);if(v){wish=null;x.then(v);return true}if(busy?.key===x.key){busy.then=x.then;wish=null}else wish=x;pump();return false},prepare(list){later=list;pump()},drop(){later=[]}}})();
const HEAT_GLSL=`uniform sampler2D uField,uPast;uniform float uMix,uTop,uHeat;
  vec2 placeOf(vec3 n){return vec2(fract(.75-atan(n.z,n.x)/6.2831853),.5-asin(clamp(n.y,-1.,1.))/3.14159265);}
  vec2 heatOf(vec2 p){return mix(textureLod(uPast,p,0.).rg,textureLod(uField,p,0.).rg,uMix);}
  float liftOf(vec3 n){vec2 h=heatOf(placeOf(n));return uHeat*(${FIELD.base}+uTop*h.r*h.g);}`;
// the land, so that color stays off the open sea and coastlines remain sharp
function landMask(){const cv=document.createElement('canvas');cv.width=2048;cv.height=1024;const g=cv.getContext('2d');g.fillStyle=WORLD?'#000':'#fff';g.fillRect(0,0,2048,1024);if(WORLD){g.fillStyle='#fff';g.beginPath();d3.geoPath(d3.geoEquirectangular().translate([1024,512]).scale(2048/(2*Math.PI)).precision(.2),g)(WORLD.land);g.fill()}return cv}
const RAMP_GL=[0,.33,.67,1].map(t=>{const o=d3.rgb(HEAT(t));return `vec3(${[o.r,o.g,o.b].map(v=>(v/255).toFixed(4)).join()})`});
// how strength t and opacity h.g become a color c and an opacity a: the same words for both maps
const HEAT_LOOK=(tex,edge)=>`vec3 c=t<.33?mix(${RAMP_GL[0]},${RAMP_GL[1]},t/.33):t<.67?mix(${RAMP_GL[1]},${RAMP_GL[2]},(t-.33)/.34):mix(${RAMP_GL[2]},${RAMP_GL[3]},(t-.67)/.33);
        // contours: a fine light line at every tenth of the scale, fading out where the field is flat
        float x=t*10.,w=max(fwidth(x),1e-4),line=(1.-smoothstep(.55,1.45,abs(fract(x-.5)-.5)/w))*smoothstep(.004,.02,w)*smoothstep(.35,.7,h.g);c=mix(c,vec3(1.,.97,.9),line*.3);
        float land=smoothstep(.3,.7,${tex}(uLand,at).r),sea=mix(.1,.3,uClose);
        float a=h.g*mix(.46,.76,t)*mix(sea,1.,land)*mix(1.,.72,uClose)*${edge}*uHaze;c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.55+.45*uHaze); // paler as well as clearer`;
/* the heat of the flat map: every pixel of its canvas looks up its own place on Earth in the field. One canvas for the whole visit. */
let FLAT_HEAT;const flatHeat=()=>{if(FLAT_HEAT!==undefined)return FLAT_HEAT;
  const el=document.createElement('canvas'),gl=el.getContext('webgl2',{alpha:true,antialias:false,depth:false,powerPreference:'high-performance'});if(!gl)return FLAT_HEAT=null; // then the colored markers show from the start
  const VS='#version 300 es\nvoid main(){vec2 p=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*4.-1.;gl_Position=vec4(p,0.,1.);}',
    FS=`#version 300 es
      precision highp float;uniform sampler2D uField,uPast,uLand;uniform vec4 uView;uniform float uMix,uClose,uHaze,uDpr;out vec4 color;
      void main(){vec2 p=gl_FragCoord.xy/uDpr;float y=(uView.y-(uView.w-p.y))/uView.z;if(abs(y)>.5)discard;
        vec2 at=vec2(fract((p.x-uView.x)/uView.z+.5),.5-atan(sinh(6.2831853*y))/3.14159265),h=mix(textureLod(uPast,at,0.).rg,textureLod(uField,at,0.).rg,uMix);float t=h.r;
        ${HEAT_LOOK('texture','1.')}
        if(h.g<.01)a=0.;color=vec4(c*a,a);}`;
  let U=null,T=null,data=null,masked=false,lost=false;const H={el,at:0,on:false};
  const build=()=>{const s=(k,t)=>{const o=gl.createShader(k);gl.shaderSource(o,t);gl.compileShader(o);return o},P=gl.createProgram();gl.attachShader(P,s(gl.VERTEX_SHADER,VS));gl.attachShader(P,s(gl.FRAGMENT_SHADER,FS));gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS)){if(!gl.isContextLost())console.info('Flat heat:',gl.getProgramInfoLog(P));return false}
    gl.useProgram(P);U=n=>gl.getUniformLocation(P,n);U=Object.fromEntries(['uField','uPast','uLand','uView','uMix','uClose','uHaze','uDpr'].map(n=>[n,U(n)]));
    T=[0,1,2].map(i=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t});masked=false;return true};
  if(!build())return FLAT_HEAT=null;let now=0; // which of the two fields is the current one
  const load=(i,d)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,T[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RG16F,FIELD.w,FIELD.h,0,gl.RG,gl.HALF_FLOAT,d)};
  el.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});el.addEventListener('webglcontextrestored',()=>{lost=false;if(build()&&data){load(0,data);load(1,data)}});
  H.put=(d,quick)=>{const first=!data;data=d;if(lost)return;now=1-now;load(now,d);if(first)load(1-now,d);H.at=quick||first?-1e6:performance.now();H.on=true};
  // answers whether a blend is still under way
  H.draw=(v,w,h,dpr,haze,close)=>{const W=Math.round(w*dpr),K=Math.round(h*dpr);if(el.width!==W||el.height!==K){el.width=W;el.height=K}if(lost)return false;gl.viewport(0,0,W,K);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);if(!H.on||haze<.004)return false;
    if(!masked&&worldTried){masked=true;gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,T[2]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,landMask())}if(!masked)return true;
    const e=Math.min(1,(performance.now()-H.at)/FIELD.blend);gl.uniform1i(U.uField,now);gl.uniform1i(U.uPast,1-now);gl.uniform1i(U.uLand,2);gl.uniform4f(U.uView,v.ox,v.oy,v.S,h);gl.uniform1f(U.uMix,e*e*(3-2*e));gl.uniform1f(U.uClose,close);gl.uniform1f(U.uHaze,haze);gl.uniform1f(U.uDpr,dpr);gl.drawArrays(gl.TRIANGLES,0,3);return e<1};
  return FLAT_HEAT=H};
function makeHeat(E){
  const k=kitOf(E),map=E.g.globeMaterial().map;if(!k||!map)return null;
  const tex=(image,opt)=>{const t=new map.constructor(image);Object.assign(t,{magFilter:1006,minFilter:1006,wrapS:1000,wrapT:1001,generateMipmaps:false,flipY:false,...opt,needsUpdate:true});return t};
  const grid=()=>tex({data:new Uint16Array(FIELD.w*FIELD.h*2),width:FIELD.w,height:FIELD.h},{isDataTexture:true,format:1030,type:1016});
  const u=E.field;u.uField.value=grid();u.uPast.value=grid();
  const cv=landMask();
  const G=new k.Geometry(),W=288,H=144,P=new Float32Array((W+1)*(H+1)*3),I=new Uint32Array(W*H*6);let q=0;
  for(let y=0;y<=H;y++)for(let x=0;x<=W;x++)P.set(polar(90-y/H*180,x/W*360-180),(y*(W+1)+x)*3);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=y*(W+1)+x,b=a+W+1;I.set([a,b,a+1,b,b+1,a+1],q);q+=6}
  G.setAttribute('position',new k.Attr(P,3));G.setIndex(new k.Attr(I,1));
  const m=new k.Shader({transparent:true,depthTest:false,depthWrite:false,side:0,uniforms:{...u,uLand:{value:tex(cv,{})},uClose:LOOK.uNear,uDark:LOOK.uLook},
    vertexShader:HEAT_GLSL+`varying vec3 vN;varying float vFace;void main(){vN=position;vec3 p=position*100.*(1.+liftOf(position));vFace=dot(position,normalize(cameraPosition-p));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:HEAT_GLSL+`uniform sampler2D uLand;uniform float uClose,uDark,uHaze;varying vec3 vN;varying float vFace;
      void main(){vec2 at=placeOf(normalize(vN)),h=heatOf(at);if(h.g<.01||vFace<0.)discard;float t=h.r;
        ${HEAT_LOOK('texture2D','smoothstep(.02,.3,vFace)')}
        gl_FragColor=vec4(pow(c,vec3(2.2)),a);
        #include <colorspace_fragment>
      }`});
  const mesh=new k.Mesh(G,m);mesh.frustumCulled=false;mesh.renderOrder=1;mesh.raycast=()=>{};E.g.scene().add(mesh);return mesh}
// puts a finished field on the globe: at once while a slider moves, else with a short blend
function applyHeat(E,data,now){
  const u=E.field,first=!E.heatNow,old=u.uPast.value;
  // what is on screen now becomes the past: if a blend is still running, it is finished first
  u.uPast.value=u.uField.value;u.uField.value=old;old.image.data.set(data);old.needsUpdate=true;E.heatNow=data;
  if(now){u.uMix.value=1;E.blend=0}else{u.uMix.value=0;E.blend=performance.now()-(first?FIELD.blend*.4:0)}E.heat.visible=true}

/* ---------- city markers in 3D ----------
   Dots:    all 12,000 cities are four corners each in one mesh and one draw call, always the same few pixels wide, like the place marks
            of a map. The graphics card decides which of them show: it compares each city's population with one number, uFloor, and its
            place with the middle of the view. Zooming in lowers that number, so smaller towns fade in and nothing is ever rebuilt.
   Beacons: the hovered, selected and pinned cities are SVG, placed by htmlElementsData. */
/* Everything that marks a place lies on the ground itself. Height would make it slide away from its place toward the edge of the screen:
   by height divided by camera height, so from the lowest camera (.04) even .001 is 10 pixels off and puts a harbor town in the sea.
   Nothing can cover the markers, because they are drawn last and not tested for depth, so they need no height to be seen. */
const GROUND=.0001;
// the smallest city shown at each camera height: space, continent, country, metro area
const TIERS=[[1.8,1.5e6],[1,4e5],[.45,1.2e5],[0,0]],floorOf=alt=>TIERS.find(t=>alt>t[0])?.[1]??0,ALWAYS=99;
// closer than a continent, only cities around the middle of the view are drawn: 1.35 times as far as the corners of the screen can see
const reachOf=(alt,aspect)=>{if(alt>1)return -1;const half=Math.atan(Math.tan(25*Math.PI/180)*Math.hypot(1,aspect)),s=(1+alt)*Math.sin(half),edge=Math.acos(1/(1+alt));return Math.cos(Math.min(1.5,1.35*(s>=1?edge:Math.min(edge,Math.asin(s)-half))))};
// pixels from the middle of a dot to its rim: larger for larger cities, and a little larger from close by
const dotOf=pop=>3.7+2.2*Math.max(0,Math.min(1,(Math.log10(pop)-4.8)/2.4)),closer=alt=>Math.max(.9,Math.min(1.25,1.25-.2*alt));
// three.js itself is inside globe.gl, so its parts are taken from the objects in the scene
function kitOf(E){
  if(E.kit)return E.kit;let Shader,ball;E.g.scene().traverse(o=>{if(o.material?.type==='ShaderMaterial')Shader=o.material.constructor;if(o.isMesh&&o.parent?.__globeObjType==='globe'&&o.material===E.g.globeMaterial())ball=o});
  const at=ball?.geometry?.getAttribute?.('position');if(!Shader||!at)return null;const up=C=>Object.getPrototypeOf(C.prototype).constructor;
  return E.kit={Shader,Mesh:ball.constructor,Geometry:up(ball.geometry.constructor),Attr:up(at.constructor)}}
function makeDots(E,max){
  const k=kitOf(E);if(!k)return null;const G=new k.Geometry(),I=new Uint32Array(max*6);
  for(const [n,s] of [['position',3],['pin',4],['tone',4]])G.setAttribute(n,new k.Attr(new Float32Array(max*4*s),s));
  for(let i=0;i<max;i++)for(let v=0;v<6;v++)I[i*6+v]=i*4+[0,1,2,2,1,3][v];G.setIndex(new k.Attr(I,1));
  const m=new k.Shader({transparent:true,depthTest:false,depthWrite:false,side:2,uniforms:{uRes:E.res,uPx:E.px,uFloor:E.floor,uEye:E.eye,uReach:E.reach,uFaint:E.faint,...E.field},
    vertexShader:HEAT_GLSL+`attribute vec4 pin,tone;uniform float uFaint;uniform vec2 uRes;uniform vec3 uEye;uniform float uPx,uFloor,uReach;varying vec4 vTone;varying vec2 vAt;varying float vRim;
      void main(){float d=dot(position,uEye),always=step(50.,pin.w);
        float show=max(always,smoothstep(uFloor-.015,uFloor,pin.w)*smoothstep(uReach,uReach+min(.02,(1.-uReach)*.2),d))*smoothstep(0.,.07,dot(position,normalize(cameraPosition-position*100.)));
        if(show<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec4 a=projectionMatrix*modelViewMatrix*vec4(position*100.*${1+GROUND},1.);vRim=mix(pin.z*uPx*(.6+.4*show),1.5*uPx,uFaint);float box=vRim+2.*uPx;vAt=pin.xy*box;a.xy+=vAt*2./uRes*a.w;gl_Position=a;vTone=vec4(tone.rgb,tone.a*show);}`,
    // from the middle out: the data color, a fine white ring, then a dark edge, so a dot reads on desert, snow, sea and city alike
    fragmentShader:`uniform float uPx,uFaint;varying vec4 vTone;varying vec2 vAt;varying float vRim;
      void main(){float d=length(vAt),ring=.95*uPx,edge=1.1*uPx;
        vec3 c=mix(vTone.rgb,vec3(.96),smoothstep(vRim-ring-.5,vRim-ring+.5,d));c=mix(c,vec3(.004,.006,.01),smoothstep(vRim-.5,vRim+.5,d));
        c=mix(c,mix(vec3(1.),vec3(.03,.02,.02),step(vRim,d)),uFaint);
        float a=mix(vTone.a,.45,uFaint)*(1.-smoothstep(vRim+edge-.6,vRim+edge+.6,d));if(a<.01)discard;gl_FragColor=vec4(c,a*mix(1.,.72,step(vRim,d)));
        #include <colorspace_fragment>
      }`});
  const mesh=new k.Mesh(G,m);mesh.frustumCulled=false;mesh.renderOrder=3;mesh.raycast=()=>{};mesh.max=max;E.g.scene().add(mesh);return mesh}
// a quiet field of stars, drawn first and far away, always the same ones
function makeStars(E){
  const k=kitOf(E);if(!k)return null;const n=1100,G=new k.Geometry(),P=new Float32Array(n*12),Q=new Float32Array(n*16),I=new Uint32Array(n*6);let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<n;i++){const z=rnd()*2-1,t=rnd()*6.2832,q=Math.sqrt(1-z*z),big=rnd()**6,tone=rnd();for(let v=0;v<4;v++){P.set([q*Math.cos(t),z,q*Math.sin(t)],(i*4+v)*3);Q.set([v%2?1:-1,v>1?1:-1,.55+1.1*big,(.22+.7*big)*(tone>.8?-1:1)],(i*4+v)*4)}for(let v=0;v<6;v++)I[i*6+v]=i*4+[0,1,2,2,1,3][v]}
  G.setAttribute('position',new k.Attr(P,3));G.setAttribute('pin',new k.Attr(Q,4));G.setIndex(new k.Attr(I,1));
  const m=new k.Shader({depthTest:false,depthWrite:false,side:2,uniforms:{uRes:E.res,uPx:E.px},
    vertexShader:`attribute vec4 pin;uniform vec2 uRes;uniform float uPx;varying vec2 vAt;varying float vLight;void main(){vec4 a=projectionMatrix*vec4(mat3(viewMatrix)*position*1000.,1.);a.xy+=pin.xy*pin.z*uPx*2./uRes*a.w;a.z=0.;gl_Position=a;vAt=pin.xy;vLight=pin.w;}`,
    fragmentShader:`varying vec2 vAt;varying float vLight;void main(){if(dot(vAt,vAt)>1.)discard;vec3 sky=vec3(.0033,.0056,.0144);gl_FragColor=vec4(mix(sky,vLight<0.?vec3(1.,.86,.7):vec3(.8,.88,1.),abs(vLight)*.8),1.);
      #include <colorspace_fragment>
    }`});
  const mesh=new k.Mesh(G,m);mesh.frustumCulled=false;mesh.renderOrder=-10;mesh.raycast=()=>{};E.g.scene().add(mesh);return mesh}
// new colors and filters go straight into the mesh, in a few milliseconds. Smaller cities are drawn first, so the big ones end up on top.
function setDots(E,rows,special){
  const X=E.dots,G=X.geometry,P=G.getAttribute('position'),Q=G.getAttribute('pin'),C=G.getAttribute('tone'),k=C.array,key=[...special].sort().join('|');
  if(X.rows!==rows||X.key!==key){const p=P.array,q=Q.array,order=[];for(let n=rows.length;n--;)if(!special.has(rows[n].id))order.push(rows[n]);const from=order.length;for(const d of rows)if(special.has(d.id))order.push(d);
    order.forEach((d,i)=>{const a=d.p,tall=i>=from?ALWAYS:d.log;for(let v=0;v<4;v++){const j=(i*4+v)*3,l=(i*4+v)*4;p[j]=a[0];p[j+1]=a[1];p[j+2]=a[2];q[l]=v%2?1:-1;q[l+1]=v>1?1:-1;q[l+2]=d.px;q[l+3]=tall}});
    X.rows=rows;X.key=key;X.order=order;G.setDrawRange(0,order.length*6);P.needsUpdate=Q.needsUpdate=true}
  // a new year or condition changes the colors only
  const order=X.order;for(let i=0,l=0;i<order.length;i++){const c=order[i].rgb;for(let v=0;v<4;v++){k[l++]=c[0];k[l++]=c[1];k[l++]=c[2];k[l++]=c[3]}}C.needsUpdate=true}
// the beacon: a 14 pixel dot with a white and a dark ring, inside the four corners of a target
function beaconEl(d){const e=document.createElement('div');e.className='beacon';e.innerHTML='<i></i><svg viewBox="0 0 24 24" aria-hidden="true"><circle class="b0" cx="12" cy="12" r="10.5"/><circle class="b1" cx="12" cy="12" r="9"/><circle class="b2" cx="12" cy="12" r="7"/></svg>';d.el=e;lookOf(d);return e}
const lookOf=d=>{if(d.el){d.el.className='beacon '+d.kind;d.el.style.setProperty('--tone',d.color)}};
const polar=(lat,lng)=>{const f=(90-lat)*Math.PI/180,t=(90-lng)*Math.PI/180;return [Math.sin(f)*Math.cos(t),Math.cos(f),Math.sin(f)*Math.sin(t)]}; // globe.gl's own axes
let EARTH=null; // null = not tried yet, false = WebGL or globe.gl unavailable (the 2D globe is used instead)
function earth(){
  if(EARTH!==null)return EARTH;
  try{
    if(!GlobeGL)throw Error('globe.gl did not load');
    const el=document.createElement('div');el.style.cssText='position:absolute;inset:0;overflow:hidden';
    const g=new GlobeGL(el,{animateIn:false,waitForGlobeReady:false});
    g.bumpImageUrl(IMG+'earth-topology.png').backgroundColor('#0b1120')
      .showAtmosphere(true)
      .enablePointerInteraction(true).showPointerCursor(false).pointerEventsFilter(o=>o.__globeObjType==='globe').onGlobeClick((at,e)=>EARTH&&EARTH.onPick?.(e)) // only the globe itself takes the pointer; the nearest city is worked out from there
      .htmlLat('lat').htmlLng('lng').htmlAltitude('alt').htmlElement(beaconEl).htmlTransitionDuration(0)
      .pathPoints(d=>d).pathPointLat(p=>p[1]).pathPointLng(p=>p[0]).pathPointAlt(.0021).pathColor(()=>'rgba(243,244,246,.26)').pathTransitionDuration(0)
      .arcStartLat('aLat').arcStartLng('aLng').arcEndLat('bLat').arcEndLng('bLng').arcColor('color').arcStroke(.45).arcAltitudeAutoScale(.35).arcDashLength(.4).arcDashGap(.25).arcDashInitialGap('gap').arcDashAnimateTime(still?0:2400).arcsTransitionDuration(still?0:500).labelsTransitionDuration(0)
      .onZoom(({altitude})=>EARTH&&EARTH.onAlt?.(altitude));
    g.globeMaterial().bumpScale=8;
    g.renderer().setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    const c=g.controls();c.enablePan=false;c.enableDamping=true;c.autoRotateSpeed=.8;c.minDistance=NEAREST;c.maxDistance=FARTHEST;c.minPolarAngle=5*Math.PI/180;c.maxPolarAngle=Math.PI-c.minPolarAngle; // stops 5 degrees short of the poles, where the view would flip
    // globe.gl sets its own speeds after every camera move, so ours are set right after it: 0.75 and 0.9 from afar, less up close, so the ground stays under the pointer
    const pace=()=>{const a=Math.max(.01,c.getDistance()/100-1);c.rotateSpeed=Math.min(.75,.15*a*(1+Math.min(1,a/1.6)));c.autoRotateSpeed=.8*Math.min(1,a/1.5);c.zoomSpeed=c.state>2?a/(1+a):.9*Math.min(1,Math.sqrt(a))}; // with two fingers (state above 2) the ground grows exactly as much as the fingers spread
    c.addEventListener('change',()=>{g.camera().lookAt(0,0,0);pace()});c.addEventListener('start',pace);pace(); // zooming to the pointer left the camera aimed beside the center for one frame, seen as a jiggle
    worldReady.then(()=>{if(WORLD)g.pathsData(WORLD.borders.coordinates)});
    EARTH={el,g,c,data:new Map(),beacons:new Map(),res:{value:{x:1,y:1}},px:{value:1},floor:{value:Math.log10(1.5e6)},eye:{value:{x:0,y:0,z:1}},reach:{value:-1},faint:{value:0},field:{uField:{value:null},uPast:{value:null},uMix:{value:1},uTop:{value:FIELD.top},uHaze:{value:1},uHeat:{value:1}}};setSkin(EARTH,false);
    setTimeout(()=>{const i=new Image();i.crossOrigin='anonymous';i.src=SKINS.night.img},3000); // so the first switch to Night is quick
  }catch(e){console.warn('3D globe unavailable, using the 2D globe.',e);EARTH=false}
  return EARTH;
}
// the camera height at which the whole Earth fits the box: this is zoom level 1
const unit=(lat,lng)=>{const a=lat*Math.PI/180,o=lng*Math.PI/180,c=Math.cos(a);return [c*Math.cos(o),c*Math.sin(o),Math.sin(a)]};
const fitAlt=(w,h)=>{const u=Math.tan(25*Math.PI/180)*Math.min(w*.94,(h-BLEED)*.97)/h;return Math.min(ALT_MAX,1/Math.sin(Math.atan(u))-1)};

/* ----- dragging: the globe follows the hand closely, then glides on when let go. Times in milliseconds, the same at 60 and 120 frames per second ----- */
const HOLD=30,GLIDE=still?1:220,WHEEL=70,share=(ms,time)=>1-Math.exp(-Math.min(ms,100)/time);

// which names show at which camera height: megacities from afar, then smaller cities as you come closer
const labelMin=alt=>alt>1.8?6e6:alt>1?2e6:alt>.7?9e5:alt>.45?4e5:alt>.25?1.5e5:0;
let LASTCMD=null; // the last story instruction the globe carried out

// where to write each country's name: the middle of its largest piece of land
function landNames(){return WORLD.countries.filter(f=>f.properties.name!=='Antarctica').map(f=>{const parts=f.geometry.type==='MultiPolygon'?f.geometry.coordinates.map(c=>({type:'Polygon',coordinates:c})):[f.geometry],main=d3.greatest(parts,d3.geoArea),[lng,lat]=d3.geoCentroid(main);return {name:ATLAS[f.properties.name]||f.properties.name,lat,lng,u:unit(lat,lng),size:d3.geoArea(main)}}).filter(o=>Number.isFinite(o.lat+o.lng)).sort((a,b)=>b.size-a.size)}
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const TONES=d3.range(21).map(i=>{const o=d3.rgb(HEAT(i/20)),rgb=[linear(o.r/255),linear(o.g/255),linear(o.b/255)];return {css:o.formatRgb(),rgb:[...rgb,1],dim:[...rgb,.3]}});

const ROWS=[]; // what the maps need to know of each city, kept for the whole visit
/* all cities in squares of 5 by 5 degrees, the largest first in each, so the pointer is compared with its surroundings only */
let SQUARES=null;const squares=()=>{if(!SQUARES){SQUARES=Array.from({length:36*72},()=>[]);baseCities().forEach((c,i)=>SQUARES[Math.min(35,Math.floor((c.lat+90)/5))*72+Math.min(71,Math.floor((c.lng+180)/5))].push(i));for(const s of SQUARES)s.sort((a,b)=>BASE[b].population-BASE[a].population)}return SQUARES};
// calls f for every square that a circle of this many radians around a place touches
function around(lat,lng,rad,f){const S=squares(),R=rad/RAD,y0=Math.max(0,Math.floor((lat-R+90)/5)),y1=Math.min(35,Math.floor((lat+R+90)/5)),far=Math.abs(lat)+R>=89?180:Math.asin(Math.min(1,Math.sin(Math.min(rad,1.57))/Math.cos(lat*RAD)))/RAD,x0=Math.floor((lng-far+180)/5),x1=Math.min(x0+71,Math.floor((lng+far+180)/5));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)f(S[y*72+(x%72+72)%72])}
const WIDTHS=[new Map(),new Map()]; // how wide each name is, in the two weights used; measured once the font is there
document.fonts?.ready.then(()=>WIDTHS.forEach(m=>m.clear()));
function Globe({night,setNight,cities,codes,metric,scale,sel,pins,onSel,region,focus,label,all,map,cmd,onReady,note,year,sim,quick,brush}){
  const cv=useRef(),host=useRef(),st=useRef({rot:[-20,-18],k:1,pan:0,hover:null,grow:new Map(),pts:[],goal:null,step:1}).current;
  const flatMap=map==='flat',leaf=useRef(),[leaflet,setLeaflet]=useState(leafletNow),[tiled,setTiled]=useState(false),[spin,setSpin]=useState(!still),[tip,setTip]=useState(null);
  const E=useMemo(earth,[]),is3d=!flatMap&&!!E,rich=is3d||flatMap,pool=all||cities; // rich: everything but the simple globe for browsers without WebGL
  const infectious=spreads(codes),[arcs,setArcs]=useState(infectious);
  if(st.flat!==flatMap){if(st.flat!=null){st.fly=st.want=null;st.pts=[];st.k=1;st.rot=[-20,-18];st.fieldKey='';st.band=null}st.flat=flatMap}
  const isDraggingRef=useRef(false),altRef=useRef(null),wheelRef=useRef({left:0,x:0,y:0}),speedRef=useRef({theta:0,phi:0});
  const p=useRef();p.current={tip,cities,codes,metric,scale,sel,pins,pool,flatMap,spin,focus,is3d,region,year,sim,quick,night};const ROWS_OF=id=>cities.find(c=>c.id===id),REGION_K=r=>r==='Europe'?4:2.4;
  const pri=c=>{const {sel,focus,pins,is3d}=p.current;return c.id===sel?3:c.id===st.hover?2:focus?.has(c.id)||(is3d||p.current.flatMap)&&pins.includes(c.id)?1:0};

  /* ----- city names: the most important first, and never on top of another name or marker ----- */
  // white letters with a soft and a firm dark halo, so names stay readable over desert, snow and cloud
  const halo=(g,t,x,y)=>{g.lineWidth=5;g.strokeStyle='rgba(4,6,10,.35)';g.strokeText(t,x,y);g.lineWidth=2.6;g.strokeStyle='rgba(4,6,10,.92)';g.strokeText(t,x,y);g.fillStyle='#fff';g.fillText(t,x,y)};
  const FACES=['500 12px Inter,system-ui,sans-serif','600 13px Inter,system-ui,sans-serif'];
  const names=(...o)=>write(o[0],place(...o)),write=(g,list)=>{g.textBaseline='middle';g.lineJoin='round';for(const [t,x,y,font,soft] of list){g.font=font;g.globalAlpha=soft?.9:1;halo(g,t,x,y,soft)}g.globalAlpha=1};
  const place=(g,pts,w,min,room=1,big=[])=>{const {focus}=p.current,out=[];
    const boxes=pts.filter(q=>q.p>1).map(q=>[q.x-q.core,q.y-q.core,q.x+q.core,q.y+q.core]);
    for(const q of big){g.font=`600 ${q.size}px Inter,system-ui,sans-serif`;const tw=g.measureText(q.name).width,b=[q.x-tw/2-4,q.y-10,q.x+tw/2+4,q.y+10];if(boxes.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1]))continue;boxes.push(b);out.push([q.name,q.x-tw/2,q.y,g.font,true])}
    const grid=new Map(),CELL=64;if(pts.length>150)for(const q of pts){const k=Math.floor(q.x/CELL)*4096+Math.floor(q.y/CELL);const o=grid.get(k);o?o.push(q):grid.set(k,[q])} // only dots near a name are compared with it
    const crowd=(b,me)=>{let n=0;const hit=o=>o!==me&&o.x+o.core>b[0]&&o.x-o.core<b[2]&&o.y+o.core>b[1]&&o.y-o.core<b[3];if(!grid.size){for(const o of pts)if(hit(o)&&++n>=room)return true;return false}
      for(let i=Math.floor((b[0]-12)/CELL);i<=Math.floor((b[2]+12)/CELL);i++)for(let j=Math.floor((b[1]-12)/CELL);j<=Math.floor((b[3]+12)/CELL);j++)for(const o of grid.get(i*4096+j)||[])if(hit(o)&&++n>=room)return true;return false};
    let placed=0;for(const q of pts.filter(q=>q.p||!focus&&q.c.population>=min).sort((a,b)=>b.p-a.p||(focus?b.t-a.t:b.c.population-a.c.population)).slice(0,500)){if(placed>110)break;const big_=q.c.population>=5e6||q.p>1?1:0;g.font=FACES[big_];const wide=WIDTHS[big_],tw=wide.get(q.c.name)||(wide.set(q.c.name,g.measureText(q.c.name).width),wide.get(q.c.name)),x=q.x+q.core+6,b=[x-2,q.y-9,x+tw+2,q.y+9];
      if(q.p<2&&(b[2]>w-4||boxes.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1])||crowd(b,q)))continue;
      boxes.push(b);placed++;out.push([q.c.name,x,q.y,FACES[big_]])}return out};
  /* ----- one row per city on the map, made once for each region; a new year, condition or projection only changes its color ----- */
  const rowsOf=()=>{const {cities,region}=p.current;if(st.cities===cities)return st.rows;
    if(!st.rows||st.region!==region){st.region=region;st.rows=cities.map(c=>{let d=ROWS[c.i];if(!d)d=ROWS[c.i]={i:c.i,id:c.id,lat:c.lat,lng:c.lng,u:unit(c.lat,c.lng),p:polar(c.lat,c.lng),log:Math.log10(c.population),px:dotOf(c.population),at:flatAt(c),cell:cellOf(c)};d.c=c;return d}).sort((a,b)=>b.c.population-a.c.population);
      st.byId=new Map(st.rows.map(d=>[d.id,d]));st.here=new Uint8Array(ROWS.length);for(const d of st.rows)st.here[d.i]=1;st.cells=Int32Array.from(st.rows,d=>d.cell);st.view='';st.tinted=''}
    else for(const c of cities)ROWS[c.i].c=c; // the same cities in another year
    st.cities=cities;return st.rows};
  // the colors for what is asked; nothing to do if they are on screen already
  const rich2=()=>p.current.is3d||p.current.flatMap,colors=(year,sim)=>{const {codes,metric,scale,focus}=p.current,rows=rowsOf(),key=figKey(codes,metric,year,sim)+(rich2()?'F':'');if(st.tinted===key&&st.tintFocus===focus)return false;st.tinted=key;st.tintFocus=focus;st.seen=[year,sim];
    const v=figures(codes,metric,year,sim),{lo,hi}=scale,span=hi-lo||1,linear=rich2()&&metric==='rate';
    for(const d of rows){const x=v[d.i],t=linear?Math.max(0,Math.min(1,(x-lo)/span)):scale.t(x),o=TONES[Math.round(t*20)];d.t=t;d.weight=x;d.color=o.css;d.rgb=focus&&!focus.has(d.id)?o.dim:o.rgb}return true};
  // the heat field for a year: from memory at once, or from the worker a moment later
  const heatJob=(year,sim,band)=>{const {codes,metric,scale}=p.current,rows=rowsOf(),cells=st.cells,set=st.region+'|'+rows.length;return {key:[figKey(codes,metric,year,sim),set,band].join('|'),make:()=>{const v=figures(codes,metric,year,sim);return {cells,weights:Float32Array.from(rows,d=>v[d.i]),band,rateMode:metric==='rate',lo:scale.lo,hi:scale.hi,set}}}};
  const askHeat=(year,sim,band,flat,now,put)=>{const x=heatJob(year,sim,band),turn=st.turn=(st.turn||0)+1;if(st.fieldKey===x.key){st.fieldTurn=turn;return}
    // while a slider moves, a field that comes a little late is still shown; otherwise only the one that was asked for last
    HEATER.ask({...x,then:v=>{if(st.turn!==turn&&!now||(st.fieldTurn||0)>turn||p.current.flatMap!==flat||!flat&&!p.current.is3d)return;st.fieldTurn=turn;st.fieldKey=x.key;put(v)}});
    if(!sim){const all=d3.range(FIRST,NOW+1).sort((a,b)=>Math.abs(a-year)-Math.abs(b-year)||b-a);clearTimeout(st.preparing);st.preparing=setTimeout(()=>HEATER.prepare(all.map(y=>heatJob(y,null,band))),350)}};
  const context=()=>{const el=cv.current;if(!el)return null;const w=el.clientWidth,h=el.clientHeight,dpr=Math.min(2,devicePixelRatio||1);if(!w||!h)return null;
    if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)}
    const g=el.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);return {g,w,h}};

  /* ----- flat map ----- */
  // the part of the frame that nothing covers: how far its middle is from the middle of the whole frame
  const flatOff=()=>{const el=leaf.current,w=el.clientWidth,{sel}=p.current,left=!!el.closest('.hero.left');if(innerWidth<=820)return [0,sel?-.26*innerHeight:0];return [((left&&innerWidth>1100?400:sel?0:asideW(w))-(sel?428:0))/2,0]};
  const altNow=()=>{const el=cv.current;return flatAlt(st.leaf.map.getZoom(),el.clientHeight)};
  // the heat: again when figures or filters change, and when the zoom asks for another smoothing
  const flatWarm=(fresh,now,year=p.current.year,sim=p.current.sim)=>{if(!p.current.flatMap||!st.leaf)return;if(fresh)colors(year,sim);const heat=flatHeat(),band=bandAt(altNow());clearTimeout(st.warming);if(!fresh&&band===st.band||!heat){if(fresh)kick();return}
    const go=()=>{st.band=band;askHeat(year,sim,band,true,now||p.current.quick,v=>{heat.put(v,now||p.current.quick);kick()})};if(fresh){go();kick()}else st.warming=setTimeout(go,140)};
  // four corners around a city, like the target on the globe
  const target=(g,x,y,r,l)=>{g.beginPath();for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){g.moveTo(x+i*r,y+j*(r-l));g.lineTo(x+i*r,y+j*r);g.lineTo(x+i*(r-l),y+j*r)}g.lineCap='butt';g.lineJoin='miter';g.strokeStyle='rgba(4,6,10,.7)';g.lineWidth=4;g.stroke();g.strokeStyle='#fff';g.lineWidth=2;g.stroke()};
  const drawFlat=()=>{
    const x=st.leaf&&context();if(!x)return;const {g,w,h}=x,V=st.leaf.view(),{S,ox,oy}=V,alt=flatAlt(V.z,h),{sel,focus,pins}=p.current,heat=flatHeat(),f=heat?hazeAt(alt):0,ms=performance.now(),first=(x,m)=>x-Math.floor((x+m)/S)*S; // the leftmost copy of a place that may be seen
    st.fading=!!heat?.draw(V,w,h,cv.current.width/w,f,Math.max(0,Math.min(1,1.2-alt)));
    const lines=alt>.45&&flatLines();if(lines)for(let X=first(ox-S/2,S)+S/2;X-S/2<w;X+=S){g.save();g.translate(X,oy);g.scale(S/1000,S/1000);g.strokeStyle='rgba(255,255,255,.65)';g.lineWidth=.8*1000/S;g.globalAlpha=Math.min(1,(alt-.45)/.3);g.stroke(lines);g.restore()}
    // smaller towns come in largest first
    const rows=rowsOf(),floor=rows.length<=300?0:floorOf(alt),log=floor?Math.log10(floor):4;if(st.flatFloor!==log){st.drop={from:st.flatFloor??log,to:log,at:ms};st.flatFloor=log}
    let low=log;if(st.drop){const e=still?1:Math.min(1,(ms-st.drop.at)/420);low=st.drop.from+(log-st.drop.from)*e;if(e===1)st.drop=null;else st.fading=true}
    const special=new Set([...(focus&&focus.size<=400?focus:[]),...pins,sel,st.hover].filter(Boolean)),pts=[],grow=closer(alt);
    const one=(d,pr)=>{const Y=oy+d.at[1]*S;if(Y<-30||Y>h+30)return;const r=d.px*grow+(2.2-d.px*grow)*f;for(let X=first(ox+d.at[0]*S,30);X<w+30;X+=S)pts.push({d,c:d.c,t:d.t,x:X,y:Y,p:pr,r,core:pr>2?18:pr>1?13:Math.max(r,special.has(d.id)?8:0)})};
    for(const id of special){const d=st.byId.get(id);if(d)one(d,pri(d.c))}
    for(const d of rows){if(d.log<low&&floor||!floor&&d.log<low&&st.drop)break;if(!special.has(d.id))one(d,0)}st.pts=pts;
    // from afar small white specks over the color, from close by a colored marker with a white edge
    if(f>.02){g.fillStyle='#fff';g.strokeStyle='rgba(8,5,5,.75)';g.lineWidth=1;for(let i=pts.length;i--;){const q=pts[i];if(q.p||special.has(q.c.id))continue;g.globalAlpha=f*(focus?.35:.95);g.beginPath();g.arc(q.x,q.y,1.5,0,7);g.stroke();g.fill()}}
    for(let i=pts.length;i--;){const q=pts[i],own=q.p||special.has(q.c.id);if(!own&&f>.98)continue;g.globalAlpha=(own?1:1-f)*(focus&&!q.p?.35:1);const pic=pinOf(Math.round(q.t*20),Math.round((own?q.p>2?5.5:4.5:q.r)*4)/4),m=pic.width/PIN_PX;g.drawImage(pic,q.x-m/2,q.y-m/2,m,m)}
    g.globalAlpha=1;for(const q of pts)if(q.p>1)target(g,q.x,q.y,q.p>2?17:12,q.p>2?9:7);
    const least=alt>2.5?.05:alt>1.8?.03:alt>1?.012:.0025,big=[];if(!focus&&WORLD&&alt>.45)for(const o of WORLD.names??=landNames()){if(o.size<least)break;const Y=oy+mercY(o.lat)*S;if(Y<20||Y>h-20)continue;for(let X=first(ox+o.lng/360*S,0);X<w-40;X+=S)if(X>40)big.push({name:o.name,x:X,y:Y,size:o.size>.045?14:13})}
    const min=labelMin(alt),named=[];for(const q of pts){if(q.p||q.c.population>=min&&!focus)named.push(q);if(named.length>240)break}
    write(g,place(g,named,w,0,3,big));readout({z:V.z,S},h);
  };

  /* ----- the 2D globe when WebGL is missing ----- */
  const draw2d=()=>{
    if(p.current.flatMap)return drawFlat();
    const x=context();if(!x)return;const {g,w,h}=x,{cities,codes,metric,scale,sel,focus}=p.current;
    const base=baseOf(w,h),k=st.k;st.scale=base*k;
    const proj=d3.geoOrthographic().rotate(st.rot).clipAngle(90).scale(st.scale).translate([w/2,h/2]).precision(.4);
    const path=d3.geoPath(proj,g),fill=(o,c)=>{g.beginPath();path(o);g.fillStyle=c;g.fill()},line=(o,c,lw)=>{g.beginPath();path(o);g.strokeStyle=c;g.lineWidth=lw;g.stroke()};
    const sea='#14233f';
    fill({type:'Sphere'},sea);line(d3.geoGraticule10(),'rgba(255,255,255,.04)',1);
    if(WORLD){fill(WORLD.land,'#43546f');line(WORLD.borders,'#14233f',.8)}
    line({type:'Sphere'},'rgba(255,255,255,.16)',1);
    const mid=[-st.rot[0],-st.rot[1]],crowd=Math.min(1,(220/Math.max(1,Math.min(2300,cities.length)))**.35),zf=Math.max(.74,Math.min(1.3,.8+(k-1)*.34))*(w<520?.88:1)*(crowd+(1-crowd)*Math.max(0,Math.min(1,(k-1)/3))); // more cities, smaller markers until you zoom in
    const least=cities.length<=300?0:k<1.35?1.5e6:k<2?4e5:k<4?1.2e5:0,low=1.1*Math.PI/Math.max(1,k);
    const pts=cities.filter(c=>c.population>=least||pri(c)).filter(c=>{const d=d3.geoDistance([c.lng,c.lat],mid);return d<1.5&&!(k>2&&d>low)}).map(c=>{const v=val(c,codes,metric),t=scale.t(v),xy=proj([c.lng,c.lat]),e=st.grow.get(c.id)||0;return {c,v,t,x:xy[0],y:xy[1],e,p:pri(c),core:(4.2+3.8*t)*zf*(1+.45*e)}}).filter(q=>q.x>-40&&q.y>-40&&q.x<w+40&&q.y<h+40).sort((a,b)=>b.p-a.p||b.t-a.t);
    // where cores would collide, the lower one becomes a compact pin so every city stays visible
    const cells=new Map(),S=30,near=(q,f)=>{const a=Math.floor(q.x/S),b=Math.floor(q.y/S);for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)if(cells.get(i*4096+j)?.some(f))return true;return false}; // only neighbors are compared
    for(const q of pts){q.mini=!q.p&&near(q,o=>Math.hypot(o.x-q.x,o.y-q.y)<(o.core+q.core)*1.15);if(q.mini)q.core=Math.min(q.core,3*Math.max(1,zf));else{const k=Math.floor(q.x/S)*4096+Math.floor(q.y/S);cells.has(k)?cells.get(k).push(q):cells.set(k,[q])}}
    st.pts=pts;const dim=q=>focus&&!q.p?.28:1;
    const s=pts.find(q=>q.c.id===sel);
    if(s){const ph=still?.35:(performance.now()%2400)/2400;for(const o of still?[.35]:[ph,(ph+.5)%1]){g.globalAlpha=(1-o)*.9;g.beginPath();g.arc(s.x,s.y,s.core+4+o*34,0,7);g.strokeStyle='#f3f4f6';g.lineWidth=2.4*(1-o)+.4;g.stroke()}}
    for(const q of [...pts].reverse()){const col=HEAT(q.t);g.globalAlpha=dim(q);
      g.beginPath();g.arc(q.x,q.y,q.core+1,0,7);g.fillStyle='#090b10';g.fill();
      g.beginPath();g.arc(q.x,q.y,q.core,0,7);g.fillStyle=col;g.fill();
      if(q.p>1||q.e){g.beginPath();g.arc(q.x,q.y,q.core+1.5,0,7);g.strokeStyle='#f3f4f6';g.lineWidth=1.5;g.stroke()}}
    names(g,pts,w,k<1.6?8e6:k<2.8?3e6:k<4?1e6:k<7?2e5:0,k<2.8?4:2);
  };

  /* ----- 3D Earth: dots and heat live in WebGL; only names are drawn on the clear canvas above it ----- */
  // a city shows if it is big enough for this height, near enough to the middle of the view, or singled out by a filter
  const shown=(d,u)=>st.special?.has(d.id)||d.c.population>=st.floor&&d.u[0]*u[0]+d.u[1]*u[1]+d.u[2]*u[2]>st.reach;
  const single=()=>{const {focus,sel,pins}=p.current;st.special=new Set([...(focus&&focus.size<=400?focus:[]),...pins,sel,st.hover].filter(Boolean))};
  // the floor for the current height; a short list (a small region, a rare search) is shown whole
  const step=alt=>{const f=(st.rows?.length||0)<=300?0:floorOf(alt);if(f===st.floor)return false;st.floor=f;st.drop={from:E.floor.value,to:f?Math.log10(f):4,at:performance.now()};return true};
  const kNow=()=>{const el=cv.current;return el?fitAlt(el.clientWidth,el.clientHeight)/E.g.pointOfView().altitude:1};
  // how much of the heat color is left at this height; the markers take over as it goes
  const haze=alt=>{const v=hazeAt(alt);E.field.uHaze.value=v;E.faint.value=v;if(E.heat)E.heat.visible=v>.004&&!!E.heatNow};
  // restyled only when the figures or the filter change, never while the globe just turns or zooms
  const beacons=useCallback((now,year=p.current.year,sim=p.current.sim)=>{
    const alt=E.g.pointOfView().altitude,fresh=colors(year,sim);
    st.min=labelMin(alt);step(alt);haze(alt);
    warm(true,now,year,sim);
    if(fresh||!now)paint();
    marks(now);kick();
  },[]);
  // the heat field: again when figures or filters change, and once the camera has settled at a height that asks for another smoothing
  const warm=(fresh,now,year=p.current.year,sim=p.current.sim)=>{if(!p.current.is3d||!st.rows)return;const band=bandAt(E.g.pointOfView().altitude);clearTimeout(st.warming);if(!fresh&&band===st.band)return;
    if(!E.heat&&!(worldTried&&(E.heat=makeHeat(E)))){st.warming=setTimeout(()=>warm(true),80);return} // the scene or the coastlines are not there yet
    const go=()=>{st.band=band;askHeat(year,sim,band,false,now||p.current.quick,v=>{applyHeat(E,v,now||p.current.quick);marks(true);kick()})};
    if(fresh)go();else st.warming=setTimeout(go,140)};
  // which cities are singled out decides which dots ignore the zoom; hovering alone changes nothing here, the beacon covers it
  const paint=()=>{if(!st.rows)return;single();if(!E.dots||E.dots.max<st.rows.length){E.dots?.removeFromParent();E.dots=makeDots(E,Math.max(st.rows.length,p.current.pool.length));}if(E.dots)setDots(E,st.rows,st.special);st.dirty=true};
  // sharp SVG beacons over the hovered, selected and pinned cities; each keeps its element
  const marks=quick=>{if(!st.rows||!p.current.is3d)return;if(quick){for(const b of st.shownMarks||[]){const d=st.byId.get(b.id);if(d&&b.color!==d.color){b.color=d.color;lookOf(b)}}return} // only the colors
    const {sel,pins}=p.current,list=[];
    for(const id of new Set([sel,st.hover,...pins])){const d=st.byId.get(id),kind=id===sel?'chosen':id===st.hover?'aim':'pinned';if(!d)continue;
      let b=E.beacons.get(d.id);if(!b)E.beacons.set(d.id,b={id:d.id});Object.assign(b,{lat:d.lat,lng:d.lng,alt:GROUND,kind,color:d.color});lookOf(b);list.push(b)}
    st.shownMarks=list;E.g.htmlElementsData(list);st.dirty=true};
  const spot=()=>{single();marks()};
  // the markers wait until globe.gl has made its scene, and everything except the globe itself stops answering the pointer
  const tidy=()=>{if(isDraggingRef.current&&E.dots)return;E.g.scene().traverse(o=>{if(o.__globeObjType==='path')E.lines=o.parent;
    if(o.isMesh||o.isLine||o.isLineSegments||o.isPoints)if(!o.mute&&o.__globeObjType!=='globe'&&o.parent?.__globeObjType!=='globe'){o.mute=true;o.raycast=()=>{}}});
    E.stars??=makeStars(E);if(!E.dots)paint();};
  // country names, as on any atlas: the largest from space, smaller ones from closer, none once a single region fills the screen
  const lands=(G,pov,u,edge,w,h)=>{if(!WORLD||pov.altitude<.45||pov.altitude>3)return [];const least=pov.altitude>1.8?.045:pov.altitude>1?.012:.0025,out=[];
    for(const o of WORLD.names??=landNames()){if(o.size<least)break;if(o.u[0]*u[0]+o.u[1]*u[1]+o.u[2]*u[2]<Math.max(edge,.45))continue;const a=G.getScreenCoords(o.lat,o.lng,0);if(a.x>40&&a.y>20&&a.x<w-40&&a.y<h-20)out.push({name:o.name,x:a.x,y:a.y,size:o.size>.045?15:13})}
    return out};
  // the small print of a map: camera height, position and a scale bar, written straight into the page
  const readout=(pov,h)=>{const o=st.read,t=performance.now();if(!o||!o.offsetParent)return;clearTimeout(st.readLater);if(isDraggingRef.current||t-(st.readAt||0)<150){st.readLater=setTimeout(()=>p.current.flatMap?st.leaf&&readout({z:st.leaf.map.getZoom(),S:st.leaf.view().S},h):p.current.is3d&&readout(E.g.pointOfView(),h),160);return}st.readAt=t; // never while the globe is held, and a few times a second otherwise
    const miles=/^en-(US|GB)$/.test(navigator.language),unitKm=miles?1.609344:1,mid=pov.S&&st.leaf.map.getCenter(),km=pov.altitude*6371,per=(pov.S?40075*Math.cos(mid.lat*RAD)/pov.S:km*2*Math.tan(25*Math.PI/180)/h)/unitKm,n=[5e3,2e3,1e3,500,200,100,50,20,10,5,2,1].find(n=>n/per<=90)||1,name=miles?'mi':'km',two=n=>String(n).padStart(2,'0'),deg=(v,a,b)=>{const s=Math.round(Math.abs(v)*3600);return `${Math.floor(s/3600)}°${two(Math.floor(s/60)%60)}'${two(s%60)}"${v<0?b:a}`};
    o.children[0].style.width=Math.round(n/per)+'px';o.children[0].textContent=`${int(n)} ${name}`;o.children[1].textContent=mid?`Zoom: ${pov.z.toFixed(1)}`:`Camera: ${int(Math.round(km/unitKm))} ${name}`;const at=mid?mid.wrap():pov;o.children[2].textContent=`${deg(at.lat,'N','S')} ${deg(at.lng,'E','W')}`};
  const draw3d=()=>{
    const {g:G}=E,pov=G.pointOfView(),el=cv.current,w=el.clientWidth,h=el.clientHeight,sig=[pov.lat.toFixed(3),pov.lng.toFixed(3),pov.altitude.toFixed(4),w,h].join();
    {E.field.uTop.value=topAt(pov.altitude);if(E.blend){const e=Math.min(1,(performance.now()-E.blend)/FIELD.blend);E.field.uMix.value=e*e*(3-2*e);if(e===1)E.blend=0}haze(pov.altitude)}
    if(st.drop){const f=st.drop,e=still?1:Math.min(1,(performance.now()-f.at)/420);E.floor.value=f.from+(f.to-f.from)*e;if(e===1)st.drop=null} // smaller towns come in largest first
    {const a=polar(pov.lat,pov.lng),e=E.eye.value;e.x=a[0];e.y=a[1];e.z=a[2];st.reach=E.reach.value=reachOf(pov.altitude,w/h);E.px.value=closer(pov.altitude)*Math.min(devicePixelRatio||1,2);}
    if(E.on===undefined||(E.on&&navigator.onLine===false))tile(E,pov.altitude);if(E.lines)E.lines.visible=pov.altitude>.45; // the simple border lines are too coarse for a close view
    if(!(st.tick=((st.tick||0)+1)%12)||st.dirty){tidy();if(!isDraggingRef.current)E.trim?.()}
    if(sig===st.sig&&!st.dirty)return;st.sig=sig;st.dirty=performance.now()<(st.settle||0);
    const x=context();if(!x)return;const {g}=x,{focus}=p.current,u=unit(pov.lat,pov.lng),edge=Math.cos(Math.acos(1/(1+pov.altitude))-.02),min=st.min,pts=[],grow=closer(pov.altitude);readout(pov,h);
    const one=(d,pr)=>{if(d.u[0]*u[0]+d.u[1]*u[1]+d.u[2]*u[2]<edge)return;
      const a=G.getScreenCoords(d.lat,d.lng,GROUND);if(a.x<-40||a.y<-40||a.x>w+40||a.y>h+40)return;
      const b=pr>2?18:pr>1?13:st.pinned?.has(d.id)?8:0;pts.push({c:d.c,t:d.t,x:a.x,y:a.y,p:pr,b,core:Math.max(b,d.px*grow+(2.5-d.px*grow)*E.faint.value)})};
    for(const id of st.special||[]){const d=st.byId?.get(id);if(d)one(d,pri(d.c))}
    if(!focus)for(const d of st.rows||[]){if(d.c.population<min||pts.length>240)break;if(!st.special?.has(d.id)&&shown(d,u))one(d,0)} // largest first, so the loop ends early
    names(g,pts,w,0,3,focus?[]:lands(G,pov,u,edge,w,h));
  };
  /* the nearest city under the pointer. The point on the globe's surface comes first; its reach is an angle that shrinks with the
     camera height, about 24 pixels for a mouse and 34 for a finger from close by. From space, where the color covers everything, the nearest city is
     found from anywhere; as the color clears the reach shrinks to the markers themselves. */
  const nearest=(x,y,touch)=>{
    const at=E.g.toGlobeCoords(x,y);if(!at)return null;const {altitude,lat,lng}=E.g.pointOfView(),wide=hazeAt(altitude),u=unit(at.lat,at.lng),v=unit(lat,lng),px=touch?34+86*wide:24+86*wide;
    const el=cv.current,R=Math.min(el.clientWidth,el.clientHeight),reach=Math.min(.5,px*altitude*.93/el.clientHeight),facing=Math.max(.25,u[0]*v[0]+u[1]*v[1]+u[2]*v[2]);
    let best=null,bd=1e9;
    const look=d=>{st.looked++;if(!shown(d,v))return;const dot=d.u[0]*u[0]+d.u[1]*u[1]+d.u[2]*u[2];if(dot<Math.cos(Math.min(1.2,reach/facing)))return;
      const b=E.g.getScreenCoords(d.lat,d.lng,GROUND),n=Math.hypot(b.x-x,b.y-y);
      const m=n-3*wide*(d.c.population>1e6?Math.log10(d.c.population/1e6):0); // of two that nearly touch, the larger
      if(n<px+1&&m<bd){bd=m;best={c:d.c,x:b.x,y:b.y}}};
    st.looked=0;if(!st.rows)return null;for(const id of st.special||[]){const d=st.byId.get(id);if(d&&d.c.population<st.floor)look(d)} // singled-out cities that are too small to show otherwise
    around(at.lat,at.lng,Math.min(1.2,reach/facing),square=>{for(const i of square){if(BASE[i].population<st.floor)break;if(st.here[i])look(ROWS[i])}}); // the largest come first, so a square is left as soon as its cities are too small for this height
    return best};
  const draw=useCallback(()=>{if(cv.current)p.current.is3d?draw3d():draw2d()},[]);

  // how fast the globe is being turned right now, in radians per millisecond, evened out over a few frames
  const clock=ms=>{const v=speedRef.current,a=E.c.getAzimuthalAngle(),b=E.c.getPolarAngle(),k=share(ms,35),d=((a-v.a+3*Math.PI)%(2*Math.PI))-Math.PI;v.theta+=(d/ms-v.theta)*k;v.phi+=((b-v.b)/ms-v.phi)*k;v.a=a;v.b=b};
  const turnWheel=ms=>{const w=wheelRef.current;if(!w.left||!E.wheelTo)return;const part=Math.abs(w.left)<2?w.left:w.left*share(ms,still?1:WHEEL);w.left-=part;const e=new WheelEvent('wheel',{deltaY:part,clientX:w.x,clientY:w.y,cancelable:true});e.eased=true;
    // then turn the globe by the little it slipped, so the place under the pointer when the wheel started stays there
    const b=E.wheelTo.getBoundingClientRect(),cam=E.g.camera(),under=()=>(cam.lookAt(0,0,0),cam.updateMatrixWorld(),E.g.toGlobeCoords(w.x-b.left,w.y-b.top)),spot=w.x+','+w.y;
    if(w.spot!==spot||performance.now()-w.last>250){w.spot=spot;w.at=under()}w.last=performance.now();E.c.zoomToCursor=false;E.wheelTo.dispatchEvent(e);E.c.zoomToCursor=true;
    // places far from the middle are let go, or the view would swing around the edge of the Earth to hold them
    if(w.at){const v=E.g.pointOfView(),a=unit(v.lat,v.lng),o=unit(w.at.lat,w.at.lng);if(a[0]*o[0]+a[1]*o[1]+a[2]*o[2]<(part>0?.92:.64))w.at=null}
    for(let i=0;w.at&&i<3;i++){const now=under();if(!now)return;const v=E.g.pointOfView(),lng=((w.at.lng-now.lng+540)%360+360)%360-180;if(Math.abs(lng)>20)return;E.g.pointOfView({lat:Math.max(-85,Math.min(85,v.lat+w.at.lat-now.lat)),lng:v.lng+lng,altitude:v.altitude},0)}};
  // one frame loop: in 2D it runs only while something moves; in 3D it follows the camera and redraws only when needed
  const kick=useCallback(()=>{st.dirty=true;if(st.raf)return;st.last=0;const loop=ms=>{st.raf=-1;const P=p.current,gap=st.last?ms-st.last:33;let busy=P.is3d||!!P.sel&&!still&&!P.flatMap;
      if(!st.last||gap>=(P.is3d||P.flatMap?0:30)){
        if(P.is3d){E.c.autoRotate=P.spin&&!st.hover&&!isDraggingRef.current&&!(st.goal&&ms<st.goal.end);E.c.dampingFactor=share(gap,isDraggingRef.current?HOLD:GLIDE);if(isDraggingRef.current)clock(gap);turnWheel(gap)}
        else if(P.flatMap){if(st.want)busy=wheelFlat(gap)||busy}
        else if(st.fly){const f=st.fly;f.t0??=ms;const u=still?1:Math.min(1,(ms-f.t0)/850),e=d3.easeCubicInOut(u);st.rot=[f.from[0]+f.dl*e,f.from[1]+f.dp*e];st.k=f.fk+(f.k-f.fk)*e;if(u===1)st.fly=null}
        else if(P.spin&&!P.flatMap)st.rot=[st.rot[0]+Math.min(gap,60)*.005,st.rot[1]];
        for(const id of new Set([...st.grow.keys(),st.hover]))if(id){const now=st.grow.get(id)||0,to=id===st.hover?1:0,n=still?to:now+(to-now)*(P.is3d||P.flatMap?1-Math.exp(-gap/80):.3);if(Math.abs(n-to)<.02)to?st.grow.set(id,1):st.grow.delete(id);else{st.grow.set(id,n);busy=true}}
        if(!P.is3d)st.dirty=false;draw();st.last=ms;if(st.fading&&P.flatMap)busy=true}
      else if(st.dirty)busy=true; // a change arrived between frames: keep going until it is drawn
      st.raf=busy||st.fly||st.dirty||(P.spin&&!P.flatMap)?requestAnimationFrame(loop):0};st.raf=requestAnimationFrame(loop)},[]);

  /* ----- moving the view: the same calls drive the 3D camera or the 2D projection ----- */
  const LOWEST=.06,clampK=k=>Math.max(p.current.is3d?(st.box||1.6)/ALT_MAX:.8,Math.min(p.current.is3d?(st.box||1.6)/LOWEST:12,k));
  const goal=()=>st.goal&&performance.now()<st.goal.end?st.goal:{...E.g.pointOfView(),k:kNow()};
  const aim=(o,ms)=>{const el=cv.current,g={...goal(),...o};g.k=clampK(g.k);g.lat=Math.max(-85,Math.min(85,g.lat));g.lng=((g.lng+540)%360+360)%360-180;const t=still?0:ms;g.end=performance.now()+t;st.goal=g;E.g.pointOfView({lat:g.lat,lng:g.lng,altitude:fitAlt(el.clientWidth,el.clientHeight)/g.k},t);kick()};
  const level=()=>p.current.is3d?goal().k:st.k;
  const fly=useCallback((lng,lat,k)=>{if(p.current.is3d)return aim({lng,lat,k},850);
    if(p.current.flatMap)return flyFlat(lng,lat,k<=1?null:st.leaf?st.leaf.least()+Math.log2(k):null,true);
    const from=[...st.rot];st.fly={from,dl:((-lng-from[0]+540)%360+360)%360-180,dp:-lat-from[1],fk:st.k,k};kick()},[]);
  /* the flat map moves by Leaflet's flyTo, except for the wheel. Its steps are evened out frame by frame around the pointer; Leaflet's own
     wheel zoom would animate the tiles by themselves, away from the markers. */
  const flyFlat=(lng,lat,z,off)=>{const m=st.leaf?.map;if(!m)return;wheelOver();setTip(null);const now=m.getCenter(),to=Math.max(m.getMinZoom(),Math.min(FLAT.most,z??m.getMinZoom())),[x,y]=off&&z!=null?flatOff():[0,0];
    lng+=360*Math.round((now.lng-lng)/360); // the nearest copy, never around the world
    const c=m._limitCenter(m.unproject(m.project([lat,lng],to).subtract([x,y]),to),to,m.options.maxBounds);st.flatGoal={z:to,end:performance.now()+1100};still?m.setView(c,to,{animate:false}):m.flyTo(c,to,{duration:1.1})};
  const zoomFlat=f=>{const m=st.leaf?.map;if(!m)return;wheelOver();const z0=m.getZoom(),from=st.flatGoal&&performance.now()<st.flatGoal.end?st.flatGoal.z:z0,z=Math.max(m.getMinZoom(),Math.min(FLAT.most,from+Math.log2(f)*1.6)),o=window.L.point(p.current.sel?flatOff():[0,0]),c=m._limitCenter(m.unproject(m.project(m.getCenter(),z0).add(o).multiplyBy(2**(z-z0)).subtract(o),z),z,m.options.maxBounds);
    st.flatGoal={z,end:performance.now()+350};still?m.setView(c,z,{animate:false}):m.flyTo(c,z,{duration:.35})};
  const wheelTo=(d,x,y)=>{const m=st.leaf.map;if(!st.want){m._stop();m._moveStart(true,false);st.want={z:m.getZoom(),now:m.getZoom(),c:m.getCenter()};leave()}Object.assign(st.want,{z:Math.max(m.getMinZoom(),Math.min(FLAT.most,st.want.z+d)),x,y});kick()};
  const wheelOver=()=>{if(st.want){st.want=null;st.leaf?.map._moveEnd(true)}};
  const wheelFlat=gap=>{const w=st.want,m=st.leaf.map,z=still||Math.abs(w.z-w.now)<.003?w.z:w.now+(w.z-w.now)*share(gap,85),o=window.L.point(w.x,w.y).subtract([cv.current.clientWidth/2,cv.current.clientHeight/2]);
    w.c=m._limitCenter(m.unproject(m.project(w.c,w.now).add(o).multiplyBy(2**(z-w.now)).subtract(o),z),z,m.options.maxBounds);w.now=z;m._move(w.c,z,{pinch:true});if(z===w.z){wheelOver();return false}return true};
  const zoom=(f,at)=>{setTip(null);if(p.current.is3d)return aim({k:goal().k*f},250);if(p.current.flatMap)return zoomFlat(f);st.fly=null;st.k=clampK(st.k*f);kick()};

  // Leaflet lives as long as the flat map is showing
  useEffect(()=>{let on=true;leafletReady.then(n=>on&&setLeaflet(n));return()=>{on=false}},[]);
  useLayoutEffect(()=>{if(!flatMap||leaflet!==1)return;const el=leaf.current,F=st.leaf=makeFlat(el,p.current.night),m=F.map,heat=flatHeat();if(heat)el.after(heat.el);st.flatFloor=undefined;
    const {sel,region}=p.current,c=sel&&ROWS_OF(sel),z=c?FLAT.city:region!=='All'?F.least()+Math.log2(REGION_K(region)):null,at=c?[c.lat,c.lng]:region!=='All'?[...CENTER[region]].reverse():null;if(at){const o=flatOff();m.setView(m.unproject(m.project(at,z).subtract(o),z),z,{animate:false})}
    m.on('move',()=>{draw();flatWarm();if(st.fading)kick()});m.on('moveend',()=>{flatWarm();kick()});
    m.on('dragstart',()=>{isDraggingRef.current=true;wheelOver();leave()});m.on('dragend',()=>{isDraggingRef.current=false});m.on('movestart',()=>{if(st.hover||p.current.tip)leave()});
    const wheel=e=>{e.preventDefault();if(isDraggingRef.current)return;const b=el.getBoundingClientRect(),d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1)*(e.ctrlKey?6:1);wheelTo(-Math.max(-160,Math.min(160,d))*.0036,e.clientX-b.left,e.clientY-b.top)};el.addEventListener('wheel',wheel,{passive:false});
    const ro=new ResizeObserver(()=>{F.fit();keep();draw()});ro.observe(el);flatWarm(true);
    return()=>{ro.disconnect();el.removeEventListener('wheel',wheel);clearTimeout(st.warming);st.want=null;st.leaf=null;isDraggingRef.current=false;m.off();m.remove();heat?.el.remove()}},[flatMap,leaflet]);
  useEffect(()=>{st.leaf?.skin(night)},[night]);
  // a panel that opens, or a window that changes, covers another part of the map: the chosen city moves to the middle of what is left
  const keep=()=>{const c=st.leaf&&sel&&ROWS_OF(sel),o=c?[sel,...flatOff(),leaf.current.clientWidth,leaf.current.clientHeight]:null,was=st.kept;st.kept=o;if(c&&was&&was[0]===sel&&was.some((v,i)=>v!==o[i]))flyFlat(c.lng,c.lat,Math.max(st.leaf.map.getZoom(),FLAT.city-1),true)};useEffect(keep);
  // attach the shared 3D Earth while the globe is showing, and rest it otherwise
  useLayoutEffect(()=>{if(!is3d)return;const box=host.current,fit=()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h||st.box&&w===st.bw&&h===st.bh)return;st.bw=w;st.bh=h;const k=st.box?st.box/E.g.pointOfView().altitude:1,a=fitAlt(w,h);st.box=a;E.g.width(w).height(h);const dpr=Math.min(window.devicePixelRatio||1,2);E.g.renderer().setPixelRatio(dpr);E.res.value={x:w*dpr,y:h*dpr};sharpness(E);E.g.pointOfView({altitude:a/clampK(k)},0);kick()};
    st.box=0;st.sig='';st.goal=null;box.append(E.el);E.g.resumeAnimation();E.g.pointOfView({lat:18,lng:20,altitude:2},0);fit();
    const ro=new ResizeObserver(fit);ro.observe(box);
    return()=>{ro.disconnect();E.c.autoRotate=false;E.g.htmlElementsData([]).pauseAnimation();E.el.remove()}},[is3d]);
  /* the handshake with OrbitControls. It also reports every wheel step as a start and an end, told apart by its state (-1 = nothing held).
     While the globe is held nothing else runs: no hover search, no tooltip, no turning, no React update. */
  useEffect(()=>{if(!is3d)return;const c=E.c,left=c._sphericalDelta,surface=E.g.renderer().domElement;
    const start=()=>{if(c.state===-1||isDraggingRef.current)return;isDraggingRef.current=true;speedRef.current={theta:0,phi:0,a:c.getAzimuthalAngle(),b:c.getPolarAngle()};c.autoRotate=false;wheelRef.current.left=0;st.goal=null;st.over=null;left?.set(0,0,0);c.dampingFactor=share(16,HOLD);if(st.hover||p.current.tip)leave()};
    const end=()=>{if(!isDraggingRef.current)return;isDraggingRef.current=false;
      // the globe carries on at the speed it was being turned, and fades out
      const v=speedRef.current,most=x=>Math.max(-1.2,Math.min(1.2,x*GLIDE*.9));c.dampingFactor=share(16,GLIDE);if(still)left?.set(0,0,0);else left?.set(0,most(v.phi),most(v.theta));
      if(st.moved>4&&p.current.spin)setSpin(false);kick()};
    // a mouse wheel moves in big steps; they are collected here and passed on in small ones, frame by frame
    const wheel=e=>{if(e.eased)return;e.preventDefault();e.stopPropagation();if(isDraggingRef.current)return;const w=wheelRef.current,d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1)*(e.ctrlKey?10:1);
      if(d*w.left<0)w.left=0;w.left=Math.max(-900,Math.min(900,w.left+Math.max(-150,Math.min(150,d))));w.x=e.clientX;w.y=e.clientY;st.goal=null;if(st.hover||p.current.tip)leave();kick()};
    c.addEventListener('start',start);c.addEventListener('end',end);E.el.addEventListener('wheel',wheel,{capture:true,passive:false});E.wheelTo=surface;
    return()=>{c.removeEventListener('start',start);c.removeEventListener('end',end);E.el.removeEventListener('wheel',wheel,{capture:true});isDraggingRef.current=false;wheelRef.current.left=0}},[is3d]);
  useEffect(()=>{if(is3d){st.settle=performance.now()+150;beacons(false)}},[is3d,cities,codes,metric,scale,focus]);
  // while a slider moves, the page calls this directly on every frame and React has nothing to do
  brush.current=(year,sim)=>{if(is3d)beacons(true,year,sim);else if(flatMap)flatWarm(true,true,year,sim)};useEffect(()=>()=>{brush.current=null},[]);
  const pinKey=pins.join();useEffect(()=>{st.pinned=new Set(pins);if(is3d){paint();spot()}},[is3d,cities,sel,pinKey]);
  useEffect(()=>{if(!is3d)return;E.onPick=e=>{st.picked=performance.now();const q=hit(e);if(q)onSel(q.c.id)};return()=>{E.onPick=null}});
  /* ----- day or night, country shading and travel arcs ----- */
  // arcs follow the filter: on for infectious codes, off for the rest; the pill overrides that until the filter changes
  const codeKey=codes.join();useEffect(()=>setArcs(infectious),[codeKey]);
  useEffect(()=>{if(!is3d)return;setSkin(E,night);
    E.onAlt=alt=>{if(alt===altRef.current)return;altRef.current=alt;tile(E,alt); // turning does not change the height, so it stops here; React hears only of the step between plain picture and tiles
      const m=labelMin(alt);if(m!==st.min){st.min=m;st.dirty=true}step(alt);warm()}; // names and cities change in steps
    return()=>{E.onAlt=null}},[is3d,night]);
  useEffect(()=>{if(!is3d||!arcs)return;const hub=HUBS.map(n=>pool.find(c=>c.name===n)),near=new Set(cities.map(c=>c.id)),col=c=>tint(scale.color(val(c,codes,metric)),.75);
    E.g.arcsData(ROUTES.map(([i,j],n)=>[hub[i],hub[j],n]).filter(([a,b])=>a&&b&&(near.has(a.id)||near.has(b.id))).map(([a,b,n])=>({aLat:a.lat,aLng:a.lng,bLat:b.lat,bLng:b.lng,gap:(n*.37)%1,color:[col(a),col(b)]})));
    return()=>{E.g.arcsData([])}},[is3d,arcs,pool,cities,codes,metric,scale]);
  useEffect(()=>{onReady(!!E);if(!E)return;setTiled(!!E.on);E.onTiles=setTiled;return()=>{E.onTiles=null}},[]);
  useEffect(()=>{if(flatMap)flatWarm(true)},[flatMap,cities,codes,metric,scale,focus]);
  useEffect(()=>{leave()},[map]);
  useEffect(()=>{kick()});
  useEffect(()=>{worldReady.then(kick);document.fonts?.ready.then(kick);const el=cv.current,ro=new ResizeObserver(()=>{draw();kick()});ro.observe(el);const wheel=e=>{e.preventDefault();const b=el.getBoundingClientRect(),d=e.deltaY*(e.deltaMode===1?16:1)*(e.ctrlKey?6:1);zoom(Math.exp(-Math.max(-160,Math.min(160,d))*.0024),[e.clientX-b.left,e.clientY-b.top])};el.addEventListener('wheel',wheel,{passive:false});return()=>{ro.disconnect();el.removeEventListener('wheel',wheel);cancelAnimationFrame(st.raf);st.raf=0}},[]);
  const toCity=c=>p.current.flatMap?flyFlat(c.lng,c.lat,Math.max(st.leaf?.map.getZoom()||0,FLAT.city),true):fly(c.lng,c.lat,Math.max(level(),p.current.is3d?Math.max(2,st.box/.75):2)),first=useRef(true);
  useEffect(()=>{if(first.current){first.current=false;if(region==='All')return}const c=CENTER[region];if(region!=='All')setSpin(false);flatMap&&region==='All'?fly(11,24,1):fly(c[0],c[1],region==='All'?1:flatMap?REGION_K(region):region==='Europe'?2.6:1.6)},[region]);
  useEffect(()=>{setTip(null);if(!sel)return;setSpin(false);const c=p.current.cities.find(c=>c.id===sel);if(c)toCity(c)},[sel]);
  const only=focus&&focus.size===1?[...focus][0]:null;useEffect(()=>{const c=only&&p.current.cities.find(c=>c.id===only);if(c){setSpin(false);toCity(c)}},[only]);

  // a story asks for a place, a look and arcs
  useEffect(()=>{if(!cmd||cmd===LASTCMD)return;LASTCMD=cmd;setSpin(!!cmd.spin&&!still);if(cmd.arcs!=null)setArcs(cmd.arcs);fly(cmd.at[0],cmd.at[1],cmd.k||1)},[cmd]);

  /* ----- pointer and keyboard ----- */
  const box=()=>cv.current.getBoundingClientRect();
  const far=(q,x,y)=>Math.hypot(q.x-x,q.y-y);
  const hit=e=>{const b=box(),x=e.clientX-b.left,y=e.clientY-b.top;if(p.current.is3d){const c=e.type&&e.pointerType!=='touch'&&st.byId?.get(st.hover)?.c;return c?{c}:nearest(x,y,e.pointerType==='touch')}let best=null,bd=1e9;
    // the flat map reaches as far as the globe: anywhere over the heat, close to a marker once the color has cleared
    if(p.current.flatMap){if(!st.leaf)return null;const wide=flatHeat()?hazeAt(altNow()):0,px=(e.pointerType==='touch'?34:24)+86*wide;for(const q of st.pts){const d=far(q,x,y);if(d>px)continue;const m=d-3*wide*(q.c.population>1e6?Math.log10(q.c.population/1e6):0);if(m<bd){bd=m;best=q}}return best}
    if(!st.near||st.nearOf!==st.pts){st.nearOf=st.pts;st.near=new Map();for(const q of st.pts){const k=Math.floor(q.x/40)*4096+Math.floor(q.y/40),o=st.near.get(k);o?o.push(q):st.near.set(k,[q])}} // the same idea on the screen, in squares of 40 pixels
    const i0=Math.floor(x/40),j0=Math.floor(y/40),close=[];for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++)close.push(...st.near.get(i*4096+j)||[]);for(const q of close){const d=far(q,x,y);if(d<Math.max(q.core+4,e.pointerType==='touch'?20:9)&&d<bd){bd=d;best=q}}return best};
  const ptr=useRef(new Map()).current;
  const point=e=>{const q=hit(e),id=q?.c.id||null;if(id===st.hover)return;st.hover=id;if(p.current.is3d)spot();cv.current.classList.toggle('hot',!!q);leaf.current?.classList.toggle('hot',!!q);if(host.current)host.current.firstChild?.querySelector('canvas')?.classList.toggle('hot',!!q);
    if(q&&p.current.spin&&!p.current.is3d&&!p.current.flatMap)setSpin(false); // the 3D globe only pauses, and turns again once the pointer leaves
    const W=cv.current.clientWidth,H=cv.current.clientHeight;const off=new DOMMatrix(getComputedStyle(cv.current.parentElement).transform).e,L=Math.max(0,-off)+8;setTip(q?{id,x:q.x+290>Math.min(W,innerWidth-off-Math.max(0,-off*2))?Math.max(L,q.x-284):q.x+20,y:Math.max(BLEED/2+8,Math.min(H-BLEED/2-300,q.y-90))}:null);kick()};
  const leave=()=>{st.over=null;if(st.hover){st.hover=null;if(p.current.is3d)spot()}setTip(null);kick()};
  const down=e=>{try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}ptr.set(e.pointerId,[e.clientX,e.clientY]);st.moved=ptr.size>1?99:0;st.fly=null;setTip(null)};
  const move_=e=>{
    if(!ptr.has(e.pointerId))return point(e);
    const a=ptr.get(e.pointerId),dx=e.clientX-a[0],dy=e.clientY-a[1];
    if(ptr.size===2){const o=[...ptr].find(([i])=>i!==e.pointerId)[1],d0=Math.hypot(a[0]-o[0],a[1]-o[1]),d1=Math.hypot(e.clientX-o[0],e.clientY-o[1]);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(d0>0)zoom(d1/d0);return}
    ptr.set(e.pointerId,[e.clientX,e.clientY]);st.moved+=Math.abs(dx)+Math.abs(dy);if(st.moved>4&&spin)setSpin(false);
    const k=57.3/st.scale;st.rot=[st.rot[0]+dx*k,Math.max(-85,Math.min(85,st.rot[1]-dy*k))];kick()};
  const up=e=>{const tap=ptr.has(e.pointerId)&&st.moved<=6&&ptr.size===1;ptr.delete(e.pointerId);if(!tap)return;const pick=()=>{const q=hit(e);if(q)onSel(q.c.id)};if(!is3d)return pick();
    // onGlobeClick answers clean clicks; it ignores a click if the mouse slips by a pixel, or a very quick tap, so those are caught here
    const t=performance.now();setTimeout(()=>{if(!(st.picked>=t))pick()},60)};
  const point3=e=>{const {clientX,clientY,pointerType}=e;st.over={clientX,clientY,pointerType};if(!st.look)st.look=requestAnimationFrame(()=>{st.look=0;if(st.over&&cv.current&&(p.current.is3d||p.current.flatMap&&!st.want)&&!isDraggingRef.current)point(st.over)})}; // once per frame at most
  // 3D: globe.controls() does the dragging and pinching (see the handshake above); these only tell a tap from a drag
  const down3=e=>{if(p.current.flatMap)wheelOver();ptr.set(e.pointerId,[e.clientX,e.clientY]);st.moved=ptr.size>1?99:0;st.goal=null;setTip(null);cv.current.focus({preventScroll:true})};
  const move3=e=>{const a=ptr.get(e.pointerId);if(!a){if(e.pointerType!=='touch')point3(e);return}st.over=null;st.moved+=Math.abs(e.clientX-a[0])+Math.abs(e.clientY-a[1]);ptr.set(e.pointerId,[e.clientX,e.clientY])};
  const key=e=>{const m={ArrowLeft:[12,0],ArrowRight:[-12,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];
    if(m){e.preventDefault();setSpin(false);
      if(is3d){const g=goal(),z=Math.max(1,g.k);aim({lng:g.lng-m[0]/z,lat:g.lat-m[1]/z},180);return}
      if(flatMap){wheelOver();st.leaf?.map.panBy([-m[0]*9,m[1]*9],{duration:.18,animate:!still});return}st.fly=null;st.rot=[st.rot[0]+m[0]/st.k,Math.max(-85,Math.min(85,st.rot[1]+m[1]/st.k))];kick()}
    else if(e.key==='+'||e.key==='=')zoom(1.25);else if(e.key==='-')zoom(.8)};
  const tc=tip&&pool[INDEX.get(tip.id)],top=tc&&topOf(tc,codes);
  const tool=(n,name,fn,pressed)=>html`<button id=${pressed==null?undefined:n==='route'?'arcs-toggle':'night-toggle'} class=${n==='sun'||n==='moon'?'icon small-only':'icon'} aria-label=${name} title=${name} aria-pressed=${pressed} onClick=${fn}><${Icon} n=${n}/></button>`;
  return html`<section class="stage" aria-label="City map"><div class="world">
    ${is3d&&html`<div ref=${host} id="globe-3d" style=${{position:'absolute',inset:0}} onPointerDown=${down3} onPointerMove=${move3} onPointerUp=${up} onPointerCancel=${e=>ptr.delete(e.pointerId)} onPointerLeave=${leave}/>`}
    ${flatMap&&html`<div key="flat" class="flatbox"><div ref=${leaf} id="flat-map" onPointerDown=${down3} onPointerMove=${move3} onPointerUp=${up} onPointerCancel=${e=>ptr.delete(e.pointerId)} onPointerLeave=${leave}/></div>`}
    ${flatMap&&leaflet!==1&&html`<p class="flatwait" role="status">${leaflet?'The flat map could not load. Check your connection and reload the page, or use the globe.':'Loading the map'}</p>`}
    <canvas ref=${cv} id="globe-canvas" style=${{pointerEvents:rich?'none':'auto'}} tabIndex="0" role="img" aria-label="World map of ${cities.length} cities; smaller ones appear as you zoom in. Arrow keys move the map, plus and minus zoom. The rankings table lists the same cities." onPointerDown=${down} onPointerMove=${move_} onPointerUp=${up} onPointerCancel=${e=>ptr.delete(e.pointerId)} onPointerLeave=${leave} onKeyDown=${key}/>
    ${tc&&html`<div class=${"tip num"+(rich?" glide":"")} key=${rich?"near":tc.id} style=${{left:tip.x,top:tip.y}}><div class="row"><h3>${tc.name}</h3></div><span class="mute">${tc.country}</span>
      <div class="row"><span class="mute">Population</span><b>${short(tc.population)}</b></div><div class="row"><span class="mute">Air quality</span><${Air} v=${tc.pm25} note/></div><div class="row"><span class="mute">${codes.length>1?"Affected per 100k":"Rate per 100k"}</span><b>${int(sum(tc,codes))}</b></div>${metric==='total'&&html`<div class="row"><span class="mute">${codes.length>1?"Residents affected":"Estimated cases"}</span><b>${short(val(tc,codes,'total'))}</b></div>`}
      ${top&&html`<hr/><div class="lab">Top condition</div><b>${top.condition_name}</b><div class="row"><${Code} c=${top.icd10_code}/><span>${int(top.rate_per_100k)} per 100k</span></div>`}</div>`}</div>
    ${html`<div class="mapline">${!rich&&html`<p class="credit">Map outlines: Natural Earth</p>`}${(flatMap||is3d&&tiled)&&html`<p class="credit">${flatMap&&html`<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a> | `}${night&&CARTO_KEY?html`© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, © <a href="https://carto.com/attribution/" target="_blank" rel="noopener">CARTO</a>`:html`<a href="https://www.esri.com" target="_blank" rel="noopener">Powered by Esri</a>. Sources: Esri, Vantor, Earthstar Geographics, and the GIS User Community`}</p>`}${rich&&html`<p class="readout num" aria-hidden="true" ref=${el=>{st.read=el}}><span class="scalebar"/><span/><span/></p>`}</div>`}
    <div class="tools"><div class="stack">${tool('plus','Zoom in',()=>zoom(1.4))}${tool('minus','Zoom out',()=>zoom(1/1.4))}${tool('reset','Reset view',()=>{const c=CENTER[region];flatMap?region==='All'?fly(11,24,1):fly(c[0],c[1],REGION_K(region)):fly(c[0],c[1],1)})}</div>
      ${!flatMap&&html`<div class="stack">${tool(spin?'pause':'play',spin?'Stop rotation':'Start rotation',()=>setSpin(!spin))}${is3d&&tool(night?'sun':'moon',night?'Switch to day':'Switch to night',()=>setNight(!night),night)}${is3d&&tool('route','Flight / Spread Arcs',()=>setArcs(!arcs),arcs)}</div>`}</div>
    <div class="legend"><b>${label}</b><${Hint} k=${helpFor(metric,codes)}>${codes.length>1?metric==='rate'?'Residents affected per 100,000':'Residents affected, in total':metric==='rate'?'Rate per 100,000 residents':'Total cases'}<//><i /><div class="steps"><span>Lower Burden</span><span>Moderate</span><span>Higher Burden</span></div>${rich?metric==='rate'&&html`<div class="nums"><span>${show(scale.lo,metric)}</span><span>${show((scale.lo+scale.hi)/2,metric)}</span><span>${show(scale.hi,metric)}</span></div>`:html`<div class="nums"><span>${show(scale.a,metric)}</span><span>${show(scale.mid,metric)}</span><span>${show(scale.b,metric)}</span></div>`}
      ${note&&html`<p class="wide-only">${note}</p>`}${rich&&html`<p class="says">${metric==='rate'?'Each area shows the average rate of the cities around it.':'Each area adds up the cases of the cities around it.'} Hover or click to inspect the nearest city. Zoom in and the color clears to show every city.</p>`}${is3d&&arcs&&html`<p>Arcs are example travel links, not tracked spread.</p>`}</div>
  </section>`;
}

/* ---------- bottom ad bar ----------
   The bar itself is in index.html, with notes on where the AdSense numbers go. This slides it in, fills it and closes it. */
const AD_DELAY=1200;
function adBar(onLink){
  const bar=document.getElementById('ad-bar');if(!bar)return;
  const body=document.body,ins=bar.querySelector('ins.adsbygoogle'),unit=!!ins&&/^ca-pub-\d{8,}$/.test(ins.dataset.adClient)&&/^\d{5,}$/.test(ins.dataset.adSlot);
  let closed=false,anchor=false;try{closed=sessionStorage.getItem('ghm-ad-closed')==='1'}catch{}
  const show=on=>{bar.classList.toggle('on',on);bar.inert=!on;body.classList.toggle('ad-on',on||anchor)};
  const fill=()=>{ // asks Google for an ad; until one arrives, or if none does, the sponsor line stays
    if(!unit||bar.dataset.asked)return;bar.dataset.asked='1';
    new MutationObserver(()=>bar.classList.toggle('filled',ins.dataset.adStatus==='filled')).observe(ins,{attributes:true,attributeFilter:['data-ad-status']});
    if(!document.querySelector('script[src*="adsbygoogle.js"]')){const s=document.createElement('script');s.async=true;s.crossOrigin='anonymous';s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+ins.dataset.adClient;document.head.append(s)}
    try{(window.adsbygoogle=window.adsbygoogle||[]).push({})}catch(e){console.info('No ad:',e.message)}};
  // Google's own anchor ad takes over the bottom edge when it appears; the timeline then rises by its height instead
  const google=x=>{const now=x.dataset.anchorStatus==='displayed',h=x.offsetHeight,low=x.getBoundingClientRect().bottom>innerHeight/2;if(now&&(!h||!low))return;if(now===anchor)return;anchor=now;now?body.style.setProperty('--ad',h+'px'):body.style.removeProperty('--ad');show(!now&&!closed&&ready)};
  const look=n=>{if(n.nodeType===1&&n.matches('ins.adsbygoogle')){google(n);watch.observe(n,{attributes:true,attributeFilter:['data-anchor-status','style']})}},watch=new MutationObserver(ms=>ms.forEach(m=>m.type==='childList'?m.addedNodes.forEach(look):google(m.target)));
  if(document.querySelector('script[src*="adsbygoogle.js"]')){watch.observe(body,{childList:true});[...body.children].forEach(look)}
  let ready=false;const timer=setTimeout(()=>{ready=true;if(!closed&&!anchor){show(true);fill()}},AD_DELAY);
  const click=e=>{if(e.target.closest('.adclose')){closed=true;try{sessionStorage.setItem('ghm-ad-closed','1')}catch{}show(false)}else if(e.target.closest('a[href="#sponsor"]')){e.preventDefault();onLink()}};bar.addEventListener('click',click);
  return()=>{clearTimeout(timer);watch.disconnect();bar.removeEventListener('click',click);show(false)}
}

// the brand mark, redrawn bolder for small sizes; the large version is icon.svg
const Mark=()=>html`<svg class="mark" aria-hidden="true" viewBox="0 0 512 512" width="28" height="28"><defs><linearGradient id="mark-sea" gradientUnits="userSpaceOnUse" x1="110" y1="130" x2="400" y2="430"><stop offset="0" stop-color="#2563eb"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient><linearGradient id="mark-hand" gradientUnits="userSpaceOnUse" x1="70" y1="380" x2="450" y2="420"><stop offset="0" stop-color="#14b8a6"/><stop offset="1" stop-color="#4ade80"/></linearGradient><linearGradient id="mark-stem" gradientUnits="userSpaceOnUse" x1="240" y1="110" x2="330" y2="10"><stop offset="0" stop-color="#14b8a6"/><stop offset="1" stop-color="#4ade80"/></linearGradient><linearGradient id="mark-love" gradientUnits="userSpaceOnUse" x1="94" y1="278" x2="218" y2="402"><stop offset="0" stop-color="#4ade80"/><stop offset="1" stop-color="#14b8a6"/></linearGradient><linearGradient id="mark-man" gradientUnits="userSpaceOnUse" x1="260" y1="170" x2="370" y2="400"><stop offset="0" stop-color="#4ade80"/><stop offset="1" stop-color="#14b8a6"/></linearGradient><clipPath id="mark-ball"><circle cx="256" cy="296" r="168"/></clipPath><mask id="mark-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><path d="M0 0h512v512H0z" fill="#fff"/><path d="M312 60h200v360H340L318 250 290 170Z"/><circle cx="258" cy="178" r="9"/><g stroke="#000" stroke-width="36" stroke-linejoin="round"><path d="M79.3 398.0A204 204 0 0 0 442.4 379.0C438 366 427 365 419 374C400 402 376 422 346 434C334 439 323 441 312 442C328 437 340 430 344 420C347 409 338 403 326 406C304 412 284 412 262 416C240 420 226 432 204 436C162 442 112 426 79.3 398.0Z"/><path d="M226 172C252 222 286 250 326 252C362 252 388 232 404 202C423 256 412 304 392 336C374 362 366 386 370 416C334 396 311 362 312 322C313 288 250 262 226 172Z"/><circle cx="330" cy="190" r="38"/><circle cx="156" cy="340" r="62"/></g></mask><mask id="mark-rim" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><path d="M0 0h512v512H0z" fill="#fff"/><path d="M240 104C238 62 262 26 306 12C314 9 322 13 325 21L334 44C336 51 332 57 325 58C296 63 278 80 276 104C264 101 252 101 240 104Z" stroke="#000" stroke-width="0"/></mask><mask id="mark-gap" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><path d="M0 0h512v512H0z" fill="#fff"/><path d="M79.3 398.0A204 204 0 0 0 442.4 379.0C438 366 427 365 419 374C400 402 376 422 346 434C334 439 323 441 312 442C328 437 340 430 344 420C347 409 338 403 326 406C304 412 284 412 262 416C240 420 226 432 204 436C162 442 112 426 79.3 398.0Z" stroke="#000" stroke-width="23.4"/></mask><mask id="mark-heart" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><path d="M0 0h512v512H0z" fill="#fff"/><path d="M156 317.26C148.62 308.29 140.42 304 133.04 304C122.38 304 115.0 315.7 115.0 332.08C115.0 352.36 135.5 368.74 156 382C176.5 368.74 197.0 352.36 197.0 332.08C197.0 315.7 189.62 304 178.96 304C171.58 304 163.38 308.29 156 317.26Z"/></mask></defs><path class="rim" mask="url(#mark-rim)" d="M67.6 350.0A196 196 0 1 1 448.4 333.4" fill="none" stroke="url(#mark-sea)" stroke-width="30"/><path class="land" mask="url(#mark-cut)" clip-path="url(#mark-ball)" d="M416.1 367.8Q403.7 395.3 414.4 364.6Q425.2 333.8 425 312.1Q424.8 290.4 421.4 286Q418 281.6 408.8 285.7Q399.6 289.8 388 274.6Q376.4 259.4 376.1 228.6Q375.8 197.9 383 194.6Q390.2 191.4 399 199.8Q407.9 208.2 407.7 205.5Q407.6 202.7 412.1 210.9Q416.5 219.1 425.1 252Q433.6 284.8 431 312.6Q428.4 340.3 416.1 367.8ZM364 155.7Q378.7 167.1 388.7 179.2Q398.7 191.4 387.4 181.2Q376.1 171.1 384.7 179.9Q393.3 188.7 384.8 181.7Q376.2 174.7 377.8 184.8Q379.5 194.9 374.7 195.2Q369.9 195.4 364.6 187.9Q359.4 180.4 363.5 178.7Q367.5 177 361.3 172Q355 167.1 355.3 161.4Q355.5 155.7 351.1 151.8Q346.7 147.8 352.6 150.2Q358.5 152.6 335.9 140.3Q313.4 127.9 331.4 136.2Q349.3 144.4 364 155.7ZM165.5 143.1Q160.5 145.8 179.9 136.6Q199.3 127.4 196.8 129.5Q194.2 131.5 197.9 130.9Q201.6 130.3 203.8 132.8Q206 135.4 211.7 135.8Q217.5 136.2 221.6 133.3Q225.7 130.4 226.1 133.5Q226.5 136.7 229 134.9Q231.6 133.2 232.3 135.1Q233 137 219.7 143.1Q206.4 149.3 213.6 153.1Q220.8 156.9 221.2 161Q221.7 165 228 154.5Q234.2 143.9 240.5 147.8Q246.8 151.6 249.4 149.7Q252 147.8 260 155.6Q268 163.4 252.4 169.1Q236.7 174.9 243.3 172.3Q249.8 169.6 250.2 173Q250.7 176.3 255.7 176.7Q260.7 177.1 249.3 179.7Q237.8 182.2 229.8 190.2Q221.8 198.2 221.8 195.7Q221.8 193.2 221.7 197.9Q221.6 202.6 213.7 208Q205.7 213.4 205.5 222.2Q205.2 231 201.6 224Q198.1 216.9 186.2 217Q174.4 217.1 169.9 219.6Q165.4 222.1 162.5 229.8Q159.6 237.5 160.8 243Q162 248.4 167.7 248.6Q173.3 248.8 179.6 245Q185.9 241.3 182.2 249.6Q178.5 258 185.9 259.2Q193.3 260.4 192.2 266.7Q191.1 273.1 193.2 276.4Q195.3 279.7 203.1 280.5Q210.9 281.2 218.7 275.4Q226.6 269.7 226.5 274.9Q226.4 280.1 229.2 275.4Q232 270.6 234.5 273.1Q237.1 275.6 246.7 275.4Q256.4 275.2 263.7 282.5Q271 289.8 279.9 292.5Q288.9 295.2 289.9 301.3Q290.9 307.5 294.1 309.7Q297.3 311.9 316.5 317.9Q335.8 323.9 335.6 329.3Q335.5 334.7 330.1 341Q324.7 347.2 320 360.2Q315.3 373.1 305.7 377.4Q296 381.6 286.5 394Q276.9 406.5 271.1 405.9Q265.2 405.3 267.1 408.9Q268.9 412.5 258.8 417.3Q248.7 422 250.7 423.6Q252.7 425.3 248.6 428.3Q244.5 431.4 246.4 433.1Q248.3 434.8 243.9 440.7Q239.6 446.6 235.6 445.2Q231.6 443.8 229.4 438.6Q227.2 433.4 229.4 429.1Q231.5 424.7 229.9 425.6Q228.3 426.4 227.9 419.7Q227.5 412.9 229.5 388.3Q231.4 363.6 222.9 358.1Q214.3 352.6 206 339.6Q197.6 326.6 199.7 321.3Q201.7 316 200 313.5Q198.3 311 203.9 303.5Q209.6 296 208.3 289.1Q206.9 282.1 200.1 282.3Q193.3 282.5 187.4 274.3Q181.5 266.1 162.7 257.6Q144 249.1 140.4 229.3Q136.7 209.6 136.2 221.4Q135.7 233.3 133.8 231.1Q131.8 228.9 133 208.9Q134.1 188.9 150.3 168.1Q166.6 147.2 168.1 144.3Q169.7 141.4 167.2 142.5Q164.7 143.6 167.6 142Q170.5 140.4 165.5 143.1ZM234.8 130.9Q240.4 130.4 248.3 134Q256.2 137.6 252.3 138Q248.5 138.4 250.1 141.2Q251.7 143.9 243 142.3Q234.2 140.7 238.6 138.3Q243 135.8 236.1 133.6Q229.2 131.4 234.8 130.9ZM255.7 123.6Q262 121.4 269.3 121.6Q276.6 121.7 285.3 126.6Q294.1 131.6 289 135.4Q283.9 139.3 284.1 143.6Q284.3 147.9 277.3 145.1Q270.2 142.3 269 137.9Q267.8 133.4 263.2 130.3Q258.7 127.2 254.1 126.5Q249.5 125.7 255.7 123.6ZM235.9 471Q210.5 468.1 230.1 468.8Q249.7 469.4 249.7 466.8Q249.6 464.2 255.7 462.2Q261.8 460.2 256.8 462.5Q251.8 464.9 254.4 467.4Q257 469.9 251.1 470.7Q245.2 471.6 251.3 472.7Q257.4 473.8 286.7 468.7Q316 463.6 288.6 468.8Q261.3 473.9 235.9 471Z" fill="url(#mark-sea)"/><path d="M240 104C238 62 262 26 306 12C314 9 322 13 325 21L334 44C336 51 332 57 325 58C296 63 278 80 276 104C264 101 252 101 240 104Z" fill="url(#mark-stem)"/><path d="M79.3 398.0A204 204 0 0 0 442.4 379.0C438 366 427 365 419 374C400 402 376 422 346 434C334 439 323 441 312 442C328 437 340 430 344 420C347 409 338 403 326 406C304 412 284 412 262 416C240 420 226 432 204 436C162 442 112 426 79.3 398.0Z" fill="url(#mark-hand)"/><g fill="url(#mark-man)"><circle cx="330" cy="190" r="38"/><path mask="url(#mark-gap)" d="M226 172C252 222 286 250 326 252C362 252 388 232 404 202C423 256 412 304 392 336C374 362 366 386 370 416C334 396 311 362 312 322C313 288 250 262 226 172Z"/></g><circle cx="156" cy="340" r="62" fill="url(#mark-love)" mask="url(#mark-heart)"/></svg>`;

/* ---------- daily briefing ----------
   Headlines come from window.HEALTH_NEWS, which daily_update.py writes into data.js. Without any, nothing is drawn. */
const NEWS=(Array.isArray(window.HEALTH_NEWS)?window.HEALTH_NEWS:[]).filter(n=>n&&typeof n.title==='string'&&n.title&&/^(WHO|CDC|NIH)$/.test(n.source)&&/^https:\/\/([\w-]+\.)*(who\.int|cdc\.gov|nih\.gov)\//.test(n.url)).slice(0,12);
const dayOf=s=>{const d=/^\d{4}-\d\d-\d\d$/.test(s)?new Date(s+'T12:00:00Z'):null;return d&&!isNaN(d)?d.toLocaleDateString('en-US',{month:'short',day:'numeric',...(d.getUTCFullYear()===new Date().getFullYear()?{}:{year:'numeric'}),timeZone:'UTC'}):''};
const useWide=px=>{const m=useMemo(()=>matchMedia(`(min-width:${px}px)`),[px]),[on,setOn]=useState(m.matches);useEffect(()=>{const f=()=>setOn(m.matches);f();m.addEventListener('change',f);return()=>m.removeEventListener('change',f)},[m]);return on};
function Briefing({close}){
  const [i,setI]=useState(0),n=NEWS[i],go=k=>setI((i+k+NEWS.length)%NEWS.length);
  return html`<section class=${'news'+(close?' strip':'')} aria-label="Daily briefing"><span class="lab">Daily Briefing</span><p aria-live="polite"><b class="src" title=${{WHO:'World Health Organization',CDC:'Centers for Disease Control and Prevention',NIH:'National Institutes of Health'}[n.source]}>${n.source}</b><a href=${n.url} target="_blank" rel="noopener" title=${n.title}>${n.title}</a><time dateTime=${n.date}>${dayOf(n.date)}</time></p>
    ${NEWS.length>1&&html`<button class="icon" aria-label="Previous headline" title="Previous headline" onClick=${()=>go(-1)}><${Icon} n="left"/></button><button class="icon" aria-label="Next headline" title="Next headline" onClick=${()=>go(1)}><${Icon} n="right"/></button>`}
    ${close&&html`<button class="icon" aria-label="Hide the daily briefing" title="Hide for now" onClick=${close}><${Icon} n="x"/></button>`}</section>`;
}

/* ---------- my city ---------- */
const kmBetween=(a,b)=>{const r=Math.PI/180,s=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lng-a.lng)*r/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(s)))}; // haversine
const whereAmI=()=>new Promise((yes,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>yes({lat:p.coords.latitude,lng:p.coords.longitude}),no,{timeout:12000,maximumAge:6e5}):no({code:0}));
const WHERE_NOT={0:'This browser cannot share a location. Search for your city instead.',1:'Location is blocked for this site. Allow it in your browser’s site settings, or search for your city.',2:'Your location could not be found just now. Try again, or search for your city.',3:'Finding your location took too long. Try again, or search for your city.'};
// how a city stands among all of them: total rate against the middle city, and the share of cities with air as clean or as dirty
const RANKS=new WeakMap();
function standing(city,all){
  const codes=CODES;let r=RANKS.get(all);if(!r)RANKS.set(all,r={rate:middle(all.map(c=>sum(c,codes))),air:middle(all.map(c=>c.pm25))});
  const pct=Math.round((sum(city,codes)/r.rate-1)*100),share=f=>Math.max(1,Math.round(d3.sum(all,c=>f(c)?1:0)/all.length*100)),low=share(c=>c.pm25<=city.pm25),high=share(c=>c.pm25>=city.pm25);
  return {pct,rate:r.rate,air:r.air,airText:low<=high?low<50?`Top ${low}% healthiest air quality`:'Air close to the global median':high<50?`Among the ${high}% with the most PM2.5`:'Air close to the global median'};
}

/* one plain sentence about a city: where it stands overall, the everyday condition furthest from the middle city, and its air.
   It speaks of rates, not of a "healthier" city, because places that diagnose less also show lower rates. */
const EVERYDAY=['I25.10','I10','E11.9','J45.909','J44.9'];
function gist(city,all){
  const codes=[...ICD.keys()],me=sum(city,codes),below=Math.round(d3.sum(all,c=>sum(c,codes)<me?1:0)/all.length*100),near=Math.abs(below-50)<=5;
  const mids=(RANKS.get(all)||standing(city,all)&&RANKS.get(all)).mids??=mediansOf(all);
  const far=d3.greatest(EVERYDAY.filter(k=>mids[k]>0&&rate(city,k)>0).map(k=>({k,x:rate(city,k)/mids[k]})),o=>Math.abs(Math.log(o.x))),word=k=>{const n=ICD.get(k).name;return n==='COPD'?n:n.toLowerCase()};
  const up=far&&far.x>1.1,down=far&&far.x<.9,words=far?`${up?'higher':down?'lower':'typical'} ${word(far.k)} rates${up||down?' than the typical city':''}`:'',air=city.pm25<=5?'clean air that meets the WHO guideline':city.pm25<=15?'moderate air quality':city.pm25<=35?'elevated air pollution':'unhealthy air pollution';
  return html`${city.name} has ${near?html`a <${Hint} k="burden">disease burden<//> close to the middle`:html`a ${below>50?'higher':'lower'} <${Hint} k="burden">disease burden<//> than ${Math.max(1,Math.min(99,below>50?below:100-below))}%`} of the cities tracked here, with ${words}${!words?'':up&&city.pm25<=5||down&&city.pm25>15?' but ':' and '}${air}.`}

/* ---------- methodology and privacy ---------- */
const CONTACT='contact@globalhealthmonitor.org'; // shown publicly in the Methodology & Privacy drawer
const ABOUT=['methodology','privacy','sponsor'],aboutOf=()=>{const h=location.hash.slice(1);return ABOUT.includes(h)?h:null};
const Out=({to,children})=>html`<a href=${to} target="_blank" rel="noopener">${children}</a>`,Mail=()=>html`<a href=${'mailto:'+CONTACT}>${CONTACT}</a>`;
function About({at,updated}){
  useEffect(()=>{if(at!=='methodology')document.getElementById('about-'+at)?.scrollIntoView({block:'start'})},[at]);
  return html`<div class="prose">
    <section id="about-methodology"><h3>How the rates are made</h3>
      <p><b>Every rate on this site is a modeled estimate.</b> None is an official city count, and none was downloaded from the databases of the organizations below. Their published work sets the frame: which conditions to cover, how they are defined, and how burden broadly differs between regions.</p>
      <p>For each of ${ICD.size} ICD-10 conditions, a city starts from the typical rate of its region. That rate is adjusted for the country, chiefly for infectious disease, and then for the city. Smaller cities are modeled from nearby cities and the pattern of their country. Populations of the largest cities cover their whole metro area, so a suburb listed separately is counted only once in every total.</p>
      <p>Rates are crude, for all ages, per 100,000 residents. Earlier years are modeled curves, not records. They start from a yearly drift for each region and add what health agencies reported in the pandemic years: routine diagnoses dipped in 2020 and 2021 and then caught up, flu almost vanished, and pneumonia rose. COVID-19 itself is not one of the conditions here. The change in 2025 and 2026 is an assumption. PM2.5 values are approximate annual means, not monitor readings.</p></section>
    <section><h3>Counting each person once</h3><p>Conditions overlap. In a national US survey, about 7 in 10 people with coronary disease, heart failure or stroke also had high blood pressure. When several conditions are combined, we take that overlap out, so “residents affected” counts a person once. We assume that ${Math.round(MODEL.SHARE.heartWithBp*100)}% of people with heart disease and ${Math.round(MODEL.SHARE.diabetesWithBp*100)}% of people with type 2 diabetes also have high blood pressure, everywhere. Each single condition still shows its full rate.</p></section>
    <section><h3>Reference organizations</h3><ul>${ORGS.map(([n,u,d])=>html`<li key=${n}><${Out} to=${u}>${n}<//>: ${d}</li>`)}</ul>
      <p>None of them has reviewed or endorsed this site. City names, positions and populations come mostly from <${Out} to="https://www.geonames.org">GeoNames<//> (CC BY 4.0).</p></section>
    ${NEWS.length>0&&html`<section><h3>Daily briefing</h3><p>The headlines are collected once a day from the public news services of WHO, CDC and NIH, and each links to the original. They are separate from the modeled rates. None of these agencies is connected with this site.</p></section>`}
    <section><h3>What not to use it for</h3><p>This is an educational tool. Please do not use it for diagnosis, treatment, coding, billing or policy decisions. For official figures, go to the organizations above. For a health concern, talk with a clinician.</p></section>
    <section id="about-privacy"><h3>Privacy</h3>
      <p><b>What you give us.</b> There are no accounts. Searches and filters stay in your browser, though a filtered view or an open city shows in the page address, so it is shared if you send the link.</p>
      <p><b>Your location.</b> It is read only when you press My City and your browser asks you first. Your browser uses it to find the closest city in our list. The coordinates are not sent to us or saved.</p>
      <p><b>What your browser keeps.</b> Your pinned cities, saved views, and a copy of the site for offline use. If you close the ad bar, that is remembered until you close the tab. You can clear all of it in your browser settings.</p>
      <p><b>Analytics.</b> <${Out} to="https://www.cloudflare.com/web-analytics/">Cloudflare Web Analytics<//> counts visits and measures page speed. Cloudflare says that it does this without cookies and without fingerprinting visitors.</p>
      <p><b>Services that deliver the page.</b> The host (Render), Google Fonts, jsDelivr, unpkg and the map provider (Esri) receive your IP address and browser type, as any web server does.</p></section>
    <section><h3>Advertising and cookies</h3>
      <p>The site may show ads from Google AdSense, Carbon Ads or direct sponsors. When Google ads are shown:</p>
      <ul><li>Third-party vendors, including Google, use cookies to serve ads based on your earlier visits to this and other websites.</li>
        <li>Google’s advertising cookies let Google and its partners show you ads based on those visits.</li>
        <li>These companies may also read cookies, web beacons and IP addresses to deliver and measure ads.</li></ul>
      <p>You can turn off personalized ads in <${Out} to="https://www.google.com/settings/ads">Google Ads Settings<//>, or for many other companies at <${Out} to="https://www.aboutads.info/choices/">aboutads.info<//>. See also <${Out} to="https://policies.google.com/technologies/partner-sites">how Google uses data from sites that use its services<//>.</p>
      <p>Advertisers have no say in the figures shown here.</p></section>
    <section id="about-sponsor"><h3>Support and sponsorship</h3><p>The monitor is free to use. Ads and sponsors help pay for hosting and map images.${CONTACT?html` To sponsor it, write to <${Mail}/>.`:' Details for sponsors will be posted here.'}</p></section>
    <section><p class="mute small">${CONTACT&&html`Questions about this page or your privacy: <${Mail}/>. `}Privacy text effective December 27, 2026. The <a href="/privacy.html">full privacy policy</a> and <a href="/about.html">more about the project</a> have pages of their own. Data last updated ${when(updated)}.</p></section></div>`}

/* ---------- side panel and drawer ---------- */
const PinBtn=({id,name,pins,onPin})=>{const on=pins.includes(id);return html`<button class="icon pinb" aria-pressed=${on} aria-label=${on?`Unpin ${name}`:`Pin ${name} to compare`} title=${on?'Pinned to Compare':'Pin to Compare'} onClick=${e=>{e.stopPropagation();onPin(id)}}><${Icon} n=${on?'check':'thumb'}/></button>`};
// optional live reading from your own OpenAQ relay (window.OPENAQ_PROXY in data.js); silent when unset or failing
function LiveAir({city}){
  const [d,setD]=useState(null);
  useEffect(()=>{setD(null);if(!window.OPENAQ_PROXY)return;const a=new AbortController(),t=setTimeout(()=>a.abort(),8000);
    fetch(`${OPENAQ_PROXY}?lat=${city.lat}&lng=${city.lng}`,{signal:a.signal}).then(r=>r.ok?r.json():null).then(j=>{const v=Number(j?.pm25);if(j?.pm25!=null&&Number.isFinite(v)&&v>=0&&v<2000)setD({v,at:j.at&&!isNaN(new Date(j.at))?when(j.at):null,station:j.station?String(j.station).slice(0,60):null})}).catch(()=>{}).finally(()=>clearTimeout(t));
    return()=>{clearTimeout(t);a.abort()}},[city.id]);
  return d&&html`<p class="small"><b>Latest reading ${d.v.toFixed(1)} µg/m³</b> <span class="mute">from OpenAQ${d.station?', '+d.station:''}${d.at?', '+d.at:''}. One reading is not an annual average.</span></p>`}
// a section that stays closed, and costs nothing, until it is opened
function Fold({title,hint,children}){const [on,setOn]=useState(false);return html`<section class="fold"><button aria-expanded=${on} onClick=${()=>setOn(!on)}><b>${title}</b><span class="mute small">${hint}</span><${Icon} n="down"/></button>${on&&html`<div class="inside">${children()}</div>`}</section>`}
const TopList=({list,codes,metric,scale,label,onSel,pins,onPin})=>html`<section class="box" id="top-list"><header><div><h2>Highest burden</h2><p class="mute small">${label}, ${metric==='rate'?codes.length>1?'residents affected per 100,000':'per 100,000 residents':codes.length>1?'estimated residents affected':'estimated cases'}. Choose a city to open it on the globe.</p></div></header>
  ${list.length?html`<ol class="top10 num">${list.slice(0,10).map((c,i)=>{const v=val(c,codes,metric);return html`<li key=${c.id}><button class="hit" onClick=${()=>onSel(c.id)}><span class="mute fig">${i+1}</span><span>${c.name} <span class="mute small">${c.country}</span></span><span class="fig">${show(v,metric)}</span></button><${PinBtn} id=${c.id} name=${c.name} pins=${pins} onPin=${onPin}/></li>`})}</ol>`:html`<p class="mute">No cities to list yet.</p>`}</section>`;
function Side({onVisit,city,year,trendLabel,onShare,pins,onPin,onBrief,simOn,pool,all,codes,metric,scale,label,onSel,onCode,code,median,updated}){
  const ref=useRef(),[more,setMore]=useState(false);useEffect(()=>{if(ref.current)ref.current.scrollTop=0;setMore(false)},[city.id]);
  useEffect(()=>{const f=e=>e.key==='Escape'&&!document.querySelector('dialog[open],.tour,.menu,.sugg,.slide,.picklist,.hintbox')&&onSel(null);addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[city.id]);
  const v=val(city,codes,metric),rank=useMemo(()=>pool.some(c=>c.id===city.id)?1+d3.sum(pool,c=>val(c,codes,metric)>v?1:0):0,[pool,city,codes,metric]),set=new Set(codes),first=topOf(city,codes),air=airOf(city.pm25),pinned=pins.includes(city.id);
  const conds=[...city.conditions].sort((a,b)=>set.has(b.icd10_code)-set.has(a.icd10_code)||b.rate_per_100k-a.rate_per_100k),peak=conds.reduce((m,x)=>Math.max(m,x.rate_per_100k),1),odd=standout(city,median),st=standing(city,all),far=n=>n===0?'At the global median':`${Math.abs(n)}% ${n>0?'above':'below'} global median`;
  const compare=()=>{const cat=CATS.map(k=>{const cs=[...ICD.values()].filter(m=>m.category===k.id).map(m=>m.code);return {...k,v:sum(city,cs),avg:d3.mean(all,c=>sum(c,cs))}}),max=d3.max(cat,k=>Math.max(k.v,k.avg))||1;
    return html`${odd&&html`<p style=${{marginBottom:18}}><span class="mute">Stands out for</span> <b>${odd.x.condition_name}</b>, ${times(odd.k)} times the middle city. <${Code} c=${odd.x.icd10_code} onPick=${onCode}/></p>`}
      <p class="mute small">Residents affected per 100,000, by category. The dark tick marks the average of all cities.</p><div class="cats num">${cat.map(k=>html`<div key=${k.id}><div class="row"><span>${k.name}</span><b>${int(k.v)}</b></div><div class="bar"><i style=${{width:k.v/max*100+'%',background:k.color}}/><u style=${{left:`calc(${k.avg/max*100}% - 1px)`}}/></div></div>`)}</div>`};
  const many=codes.length>1;
  const tier=scale.tier(v),shown=more?conds:conds.slice(0,5);
  return html`<aside class="side drawer" key="drawer" aria-label="${city.name} details"><div class="scrolly" ref=${ref}>
    <header><div><p class="lab">${city.region}</p><h2>${city.name}</h2><p class="mute">${city.country}, population ${short(city.population)}</p></div><button class="icon" aria-label="Close city details" title="Close (Esc)" onClick=${()=>onSel(null)}><${Icon} n="x"/></button></header>
    <p class="gist">${gist(city,all)}</p>
    <div class="cards"><section><p class="lab"><${Hint} k=${helpFor(metric,codes)}>${many?'Est. affected':metric==='rate'?'Rate per 100k':'Est. cases'}<//></p><p class="big">${show(v,metric)}</p><span class=${'small '+(tier==='hi'?'warn':'mute')}>${many&&metric==='rate'?'per 100k, ':''}${many&&metric==='rate'?TIER[tier].toLowerCase():TIER[tier]+' burden'}</span></section>
      <section><p class="lab">Most common</p>${first?html`<p class="mid">${first.condition_name}</p><${Code} c=${first.icd10_code} onPick=${onCode} bare/>`:html`<p class="mid">None in this filter</p>`}</section>
      <section><p class="lab"><${Hint} k="air">Air quality<//></p><p class="mid">${air[1]}</p><span class="small mute">PM2.5 <span class="fig">${+city.pm25.toFixed(1)}</span></span></section></div>
    <p class="mute small ranked">${label}${rank?`: No. ${int(rank)} of ${int(pool.length)} cities, highest first`:': outside this filter'}.${simOn?html` <b>Simulated projection.</b>`:''}</p>
    ${many&&html`<p class="once"><b>${inWords(sum(city,codes),codes)}</b> ${inWords(sum(city,codes),codes).startsWith('About 1 in')?'has':'have'} at least one of these conditions. Each person is counted once.</p>`}
    <div class="actions"><button aria-pressed=${pinned} id="pin-city" onClick=${()=>onPin(city.id)}><${Icon} n=${pinned?'check':'thumb'}/>${pinned?'Pinned':'Pin to Compare'}</button><button id="share-city" onClick=${()=>onShare(city.id)}><${Icon} n="link"/>Copy Link</button><button id="brief-city" onClick=${()=>onBrief(city.id)}><${Icon} n="printer"/>Print Brief</button></div>
    <${LiveAir} city=${city}/><hr/>
    <${F.TrendBlock} line=${lineOf(city,codes)} last=${simOn&&year===NOW?sum(city,codes):null} codes=${codes} name=${trendLabel} place=${city.name} year=${year} height=${180}/><hr/>
    <div class="sheethead"><h3>${more?`All ${conds.length} conditions`:'Top five conditions'}</h3><span class="lab"><${Hint} k="rate">Per 100,000<//></span></div>
    <ul class="conds">${shown.map(x=>html`<li key=${x.icd10_code} class=${code===x.icd10_code?'on':''}><details><summary><span class="nm">${x.condition_name} <span class="cd">${x.icd10_code}</span>${more&&ICD.get(x.icd10_code).formal!==x.condition_name&&html`<small>${ICD.get(x.icd10_code).formal}</small>`}</span><span class="fig">${int(x.rate_per_100k)}</span><i style=${{width:Math.max(.5,x.rate_per_100k/peak*100)+'%'}}/></summary>
      <dl><div><dt>${ICD.get(x.icd10_code).yearly?'Cases a year':'Cases'}</dt><dd class="fig">${short(x.cases_total)}</dd></div><div><dt>Daily change</dt><dd class="fig">${signed(x.daily_change_pct)}</dd></div></dl><p class="mute small">${x.icd10_chapter}. ${x.source}.</p><button class="link" onClick=${()=>onCode(x.icd10_code)}>Map this condition</button></details></li>`)}</ul>
    <p class="mute small lapse">The small codes are <${Hint} k="icd">ICD-10<//> labels. These rows <${Hint} k="overlap">overlap<//>: one resident often has several, such as high blood pressure and heart disease. They add up to more than the residents affected.</p>
    ${conds.length>5&&html`<button class="link more" id="all-conditions" aria-expanded=${more} onClick=${()=>setMore(!more)}>${more?'Show only the top five':`View all ${conds.length} clinical ICD-10 codes`}</button>`}
    <section class="versus" aria-label="Compared with the global median"><p class="lab"><${Hint} k="median">vs. Global Median<//></p><dl><div><dt><${Hint} k="burden">Overall disease burden<//></dt><dd>${far(st.pct)}</dd></div><div><dt>PM2.5</dt><dd>${st.airText}<small>${+city.pm25.toFixed(1)} vs. ${+st.air.toFixed(1)} µg/m³</small></dd></div></dl></section>
    <${F.Overlap} parts=${overlapOf(city)} place=${city.name}/>
    <${F.Twins} city=${city} all=${all} onVisit=${onVisit}/>
    <${Fold} title="Compared with other cities" hint="By category">${compare}<//>
    <${Fold} title="City facts" hint="Cases, change, air">${()=>html`<dl class="facts"><div><dt>${metric==='rate'?codes.length>1?'Residents affected':'Estimated cases':'Per 100,000 residents'}</dt><dd>${metric==='rate'?short(val(city,codes,'total')):int(sum(city,codes))}</dd></div><div><dt>Daily change</dt><dd>${signed(move(city,codes))}</dd></div><div><dt>Latitude</dt><dd>${city.lat.toFixed(2)}</dd></div><div><dt>Longitude</dt><dd>${city.lng.toFixed(2)}</dd></div></dl>
      <div class="airbar" aria-hidden="true"><i style=${{left:Math.min(100,Math.sqrt(city.pm25/100)*100)+'%'}}/></div><p class="mute small">PM2.5 is ${city.pm25<=5?'within':(city.pm25/5).toFixed(1).replace('.0','')+' times'} the WHO annual guideline of 5 µg/m³. Modeled annual mean, not a monitor reading.</p>`}<//>
    <section class="cite"><p class="lab">Sources</p><p>${F.srcOf(city.conditions.map(x=>x.source)).join('; ')}. PM2.5 guideline: WHO, 2021. These are not official city statistics.</p><p>Updated ${when(updated)}.</p></section></div></aside>`;
}
const past=(c,codes,y)=>{const src=y===NOW&&!c.how.year?c:today(c);return residentsOf(src.r.map((x,i)=>x*levelOf(c.region,i,y)),codes)};
const YEARS=d3.range(FIRST,NOW+1),lineOf=(c,codes)=>{const b=today(c);return YEARS.map(y=>past(b,codes,y))}; // the baseline line: a what-if projection never changes the badge
/* the same line for many cities together, weighted by population. The curves differ by region only, so each city's rates are scaled in place. */
const lineOfAll=(cities,codes)=>{const once=solo(cities),pop=d3.sum(once,c=>c.population)||1,buf=new Float64Array(CODES.length),use=codes.map(k=>IX[k]);
  return YEARS.map(y=>{const G={};let t=0;for(const c of once){const g=G[c.region]??=CODES.map((_,i)=>levelOf(c.region,i,y)),b=today(c);for(const i of use)buf[i]=b.m[b.o+i]*g[i];t+=residentsOf(buf,codes)*c.population}return t/pop})};
const standout=(c,median)=>{let n=0,at=null;const r=c.r;for(let i=0;i<CODES.length;i++){const m=median[CODES[i]],x=r[i];if(m>0&&x>=50&&x/m>1.15&&x/m>n){n=x/m;at=CODES[i]}}return at&&{x:headOf(c,at),k:n}};

/* ---------- charts ---------- */
/* a rate in everyday words. Several conditions together are already counted per person, so "1 in 2 residents" holds for them too.
   A yearly condition such as flu says "a year". */
const round2=n=>n<10?Math.round(n):+n.toPrecision(2);
const inWords=(rate,codes)=>{
  if(!(rate>0))return 'None in the model';const yearly=codes.every(k=>ICD.get(k)?.yearly)?' a year':'',n=1e5/rate;
  return n<3.5?`About ${round2(rate/1e4)} in 10 residents${yearly}`:rate<1?`Fewer than 1 in 100,000 residents${yearly}`:`About 1 in ${int(round2(n))} residents${yearly}`};
const axisWords=codes=>codes.length>1?'Residents affected per 100,000':'People affected per 100,000 residents';
function Tip({active,payload,label,metric,sum:tot,suffix='',codesOf}){
  if(!active||!payload?.length)return null;const src=payload[0].payload.lead||{},total=d3.sum(payload,p=>p.value),say=codesOf&&metric==='rate';
  return html`<div class="ctip num"><b>${label==null?payload[0].payload.name:label}</b>${say&&html`<p class="plainly">${inWords(total,Object.values(codesOf).flat())}</p>`}${payload.map(p=>{const l=src[p.dataKey];return html`<div key=${p.dataKey}><div class="row"><span><i class="sw" style=${{background:p.color||p.fill}}/>${p.name}</span><b>${show(p.value,metric)}${suffix}</b></div>${l&&html`<div class="lead">Mostly ${low(l.n)}</div>`}</div>`})}${tot&&payload.length>1&&html`<div class="row"><span>Total</span><b>${show(total,metric)}</b></div>`}</div>`;
}
const Keys=({items})=>html`<ul class="keys">${items.map(([n,c])=>html`<li key=${n}><i class="sw" style=${{background:c}}/>${n}</li>`)}</ul>`;
const axis={stroke:MUTE,tickLine:false,axisLine:{stroke:GRID}};
function StackBars({data,cats,metric,height,onPick,w=122}){
  const codesOf=Object.fromEntries(cats.map(k=>[k.id,k.codes])),words=metric==='rate'?axisWords(cats.flatMap(k=>k.codes)):cats.flatMap(k=>k.codes).length>1?'Estimated residents affected':'Estimated cases';
  return html`<${R.ResponsiveContainer} width="100%" height=${height+24}><${R.BarChart} layout="vertical" data=${data} margin=${{top:0,right:18,left:0,bottom:20}} barSize=${17}>
    <${R.CartesianGrid} horizontal=${false} stroke=${GRID}/><${R.XAxis} type="number" ...${axis} tickFormatter=${tick} tickCount=${5} label=${{value:words,position:"insideBottom",offset:-14,fill:MUTE,fontSize:12}}/><${R.YAxis} type="category" dataKey="name" width=${w} interval=${0} ...${axis}/>
    <${R.Tooltip} cursor=${{fill:'#0f172a0a'}} wrapperStyle=${{zIndex:5}} content=${p=>html`<${Tip} ...${p} metric=${metric} codesOf=${codesOf} sum/>`}/>
    ${cats.map((k,i)=>html`<${R.Bar} key=${k.id} dataKey=${k.id} name=${k.name} stackId="a" fill=${k.color} stroke="#fff" strokeWidth=${1} radius=${0} isAnimationActive=${false} style=${onPick?{cursor:'pointer'}:null} onClick=${onPick?d=>onPick(d.id):undefined}/>`)}<//><//>`;
}
const conditionRows=(cities,codes)=>codes.map(k=>{const v=cities.map(c=>[rate(c,k),c]).sort((a,b)=>a[0]-b[0]);if(!v.length)return null;const n=v.map(x=>x[0]);return {m:ICD.get(k),n,med:d3.median(n),lo:d3.quantile(n,.1),hi:d3.quantile(n,.9),max:v[v.length-1],src:'Modeled (ref. '+ICD.get(k).ref+')'}}).filter(Boolean).sort((a,b)=>b.med-a.med);
function Distribution({all,code,onCode}){
  const [tip,setTip]=useState(null),[more,setMore]=useState(false),rows=more?all:all.slice(0,8);
  const x=v=>Math.max(0,Math.min(100,Math.log10(Math.max(1,v))/5*100));
  const at=(e,r)=>setTip({r,x:Math.min(e.clientX+16,innerWidth-336),y:Math.min(e.clientY+14,innerHeight-250)});
  return html`<div class="dist num" onPointerLeave=${()=>setTip(null)}><div class="axis"><span>Condition</span><span>Code</span><span class="ax sv">${['1','10','100','1K','10K','100K'].map(t=>html`<span key=${t}>${t}</span>`)}</span><span class="r">Typical city</span></div>
    ${rows.map(r=>html`<button key=${r.m.code} class=${code===r.m.code?'on':''} onClick=${()=>onCode(r.m.code)} onPointerMove=${e=>at(e,r)} aria-label="${r.m.name}, ICD-10 ${r.m.code}, median ${int(r.med)} per 100,000"><span class="nm"><span class="dot" style=${{background:CAT[r.m.category].color}}/>${r.m.name}</span><${Code} c=${r.m.code}/><span class="sv"><svg class="st" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="100" y1="13" y2="13" stroke=${GRID} vector-effect="non-scaling-stroke"/><rect x=${x(r.lo)} width=${Math.max(.4,x(r.hi)-x(r.lo))} y="7" height="12" fill=${CAT[r.m.category].color} opacity=".32"/><path d=${[...new Set(r.n.map(v=>x(v).toFixed(1)))].map(v=>`M${v} 8V18`).join('')} stroke=${CAT[r.m.category].color} opacity=".75" vector-effect="non-scaling-stroke"/><line x1=${x(r.med)} x2=${x(r.med)} y1="2" y2="24" stroke="#0f172a" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg></span><b class="r md">${int(r.med)}</b></button>`)}
    ${tip&&html`<div class="ctip float num" style=${{left:tip.x,top:tip.y}}><b>${tip.r.m.name}</b><${Code} c=${tip.r.m.code}/><p class="mute" style=${{margin:'8px 0'}}>${tip.r.m.chapter}</p><p class="plainly">${inWords(tip.r.med,[tip.r.m.code])} in the typical city</p><div class="row"><span>Typical city, per 100,000</span><b>${int(tip.r.med)}</b></div><div class="row"><span>Most cities</span><b>${int(tip.r.lo)}–${int(tip.r.hi)}</b></div><div class="row"><span>Highest, ${tip.r.max[1].name}</span><b>${int(tip.r.max[0])}</b></div><p class="mute" style=${{marginTop:8}}>${tip.r.src}</p></div>`}
    ${all.length>8&&html`<button class="btn morerows" id="all-rows" aria-expanded=${more} onClick=${()=>setMore(!more)}>${more?'Show the 8 most common':`Show all ${all.length} conditions`}</button>`}</div>`;
}
const low=t=>/^(COPD|HIV)$/.test(t)?t:t.toLowerCase().replace(/alzheimer/,'Alzheimer').replace(' & ',' and ');
function Analytics({base,region,trendLabel,year,all,list,regional,codes,cat,code,label,metric,onOpen,onCode}){
  const [end,setEnd]=useState('high');
  const inCat=useMemo(()=>CATS.map(k=>({...k,codes:codes.filter(c=>ICD.get(c).category===k.id)})).filter(k=>k.codes.length),[codes]);
  const lead=cs=>k=>{let b=null;for(const c of k.codes){const v=d3.sum(cs,x=>rate(x,c)*x.population);if(!b||v>b.v)b={v,c}}const x=cs[0]&&headOf(cs[0],b.c);return x&&[k.id,{c:b.c,n:x.condition_name,s:x.source}]};
  const leads=cs=>Object.fromEntries(inCat.map(lead(cs)).filter(Boolean));
  /* someone with conditions of two kinds is shared between their colors, so the length of a bar is the number of residents, each counted once */
  const shared=(o,whole)=>{const t=d3.sum(inCat,k=>o[k.id]);if(t>0)for(const k of inCat)o[k.id]*=whole/t;return o};
  const bars=(end==='high'?list.slice(0,12):list.slice(-12).reverse()).map(c=>({id:c.id,name:c.name,lead:leads([c]),...shared(Object.fromEntries(inCat.map(k=>[k.id,val(c,k.codes,metric)])),val(c,codes,metric))}));
  const regions=REGIONS.map(r=>{const cs=solo(all.filter(c=>c.region===r)),pop=d3.sum(cs,c=>c.population);return {name:r,lead:leads(cs),...shared(Object.fromEntries(inCat.map(k=>[k.id,d3.sum(cs,c=>val(c,k.codes,'total'))])),d3.sum(cs,c=>val(c,codes,'total'))*(metric==='rate'?1e5/pop:1))}}).filter(r=>inCat.some(k=>r[k.id])).sort((a,b)=>d3.sum(inCat,k=>b[k.id]-a[k.id]));
  const ck=inCat.map(k=>[k.name,k.color]),much=metric==='rate'?'rates':'number of cases';
  /* the headline of each chart is worked out from the figures on screen, so it stays true for every filter and year */
  const biggest=regions.map(r=>d3.greatest(inCat,k=>r[k.id])),topCat=d3.greatest(d3.rollups(biggest,v=>v.length,k=>k.id),x=>x[1]),A=regions[0],Z=regions[regions.length-1];
  const regionLine=!A?'No region to compare':inCat.length>1?`${A.name} has the highest ${metric==='rate'?'combined rates':'number of cases'}, and ${low(CAT[topCat[0]].name)} ${topCat[0]==='Infectious'?'are':'is'} the biggest part in ${topCat[1]===regions.length?'every region':`${topCat[1]} of ${regions.length} regions`}`:`${metric==='total'?'The number of cases is':codes.length===1?ICD.get(codes[0]).name+' rates are':'Rates in this group are'} highest in ${A.name}${Z!==A?` and lowest in ${Z.name}`:''}`;
  const home=d3.greatest(d3.rollups(bars.map(b=>list.find(c=>c.id===b.id).country),v=>v.length,c=>c),x=>x[1]);
  const cityLine=bars.length<2?`${bars[0]?.name||'No city'} on its own`:`${bars[0].name} has the ${end==='high'?'highest':'lowest'} ${much}${home[1]>=4||home[1]===bars.length?`, and ${home[1]===bars.length?'all':home[1]} of these ${bars.length} cities are in ${/^(United|Netherlands|Philippines|Dominican Rep)/.test(home[0])?'the ':''}${home[0]}`:''}`;
  const rows=useMemo(()=>conditionRows(regional,cat==='All'?CODES:CODES.filter(k=>ICD.get(k).category===cat)),[regional,cat]),spread=rows.filter(r=>r.lo>=5).map(r=>({n:r.m.name,k:r.hi/r.lo})),most=d3.greatest(spread,x=>x.k),least=d3.least(spread,x=>x.k);
  const spreadLine=most&&most!==least?`${most.n} differs most: it is ${most.k>=100?'more than 100':round2(most.k)} times as common in the most affected cities as in the least affected. ${least.n} ${least.k<2.5?'is much the same everywhere':'differs least'}.`:rows.length===1?`In the typical city, ${inWords(rows[0].med,[rows[0].m.code]).toLowerCase()} are affected.`:'Longer bands mean bigger differences between cities.';
  const line=useMemo(()=>lineOfAll(base,codes),[base,codes]),parts=useMemo(()=>{const once=solo(regional),p=d3.sum(once,c=>c.population)||1,t={any:0,alone:0,heart:0,sugar:0,rest:0};for(const c of once){const o=overlapOf(c);for(const k in t)t[k]+=o[k]*c.population/p}return t},[regional]),place=region==='All'?'these cities':region;
  const it=codes.length===1?low(label.replace(/, \d{4}$/,'')):null,plain=label.replace(/, \d{4}$/,'').replace(/^All c/,'all c');
  return html`<div class="view"><p class="intro">What the figures say about ${codes.length===1?it:low(plain)}${year<NOW?` in ${year}`:''}, in plain words. All numbers are modeled estimates, not official counts. Point at any chart, or tap it, for the details.</p>
    <${F.Insights} ...${{regions,inCat,codes,metric,year,regional,label}}/>
    <div class="charts">
    <section class="box"><header><div><p class="over">By region</p><h2>${it?`Which Regions Have the Most ${ICD.get(codes[0]).name}?`:'Which Regions Carry the Highest Health Burden?'}</h2><p class="answer">${regionLine}.</p><p class="mute small">${codes.length>1?'Longer bars mean more residents affected, each counted once. The colors show which conditions weigh most; someone with two kinds is shared between them.':'Longer bars mean more people affected.'}</p></div></header>
      <${Keys} items=${ck}/><${StackBars} data=${regions} cats=${inCat} metric=${metric} height=${regions.length*66+40}/></section>
    <section class="box"><header><div><p class="over">City by city</p><h2>${it?`Where Is ${ICD.get(codes[0]).name} ${end==='high'?'Most':'Least'} Common?`:`Which Cities Have the ${end==='high'?'Highest':'Lowest'} ${metric==='rate'?'Rates':'Number of Cases'}?`}</h2><p class="answer">${cityLine}.</p><p class="mute small">The ${bars.length} cities at this end of the list. Select a bar to open that city.</p></div><div class="seg"><button aria-pressed=${end==='high'} onClick=${()=>setEnd('high')}>Highest</button><button aria-pressed=${end==='low'} onClick=${()=>setEnd('low')}>Lowest</button></div></header>
      <${Keys} items=${ck}/><${StackBars} data=${bars} cats=${inCat} metric=${metric} height=${bars.length*33+40} onPick=${onOpen}/></section></div>
    <div class="charts"><section class="box" id="trend"><${F.TrendBlock} full line=${line} codes=${codes} name=${trendLabel} place=${region==='All'?'All regions together':region} year=${year} height=${300}/></section>
      <section class="box" id="overlap"><${F.Overlap} full parts=${parts} place=${place}/></section></div>
    <${F.AirScatter} ...${{list,year}} onOpen=${onOpen}/>
    <section class="box wide"><header><div><p class="over">Condition by condition</p><h2>How Much Does It Depend on Where You Live?</h2><p class="answer">${spreadLine}</p><p class="mute small">Each row is a condition and each colored tick a city. The dark line is the typical city. Every step to the right means ten times more people. Select a row to see it on the map.</p></div></header>
      <${Distribution} all=${rows} code=${code} onCode=${onCode}/></section>
    <div class="charts"><${F.Chapters} ...${{list,codes,label}} onCode=${onCode}/><${F.Scatter} ...${{list,codes,label}} onOpen=${onOpen}/></div></div>`;
}

/* ---------- table ---------- */
const AZ=new Intl.Collator('en').compare,TH={total:HELP.cases,pm:HELP.air,top:'The most common condition in this city, among those shown.'};
function Table({list,codes,metric,label,pins,onPin,onExport,onOpen,onCode,nomatch}){
  const [sort,setSort]=useState(null),s=sort||{k:metric,d:-1};useEffect(()=>setSort(null),[metric]);
  const rows=useMemo(()=>list.map((c,i)=>{const t=topOf(c,codes);return {c,rank:i+1,name:c.name,total:val(c,codes,'total'),rate:sum(c,codes),pm:c.pm25,t,top:t?.condition_name||''}}),[list,codes]);
  const hits=useMemo(()=>[...rows].sort((a,b)=>{const x=a[s.k],y=b[s.k];return s.d*(typeof x==='string'?AZ(x,y):x-y)||a.rank-b.rank}),[rows,s.k,s.d]);
  const box=useRef(),pg=F.usePages(hits,()=>{const b=box.current?.getBoundingClientRect();if(b&&b.top<0)scrollTo({top:scrollY+b.top-170,behavior:'auto'})});
  const cols=[['rank','Rank'],['name','City & Country'],metric==='total'?['total',codes.length>1?'Residents Affected':'Estimated Cases',1]:['rate',codes.length>1?'Residents Affected / 100k':'Rate / 100k',1],['top','Leading Condition',0,'c-top'],['pm',html`Air Quality <span style=${{textTransform:'none'}}>PM2.5</span>`,1]];
  return html`<div class="view"><p class="intro" aria-live="polite">${int(list.length)} ${list.length===1?'city':'cities'} ranked by ${label.replace(/^All c/,'all c')}, highest first. Select a row to open that city, or a column title to sort by it.</p>
    <div class="tablebox" ref=${box}>${hits.length?html`<table class="rank num"><thead><tr>${cols.map(([k,n,r,cl])=>html`<th key=${k} title=${k==='rate'?HELP[helpFor(k,codes)][0]:TH[k]} class=${[r?'r':'',cl||''].join(' ').trim()} aria-sort=${s.k===k?(s.d>0?'ascending':'descending'):undefined}><button onClick=${()=>setSort({k,d:s.k===k?-s.d:r?-1:1})}>${n}${s.k===k?(s.d>0?' ↑':' ↓'):''}</button></th>`)}</tr></thead>
    <tbody>${pg.rows.map(r=>{const a=airOf(r.pm);return html`<tr key=${r.c.id} onClick=${()=>onOpen(r.c.id)}><td>${r.rank}</td><td><div class="pinrow"><${PinBtn} id=${r.c.id} name=${r.name} pins=${pins} onPin=${onPin}/><div><button class="nmb">${r.name}</button> <span class="mute small">${r.c.country}</span><div class="mute small also">${r.top}</div></div></div></td><td class="r"><b>${int(metric==='total'?r.total:r.rate)}</b></td><td class="c-top">${r.t&&html`<div class="cx"><span>${r.t.condition_name}</span><${Code} c=${r.t.icd10_code} onPick=${onCode} bare/></div>`}</td><td class="r">${+r.pm.toFixed(1)}<span class=${'aq'+(/a2|a3/.test(a[2])?' hot':'')}>${a[1]}</span></td></tr>`})}</tbody></table><${F.Pager} ...${pg}/>`:html`<${NoMatch} ...${nomatch}/>`}</div>
    ${hits.length>0&&html`<div class="acts"><span class="mute small">Want everything? Population, daily change and sources are in each city’s profile and in the download.</span><button class="btn" onClick=${()=>onExport('csv',hits.map(r=>r.c))}><${Icon} n="download"/>CSV</button><button class="btn" onClick=${()=>onExport('json',hits.map(r=>r.c))}><${Icon} n="download"/>JSON</button></div>`}</div>`;
}

/* ---------- saving files ---------- */
const saver={fn:null};(async()=>{try{saver.fn=await window.claude?.use?.('downloads')}catch{}})();
// 'saved', 'declined' or 'blocked'
async function saveFile(filename,data,type){
  const blob=data instanceof Blob?data:new Blob([data],{type});
  if(saver.fn)try{await saver.fn.save({filename,data:blob});return 'saved'}catch(e){return e?.code==='declined'?'declined':'blocked'}
  if(window.claude?.use)return 'blocked';
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);return 'saved'}

/* ---------- app ---------- */
const S={lineOf,lineOfAll,YEARS,overlapOf,signed,inWords,axisWords,round2,low,City,rate,solo,Hint,Pick,kmBetween,times,html,R,Icon,Code,Empty,Keys,Tip,Badge,CATS,CAT,ICD,REGIONS,NOW,int,short,tick,show,sum,val,past,fold,when,axis,GRID,MUTE,topOf,standout,FIRST,SITE,Air,airOf,today,linkOf,slugsFor,copyText,median:{}};
const Analysis=withCharts(Analytics,480),F=makeFeatures(S);for(const [k,h] of [['TrendBlock',300],['Overlap',260],['Compare',420]])F[k]=withCharts(F[k],h);
/* the plain pages of the site, and the introduction written in index.html, which moves under the globe once the app has drawn */
const PAGES=[['/guides.html','Guides'],['/glossary.html','Glossary'],['/about.html','About'],['/contact.html','Contact'],['/privacy.html','Privacy']];
const INTRO=document.getElementById('about-monitor');
function Intro(){const ref=useRef();useLayoutEffect(()=>{ref.current.append(INTRO);return()=>INTRO.remove()},[]);return html`<div ref=${ref}/>`}
const VIEWS=[['globe','globe','Globe'],['analytics','chart','Analysis'],['rankings','list','Rankings']];
const viewOf=()=>{const h=location.hash.slice(1);return VIEWS.some(v=>v[0]===h)?h:null},wantsCompare=()=>location.hash==='#compare';
// how the long menus are divided
const SHELVES=[['Chronic conditions',['Cardiovascular','Metabolic']],['Infectious & respiratory',['Respiratory','Infectious']],['Mental & neurological',['Neurological/Mental Health']]];
// one-click starting points; "go" returns the filters, the look of the map and one sentence about what is on screen
const STORIES=[
  {id:'heart',name:'Heart Health Hotspots',cat:'Cardiovascular',arcs:false,text:r=>`${r} has the highest modeled rates of heart and circulation disease. Deeper red means higher.`},
  {id:'air',name:'Air Pollution & Asthma',code:'J45.909',arcs:false,text:()=>'Asthma is diagnosed more in richer places, so the red areas do not simply follow dirty air.',act:'See the PM2.5 chart'},
  {id:'sugar',name:'10-Year Diabetes Trend',code:'E11.9',arcs:false,play:true,text:()=>'Type 2 diabetes from 2015 to 2026: a dip in 2020, when checkups were missed, then a rebound. The curve is modeled, not a record.'},
  {id:'routes',name:'Global Infectious Routes',cat:'Infectious',arcs:true,spin:true,text:r=>`Infectious rates are highest in ${r}. Arcs are example travel links, not tracked spread.`}];
// the globe or the flat map; links and browser history from before the two 3D looks became one still open
const mapOf=m=>m==='flat'?'flat':'globe';
/* ---------- guided tour ----------
   Opens by itself once, on a first visit, and any time from "Take a 30-Second Tour" in the Tools menu. The browser remembers that it was
   finished or closed. Where nothing can be remembered (storage blocked), it never opens by itself, or it would come back on every visit. */
const TOUR_KEY='ghm_tour_seen_v2',TOUR_WAIT=900,TOUR_GIVE_UP=20000;
const tourSeen=()=>{try{return localStorage.getItem(TOUR_KEY)==='true'}catch{return true}};
const rememberTour=()=>{try{localStorage.setItem(TOUR_KEY,'true')}catch{}};
// what each step points at, its title and its text; "phone" is what differs where the menus are folded away, "touch" what differs without a mouse
const TOUR=[
  {at:'.stage',name:'The 3D Satellite Globe & Heatmap',text:'Drag to spin the Earth and scroll to zoom. From space, the thermal map highlights regional health patterns; zoom closer to reveal 8,000+ individual cities.',touch:'Drag to spin the Earth and pinch to zoom. From space, the thermal map highlights regional health patterns; zoom closer to reveal 8,000+ individual cities.'},
  {at:'.find,.mine',name:'Search & “My City” Snapshot',text:'Search any city, everyday health condition, or ICD-10 code—or click My City to fly straight to your hometown and see its health scorecard.',phone:'Search any city, everyday health condition, or ICD-10 code—or tap the target icon (My City) to fly straight to your hometown and see its health scorecard.'},
  {at:'.frow>*,#open-filters',name:'Plain-English Filters & Map Modes',text:'Filter by Category, specific condition, region, or switch between the 3D Globe, Flat Map, and Day/Night satellite views.'},
  {at:'.dock',name:'2015–2026 Historical Timeline',text:'Scrub or press Play on the timeline to watch how rates shifted from 2015 through 2026—and see whether your city’s trend is dropping or rising. Earlier years are modeled.'},
  {at:'.top .tabs>button,.top .tabs>a,#tools-btn',name:'Analysis, Rankings & Glossary',text:'Switch tabs anytime to explore plain-English charts, air quality (PM2.5) correlations, city rankings, or look up medical terms in the Glossary.',phone:'Open the menu anytime to explore plain-English charts, air quality (PM2.5) correlations, city rankings, or look up medical terms in the Glossary.'}];
function Tour({step,setStep,done,phone}){
  const [r,setR]=useState(null),[size,setSize]=useState([0,0,0]),wrap=useRef(),card=useRef(),next=useRef(),s=TOUR[step],last=step===TOUR.length-1;
  const text=phone&&s.phone||matchMedia('(pointer:coarse)').matches&&s.touch||s.text;
  // Measured before the new step is drawn, so card and outline are in place from its first frame. Then checked on every frame, because the ad bar
  // or the window can move what the outline is around
  useLayoutEffect(()=>{const look=()=>{const b=[...document.querySelectorAll(s.at)].map(e=>e.getBoundingClientRect()).filter(q=>q.width&&q.height),x=d3.min(b,q=>q.left),y=d3.min(b,q=>q.top),n=b.length?{x,y,w:d3.max(b,q=>q.right)-x,h:d3.max(b,q=>q.bottom)-y}:{x:innerWidth/2,y:0,w:0,h:0};
      setR(o=>o&&['x','y','w','h'].every(k=>Math.abs(o[k]-n[k])<.5)?o:n);const c=card.current,p=wrap.current;if(c&&p)setSize(o=>{const m=[p.clientWidth,p.clientHeight,c.offsetHeight];return m.every((v,i)=>v===o[i])?o:m})};
    look();let t=requestAnimationFrame(function f(){look();t=requestAnimationFrame(f)});return()=>cancelAnimationFrame(t)},[step,phone]);
  useLayoutEffect(()=>{next.current?.focus({preventScroll:true})},[step]);
  // the card goes below its target, else above it, else inside it at the bottom; always within the space above the ad bar
  const [W,H,h]=size,w=Math.min(380,(W||innerWidth)-24),pad=12,fit=v=>Math.max(pad,Math.min(H-h-pad,v)),big=r&&r.h>H*.45,beside=r&&!big&&r.y+r.h+18+h+pad>H&&r.y-h-18<pad&&r.x+r.w+18+w+pad<=W,x=beside?r.x+r.w+18:r?Math.max(pad,Math.min(W-w-pad,big?r.x+r.w/2-w/2:r.x-6)):0;
  const y=!r?0:big?fit(Math.min(r.y+r.h,H)-h-24):r.y+r.h+18+h+pad<=H?r.y+r.h+18:fit(r.y-h-18);
  const tab=e=>{if(e.key!=='Tab')return;const b=[...e.currentTarget.querySelectorAll('button')],i=b.indexOf(document.activeElement);e.preventDefault();b[(i+(e.shiftKey?-1:1)+b.length)%b.length].focus()};
  return html`<div class="tour" ref=${wrap} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text">${r&&html`<div class="hole" style=${big?{left:r.x,top:r.y,width:r.w,height:r.h}:{left:r.x-6,top:r.y-6,width:r.w+12,height:r.h+12}}/>`}
    <div class="tcard" ref=${card} style=${{left:x,top:y,width:w,visibility:h&&r?'visible':'hidden'}} onKeyDown=${tab}>
      <div class="thead"><span class="mute small num" aria-live="polite">${step+1} of ${TOUR.length}</span><button class="icon" id="tour-x" aria-label="Close the tour" title="Close" onClick=${()=>done(false)}><${Icon} n="x"/></button></div>
      <h3 id="tour-title">${s.name}</h3><p id="tour-text">${text}</p>
      <div class="tsteps" aria-hidden="true">${TOUR.map((t,i)=>html`<i key=${i} class=${i<=step?'on':''}/>`)}</div>
      <div class="acts">${last?html`<span/>`:html`<button class="link" id="tour-skip" onClick=${()=>done(false)}>Skip</button>`}<button class="btn" id="tour-back" disabled=${!step} onClick=${()=>setStep(step-1)}>Back</button><button class="btn main" id="tour-next" ref=${next} onClick=${()=>last?done(true):setStep(step+1)}>${last?'Start Exploring':'Next'}</button></div></div></div>`;
}
const DEFAULT_PINS=['los angeles|united states','tokyo|japan','london|united kingdom'];
const SETS={All:CODES,...Object.fromEntries(CATS.map(k=>[k.id,CODES.filter(c=>ICD.get(c).category===k.id)]))}; // the codes of each category, always the same lists
const LISTS=memory(16);
function App({boot}){
  const [data]=useState(dataset),link=useRef(null);link.current??=readLink(data.cities);const L=link.current; // what the address asked for
  const [view,setView]=useState(viewOf()||(L.sel||L.pins?'globe':boot.view)||'globe');
  const [about,setAbout]=useState(aboutOf()||'methodology'),[panel,setPanel]=useState(aboutOf()?'about':wantsCompare()||L.pins&&!L.sel&&!viewOf()?'compare':boot.panel||null),[menu,setMenu]=useState(false),[map,setMap]=useState(mapOf(boot.map)),[webgl,setWebgl]=useState(EARTH!==false),[cmd,setCmd]=useState(null),[night,setNight]=useState(false),[story,setStory]=useState(null);
  const [year,setYear]=useState(L.year||boot.year||NOW),[playing,setPlaying]=useState(false);
  const [cat,setCat]=useState(CAT[boot.cat]?boot.cat:'All'),[code,setCode]=useState(L.code||(ICD.has(boot.code)?boot.code:'')),[region,setRegion]=useState(boot.region||'All'),[metric,setMetric]=useState(boot.metric||'rate');
  const [sel,setSel]=useState(L.sel||boot.sel||null),[q,setQ]=useState(boot.q||''),[toast,setToast]=useState(null),[sugg,setSugg]=useState(false);
  const [pins,setPinsRaw]=useState(()=>{const p=L.pins||F.store.get('gchdm-pins',null)||boot.pins||boot.cmp;return Array.isArray(p)?p.slice(0,F.MAX):DEFAULT_PINS});
  const [saved,setSavedRaw]=useState(()=>{const v=F.store.get('gchdm-views',null)||boot.saved;return Array.isArray(v)?v.filter(x=>x?.name&&x.v):[]});
  const [sim,setSim]=useState({...F.ZERO,...boot.sim}),[simOn,setSimOn]=useState(!!boot.simOn),[brief,setBrief]=useState(null),[tour,setTour]=useState(-1);
  const setPins=p=>{setPinsRaw(p);F.store.set('gchdm-pins',p)},setSaved=v=>{setSavedRaw(v);F.store.set('gchdm-views',v)};
  const live=useRef();live.current={view,year,cat,code,region,metric,sel,q,pins,saved,sim,simOn,panel:panel==='filters'?null:panel,map};
  useEffect(()=>{try{window.claude?.hot?.snapshot(()=>live.current)}catch{}const f=()=>{if(aboutOf())toAbout.current(aboutOf());else if(wantsCompare())setPanel('compare');else if(viewOf())setView(viewOf())};addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),9000);return()=>clearTimeout(t)},[toast]);
  const openPanel=x=>{setToast(t=>t?.act?null:t);setMenu(false);if(innerWidth<=1100)setSel(null);setPanel(x)},openAbout=(at='methodology')=>{setAbout(at);openPanel('about')};
  const toAbout=useRef();toAbout.current=openAbout;useEffect(()=>adBar(()=>toAbout.current('sponsor')),[]);
  const go=v=>{setToast(t=>t?.act?null:t);setMenu(false);setPanel(p=>p==='sim'?p:null);setView(v);if(v!==view)scrollTo({top:0});try{location.hash=v}catch{}};
  const simD=React.useDeferredValue(sim),yearD=React.useDeferredValue(year),brush=useRef(null); // brush: repaints the map alone, without the page
  const simNow=simOn?simD:null,timed=packOf(yearD,null),proj=packOf(yearD,simNow);
  useEffect(()=>{if(!playing)return;if(year>=NOW){setPlaying(false);return}const t=setTimeout(()=>setYear(y=>Math.min(NOW,y+1)),950);return()=>clearTimeout(t)},[playing,year]);
  const play=()=>{if(playing)return setPlaying(false);if(year>=NOW)setYear(FIRST);setPlaying(true)};
  const all=proj,found=useMemo(()=>search(q,all),[q,all]);
  // a typed code or condition drives the view, unless the words match a city first
  const byCity=found.cities.length>0,qCodes=!byCity&&found.codes.length?found.codes:null,miss=q.trim().length>1&&!byCity&&!qCodes;
  const codes=useMemo(()=>code?[code]:qCodes||(SETS[cat]),[code,qCodes?.join(),cat]);
  const trendLabel=code||qCodes?.length===1?ICD.get(codes[0]).name:qCodes?`${qCodes.length} matching conditions`:cat==='All'?'All conditions':CAT[cat].name,label=trendLabel+(yearD<NOW?`, ${yearD}`:'');
  const regional=useMemo(()=>region==='All'?all:all.filter(c=>c.region===region),[all,region]);
  const regionBase=useMemo(()=>data.cities.filter(c=>region==='All'||c.region===region),[data,region]);
  const list=useMemo(()=>{const s=byCity?new Set(found.cities):null;if(miss)return [];const v=figures(codes,metric,yearD,simNow),order=x=>x.sort((a,b)=>v[b.i]-v[a.i]);if(s)return order(regional.filter(c=>s.has(c.id)));
    const key=figKey(codes,metric,yearD,simNow)+'|'+region,had=LISTS.get(key);return had?.from===regional?had.list:LISTS.set(key,{from:regional,list:order(regional.slice())}).list},[regional,found,miss,codes,metric]);
  const scale=useScale(codes,metric),city=all[INDEX.get(sel)]||null;
  const focus=useMemo(()=>byCity||miss?new Set(list.map(c=>c.id)):code||qCodes?new Set(list.slice(0,10).map(c=>c.id)):null,[list,code,qCodes?.join(),byCity,miss]);
  const median=mediansOf(all);S.median=median;
  useEffect(()=>{if(!list.length)setSel(null)},[list]); // the friendly no-match message takes the drawer's place
  const {once,pop,cases}=useMemo(()=>{const once=solo(list),v=figures(codes,'total',yearD,simNow);let pop=0,cases=0;for(const c of once){pop+=c.population;cases+=v[c.i]}return {once,pop,cases}},[list,codes]);
  // the simulator needs the cases of each condition before the program, and only while it is in use
  const simming=simOn||panel==='sim',before=useMemo(()=>{const o={};if(simming)for(const k of codes){let t=0;for(const c of once)t+=rate(timed[c.i],k)*c.population/1e5;o[k]=t}return o},[once,timed,codes,simming]),gain=simming?F.prevented(before,sim):0;
  const onPin=id=>{if(pins.includes(id))return setPins(pins.filter(x=>x!==id));const here=pins.filter(x=>all.some(c=>c.id===x));if(here.length>=F.MAX)return setToast({msg:'Four cities are pinned already. Unpin one first.',act:['Open Compare',()=>openPanel('compare')]});setPins([...here,id]);setToast({msg:`${all.find(c=>c.id===id).name} pinned. ${here.length+1} of ${F.MAX}.`,act:['Open Compare',()=>openPanel('compare')]})};
  const applyView=v=>{setCat(CAT[v.cat]?v.cat:'All');setCode(ICD.has(v.code)?v.code:'');setRegion(REGIONS.includes(v.region)?v.region:'All');setMetric(v.metric==='total'?'total':'rate');setQ(v.q||'');setPlaying(false);setYear(v.year>=FIRST&&v.year<=NOW?v.year:NOW);setSel(null)};
  const suggest=[label,region==='All'?'':'in '+region,metric==='total'?'by total cases':'',byCity?`matching ${q}`:''].filter(Boolean).join(' ');
  /* the address always describes what is on screen, and Copy Share Link gives the same address on the public site */
  const slugs=useMemo(()=>slugsFor(data.cities),[data]),pinSlugs=pins.map(id=>slugs.get(id)).filter(Boolean),ownPins=panel==='compare'||pins.join()!==DEFAULT_PINS.join();
  const here=linkOf({city:slugs.get(sel),icd:code,compare:ownPins?pinSlugs:null,year},panel==='compare'?'#compare':panel==='about'?'#'+about:view==='globe'?'':'#'+view);
  useEffect(()=>{const t=setTimeout(()=>{try{history.replaceState({ghm:{view,panel:panel==='filters'?null:panel,sel,cat,code,region,metric,q,year,map}},'',location.pathname+here+(location.hash&&view==='globe'&&panel!=='compare'&&panel!=='about'?'#globe':''))}catch{}},250);return()=>clearTimeout(t)},[here,view,panel,cat,region,metric,q,map]);
  // Back and Forward bring back the whole view that was on screen, not only the address
  useEffect(()=>{const f=e=>{const v=e.state?.ghm;if(!v)return;setPlaying(false);setView(v.view);setPanel(v.panel);setCat(v.cat);setCode(v.code);setRegion(v.region);setMetric(v.metric);setQ(v.q);setYear(v.year);setMap(mapOf(v.map));setSel(v.sel)};addEventListener('popstate',f);return()=>removeEventListener('popstate',f)},[]);
  /* sections below the first screen rise into place once, as they are scrolled to. Only this script ever hides them, so without it, or
     with reduced motion, everything is simply there. */
  const riser=useRef();
  useEffect(()=>{if(still||!('IntersectionObserver' in window))return;
    riser.current??=new IntersectionObserver(es=>{let n=0;for(const e of es)if(e.isIntersecting){const t=e.target;riser.current.unobserve(t);t.style.transitionDelay=Math.min(n++,4)*70+'ms';t.dataset.rise='in';t.addEventListener('transitionend',f=>{if(f.target===t){t.style.transitionDelay='';delete t.dataset.rise;t.dataset.risen=''}})}},{rootMargin:'0px 0px -7% 0px'});
    for(const t of document.querySelectorAll('main .box,.insights>div,.kpis>div,.view>p,.view>.acts,.tablebox,footer>div>div'))if(!('rise' in t.dataset)&&!('risen' in t.dataset)){t.dataset.rise='wait';riser.current.observe(t)}},[view,!list.length]);
  useEffect(()=>()=>riser.current?.disconnect(),[]);
  const share=async id=>{const url=SITE+'/'+(typeof id==='string'?linkOf({city:slugs.get(id),icd:code,year}):here);setToast(await copyText(url)?{msg:'Link copied!',link:true}:{msg:url})};
  const exportList=async(kind,cs)=>{const set=new Set(codes),out=cs.map(c=>({...plainCity(c),conditions:c.conditions.filter(x=>set.has(x.icd10_code))})),body=kind==='csv'?csvOf(out):jsonOf(out.map(plain),data.at),name='city-health-filtered.'+kind,r=await saveFile(name,body,kind==='csv'?'text/csv':'application/json');
    setToast(r==='saved'?{msg:name+' saved.'}:r==='declined'?{msg:'The export was cancelled.'}:{msg:'This view cannot save files.',act:['Copy instead',async()=>{try{await navigator.clipboard.writeText(body);setToast({msg:'Copied to the clipboard.'})}catch{setToast({msg:'Copying was blocked too. Try another browser.'})}}]})};
  const keys=useRef();keys.current=e=>{
    if(tour>=0){if(e.key==='Escape')endTour(false);else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();setTour(Math.max(0,Math.min(TOUR.length-1,tour+(e.key==='ArrowRight'?1:-1))))}return}
    const busy=document.querySelector('dialog[open]'),field=/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if(e.key==='Escape'&&!busy&&!sugg){if(menu){setMenu(false);document.getElementById('tools-btn')?.focus()}else if(panel)setPanel(null);return}
    if(e.ctrlKey||e.metaKey||e.altKey||busy||field)return;
    if(e.key==='/'){e.preventDefault();const i=document.getElementById('city-search');i.focus();i.select()}
    else if(e.key.toLowerCase()==='c'){e.preventDefault();openPanel(panel==='compare'?null:'compare')}};
  useEffect(()=>{const f=e=>keys.current(e);addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[]);
  useEffect(()=>{if(!menu)return;const t=performance.now(),f=e=>{if(performance.now()-t>GUARD&&!e.target.closest?.('.toolbox'))setMenu(false)};document.addEventListener('pointerdown',f,true);return()=>document.removeEventListener('pointerdown',f,true)},[menu]);
  // the tour: started by hand it closes whatever is open; "seen" is saved as soon as it ends, however it ends
  const byHand=useRef(false),startTour=(hand=true)=>{byHand.current=hand;setToast(null);setSel(null);setMenu(false);setPanel(null);scrollTo({top:0});setSugg(false);go('globe');if(webgl)setMap('globe');requestAnimationFrame(()=>setTour(0))};
  const endTour=whole=>{rememberTour();setTour(-1);if(whole&&welcome)hideWelcome();if(byHand.current)setTimeout(()=>document.getElementById('tools-btn')?.focus({preventScroll:true}),0)};
  // on a first visit: 900 ms after the globe shows its colors, unless the visitor is already busy with something; then it waits for a quiet moment, and after 20 seconds for the next visit
  const quiet=useRef();quiet.current=()=>tour<0&&view==='globe'&&!sel&&!panel&&!menu&&!q&&!story&&!brief&&scrollY<80&&!document.hidden&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)&&!document.querySelector('dialog[open],.picklist');
  useEffect(()=>{if(tourSeen())return;const t0=performance.now();let shown=0,touched=0;const act=()=>{touched=performance.now()},on=['pointerdown','wheel','keydown'];on.forEach(k=>addEventListener(k,act,{passive:true}));
    const stop=()=>{clearInterval(t);on.forEach(k=>removeEventListener(k,act))},t=setInterval(()=>{const now=performance.now();if(!shown){if(EARTH===false?worldTried:EARTH?.heatNow&&EARTH.g.globeMaterial()?.map||now-t0>8000)shown=now;return}
      if(now-shown>TOUR_GIVE_UP||tourSeen())return stop();if(now-Math.max(shown,touched)<TOUR_WAIT||!quiet.current())return;stop();startRef.current(false)},100);return stop},[]);
  const startRef=useRef();startRef.current=startTour;
  const npin=pins.filter(x=>all.some(c=>c.id===x)).length;
  const openCity=id=>{setSel(id);setPanel(p=>p==='sim'&&innerWidth>1100?p:null);go('globe');scrollTo({top:0,behavior:still?'auto':'smooth'})};
  const visit=id=>{const c=all[INDEX.get(id)];if(region!=='All'&&c?.region!==region)setRegion('All');if(q)setQ('');openCity(id)}; // opens a city even if the filters hid it
  const phone=!useWide(820.02),roomy=useWide(1240),wideBar=useWide(1900),[newsOff,setNewsOff]=useState(()=>{try{return sessionStorage.getItem('ghm-news-closed')==='1'}catch{return false}}),strip=NEWS.length>0&&!wideBar&&!newsOff&&!phone;
  useLayoutEffect(()=>{document.documentElement.classList.toggle('has-strip',strip);document.documentElement.classList.toggle('has-bar',phone&&view!=='globe')},[strip,phone,view]);
  useEffect(()=>{if(!phone)setPanel(p=>p==='filters'?null:p)},[phone]);
  const [welcome,setWelcome]=useState(()=>F.store.get('ghm-welcome-closed',0)!==1),hideWelcome=()=>{setWelcome(false);F.store.set('ghm-welcome-closed',1)};
  const hideNews=()=>{setNewsOff(true);try{sessionStorage.setItem('ghm-news-closed','1')}catch{}};
  const [finding,setFinding]=useState(false),myCity=async()=>{if(finding)return;setFinding(true);setMenu(false);setSugg(false);
    try{const me=await whereAmI(),c=d3.least(all,c=>kmBetween(me,c)),km=kmBetween(me,c),miles=/^en-(US|GB)$/.test(navigator.language),far=miles?km*.6214:km;visit(c.id);setToast({msg:`Closest city: ${c.name}${far<1.5?'':`, about ${int(Math.round(far))} ${miles?'miles':'km'} away`}.`})}
    catch(e){setToast({msg:WHERE_NOT[e?.code]||WHERE_NOT[2]})}finally{setFinding(false)}};
  const pickCode=c=>{setCode(c);if(c&&cat!=='All'&&ICD.get(c).category!==cat)setCat('All');setQ('');setSugg(false)};
  const enter=e=>{if(e.key==='Escape')setSugg(false);if(e.key==='Enter'){setSugg(false);if(byCity&&list[0])openCity(found.cities.find(id=>list.some(c=>c.id===id)));else if(qCodes)pickCode(qCodes[0])}};
  const pickCity=id=>{setSel(id);if(id&&innerWidth<=1100)setPanel(null)};
  /* stories: the caption stays only while the filters are still the ones the story set */
  const filterKey=[cat,code,region,metric,q].join('|'),telling=story&&story.key===filterKey?STORIES.find(x=>x.id===story.id):null;
  const tell=t=>{const cs=t.code?[t.code]:[...ICD.values()].filter(m=>m.category===t.cat).map(m=>m.code),region=d3.greatest(REGIONS,g=>{const x=all.filter(c=>c.region===g),n=d3.sum(x,c=>c.population);return n?d3.sum(x,c=>sum(c,cs)*c.population)/n:0});
    setSel(null);setQ('');setSugg(false);setPanel(null);setCat(t.cat||'All');setCode(t.code||'');setRegion('All');setMetric('rate');setMap('globe');
    setPlaying(!!t.play);setYear(t.play?FIRST:NOW);setCmd({at:t.id==='heart'?CENTER[region]:t.id==='air'?CENTER['North America']:t.id==='sugar'?[60,20]:[20,10],k:t.id==='heart'?1.5:1,arcs:t.arcs,spin:t.spin});
    setStory({id:t.id,text:t.text(region),key:[t.cat||'All',t.code||'','All','rate',''].join('|')})};
  const seeAir=()=>{go('analytics');setTimeout(()=>document.getElementById('air-scatter')?.scrollIntoView({behavior:still?'auto':'smooth',block:'center'}),350)};
  const filtered=cat!=='All'||code||region!=='All'||q,clearAll=()=>{setCat('All');setCode('');setRegion('All');setQ('');setSel(null)},nomatch={q:q.trim(),region,elsewhere:!miss&&!!q&&region!=='All',reset:clearAll};
  const codeNote=code?`${ICD.get(code).formal}, ICD-10 ${code}. ${ICD.get(code).chapter}${ICD.get(code).who!==code?`. WHO edition code: ${ICD.get(code).who}`:''}`:'';
  const icdOptions=useMemo(()=>[{v:'',t:cat==='All'?'All Conditions':`All ${CAT[cat].name}`},...SHELVES.flatMap(([g,ids])=>ids.filter(id=>cat==='All'||id===cat).flatMap(id=>[...ICD.values()].filter(m=>m.category===id).map(m=>({v:m.code,t:m.name,c:m.code,badge:true,g}))))],[cat]);
  const plainList=a=>a.map(([v,t,c])=>({v,t,c})),apart=a=>a.map((o,i)=>({...o,g:i?' ':undefined})); // a line under the first row
  const pickers=[html`<${Pick} key="category" id="category" label="Category" value=${cat} on=${cat!=='All'} options=${[{v:'All',t:'All Categories'},...SHELVES.flatMap(([g,ids])=>ids.map(id=>({v:id,t:CAT[id].name,c:id.replace('/',' / '),g})))]} onChange=${v=>{setCat(v);if(code&&v!=='All'&&ICD.get(code).category!==v)setCode('');if(qCodes)setQ('')}}/>`,
    html`<${Pick} key="icd-ref" id="icd-ref" label="Condition" value=${code} on=${!!code} title=${codeNote||"Choose a condition. Its ICD-10 medical code is shown beside it."} options=${icdOptions} onChange=${pickCode}/>`,
    html`<${Pick} key="region" id="region" label="Region" value=${region} on=${region!=='All'} options=${apart(plainList([['All','All Regions'],...REGIONS.map(x=>[x,x])]))} onChange=${v=>{setRegion(v);setSel(null)}}/>`,
    html`<${Pick} key="metric" id="metric" label="Metric" value=${metric} title=${HELP[helpFor(metric,codes)][0]} options=${plainList([['rate','Rate per 100k','fair for any size'],['total','Total cases','favors big cities']])} onChange=${setMetric}/>`];
  const count=(cat!=='All')+!!code+(region!=='All')+(metric==='total');
  const looks=html`<${Seg} id="view-mode" label="View mode" value=${map} options=${[['globe',webgl?'3D Globe':'Globe'],['flat','Flat Map']]} onChange=${setMap}/>`;
  const filters=phone?html`<div class=${'fbar'+(view==='globe'?' over':'')+(view==='globe'&&city?' gone':'')} role="group" aria-label="Filters"><button class="btn" id="open-filters" aria-haspopup="dialog" aria-expanded=${panel==='filters'} onClick=${e=>{e.stopPropagation();setMenu(false);setPanel(panel==='filters'?null:'filters')}}><${Icon} n="sliders"/>Filters${count?` (${count})`:''}</button>
      ${view!=='globe'&&html`<span class="mute small">${label}${region!=='All'?', '+region:''}</span>`}${simOn&&html`<button class="btn" onClick=${()=>setSimOn(false)}>Projection on<${Icon} n="x"/></button>`}</div>`
   :html`<div class="filters" role="group" aria-label="Filters"><div class="frow">
    ${pickers}
    ${view==='globe'&&looks}
    ${view==='globe'&&(webgl||map==='flat')&&html`<${Seg} id="sky" label="Day or night" value=${night?'night':'day'} options=${[['day','Day'],['night','Night']]} onChange=${v=>setNight(v==='night')}/>`}
    ${simOn&&html`<span class="proj-on"><span class="lab">Projection</span><span class="fig">${short(gain)}</span> prevented<button class="link" aria-label="Return to baseline data" onClick=${()=>setSimOn(false)}>Turn off</button></span>`}
    ${filtered&&list.length>0&&html`<button class="link fclear" id="clear-filters" onClick=${clearAll}>Clear filters</button>`}${NEWS.length>0&&wideBar&&!simOn&&html`<${Briefing}/>`}</div></div>`;
  const sheet=phone&&panel==='filters'&&html`<${F.Slide} id="filters-panel" scrim back="open-filters" title="Filters" about=${`${int(list.length)} ${list.length===1?'city':'cities'} shown`} close=${()=>setPanel(null)}>
    <div class="flist">${[['Category','category'],['Condition','icd-ref'],['Region','region'],['Show','metric']].map(([n],i)=>html`<div key=${n}><span class="lab">${n}</span>${pickers[i]}</div>`)}${view==='globe'&&html`<div><span class="lab">Map</span>${looks}</div>`}${view==='globe'&&(webgl||map==='flat')&&html`<div><span class="lab">Light</span><${Seg} id="sky" label="Day or night" value=${night?'night':'day'} options=${[['day','Day'],['night','Night']]} onChange=${v=>setNight(v==='night')}/></div>`}</div>
    ${view==='globe'&&html`<div class="fstories"><p class="lab">Or start with a question</p>${STORIES.map(t=>html`<button key=${t.id} id=${'story-'+t.id} aria-pressed=${telling?.id===t.id} onClick=${()=>tell(t)}>${t.name}<${Icon} n="right"/></button>`)}</div>`}
    <div class="facts2"><button class="btn" id="clear-filters" disabled=${!filtered&&metric==='rate'} onClick=${()=>{clearAll();setMetric('rate')}}>Clear all</button><button class="btn main" onClick=${()=>setPanel(null)}>Show ${view==='globe'?'the map':'results'}</button></div><//>`;
  const time=html`<${F.Timeline} ...${{year,playing,play}} setYear=${y=>{setPlaying(false);setYear(y)}} scrub=${y=>{if(playing)setPlaying(false);brush.current?.(y,simNow)}}/>`;
  const item=(id,ic,name,about,fn,extra,kind)=>html`<button key=${id} id=${id} class=${kind} role="menuitem" onClick=${()=>{setMenu(false);fn()}}><${Icon} n=${ic}/><span><b>${name}</b><small>${about}</small></span>${extra||null}</button>`,tabs=html`<${F.ToolTabs} at=${panel} go=${openPanel}/>`;
  return html`<header class="top"><div class="brand"><h1><${Mark}/>Global City Health Monitor</h1><span class="lab">Est. 2026 • ICD-10</span></div>
      <div class="seek"><div class=${'find'+(q?' on':'')} onBlur=${e=>{if(!e.currentTarget.contains(e.relatedTarget))setSugg(false)}}><${Icon} n="search"/><input class="in" id="city-search" type="search" autocomplete="off" placeholder=${roomy?"Try 'Los Angeles', 'Tokyo', 'Asthma', or 'I25.10'...":"Try 'Tokyo' or 'Asthma'..."} aria-label="Search by city, country, condition or ICD-10 code" value=${q} onFocus=${()=>setSugg(true)} onChange=${e=>{setQ(e.target.value);setSugg(true);if(code)setCode('')}} onKeyDown=${enter}/>
          ${!q&&html`<kbd class="slash">/</kbd>`}${q&&html`<button class="clr" aria-label="Clear search" onClick=${()=>setQ('')}><${Icon} n="x"/></button>`}
          ${sugg&&(found.codes.length>0||found.cities.length>0||miss)&&html`<div class="sugg" onMouseDown=${e=>e.preventDefault()}>${miss&&html`<p class="mute">No city, condition or code matches “${q.trim()}”.</p>`}${found.codes.length>0&&html`<p class="lab">Conditions</p>${found.codes.slice(0,8).map(c=>html`<button key=${c} onClick=${()=>pickCode(c)}><span>${ICD.get(c).name}${ICD.get(c).formal!==ICD.get(c).name&&html` <small class="mute">${ICD.get(c).formal}</small>`}</span><span class="cd">${c}</span></button>`)}`}${found.cities.length>0&&html`<p class="lab">Cities</p>${found.cities.slice(0,8).map(id=>{const c=all[INDEX.get(id)];return html`<button key=${id} onClick=${()=>{setQ('');setSugg(false);openCity(id)}}><span>${c.name}</span><span class="mute small">${c.country}</span></button>`})}`}</div>`}</div><button class="mine" id="my-city" aria-label="My City" title="Find the city closest to you" aria-busy=${finding} onClick=${myCity}><${Icon} n="locate"/><span>${finding?'Finding…':'My City'}</span></button></div>
      <nav class="tabs" aria-label="Views">${VIEWS.map(([id,ic,n])=>html`<button key=${id} aria-current=${view===id?'page':undefined} id=${'nav-'+id} onClick=${()=>go(id)}>${n}</button>`)}
      <div class="toolbox" onBlur=${e=>{if(menu&&e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setMenu(false)}}><button id="tools-btn" aria-label=${phone?"Menu":undefined} aria-haspopup="menu" aria-expanded=${menu} onClick=${e=>{e.stopPropagation();setMenu(!menu)}}>${phone?html`<${Icon} n="menu"/>`:html`Tools<span class="slim"> & More</span>`}</button>
        ${menu&&html`<div class="menu" role="menu">
          ${phone&&html`<div class="menuviews">${VIEWS.map(([id,ic,n])=>html`<button key=${id} id=${'menu-'+id} role="menuitem" aria-current=${view===id?'page':undefined} onClick=${()=>go(id)}><${Icon} n=${ic}/><span><b>${n}</b></span></button>`)}</div>`}
          <p class="lab">Three tools to try</p>
          ${item('nav-compare','columns','Compare Cities',`See up to 4 cities side by side. ${npin} picked now.`,()=>openPanel('compare'),0,'card')}
          ${item('sim-toggle','sliders','What-If Simulator','Ask what cleaner air or more vaccines could do.',()=>openPanel('sim'),0,'card')}
          ${item('saved-views','bookmark','Saved Views','Keep a set of filters and come back to it.',()=>openPanel('views'),0,'card')}
          ${item('share','link','Copy Share Link','To exactly what you see now',()=>share())}
          ${item('tour','play','Take a 30-Second Tour','See where everything is',()=>startTour())}
          ${item('about-open','list','Methodology & Privacy','Where the figures come from',()=>openAbout())}
          <div class="menulinks slim">${PAGES.map(([u,n])=>html`<a key=${u} role="menuitem" href=${u}>${n}</a>`)}</div>
          <p>Last updated ${when(data.at)}</p></div>`}</div>${PAGES.map(([u,n])=>html`<a key=${u} class=${n==='Privacy'?'wide roomy':'wide'} href=${u}>${n}</a>`)}</nav></header>
    ${filters}${strip&&html`<${Briefing} close=${hideNews}/>`}
    <main class=${view==='globe'?'':'page'}>
    ${view==='globe'?html`<div class="hero ${map==='flat'?'flat':''} ${city?'open':''} ${panel==='sim'?'left':''}">
        <${Globe} ...${{cities:regional,all,pins,codes,metric,scale,sel,region,focus,label,map,cmd,night,setNight,brush}} year=${yearD} sim=${simNow} quick=${playing} note=${codeNote} onReady=${setWebgl} onSel=${pickCity}/>
        ${(!phone||telling&&!city)&&html`<section class="stories" aria-label="Stories">${phone&&html`<button class="icon" aria-label="Close this story" onClick=${()=>setStory(null)}><${Icon} n="x"/></button>`}<p class="lab">Start with a question</p><ul>${STORIES.map(t=>html`<li key=${t.id}><button id=${'story-'+t.id} aria-pressed=${telling?.id===t.id} onClick=${()=>tell(t)}>${t.name}</button></li>`)}</ul>
          ${telling&&!city?html`<div class="caption" role="status"><p>${story.text}</p>${telling.act&&html`<button class="link" onClick=${seeAir}>${telling.act}</button>`}</div>`:null}</section>`}
        ${!city&&(!list.length?html`<${NoMatch} ...${nomatch}/>`:!telling&&welcome&&tour<0&&!panel&&!phone&&html`<div class="welcome" role="note" aria-label="How to explore"><p>${webgl&&map==='globe'?(roomy?html`<b>Deeper red means ${metric==='rate'?'higher disease rates':'more cases'}.</b> Hover or click anywhere on the globe to inspect the nearest city’s exact ICD-10 breakdown.`:html`<b>Deeper red means ${metric==='rate'?'higher disease rates':'more cases'}.</b> Tap anywhere on the globe for the nearest city.`):map==='flat'?(roomy?html`<b>Deeper red means ${metric==='rate'?'higher disease rates':'more cases'}.</b> Scroll to zoom in on smaller cities, drag to move the map, and click a city to open it.`:html`<b>Deeper red means ${metric==='rate'?'higher disease rates':'more cases'}.</b> Pinch to zoom, then tap a city.`):roomy?html`Click any city to inspect its health profile, drag to spin the Earth, or tap <button class="link" onClick=${myCity}>My City</button> to see how your hometown compares.`:html`Tap a city for its health profile, drag to spin the Earth, or try <button class="link" onClick=${myCity}>My City</button>.`}</p><button class="icon" id="welcome-x" aria-label="Dismiss this tip" title="Got it, don’t show again" onClick=${hideWelcome}><${Icon} n="x"/></button></div>`)}
        ${city&&html`<${Side} ...${{city,pool:regional,all,codes,metric,scale,label,trendLabel,code,median}} updated=${data.at} year=${yearD} onShare=${share} onSel=${setSel} onVisit=${visit} onCode=${pickCode} ...${{pins,onPin,simOn}} onBrief=${setBrief}/>`}
        <div class="base">${time}<button class="link peek" onClick=${()=>document.getElementById('glance').scrollIntoView({behavior:still?'auto':'smooth'})}>Key figures<${Icon} n="down"/></button><button class="link peek wideonly" id="about-link" onClick=${()=>openAbout()}>Methodology & Privacy</button></div>
      </div>
      ${phone&&NEWS.length>0&&!newsOff&&html`<div class="phonenews"><${Briefing} close=${hideNews}/></div>`}
      <section class="page glance" id="glance">
        <dl class="kpis"><div><dt>Cities shown</dt><dd>${int(list.length)}<small>of ${int(all.length)}</small></dd></div><div><dt><${Hint} k="people">Residents covered<//></dt><dd>${short(pop)}</dd></div><div><dt><${Hint} k=${codes.length>1?"cases":"total"}>${codes.length>1?"Estimated residents affected":"Estimated cases"}<//></dt><dd>${short(cases)}</dd></div><div><dt><${Hint} k=${helpFor("rate",codes)}>Average rate per 100,000<//></dt><dd>${pop?int(cases/pop*1e5):'–'}<small>weighted</small></dd></div></dl>
        <${TopList} ...${{list,codes,metric,scale,label,pins,onPin}} onSel=${openCity}/></section>${INTRO&&html`<${Intro}/>`}`
    :html`${time}${code&&html`<p class="mute small codenote">${codeNote}</p>`}`}
    ${view==='analytics'&&(!list.length?html`<div class="view"><${NoMatch} ...${nomatch}/></div>`:html`<${Analysis} ...${{all,list,regional,codes,cat,code,label,metric,trendLabel,region}} base=${regionBase} year=${yearD} onOpen=${openCity} onCode=${pickCode}/>`)}
    ${view==='rankings'&&html`<${Table} ...${{list,codes,metric,label,nomatch,pins,onPin}} onExport=${exportList} onOpen=${openCity} onCode=${pickCode}/>`}</main>
    ${sheet}
    ${panel==='sim'&&html`<${F.Slide} id="sim-panel" side="left" title="What-If Simulator" about="Imagine a health program and see how many cases it might prevent." close=${()=>setPanel(null)}>${tabs}<${F.Simulator} ...${{sim,setSim,label}} on=${simOn} setOn=${setSimOn} cases=${before} preview=${s=>brush.current?.(yearD,s)} count=${list.length}/><//>`}
    ${panel==='compare'&&html`<${F.Slide} id="compare-panel" wide scrim title="Compare Cities" about="See how cities differ, in plain numbers." close=${()=>setPanel(null)}>${tabs}<${F.Compare} ...${{all,pins,setPins,cat,codes,label,trendLabel,metric,data,simOn}} year=${yearD} onOpen=${openCity} onCode=${pickCode}/><//>`}
    ${panel==='views'&&html`<${F.Slide} id="views-panel" scrim title="Saved Views" about="Come back to what you were looking at in one click." close=${()=>setPanel(null)}>${tabs}<${F.Views} ...${{saved,setSaved,suggest}} current=${{cat,code,region,metric,q,year}} apply=${v=>{applyView(v);setPanel(null)}}/><//>`}
    ${panel==='about'&&html`<${F.Slide} id="about-panel" scrim title="Methodology & Privacy" about="How the figures are made, and what happens to your data." close=${()=>setPanel(null)}><${About} at=${about} updated=${data.at}/><//>`}
    <footer><nav class="sitelinks" aria-label="Site pages"><a href="/">Globe</a>${PAGES.map(([u,n])=>html`<a key=${u} href=${u}>${n}</a>`)}</nav><div><div><h3>Medical data disclaimer</h3><p>The built-in figures are modeled estimates made for this prototype. They follow broad national and regional patterns; they are not official city counts and were not taken from the databases of the organizations listed here. Please do not use them for diagnosis, treatment, coding, billing or policy decisions. For a health concern, talk with a clinician.</p>
      <p>Codes follow ICD-10-CM, with the WHO edition’s form shown where it differs, and chapters follow the WHO edition. Rates are crude, for all ages. The rate of one condition counts everyone who has it. Where several conditions are combined, the total counts residents once, using assumed overlaps. Influenza, pneumonia, tuberculosis, malaria, dengue and gastroenteritis are episodes per year that reach medical care. Urban boundaries differ between cities.</p>
      <p>Most city names, positions and populations come from <a href="https://www.geonames.org" target="_blank" rel="noopener">GeoNames</a> (CC BY 4.0). Their disease rates and air quality are modeled from nearby cities and the country’s pattern.</p>
      <p>Earlier years on the timeline are not records. They follow modeled curves for each condition and region, including the pandemic years, applied to today’s rates and population. PM2.5 values are approximate recent annual means, not monitor readings, and stay the same on the timeline.</p></div>
      <div><h3>Reference organizations</h3><ul>${ORGS.map(([n,u,d])=>html`<li key=${n}><a href=${u} target="_blank" rel="noopener">${n}</a>: ${d}</li>`)}</ul></div></div><p class="stamp" id="stamp">Last updated ${when(data.at)}. <button class="link" id="about-foot" onClick=${()=>openAbout()}>Methodology & Privacy</button></p></footer>
    <${F.Brief} city=${brief&&all.find(c=>c.id===brief)||null} data=${data} simOn=${simOn} year=${yearD} url=${SITE+'/'+linkOf({city:slugs.get(brief),year})} close=${()=>setBrief(null)} saveFile=${saveFile}/>
    ${tour>=0&&html`<${Tour} step=${tour} setStep=${setTour} done=${endTour} phone=${phone}/>`}
    ${toast&&html`<div class="toast" role="status">${toast.link&&html`<${Icon} n="check"/>`}<span>${toast.msg}</span>${toast.act&&html`<button onClick=${()=>{const f=toast.act[1];setToast(null);f()}}>${toast.act[0]}</button>`}</div>`}`;
}
class Guard extends React.Component{constructor(p){super(p);this.state={bad:false}}static getDerivedStateFromError(){return {bad:true}}render(){return this.state.bad?html`<div id="boot" role="alert"><p>Something went wrong on this page.</p><button class="btn" onClick=${()=>location.assign('/')}>Start again</button></div>`:this.props.children}}
const start=d=>ReactDOM.createRoot(document.getElementById('root')).render(html`<${Guard}><${App} boot=${d||{}}/><//>`);
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
})();
