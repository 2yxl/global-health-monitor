{
const GlobeGL=window.Globe; // the globe.gl library, kept before this file's own Globe component takes the name
const {useState,useEffect,useLayoutEffect,useMemo,useRef,useCallback}=React;
const html=htm.bind(React.createElement);
const R=Recharts, still=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- categories, ICD-10 registry ---------- */
const CATS=[['Cardiovascular','#338ced'],['Respiratory','#e76624'],['Metabolic','#00a888'],['Infectious','#d28e05'],['Neurological/Mental Health','#e24d8b']].map(([id,color])=>({id,color}));
const CAT=Object.fromEntries(CATS.map(c=>[c.id,c])),CATI=Object.fromEntries(CATS.map((c,i)=>[c.id,i]));
// WHO ICD-10 chapters by first letter; D, H, U and others are resolved in chapterOf
const CHAPTERS=[['A00','B99','I','Certain infectious and parasitic diseases'],['C00','D48','II','Neoplasms'],['D50','D89','III','Diseases of the blood and blood-forming organs and certain disorders involving the immune mechanism'],['E00','E90','IV','Endocrine, nutritional and metabolic diseases'],['F00','F99','V','Mental and behavioural disorders'],['G00','G99','VI','Diseases of the nervous system'],['H00','H59','VII','Diseases of the eye and adnexa'],['H60','H95','VIII','Diseases of the ear and mastoid process'],['I00','I99','IX','Diseases of the circulatory system'],['J00','J99','X','Diseases of the respiratory system'],['K00','K93','XI','Diseases of the digestive system'],['L00','L99','XII','Diseases of the skin and subcutaneous tissue'],['M00','M99','XIII','Diseases of the musculoskeletal system and connective tissue'],['N00','N99','XIV','Diseases of the genitourinary system'],['O00','O99','XV','Pregnancy, childbirth and the puerperium'],['P00','P96','XVI','Certain conditions originating in the perinatal period'],['Q00','Q99','XVII','Congenital malformations, deformations and chromosomal abnormalities'],['R00','R99','XVIII','Symptoms, signs and abnormal clinical and laboratory findings, not elsewhere classified'],['S00','T98','XIX','Injury, poisoning and certain other consequences of external causes'],['V01','Y98','XX','External causes of morbidity and mortality'],['Z00','Z99','XXI','Factors influencing health status and contact with health services'],['U00','U99','XXII','Codes for special purposes']];
const chapterOf=code=>{const k=code.slice(0,3),c=CHAPTERS.find(c=>k>=c[0]&&k<=c[1]);return c?`Chapter ${c[2]}: ${c[3]} (${c[0]}–${c[1]})`:'Unclassified'};
const catOfCode=code=>({A:'Infectious',B:'Infectious',E:'Metabolic',F:'Neurological/Mental Health',G:'Neurological/Mental Health',I:'Cardiovascular',J:'Respiratory'})[code[0]]||null;
const ICD=new Map(); // code -> meta
const addCode=(code,who,name,category,kind,ref,words='')=>ICD.set(code,{code,who,name,category,yearly:kind==='y',ref,words,chapter:chapterOf(code)});
ICD_ROWS.split('\n').forEach(l=>addCode(...l.split('|')));
const BUILT_IN=[...ICD.keys()];
// custom codes stay listed only while some city uses them (undo and reset included)
const CUSTOM=new Map();
const syncCodes=cities=>{for(const [k,m] of ICD)if(!BUILT_IN.includes(k)){CUSTOM.set(k,m);if(!cities.some(c=>c.by[k]))ICD.delete(k)}for(const [k,m] of CUSTOM)if(!ICD.has(k)&&cities.some(c=>c.by[k]))ICD.set(k,m)};

const REGIONS=['Africa','Asia','Europe','North America','South America','Oceania'];
const CENTER={All:[20,18],Africa:[18,4],Asia:[95,22],Europe:[14,50],'North America':[-95,35],'South America':[-62,-18],Oceania:[150,-30]};
const GRID='#47597680',MUTE='#b3c0d4',KEY='gchdm-v2',NOW=2026,FIRST=2015,SITE='https://globalhealthmonitor.org';
const ICONS={
globe:'<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
chart:'<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
list:'<path d="M11 5h10"/><path d="M11 12h10"/><path d="M11 19h10"/><path d="M4 4h1v5"/><path d="M4 9h2"/><path d="M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02"/>',
refresh:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
download:'<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',search:'<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',minus:'<path d="M5 12h14"/>',
reset:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
play:'<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
pause:'<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
upload:'<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
check:'<path d="M20 6 9 17l-5-5"/>',alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
copy:'<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>',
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
down:'<path d="m6 9 6 6 6-6"/>',
flask:'<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/>'}; // Lucide (ISC)
const Icon=({n})=>html`<svg class="i" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML=${{__html:ICONS[n]}}/>`;

/* ---------- formatting ---------- */
const int=n=>n>0&&n<10?String(+n.toFixed(1)):Math.round(n).toLocaleString('en-US');
const short=n=>n>=1e9?(n/1e9).toFixed(2)+'B':n>=1e6?(n/1e6).toFixed(n>=1e8?0:1)+'M':n>=1e4?Math.round(n/1e3)+'K':int(n);
const tick=n=>d3.format('.3~s')(n).replace('k','K').replace('G','B');
const when=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const signed=p=>p==null?'–':Math.abs(p)<.005?'0.00%':(p>0?'+':'−')+Math.abs(p).toFixed(2)+'%';
const times=k=>k>100?'more than 100':k>=10?String(Math.round(k)):k.toFixed(1);
const show=(v,m)=>m==='rate'?int(v):short(v);
const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’]/g,"'").replace(/ł/gi,"l").toLowerCase().trim();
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
const hydrate=(b,conditions)=>{const c={id:b.id,name:b.name,country:b.country,region:b.region,lat:b.lat,lng:b.lng,population:b.population,pm25:Number.isFinite(b.pm25)?b.pm25:pmOf(b),conditions:conditions.sort((a,b)=>b.rate_per_100k-a.rate_per_100k)};c.by=Object.fromEntries(c.conditions.map(x=>[x.icd10_code,x]));return c};
const sum=(c,codes)=>{let s=0;for(const k of codes)s+=c.by[k]?.rate_per_100k||0;return s};
const val=(c,codes,metric)=>metric==='rate'?sum(c,codes):sum(c,codes)*c.population/1e5;
const move=(c,codes)=>{let a=0,b=0;for(const k of codes){const x=c.by[k];if(x&&x.daily_change_pct!=null){a+=x.rate_per_100k*x.daily_change_pct;b+=x.rate_per_100k}}return b?a/b:null};
const topOf=(c,codes)=>{const s=new Set(codes);return c.conditions.find(x=>s.has(x.icd10_code)&&x.rate_per_100k>0)};
const growth=(region,category)=>(TRENDS[region]||TRENDS.Asia)[CATI[category]]||0;
// modeled day-to-day drift: the yearly trend spread over a year, plus flu season
const drift=(code,region,lat)=>{const m=ICD.get(code);return +(growth(region,m.category)/365+(code==='J11.1'?(lat>20?.6:lat<-20?-.4:.05):0)).toFixed(3)};

let BASE=null;const CORE=new Set(); // CORE: the cities set by hand (each country's first line); the rest were added by expand_cities.py
function baseCities(){
  if(BASE)return BASE;const K={};
  COUNTRY_ROWS.split('\n').forEach(l=>{const [n,,region,pf,inf]=l.split('|');K[n]={region,pf:PROFILES[pf],inf:inf.split(',').map(Number)}});
  const INF=['A15.0','B20','B18.1','B18.2','B50.9','A90'];
  return BASE=CITY_ROWS.split('\n').flatMap(l=>{const i=l.indexOf(':'),country=l.slice(0,i),k=K[country];
    const core=!K[country].seen;K[country].seen=true;
    return l.slice(i+1).split(';').map(s=>{const [name,lat,lng,pop,...f]=s.split(','),mult=f.slice(0,4).map(Number),id=idOf(name,country),pm25=f[4]===undefined?undefined:+f[4],population=Math.round(pop*1e6);
      const raw={...Object.fromEntries(PROFILE_CODES.map((c,j)=>[c,k.pf[j]])),...Object.fromEntries(INF.map((c,j)=>[c,k.inf[j]]))};
      if(core)CORE.add(id);
      return hydrate({id,name,country,region:k.region,lat:+lat,lng:+lng,population,pm25},
        Object.entries(raw).map(([c,r])=>{const m=ICD.get(c),j=CATI[m.category];return record(c,rnd(r*(mult[j]??1)),population,drift(c,k.region,+lat),'Modeled (ref. '+m.ref+')')}))})});
}
// the city list as it would have looked in an earlier year: each rate divided back by its region's yearly growth
const atYear=(cities,year)=>year>=NOW?cities:cities.map(c=>{const k=CATS.map(x=>(1+growth(c.region,x.id)/100)**(NOW-year)),y=hydrate(c,c.conditions.map(x=>record(x.icd10_code,rnd(x.rate_per_100k/k[CATI[x.category]]),c.population,null,`Back-cast to ${year} from: ${x.source}`)));y.base=c;return y});
// today's version of a city, whatever year or projection is on screen
const today=c=>c.base||c.orig?.base||c.orig||c;
const snap=(cities,at)=>({at,r:Object.fromEntries(cities.map(c=>[c.id,Object.fromEntries(c.conditions.map(x=>[x.icd10_code,x.rate_per_100k]))]))});
const baseline=()=>{const cities=baseCities();return {cities,at:BASELINE_AT,kind:'Modeled baseline',log:[snap(cities,BASELINE_AT)]}};
const commit=(d,cities,at,kind)=>({cities,at,kind,log:[...d.log,snap(cities,at)].slice(-12)});
function simulate(d){
  const n=d3.randomNormal();
  return d.cities.map(c=>hydrate(c,c.conditions.map(x=>{const y=ICD.get(x.icd10_code).yearly,m=y?6:1.5;const p=Math.max(-m,Math.min(m,n()*(y?2.2:.45))),r=+(x.rate_per_100k*(1+p/100)).toFixed(1);
    return record(x.icd10_code,r,c.population,+p.toFixed(2),'Simulated, not real data')})));
}

/* ---------- import and export ---------- */
const KEYS={name:/^(city|name|cityname)$/,country:/^country/,region:/^(region|continent)$/,lat:/^lat/,lng:/^(lng|lon)/,population:/^pop/,pm25:/^pm2?5/,code:/^(icd|code$)/,cname:/^condition(name)?$/,category:/^(category|diseasecategory)$/,rate:/^(rate|rateper100k)/,cases:/^(cases|totalcases)/,chg:/^(dailychange|change)/,source:/^source/,chapter:/chapter/};
const pick=raw=>{const o={};for(const [k,v] of Object.entries(raw||{})){if(v===''||v==null)continue;const s=fold(k).replace(/[^a-z0-9]/g,'');const f=KEYS.chapter.test(s)?null:Object.keys(KEYS).find(f=>KEYS[f].test(s));if(f&&!(f in o))o[f]=typeof v==='string'?v.trim():v}return o};
const numOf=v=>typeof v==='number'?v:Number(String(v).replace(/[,%]/g,''));
const cleanCode=v=>{let c=String(v).toUpperCase().replace(/^ICD-?10(-CM)?:?\s*/,'').replace(/\s/g,'');if(/^[A-Z]\d[0-9A-Z][0-9A-Z]+$/.test(c))c=c.slice(0,3)+'.'+c.slice(3);if(ICD.has(c))return c;for(const m of ICD.values())if(m.who===c)return m.code;return c};
const OLD=['cardiovascular','respiratory','diabetes','infectious'],OLDCAT=['Cardiovascular','Respiratory','Metabolic','Infectious'];
function parseData(text,current,replace){
  const t=text.trim();if(!t)return null;let rows,at=null;const errs=[];
  try{
    if(/^[\[{]/.test(t)){const j=JSON.parse(t);rows=Array.isArray(j)?j:j.cities;at=j.updatedAt;if(!Array.isArray(rows))return {fatal:'The JSON needs a "cities" list, or to be a list of cities itself.'}}
    else{
      const csv=(t.split('\n')[0].includes('\t')?d3.tsvParse:d3.csvParse)(t);
      if(!('name' in pick(Object.fromEntries(csv.columns.map(c=>[c,1])))))return {fatal:'The first CSV line needs column names, including "city" and "icd10_code".'};
      const g=new Map();csv.forEach((r,i)=>{const p=pick(r),k=fold(p.name||'row '+i)+'|'+fold(p.country||'');if(!g.has(k))g.set(k,{...r,conditions:[]});if(p.code||p.cname)g.get(k).conditions.push(r)});rows=[...g.values()]}
  }catch(e){return {fatal:'That is not valid JSON: '+e.message}}
  if(!rows.length)return {fatal:'No cities found.'};
  const byId=new Map(current.map(c=>[c.id,c])),out=new Map(),fresh=new Map();let updated=0,added=0,skipped=0;
  rows.forEach((raw,i)=>{
    const {conditions:rawConds,...top}=raw||{},p=pick(top),tag=p.name?String(p.name):'Item '+(i+1),bad=m=>errs.push(`${tag}: ${m}`);
    if(!p.name)return bad('missing city name');
    p.name=String(p.name);let old;
    if(p.country){p.country=String(p.country);old=byId.get(idOf(p.name,p.country))}
    else{const m=current.filter(c=>fold(c.name)===fold(p.name));if(m.length>1)return bad('add a country, because several cities share this name');old=m[0]}
    for(const f of ['lat','lng','population'])if(f in p){const n=numOf(p[f]);if(!Number.isFinite(n))return bad(f+' is not a number');if(f==='lat'&&Math.abs(n)>90||f==='lng'&&Math.abs(n)>180)return bad(f+' is out of range');if(f==='population'&&n<1000)return bad('population must be a count of people, not millions');p[f]=n}
    if('pm25' in p){const n=numOf(p.pm25);if(!Number.isFinite(n)||n<0||n>500)return bad('pm25 must be from 0 to 500');p.pm25=n}
    if(p.region){const g=REGIONS.find(x=>fold(x)===fold(p.region));if(!g)return bad('region must be one of '+REGIONS.join(', '));p.region=g}
    if(!old){const miss=['country','region','lat','lng','population'].filter(f=>!(f in p));if(miss.length)return bad('new city is missing '+miss.join(', '))}
    const id=old?.id||idOf(p.name,p.country);if(out.has(id))return bad('appears twice, first entry kept');
    const base={id,name:old?.name||p.name,country:old?.country||p.country,region:p.region||old.region,lat:p.lat??old.lat,lng:p.lng??old.lng,population:p.population??old.population,pm25:p.pm25??old?.pm25};
    const by=new Map((old?.conditions||[]).map(x=>[x.icd10_code,record(x.icd10_code,x.rate_per_100k,base.population,x.daily_change_pct,x.source)]));
    // older four-category files: shape the regional average to the category rates given
    if(!Array.isArray(rawConds)&&OLD.some(k=>k in top)){
      if(old&&/^Modeled estimate/.test(top.source||'')){skipped++;return}
      const peers=baseCities().filter(c=>CORE.has(c.id)&&c.region===base.region); // LEGACY averages belong to these cities
      BUILT_IN.forEach(code=>{const m=ICD.get(code),j=OLDCAT.indexOf(m.category),k=j<0||!(OLD[j] in top)?1:numOf(top[OLD[j]])/LEGACY[base.region][j];
        if(Number.isFinite(k)&&k>=0&&(j<0?!old:OLD[j] in top||!old))by.set(code,record(code,rnd(d3.mean(peers,c=>c.by[code].rate_per_100k)*k),base.population,drift(code,base.region,base.lat),'Converted from a four-category file'))});
    }else{
      const seen=new Set();let ok=0;
      (Array.isArray(rawConds)?rawConds:[]).forEach((rc,j)=>{
        const q=pick(rc),no=m=>bad(`condition ${q.code||q.cname||j+1} ${m}`);let code=q.code?cleanCode(q.code):null;
        if(!code&&q.cname)code=[...ICD.values()].find(m=>fold(m.name)===fold(q.cname))?.code;
        if(!code)return no('needs an icd10_code');
        if(!/^[A-Z]\d[0-9A-Z](\.[0-9A-Z]{1,4})?$/.test(code))return no('is not a valid ICD-10 code format');
        if(seen.has(code))return no('is listed twice, first kept');
        let rate='rate' in q?numOf(q.rate):'cases' in q?numOf(q.cases)/base.population*1e5:NaN;
        if(!Number.isFinite(rate)||rate<0||rate>1e5)return no('needs rate_per_100k from 0 to 100,000, or cases_total');
        if(!ICD.has(code)&&!fresh.has(code)){
          const cat=CATS.find(k=>q.category&&(fold(k.id)===fold(q.category)||fold(k.id).startsWith(fold(q.category).slice(0,5))))?.id||catOfCode(code);
          if(!q.cname)return no('is new here and needs a condition_name');if(!cat)return no('is new here and needs one of the five categories');
          fresh.set(code,[code,code,String(q.cname),cat,'p',String(q.source||'Your data'),''])}
        seen.add(code);ok++;rate=+rate.toFixed(2);
        const was=by.get(code)?.rate_per_100k,chg='chg' in q&&Number.isFinite(numOf(q.chg))?numOf(q.chg):was?+((rate/was-1)*100).toFixed(2):null;
        by.set(code,{code,rate,chg,src:String(q.source||p.source||'Your data')});
      });
      if(old&&!ok&&!['lat','lng','population','region','pm25'].some(f=>f in p&&p[f]!==old[f]))return bad('nothing to change');
      if(!old&&!ok)return bad('new city needs a conditions list with at least one ICD-10 record');
      if(!old&&ok<8)errs.push(`${tag}: only ${ok} conditions, so its overall burden will read low`);
    }
    out.set(id,{base,by});old?updated++:added++;
  });
  if(!out.size)return skipped?{fatal:`All ${skipped} cities in this older file are already built in, with fuller ICD-10 detail. Nothing to add.`}:{fatal:'No usable cities.',errs};
  const build=()=>{fresh.forEach(a=>ICD.has(a[0])||addCode(...a));
    const done=new Map([...out].map(([id,{base,by}])=>[id,hydrate(base,[...by.values()].map(x=>x.icd10_code?x:record(x.code,x.rate,base.population,x.chg,x.src)))]));
    return replace?[...done.values()]:[...current.map(c=>done.get(c.id)||c),...[...done].filter(([id])=>!byId.has(id)).map(x=>x[1])]};
  const d=at?new Date(at):null;
  return {build,updated,added,errs,codes:fresh.size,total:replace?out.size:current.length+added,at:d&&!isNaN(d)&&d<=new Date(Date.now()+864e5)?d.toISOString():null};
}
const plain=c=>({city:c.name,country:c.country,region:c.region,lat:c.lat,lng:c.lng,population:c.population,pm25:c.pm25,conditions:c.conditions});
const jsonOf=(cities,at)=>JSON.stringify({schema:'city-health-icd10/2',updatedAt:at||new Date().toISOString(),cities},null,2);
const csvOf=cs=>d3.csvFormat(cs.flatMap(c=>c.conditions.map(x=>({city:c.name,country:c.country,region:c.region,lat:c.lat,lng:c.lng,population:c.population,pm25:c.pm25,...x}))));
const templateCities=()=>['new york|united states','lagos|nigeria'].map(id=>baseCities().find(c=>c.id===id));
function sampleUpdate(cities){
  const have=new Set(cities.map(c=>c.id)),base=baseCities(),src='Sample update, not real data';
  const news=[['Akureyri','Iceland','Europe',65.68,-18.1,20000,'Reykjavik'],['Huye','Rwanda','Africa',-2.6,29.74,60000,'Kigali'],['Lautoka','Fiji','Oceania',-17.61,177.45,70000,'Suva']];
  const conds=(from,pop,f)=>from.conditions.map((x,i)=>record(x.icd10_code,rnd(x.rate_per_100k*(1+f*Math.sin(i*2.4))),pop,x.daily_change_pct,src));
  const small=['London','Tokyo','Nairobi'].map(n=>cities.find(c=>c.name===n)).filter(Boolean).map(c=>({...plain(c),conditions:c.conditions.filter(x=>/J11|A09/.test(x.icd10_code)).map(x=>{const r=+(x.rate_per_100k*1.04).toFixed(1);return record(x.icd10_code,r,c.population,4,src)})}));
  return jsonOf([...news.filter(n=>!have.has(idOf(n[0],n[1]))).map(([city,country,region,lat,lng,population,like])=>({city,country,region,lat,lng,population,conditions:conds(base.find(c=>c.name===like),population,.08)})),...small]);
}

/* ---------- storage: one browser only ---------- */
// 2,000+ cities with 22 conditions each would overflow a browser's storage, so only what differs from the built-in data is kept.
const packAs=(d,log)=>{
  const base=new Map(baseCities().map(c=>[c.id,c])),codes=[...ICD.keys()],at=new Map(codes.map((k,i)=>[k,i])),src=[],srcAt=new Map(),have=new Set(d.cities.map(c=>c.id));
  const si=t=>{if(!srcAt.has(t)){srcAt.set(t,src.length);src.push(t)}return srcAt.get(t)};
  const row=x=>[at.get(x.icd10_code),x.rate_per_100k,x.daily_change_pct,si(x.source)],same=(x,y)=>y&&x.rate_per_100k===y.rate_per_100k&&x.daily_change_pct===y.daily_change_pct&&x.source===y.source;
  const cities=[];for(const c of d.cities){const b=base.get(c.id);
    if(!b){const {conditions,by,...m}=c;cities.push({m,c:c.conditions.flatMap(row)});continue}
    const m={};for(const k of ['region','lat','lng','population','pm25'])if(c[k]!==b[k])m[k]=c[k];
    const ch=c.conditions.filter(x=>!same(x,b.by[x.icd10_code])).flatMap(row);if(ch.length||Object.keys(m).length)cities.push({id:c.id,m,c:ch})}
  const snaps=log.map(({at:t,r})=>({at:t,r:Object.fromEntries(Object.entries(r).map(([id,o])=>{const b=base.get(id);return [id,b&&codes.every(k=>o[k]===b.by[k]?.rate_per_100k)?0:codes.map(k=>o[k]??null)]}))}));
  return {v:3,built:base.size,at:d.at,kind:d.kind,keys:codes,src,log:snaps,codes:[...ICD.values()].filter(m=>!BUILT_IN.includes(m.code)).map(m=>[m.code,m.who,m.name,m.category,m.yearly?'y':'p',m.ref,m.words]),drop:[...base.keys()].filter(id=>!have.has(id)),cities}};
function unpack(p){
  p.codes.forEach(a=>addCode(...a));const base=baseCities(),byId=new Map(base.map(c=>[c.id,c])),drop=new Set(p.drop),out=new Map(base.filter(c=>!drop.has(c.id)).map(c=>[c.id,c]));
  const rows=(a,pop)=>d3.range(0,a.length,4).map(i=>record(p.keys[a[i]],a[i+1],pop,a[i+2],p.src[a[i+3]]));
  for(const {id,m,c} of p.cities){if(!id){out.set(m.id,hydrate(m,rows(c,m.population)));continue}
    const b=byId.get(id);if(!b)continue;const n={...b,...m},by={...b.by};if(n.population!==b.population)for(const k in by)by[k]={...by[k],cases_total:Math.round(by[k].rate_per_100k*n.population/1e5)};
    for(const x of rows(c,n.population))by[x.icd10_code]=x;out.set(id,hydrate(n,Object.values(by)))}
  const log=p.log.map(({at,r})=>({at,r:Object.fromEntries(Object.entries(r).map(([id,a])=>[id,a?Object.fromEntries(p.keys.map((k,i)=>[k,a[i]]).filter(x=>x[1]!=null)):Object.fromEntries((byId.get(id)?.conditions||[]).map(x=>[x.icd10_code,x.rate_per_100k]))]))}));
  return {at:p.at,kind:p.kind,log,cities:[...out.values()]}}
// the newest history that fits is kept; the city data itself always goes first
const save=d=>{for(const n of [12,4,1,0])try{localStorage.setItem(KEY,JSON.stringify(packAs(d,n?d.log.slice(-n):[])));return true}catch{}return false};
function load(){
  try{const p=JSON.parse(localStorage.getItem(KEY));if(p?.v===3)return p.kind==='Modeled baseline'?baseline():unpack(p);
    if(p?.v===2&&p.cities.length){ // saved by an earlier version of this page
    const base=baseCities(),grown=p.built!==base.length;if(grown&&p.kind==='Modeled baseline')return baseline();
    p.codes.forEach(a=>addCode(...a));const own=new Map(base.map(c=>[c.id,c.pm25])),cities=p.cities.map(b=>hydrate({...b,pm25:b.pm25??own.get(b.id)},b.c.map(([k,r,g,s])=>record(k,r,b.population,g,s))));
    // saved before the built-in list grew: add the new cities, unless the saved set had replaced the original 148
    if(grown){const have=new Set(cities.map(c=>c.id));if(base.filter(c=>have.has(c.id)).length>=148)cities.push(...base.filter(c=>!have.has(c.id)))}
    return {at:p.at,kind:p.kind,log:p.log,cities}}}catch{}
  const d=baseline();
  try{ // carry over cities or edits saved by the first version of this page
    const o=JSON.parse(localStorage.getItem('gchdm-v1')),mine=o?.cities?.filter(c=>!/^(Modeled|Simulated)/.test(c.source));
    if(mine?.length){const r=parseData(JSON.stringify(mine.map(c=>({city:c.name,country:c.country,region:c.region,lat:c.lat,lng:c.lng,population:c.population,...c.rates}))),d.cities,false);if(r?.build){const n=commit(d,r.build(),o.at,'Your data');save(n);return n}}
  }catch{}
  return d;
}

/* ---------- search ---------- */
// every name is folded once, as the word endings a search can start from: 'new york' and 'york'
const TAILS=new Map(),tails=x=>{let t=TAILS.get(x);if(!t){const a=fold(x).split(/[\s(/,]+/);TAILS.set(x,t=a.map((w,i)=>a.slice(i).join(' ')))}return t};
function search(q,cities){
  const s=fold(q),none={cities:[],codes:[]};if(s.length<2)return none;
  const metas=[...ICD.values()],asCode=s.replace(/^icd-?10:?\s*/,'');
  if(/^[a-z]\d/.test(asCode))return {isCode:true,cities:[],codes:metas.filter(m=>fold(m.code).startsWith(asCode)||fold(m.who).startsWith(asCode)||fold(m.code).replace('.','').startsWith(asCode)).map(m=>m.code)};
  const starts=x=>tails(x).some(t=>t.startsWith(s));
  return {codes:metas.filter(m=>starts(m.name)||starts(m.words)).map(m=>m.code),cities:cities.filter(c=>starts(c.name)||starts(c.country)).map(c=>[starts(c.name)?tails(c.name)[0]===s?2:1:0,c]).sort((a,b)=>b[0]-a[0]||b[1].population-a[1].population).map(x=>x[1].id)};
}

/* ---------- small shared parts ---------- */
const HEAT=d3.scaleLinear([0,.45,.7,1],['#2dd4bf','#fbbf24','#fb8c5a','#f43f5e']).clamp(true);
function useScale(cities,codes,metric){return useMemo(()=>{const [a=0,b=1]=d3.extent(cities,c=>val(c,codes,metric)),s=d3.scaleSqrt([a,b],[0,1]).clamp(true),t=v=>a===b?.5:s(v);return {a,b,mid:s.invert(.5),t,color:v=>HEAT(t(v)),tier:v=>t(v)<.34?'lo':t(v)<.67?'mid':'hi'}},[cities,codes,metric])}
const TIER={lo:'Lower',mid:'Moderate',hi:'Elevated'};
const Badge=({t,small})=>html`<span class="badge ${t}">${TIER[t]}${small?'':' burden'}</span>`;
const Code=({c,onPick,bare})=>{const m=ICD.get(c),txt=(bare?'':'ICD-10: ')+c;return onPick?html`<button class="icd" title="${m.name}. ${m.chapter}. Show cities for this code." onClick=${e=>{e.stopPropagation();onPick(c)}}>${txt}</button>`:html`<span class="icd">${txt}</span>`};
const Air=({v,note})=>{const a=airOf(v);return html`<span class="air ${a[2]}" title="Annual mean PM2.5, ${a[3]} µg/m³. Modeled estimate.">${note?'':'PM2.5 '}${+v.toFixed(1)} µg/m³ <b>${a[1]}</b></span>`};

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
const Empty=({title,children})=>html`<div class="none"><svg class="art" viewBox="0 0 150 110" aria-hidden="true"><ellipse cx="72" cy="100" rx="48" ry="6" fill="#0f172a" opacity=".6"/><circle cx="68" cy="52" r="36" fill="#2b3f63"/><path d="M42 40q10-14 24-12 6 8-4 13-2 9-12 9-7-2-8-10zM74 58q14-6 22 2-1 15-13 20-9-6-9-22z" fill="#4f7a8f"/><path d="M32 52a36 36 0 0 1 20-32" fill="none" stroke="#fdba8c" stroke-width="3" stroke-linecap="round"/><circle cx="58" cy="54" r="2.6" fill="#f8fafc"/><circle cx="78" cy="54" r="2.6" fill="#f8fafc"/><path d="M62 65q6 4 12 0" fill="none" stroke="#f8fafc" stroke-width="2.4" stroke-linecap="round"/><circle cx="104" cy="66" r="17" fill="#fdba8c22" stroke="#fdba8c" stroke-width="4"/><path d="m116 79 14 15" stroke="#fdba8c" stroke-width="7" stroke-linecap="round"/><path d="M128 22v10M123 27h10M16 22v8M12 26h8" stroke="#2dd4bf" stroke-width="2.4" stroke-linecap="round"/></svg><h3>${title}</h3><div>${children}</div></div>`;

/* ---------- globe ---------- */
let WORLD=null;const worldReady=fetch('world.json').then(r=>r.json()).then(w=>{WORLD={land:topojson.feature(w,w.objects.land),countries:topojson.feature(w,w.objects.countries).features,borders:topojson.mesh(w,w.objects.countries,(a,b)=>a!==b)}}).catch(()=>{});
const baseOf=(flat,w,h)=>{const H=heroH(h);return flat?Math.min((w-32)/5.5,(H-250)/2.6):Math.min(w*.94,H*.77)/2};
const auras=new Map();
const aura=t=>{const k=Math.round(t*14);if(!auras.has(k)){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),col=d3.color(HEAT(k/14)),r=g.createRadialGradient(64,64,8,64,64,64);[[0,.8],[.4,.46],[.8,.2],[.94,.12],[1,0]].forEach(([o,a])=>{col.opacity=a;r.addColorStop(o,col.formatRgb())});g.fillStyle=r;g.fillRect(0,0,128,128);auras.set(k,c)}return auras.get(k)};
/* ---------- 3D satellite Earth (globe.gl) ----------
   One WebGL globe is kept for the whole visit and moved in and out of the page, so changing views never leaks a context. */
const IMG='https://unpkg.com/three-globe@2.45.7/example/img/',ALT_MAX=4;
// day and night looks: ground picture, air colour and glow, and strength of the country shading
const SKINS={day:{img:IMG+'earth-blue-marble.jpg',air:'#7dd3fc',glow:.17,fill:.36},night:{img:IMG+'earth-night.jpg',air:'#6366f1',glow:.24,fill:.15}};
const NONE='rgba(0,0,0,0)',MACRO=1.6,NEAR=1.2; // country shading: full above altitude 1.6, gone by 1.2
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
function setSkin(E,night){
  if(E.night===night)return;E.night=night;clearInterval(E.wait);const s=SKINS[night?'night':'day'],m=E.g.globeMaterial();
  const glow=map=>{m.emissiveMap=map;m.emissive.set(map?'#ffffff':'#000000');m.emissiveIntensity=map?1.5:1;m.needsUpdate=true};
  glow(null);E.g.globeImageUrl(s.img).atmosphereColor(s.air).atmosphereAltitude(s.glow);
  if(night)E.wait=setInterval(()=>{if(m.map?.image?.src?.endsWith('earth-night.jpg')){clearInterval(E.wait);try{glow(E.lights??=lightsOf(m.map))}catch{}}},80); // only the lights glow, not the land
}

/* ---------- 3D heatmap ----------
   globe.gl's own heatmap layer supplies the mesh and its shader. Its density sum compares every one of 78,000 surface points with
   every city, which freezes the page for seconds on browsers without WebGPU, so the same Gaussian sum is done here in milliseconds:
   each city only touches the surface points within 4 bandwidths, the same cut-off the library uses on a graphics card. */
const HEATMAP={bandwidth:3.2,saturation:1.8,base:.01,top:.09};
// color by share of the saturation point; the strongest areas pass it and glow on toward white, so their centers stay visible
const HOT=d3.scaleLinear([0,.1,.3,.55,.8,1.05,HEATMAP.saturation],['rgba(34,211,238,0)','rgba(45,212,191,.3)','rgba(74,222,128,.48)','rgba(251,191,36,.66)','rgba(249,115,22,.78)','rgba(244,63,94,.86)','rgba(255,228,214,.95)']).clamp(true);
const HOTBAR='linear-gradient(90deg,#2dd4bf,#4ade80 20%,#fbbf24 38%,#f97316 52%,#f43f5e 66%,#ffe4d6)';
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const HOTS=d3.range(181).map(i=>{const c=d3.rgb(HOT(i/180*HEATMAP.saturation));return [linear(c.r/255),linear(c.g/255),linear(c.b/255),c.opacity]});
function density(points,W,H){
  const D=Math.PI/180,bw=HEATMAP.bandwidth*D,R=4*bw,cosR=Math.cos(R),N=4096,lut=new Float32Array(N+2),out=new Float32Array((W+1)*(H+1)),ck=new Float32Array(W+1);
  for(let i=0;i<=N+1;i++){const a=Math.acos(Math.min(1,cosR+(1-cosR)*i/N));lut[i]=Math.exp(-((a/bw)**2)/2)}
  for(let i=0;i<=W;i++)ck[i]=Math.cos(i/W*2*Math.PI);
  for(const p of points){if(!(p.weight>0))continue;const la=p.lat*D,sp=Math.sin(la),cp=Math.cos(la),x0=(((p.lng+90)%360+360)%360)/360*W; // column 0 of the sphere is at longitude -90
    for(let j=Math.max(0,Math.ceil((90-p.lat-R/D)/180*H)),j1=Math.min(H,Math.floor((90-p.lat+R/D)/180*H));j<=j1;j++){
      const t=j/H*Math.PI,sr=Math.cos(t),cr=Math.sin(t),A=sp*sr,B=cp*cr,c=B<1e-9?-2:(cosR-A)/B,half=c<=-1?W/2:c>=1?0:Math.acos(c)/(2*Math.PI)*W;
      if(c>1)continue;const from=Math.ceil(x0-half),to=Math.min(from+W-1,Math.floor(x0+half));
      for(let i=from;i<=to;i++){const q=A+B*Math.cos((i-x0)/W*2*Math.PI),u=(q-cosR)/(1-cosR)*N;if(u<0)continue;const k=u|0;out[j*(W+1)+((i%W)+W)%W]+=p.weight*(lut[k]+(lut[k+1]-lut[k])*(u-k))}}}
  for(let j=0;j<=H;j++)out[j*(W+1)+W]=out[j*(W+1)]; // the seam's two edges match
  return out}
// make merged columns and the heat surface shine a little by themselves, so they stay bright on the night side
const shine=(m,k)=>{const f=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{f?.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n totalEmissiveRadiance+=vColor.rgb*${k};`)};m.customProgramCacheKey=()=>'shine'+k+(f?.toString().length||0);m.needsUpdate=true};
/* New heights, widths and colors for the same cities are written straight into the merged mesh, in a few milliseconds.
   Building the mesh again takes 20 times longer, which would show as a hitch on every year, filter or zoom step. */
function restyle(E,rows){
  const o=E.cols;if(!o||!o.lit||!o.parent||o.ids.length!==rows.length||rows.some((d,i)=>o.ids[i]!==d.id||o.at[i*4]!==d.u[0]||o.at[i*4+1]!==d.u[1]))return false;
  const pos=o.geometry.getAttribute('position'),col=o.geometry.getAttribute('color'),P=pos.array,C=col.array,n=pos.count/rows.length;
  rows.forEach((d,i)=>{const was=o.was[i],k=d.rad/was[0],h=100*d.alt,c=d.rgb,a=polar(d.lat,d.lng);
    for(let v=i*n;v<(i+1)*n;v++){const j=v*3,q=P[j]*a[0]+P[j+1]*a[1]+P[j+2]*a[2],up=100+((q-100)/(100*was[1])>.5?h:0);
      for(let e=0;e<3;e++)P[j+e]=(P[j+e]-a[e]*q)*k+a[e]*up;C[v*4]=c[0];C[v*4+1]=c[1];C[v*4+2]=c[2];C[v*4+3]=c[3]}
    was[0]=d.rad;was[1]=d.alt});
  pos.needsUpdate=col.needsUpdate=true;return true}
const polar=(lat,lng)=>{const f=(90-lat)*Math.PI/180,t=(90-lng)*Math.PI/180;return [Math.sin(f)*Math.cos(t),Math.cos(f),Math.sin(f)*Math.sin(t)]}; // globe.gl's own axes
const part=(E,type)=>{let o=null;E.g.scene().traverse(x=>{if(x.__globeObjType===type)o=x});return o};
function heatOn(E,points,done){
  E.heatJob=points;E.heatDone=done;
  if(!E.heat){E.heat={};
    // the layer builds its mesh from an empty list, so its slow sum has nothing to do; WebGPU is hidden for that moment because an empty buffer is an error there
    const gpu='gpu' in navigator;try{gpu&&Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true})}catch{}
    const warn=console.warn;console.warn=(...a)=>/WebGPU not enabled/.test(a[0])||warn(...a);
    E.g.heatmapsData([E.heat]);let n=0;
    const wait=setInterval(()=>{const m=part(E,'heatmap'),ok=m?.geometry.getAttribute('r');if(!ok&&++n<200)return;clearInterval(wait);console.warn=warn;try{gpu&&delete navigator.gpu}catch{}if(ok){E.heatMesh=m;m.visible=false;shine(m.material,'.55');m.frustumCulled=false;paintHeat(E)}},16)}
  else if(E.heatMesh)paintHeat(E)}
function paintHeat(E){
  const m=E.heatMesh,points=E.heatJob;if(!m||!points)return;const {widthSegments:W,heightSegments:h}=m.geometry.parameters,H=Math.floor(h),v=density(points,W,H),max=d3.max(v)||1e-15,col=m.geometry.getAttribute('color'),rad=m.geometry.getAttribute('r'),C=col.array;
  for(let i=0;i<v.length;i++){const t=v[i]/max,c=HOTS[Math.round(t*180)],j=i*4;C[j]=c[0];C[j+1]=c[1];C[j+2]=c[2];C[j+3]=c[3];rad.array[i]=100*(1+HEATMAP.base+(HEATMAP.top-HEATMAP.base)*t)}
  col.needsUpdate=rad.needsUpdate=true;m.visible=true;
  // height of the surface under a city, so its name and highlight sit on top of it
  E.heatAt=(lat,lng)=>rad.array[Math.round((90-lat)/180*H)*(W+1)+Math.round((((lng+90)%360+360)%360)/360*W)]/100-1;E.heatDone?.()}
const heatOff=E=>{E.heatJob=null;E.heatAt=null;if(E.heatMesh)E.heatMesh.visible=false};

let EARTH=null; // null = not tried yet, false = WebGL or globe.gl unavailable (the 2D globe is used instead)
function earth(){
  if(EARTH!==null)return EARTH;
  try{
    if(!GlobeGL)throw Error('globe.gl did not load');
    const el=document.createElement('div');el.style.cssText='position:absolute;inset:0;border-radius:16px;overflow:hidden';
    const g=new GlobeGL(el,{animateIn:false,waitForGlobeReady:false});
    g.bumpImageUrl(IMG+'earth-topology.png').backgroundImageUrl(IMG+'night-sky.png')
      .showAtmosphere(true)
      .enablePointerInteraction(true).showPointerCursor(false).pointerEventsFilter(o=>o.__globeObjType==='globe').onGlobeClick((at,e)=>EARTH&&EARTH.onPick?.(e)) // only the globe itself takes the pointer; the nearest city is worked out from there
      .pointLat('lat').pointLng('lng').pointColor('color').pointAltitude('alt').pointRadius('rad').pointResolution(6).pointsMerge(true).pointsTransitionDuration(0) // every column in one mesh and one draw call
      .heatmapPoints(()=>[]).heatmapBandwidth(HEATMAP.bandwidth).heatmapColorSaturation(HEATMAP.saturation).heatmapBaseAltitude(HEATMAP.base).heatmapTopAltitude(HEATMAP.top).heatmapsTransitionDuration(0)
      .ringLat('lat').ringLng('lng').ringAltitude(.004).ringColor(()=>u=>`rgba(186,230,253,${(1-u)**1.4})`).ringMaxRadius('max').ringPropagationSpeed('speed').ringRepeatPeriod(850)
      .pathPoints(d=>d).pathPointLat(p=>p[1]).pathPointLng(p=>p[0]).pathPointAlt(.0041).pathColor(()=>'rgba(226,240,255,.3)').pathTransitionDuration(0)
      .polygonGeoJsonGeometry('geometry').polygonAltitude(.004).polygonCapColor(()=>NONE).polygonSideColor(()=>null).polygonStrokeColor(()=>'rgba(255,255,255,0.14)').polygonsTransitionDuration(0)
      .arcStartLat('aLat').arcStartLng('aLng').arcEndLat('bLat').arcEndLng('bLng').arcColor('color').arcStroke(.45).arcAltitudeAutoScale(.35).arcDashLength(.4).arcDashGap(.25).arcDashInitialGap('gap').arcDashAnimateTime(still?0:2400).arcsTransitionDuration(still?0:500)
      .onZoom(({altitude})=>EARTH&&EARTH.onAlt?.(altitude));
    g.globeMaterial().bumpScale=8;
    const c=g.controls();c.enablePan=false;c.enableDamping=true;c.dampingFactor=.12;c.autoRotateSpeed=.8;
    worldReady.then(()=>WORLD&&g.pathsData(WORLD.borders.coordinates).polygonsData(WORLD.countries.filter(f=>f.properties.name!=='Antarctica').map(f=>({geometry:f.geometry,country:ATLAS[f.properties.name]||f.properties.name}))));
    EARTH={el,g,c,data:new Map()};setSkin(EARTH,false);
    setTimeout(()=>{const i=new Image();i.crossOrigin='anonymous';i.src=SKINS.night.img},3000); // so the first switch to Night is quick
  }catch(e){console.warn('3D globe unavailable, using the 2D globe.',e);EARTH=false}
  return EARTH;
}
// the camera height at which the whole Earth fits: this is zoom level 1. The drawing area is taller than the visible hero,
// which moves the Earth down a little, clear of the filters above it.
const heroH=h=>document.querySelector('.stage')?.clientHeight||h;
const unit=(lat,lng)=>{const a=lat*Math.PI/180,o=lng*Math.PI/180,c=Math.cos(a);return [c*Math.cos(o),c*Math.sin(o),Math.sin(a)]};
const fitAlt=(w,h)=>{const u=Math.tan(25*Math.PI/180)*Math.min(w*.94,heroH(h)*.75)/h;return Math.min(ALT_MAX,1/Math.sin(Math.atan(u))-1)};

// which names show at which camera height: megacities from afar, then smaller cities as you come closer
const labelMin=alt=>alt>1.35?5e6:alt>.75?1.2e6:alt>.45?5e5:0;
let LASTCMD=null; // the last story instruction the globe carried out

function Globe({cities,codes,metric,scale,sel,onSel,region,focus,label,all,map,cmd,onReady,note}){
  const cv=useRef(),host=useRef(),st=useRef({rot:[-20,-18],k:1,pan:0,hover:null,grow:new Map(),pts:[],goal:null,step:1}).current;
  const flatMap=map==='flat',[spin,setSpin]=useState(!still),[tip,setTip]=useState(null);
  const E=useMemo(earth,[]),is3d=!flatMap&&!!E,heat=is3d&&map==='heat',pool=all||cities;
  const infectious=spreads(codes),[night,setNight]=useState(()=>!!E&&E.night),[arcs,setArcs]=useState(infectious);
  if(st.flat!==flatMap){if(st.flat!=null){st.fly=null;st.pts=[];st.k=1;st.pan=0;st.rot=flatMap?[-11,-18]:[-20,-18]}st.flat=flatMap}
  const p=useRef();p.current={cities,codes,metric,scale,sel,flatMap,spin,focus,is3d,heat};
  const pri=c=>{const {sel,focus}=p.current;return c.id===sel?3:c.id===st.hover?2:focus?.has(c.id)?1:0};

  /* ----- city names: the most important first, and never on top of another name or marker ----- */
  const names=(g,pts,w,min,room=1)=>{const {focus}=p.current;
    g.globalAlpha=1;g.font='600 13px Figtree,system-ui,sans-serif';g.textBaseline='middle';g.lineJoin='round';const boxes=[];
    for(const q of pts.filter(q=>q.p||!focus&&q.c.population>=min).sort((a,b)=>b.p-a.p||(focus?b.t-a.t:b.c.population-a.c.population))){const tw=g.measureText(q.c.name).width,x=q.x+q.core+6,b=[x-2,q.y-9,x+tw+2,q.y+9];
      if(q.p<2&&(b[2]>w-4||boxes.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1])||pts.filter(o=>o!==q&&o.x+o.core>b[0]&&o.x-o.core<b[2]&&o.y+o.core>b[1]&&o.y-o.core<b[3]).length>=room))continue;
      boxes.push(b);g.strokeStyle='#0f172ae0';g.lineWidth=3.5;g.strokeText(q.c.name,x,q.y);g.fillStyle='#fdf8f0';g.fillText(q.c.name,x,q.y)}};
  const context=()=>{const el=cv.current;if(!el)return null;const w=el.clientWidth,h=el.clientHeight,dpr=Math.min(2,devicePixelRatio||1);if(!w||!h)return null;
    if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)}
    const g=el.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);return {g,w,h}};

  /* ----- flat map, and the 2D globe when WebGL is missing ----- */
  const draw2d=()=>{
    const x=context();if(!x)return;const {g,w,h}=x,{cities,codes,metric,scale,sel,flatMap,focus}=p.current;
    const base=baseOf(flatMap,w,h),k=st.k;st.scale=base*k;
    const proj=(flatMap?d3.geoNaturalEarth1().rotate([st.rot[0],0]):d3.geoOrthographic().rotate(st.rot).clipAngle(90)).scale(st.scale).translate([w/2,h/2+(flatMap?st.pan:0)]).precision(.4);
    const path=d3.geoPath(proj,g),fill=(o,c)=>{g.beginPath();path(o);g.fillStyle=c;g.fill()},line=(o,c,lw)=>{g.beginPath();path(o);g.strokeStyle=c;g.lineWidth=lw;g.stroke()};
    let sea='#1a2a49';
    if(!flatMap){const R0=st.scale,glow=g.createRadialGradient(w/2,h/2,R0*.96,w/2,h/2,R0*1.1);glow.addColorStop(0,'#8fb4ea55');glow.addColorStop(1,'#8fb4ea00');g.fillStyle=glow;g.fillRect(0,0,w,h);sea=g.createRadialGradient(w/2-R0*.35,h/2-R0*.4,R0*.1,w/2,h/2,R0);sea.addColorStop(0,'#2b4470');sea.addColorStop(1,'#152240')}
    fill({type:'Sphere'},sea);line(d3.geoGraticule10(),'#c9dcff12',1);
    if(WORLD){fill(WORLD.land,'#3d5178');line(WORLD.borders,'#1a284899',.8)}
    line({type:'Sphere'},'#a5bfe866',1.2);
    const mid=[-st.rot[0],-st.rot[1]],crowd=Math.min(1,(220/Math.max(1,cities.length))**.35),zf=Math.max(.74,Math.min(1.3,.8+(k-1)*.34))*(w<520?.88:1)*(crowd+(1-crowd)*Math.max(0,Math.min(1,(k-1)/3))); // more cities, smaller markers until you zoom in
    const pts=cities.filter(c=>flatMap||d3.geoDistance([c.lng,c.lat],mid)<1.5).map(c=>{const v=val(c,codes,metric),t=scale.t(v),xy=proj([c.lng,c.lat]),e=st.grow.get(c.id)||0;return {c,v,t,x:xy[0],y:xy[1],e,p:pri(c),core:(4.2+3.8*t)*zf*(1+.45*e),halo:(11+27*t)*zf*(1+.3*e)}}).filter(q=>q.x>-40&&q.y>-40&&q.x<w+40&&q.y<h+40).sort((a,b)=>b.p-a.p||b.t-a.t);
    // where cores would collide, the lower one becomes a compact pin so every city stays visible
    const cells=new Map(),S=30,near=(q,f)=>{const a=Math.floor(q.x/S),b=Math.floor(q.y/S);for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)if(cells.get(i*4096+j)?.some(f))return true;return false}; // only neighbors are compared
    for(const q of pts){q.mini=!q.p&&near(q,o=>Math.hypot(o.x-q.x,o.y-q.y)<(o.core+q.core)*1.15);if(q.mini)q.core=Math.min(q.core,3*Math.max(1,zf));else{const k=Math.floor(q.x/S)*4096+Math.floor(q.y/S);cells.has(k)?cells.get(k).push(q):cells.set(k,[q])}}
    st.pts=pts;const dim=q=>focus&&!q.p?.28:1;
    for(const q of [...pts].reverse())if(!q.mini){g.globalAlpha=dim(q)*(focus?.has(q.c.id)?1:.85);g.drawImage(aura(q.t),q.x-q.halo,q.y-q.halo,q.halo*2,q.halo*2)}
    const s=pts.find(q=>q.c.id===sel);
    if(s){const ph=still?.35:(performance.now()%2400)/2400;for(const o of still?[.35]:[ph,(ph+.5)%1]){g.globalAlpha=(1-o)*.9;g.beginPath();g.arc(s.x,s.y,s.core+4+o*34,0,7);g.strokeStyle='#fff4e6';g.lineWidth=2.4*(1-o)+.4;g.stroke()}}
    for(const q of [...pts].reverse()){const col=HEAT(q.t);g.globalAlpha=dim(q);
      g.beginPath();g.arc(q.x,q.y,q.core+1.6,0,7);g.fillStyle='#0f172a';g.fill();
      g.beginPath();g.arc(q.x,q.y,q.core,0,7);g.fillStyle=col;g.fill();
      if(!q.mini&&(q.p||q.core>4.4)){const r=q.core*.62,gl=g.createRadialGradient(q.x,q.y,0,q.x,q.y,r);gl.addColorStop(0,'#fffdf7');gl.addColorStop(.35,'#fffdf7cc');gl.addColorStop(1,'#fffdf700');g.fillStyle=gl;g.beginPath();g.arc(q.x,q.y,r,0,7);g.fill();
        g.beginPath();g.arc(q.x,q.y,q.core,0,7);g.strokeStyle='#f8fafc';g.lineWidth=q.p>1?2.4:1.5;g.stroke()}}
    names(g,pts,w,k<1.6?1e7:k<2.8?4e6:0);
  };

  /* ----- 3D Earth: columns, heat and rings live in WebGL; only names and highlights are drawn on the clear canvas above it ----- */
  const kNow=()=>{const el=cv.current;return el?fitAlt(el.clientWidth,el.clientHeight)/E.g.pointOfView().altitude:1};
  // rebuilt only when the figures, the filter or the zoom step change, never while the globe just turns or the pointer moves
  const beacons=useCallback(()=>{
    const {cities,codes,metric,scale,focus,heat}=p.current,size=st.step**-.72;
    const rows=cities.map(c=>{const v=val(c,codes,metric),t=scale.t(v),pr=focus?.has(c.id);let d=E.data.get(c.id);if(!d)E.data.set(c.id,d={id:c.id});
      if(d.lat!==c.lat||d.lng!==c.lng)d.u=unit(c.lat,c.lng);
      const col=d3.color(HEAT(Math.round(t*20)/20));if(focus&&!pr)col.opacity=.3;
      const o=d3.rgb(col);return Object.assign(d,{rgb:[linear(o.r/255),linear(o.g/255),linear(o.b/255),col.opacity],c,lat:c.lat,lng:c.lng,t,weight:v,color:col.formatRgb(),alt:(.012+.105*t*t+.02*t)*size,rad:(.15+t*.22)*size})});
    st.rows=rows;st.min=labelMin(E.g.pointOfView().altitude);
    if(heat){if(E.columns!==0){E.g.pointsData([]);E.columns=0}heatOn(E,rows,()=>{st.dirty=true;kick()})}
    else{heatOff(E);if(!E.columns||!restyle(E,rows)){E.columns=rows.length;E.cols=null;for(const d of rows)d.built=[d.rad,d.alt];E.g.pointsData([...rows])}}
    st.dirty=true;
  },[]);
  const rings=()=>{const {cities,sel,heat}=p.current,s=cities.find(c=>c.id===sel),size=st.step**-.72;E.g.ringAltitude(heat&&s&&E.heatAt?E.heatAt(s.lat,s.lng)+.002:.004).ringsData(s&&!still?[{lat:s.lat,lng:s.lng,max:5.5*size,speed:3.2*size}]:[]);st.dirty=true};
  // the merged columns get their glow, and everything except the globe itself stops answering the pointer
  const tidy=()=>E.g.scene().traverse(o=>{if(o.__globeObjType==='points'&&o.material&&!o.lit){o.lit=true;shine(o.material,'.5');const D=o.__data||[];E.cols=o;o.ids=D.map(d=>d.id);o.at=D.flatMap(d=>[d.u[0],d.u[1],0,0]);o.was=D.map(d=>[d.built[0],d.built[1]])}
    if(o.isMesh||o.isLine||o.isLineSegments||o.isPoints)if(!o.mute&&o.__globeObjType!=='globe'&&o.parent?.__globeObjType!=='globe'){o.mute=true;o.raycast=()=>{}}});
  const top3=d=>p.current.heat?(E.heatAt?E.heatAt(d.lat,d.lng)+.003:.03):d.alt;
  const draw3d=()=>{
    const {g:G}=E,pov=G.pointOfView(),el=cv.current,w=el.clientWidth,h=el.clientHeight,k=kNow(),sig=[pov.lat.toFixed(3),pov.lng.toFixed(3),pov.altitude.toFixed(4),w,h].join();
    const step=k<1.7?1:k<3.2?2.2:k<6?4:7.5;if(step!==st.step){st.step=step;if(!p.current.heat)beacons();rings()}
    if(!(st.tick=((st.tick||0)+1)%12)||st.dirty)tidy();
    if(sig===st.sig&&!st.dirty&&!st.grow.size)return;st.sig=sig;st.dirty=performance.now()<(st.settle||0);
    const x=context();if(!x)return;const {g}=x,{focus,sel,heat}=p.current,u=unit(pov.lat,pov.lng),edge=Math.cos(Math.acos(1/(1+pov.altitude))-.02),min=st.min,pts=[];
    const zf=Math.max(.6,Math.min(1.25,.6+(k-1)*.17))*(w<520?.88:1);
    for(const d of st.rows||[]){const c=d.c,pr=pri(c);if(!pr&&!st.grow.has(d.id)&&(focus||c.population<min)||d.u[0]*u[0]+d.u[1]*u[1]+d.u[2]*u[2]<edge)continue;
      const a=G.getScreenCoords(d.lat,d.lng,top3(d));if(a.x<-40||a.y<-40||a.x>w+40||a.y>h+40)continue;
      const b=heat?a:G.getScreenCoords(d.lat,d.lng,0),e=st.grow.get(d.id)||0;
      pts.push({c,t:d.t,x:a.x,y:a.y,bx:b.x,by:b.y,e,p:pr,core:(3+2.6*d.t)*zf*(1+.45*e),halo:(8+17*d.t)*zf*(1+.5*e)})}
    if(!heat){g.globalCompositeOperation='lighter';for(const q of pts){g.globalAlpha=.34+.45*q.e;g.drawImage(aura(q.t),q.x-q.halo,q.y-q.halo,q.halo*2,q.halo*2)}g.globalCompositeOperation='source-over'}
    for(const q of pts){g.globalAlpha=.95;if(q.e||q.p>1){if(!heat){g.beginPath();g.moveTo(q.bx,q.by);g.lineTo(q.x,q.y);g.strokeStyle='#fffdf7';g.lineWidth=2.4;g.stroke()}g.beginPath();g.arc(q.x,q.y,q.core+2,0,7);g.strokeStyle='#fffdf7';g.lineWidth=2;g.stroke()}
      g.beginPath();g.arc(q.x,q.y,Math.max(1.3,q.core*(heat?.5:.38)),0,7);g.fillStyle='#fffdf7';g.fill();if(heat){g.strokeStyle='#0f172acc';g.lineWidth=1;g.stroke()}}
    const s=pts.find(q=>q.c.id===sel);if(s&&still){g.globalAlpha=.8;g.beginPath();g.arc(s.bx,s.by,18,0,7);g.strokeStyle='#bae6fd';g.lineWidth=2;g.stroke()}
    names(g,pts,w,0,3);
  };
  /* the nearest city under the pointer. The point on the globe's surface comes first; its reach is an angle that shrinks with the
     camera height, about 10 pixels for a mouse and 20 for a finger. Among tall columns, the one drawn closest to the pointer wins. */
  const nearest=(x,y,touch)=>{
    const at=E.g.toGlobeCoords(x,y);if(!at)return null;const {altitude,lat,lng}=E.g.pointOfView(),{heat}=p.current,u=unit(at.lat,at.lng),v=unit(lat,lng),px=touch?20:10;
    const el=cv.current,R=Math.min(el.clientWidth,el.clientHeight),reach=Math.min(.12,px*altitude*.93/el.clientHeight),facing=Math.max(.25,u[0]*v[0]+u[1]*v[1]+u[2]*v[2]);
    let best=null,bd=1e9;
    for(const d of st.rows||[]){const dot=d.u[0]*u[0]+d.u[1]*u[1]+d.u[2]*u[2],lean=heat?0:d.alt*Math.sqrt(1-facing*facing)/facing*1.15;if(dot<Math.cos(Math.min(1.2,reach/facing+lean)))continue;
      const a=E.g.getScreenCoords(d.lat,d.lng,heat?0:d.alt),b=heat?a:E.g.getScreenCoords(d.lat,d.lng,0),n=far({x:a.x,y:a.y,bx:b.x,by:b.y},x,y);
      if(n<px+1&&n<bd){bd=n;best={c:d.c,x:a.x,y:a.y}}}
    return best};
  const draw=useCallback(()=>{if(cv.current)p.current.is3d?draw3d():draw2d()},[]);

  // one frame loop: in 2D it runs only while something moves; in 3D it follows the camera and redraws only when needed
  const kick=useCallback(()=>{st.dirty=true;if(st.raf)return;st.last=0;const loop=ms=>{st.raf=0;const P=p.current,gap=st.last?ms-st.last:33;let busy=P.is3d||!!P.sel&&!still;
      if(!st.last||gap>=(P.is3d?0:30)){
        if(P.is3d)E.c.autoRotate=P.spin&&!st.hover&&!(st.goal&&ms<st.goal.end);
        else if(st.fly){const f=st.fly;f.t0??=ms;const u=still?1:Math.min(1,(ms-f.t0)/850),e=d3.easeCubicInOut(u);st.rot=[f.from[0]+f.dl*e,f.from[1]+f.dp*e];st.k=f.fk+(f.k-f.fk)*e;st.pan=f.fp+(f.tp-f.fp)*e;if(u===1)st.fly=null}
        else if(P.spin&&!P.flatMap)st.rot=[st.rot[0]+Math.min(gap,60)*.005,st.rot[1]];
        for(const id of new Set([...st.grow.keys(),st.hover]))if(id){const now=st.grow.get(id)||0,to=id===st.hover?1:0,n=still?to:now+(to-now)*(P.is3d?1-Math.exp(-gap/80):.3);if(Math.abs(n-to)<.02)to?st.grow.set(id,1):st.grow.delete(id);else{st.grow.set(id,n);busy=true}}
        if(!P.is3d)st.dirty=false;draw();st.last=ms}
      else if(st.dirty)busy=true; // a change arrived between frames: keep going until it is drawn
      if(busy||st.fly||(P.spin&&!P.flatMap))st.raf=requestAnimationFrame(loop)};st.raf=requestAnimationFrame(loop)},[]);

  /* ----- moving the view: the same calls drive the 3D camera or the 2D projection ----- */
  const clampK=k=>Math.max(.8,Math.min(12,k));
  const goal=()=>st.goal&&performance.now()<st.goal.end?st.goal:{...E.g.pointOfView(),k:kNow()};
  const aim=(o,ms)=>{const el=cv.current,g={...goal(),...o};g.k=clampK(g.k);g.lat=Math.max(-85,Math.min(85,g.lat));g.lng=((g.lng+540)%360+360)%360-180;const t=still?0:ms;g.end=performance.now()+t;st.goal=g;E.g.pointOfView({lat:g.lat,lng:g.lng,altitude:fitAlt(el.clientWidth,el.clientHeight)/g.k},t);kick()};
  const level=()=>p.current.is3d?goal().k:st.k;
  const fly=useCallback((lng,lat,k)=>{if(p.current.is3d)return aim({lng,lat,k},850);
    const from=[...st.rot];let tp=0;const el=cv.current;if(p.current.flatMap&&el)tp=-(d3.geoNaturalEarth1().scale(baseOf(true,el.clientWidth,el.clientHeight)*k).translate([0,0])([0,lat])[1]);
    st.fly={from,dl:((-lng-from[0]+540)%360+360)%360-180,dp:-lat-from[1],fk:st.k,k,fp:st.pan,tp};kick()},[]);
  const zoom=f=>{setTip(null);if(p.current.is3d)return aim({k:goal().k*f},250);st.fly=null;st.k=clampK(st.k*f);kick()};

  // attach the shared 3D Earth while the globe is showing, and rest it otherwise
  useLayoutEffect(()=>{if(!is3d)return;const box=host.current,fit=()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h||st.box&&w===st.bw&&h===st.bh)return;st.bw=w;st.bh=h;const k=st.box?st.box/E.g.pointOfView().altitude:1,a=fitAlt(w,h);st.box=a;E.g.width(w).height(h);E.c.minDistance=100*(1+a/12);E.c.maxDistance=100*(1+a/.8);E.g.pointOfView({altitude:a/clampK(k)},0);kick()};
    st.box=0;st.sig='';st.goal=null;st.step=1;box.append(E.el);E.g.resumeAnimation();E.g.pointOfView({lat:18,lng:20,altitude:2},0);fit();
    const ro=new ResizeObserver(fit);ro.observe(box);
    return()=>{ro.disconnect();E.c.autoRotate=false;E.g.ringsData([]).pauseAnimation();E.el.remove()}},[is3d]);
  useEffect(()=>{if(is3d){st.settle=performance.now()+150;beacons()}},[is3d,heat,cities,codes,metric,scale,focus]);
  useEffect(()=>{if(is3d)rings()},[is3d,heat,cities,sel]);
  useEffect(()=>{if(!is3d)return;E.onPick=e=>{st.picked=performance.now();const q=hit(e);if(q)onSel(q.c.id)};return()=>{E.onPick=null}});
  /* ----- day or night, country shading and travel arcs ----- */
  // arcs follow the filter: on for infectious codes, off for the rest; the pill overrides that until the filter changes
  const codeKey=codes.join();useEffect(()=>setArcs(infectious),[codeKey]);
  const shade=()=>{let f=Math.round(Math.max(0,Math.min(1,(E.g.pointOfView().altitude-NEAR)/(MACRO-NEAR)))*12)/12,a=SKINS[E.night?'night':'day'].fill*(p.current.heat?0:f);f=p.current.heat?0:f;st.fade=f;
    // once faded out, stop drawing the countries altogether (the border lines stay), so close views cost no more than before
    const prep=()=>{E.g.scene().traverse(o=>{if(o.__globeObjType==='polygon'&&o.parent){E.lands=o.parent;o.traverse(x=>[x.material].flat().forEach(m=>{if(m)m.forceSinglePass=true}))}});if(E.lands)E.lands.visible=st.fade>0};prep();clearTimeout(E.later);E.later=setTimeout(prep,500);if(!f)return;
    E.g.polygonCapColor(d=>{const v=st.rates?.get(d.country);return v==null||a<.01?NONE:tint(p.current.scale.color(v),+a.toFixed(3))})};
  useEffect(()=>{if(!is3d)return;setSkin(E,night);
    // rate: population-weighted average of the country's cities; total cases: its average city
    const m=new Map();for(const c of pool){const o=m.get(c.country)||[0,0,0,0],v=val(c,codes,metric);m.set(c.country,[o[0]+v*c.population,o[1]+c.population,o[2]+v,o[3]+1])}
    st.rates=new Map([...m].map(([k,[a,b,s,n]])=>[k,metric==='rate'?a/b:s/n]));shade();
    E.onAlt=alt=>{const m=labelMin(alt);if(m!==st.min){st.min=m;st.dirty=true}if(heat)return;if(Math.round(Math.max(0,Math.min(1,(alt-NEAR)/(MACRO-NEAR)))*12)/12!==st.fade)shade()};return()=>{E.onAlt=null}},[is3d,heat,night,pool,codes,metric,scale]);
  useEffect(()=>{if(!is3d||!arcs)return;const hub=HUBS.map(n=>pool.find(c=>c.name===n)),near=new Set(cities.map(c=>c.id)),col=c=>tint(scale.color(val(c,codes,metric)),.75);
    E.g.arcsData(ROUTES.map(([i,j],n)=>[hub[i],hub[j],n]).filter(([a,b])=>a&&b&&(near.has(a.id)||near.has(b.id))).map(([a,b,n])=>({aLat:a.lat,aLng:a.lng,bLat:b.lat,bLng:b.lng,gap:(n*.37)%1,color:[col(a),col(b)]})));
    return()=>{E.g.arcsData([])}},[is3d,arcs,pool,cities,codes,metric,scale]);
  useEffect(()=>{onReady(!!E)},[]);
  useEffect(()=>{leave()},[map]); // between pins and heat the camera stays where it is
  useEffect(()=>{kick()});
  useEffect(()=>{worldReady.then(kick);document.fonts?.ready.then(kick);const el=cv.current,ro=new ResizeObserver(()=>{draw();kick()});ro.observe(el);const wheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015))};el.addEventListener('wheel',wheel,{passive:false});return()=>{ro.disconnect();el.removeEventListener('wheel',wheel);cancelAnimationFrame(st.raf);st.raf=0}},[]);
  const first=useRef(true);
  useEffect(()=>{if(first.current){first.current=false;if(region==='All')return}const c=CENTER[region];if(region!=='All')setSpin(false);fly(c[0],flatMap&&region==='All'?0:c[1],region==='All'?1:flatMap?2.2:region==='Europe'?2.6:1.6)},[region]);
  useEffect(()=>{setTip(null);if(!sel)return;setSpin(false);const c=p.current.cities.find(c=>c.id===sel);if(c)fly(c.lng,c.lat,Math.max(level(),2))},[sel]);
  const only=focus&&focus.size===1?[...focus][0]:null;useEffect(()=>{const c=only&&p.current.cities.find(c=>c.id===only);if(c){setSpin(false);fly(c.lng,c.lat,Math.max(level(),2))}},[only]);

  // a story asks for a place, a look and arcs
  useEffect(()=>{if(!cmd||cmd===LASTCMD)return;LASTCMD=cmd;setSpin(!!cmd.spin&&!still);if(cmd.arcs!=null)setArcs(cmd.arcs);fly(cmd.at[0],flatMap?0:cmd.at[1],cmd.k||1)},[cmd]);

  /* ----- pointer and keyboard ----- */
  const box=()=>cv.current.getBoundingClientRect();
  // distance to the marker, or in 3D to the whole beacon from base to tip
  const far=(q,x,y)=>{if(q.bx==null)return Math.hypot(q.x-x,q.y-y);const dx=q.x-q.bx,dy=q.y-q.by,l=dx*dx+dy*dy,u=l?Math.max(0,Math.min(1,((x-q.bx)*dx+(y-q.by)*dy)/l)):0;return Math.hypot(q.bx+u*dx-x,q.by+u*dy-y)};
  const hit=e=>{const b=box(),x=e.clientX-b.left,y=e.clientY-b.top;if(p.current.is3d){const c=e.type&&e.pointerType!=='touch'&&(st.rows||[]).find(d=>d.id===st.hover)?.c;return c?{c}:nearest(x,y,e.pointerType==='touch')}let best=null,bd=1e9;for(const q of st.pts){const d=far(q,x,y);if(d<Math.max(q.core+4,e.pointerType==='touch'?20:9)&&d<bd){bd=d;best=q}}return best};
  const ptr=useRef(new Map()).current;
  const point=e=>{const q=hit(e),id=q?.c.id||null;if(id===st.hover)return;st.hover=id;cv.current.classList.toggle('hot',!!q);if(host.current)host.current.firstChild?.querySelector('canvas')?.classList.toggle('hot',!!q);
    if(q&&p.current.spin&&!p.current.is3d)setSpin(false); // the 3D globe only pauses, and turns again once the pointer leaves
    const W=cv.current.clientWidth,H=cv.current.clientHeight;const off=new DOMMatrix(getComputedStyle(cv.current.parentElement).transform).e,L=Math.max(0,-off)+8;setTip(q?{id,x:q.x+290>Math.min(W,innerWidth-off-Math.max(0,-off*2))?Math.max(L,q.x-284):q.x+20,y:Math.max(90,Math.min(heroH(H)-330,q.y-90))}:null);kick()};
  const leave=()=>{st.over=null;st.hover=null;setTip(null);kick()};
  const down=e=>{try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}ptr.set(e.pointerId,[e.clientX,e.clientY]);st.moved=ptr.size>1?99:0;st.fly=null;setTip(null)};
  const move_=e=>{
    if(!ptr.has(e.pointerId))return point(e);
    const a=ptr.get(e.pointerId),dx=e.clientX-a[0],dy=e.clientY-a[1];
    if(ptr.size===2){const o=[...ptr].find(([i])=>i!==e.pointerId)[1],d0=Math.hypot(a[0]-o[0],a[1]-o[1]),d1=Math.hypot(e.clientX-o[0],e.clientY-o[1]);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(d0>0)zoom(d1/d0);return}
    ptr.set(e.pointerId,[e.clientX,e.clientY]);st.moved+=Math.abs(dx)+Math.abs(dy);if(st.moved>4&&spin)setSpin(false);
    const k=57.3/st.scale;st.rot=[st.rot[0]+dx*k,flatMap?st.rot[1]:Math.max(-85,Math.min(85,st.rot[1]-dy*k))];if(flatMap)st.pan=Math.max(-1.45*st.scale,Math.min(1.45*st.scale,st.pan+dy));kick()};
  const up=e=>{const tap=ptr.has(e.pointerId)&&st.moved<=6&&ptr.size===1;ptr.delete(e.pointerId);if(!tap)return;const pick=()=>{const q=hit(e);if(q)onSel(q.c.id)};if(!is3d)return pick();
    // onGlobeClick answers clean clicks; it ignores a click if the mouse slips by a pixel, or a very quick tap, so those are caught here
    const t=performance.now();setTimeout(()=>{if(!(st.picked>=t))pick()},60)};
  const point3=e=>{const {clientX,clientY,pointerType}=e;st.over={clientX,clientY,pointerType};if(!st.look)st.look=requestAnimationFrame(()=>{st.look=0;if(st.over&&cv.current&&p.current.is3d)point(st.over)})}; // once per frame at most
  // 3D: globe.controls() does the dragging and pinching; these only tell a tap from a drag
  const down3=e=>{ptr.set(e.pointerId,[e.clientX,e.clientY]);st.moved=ptr.size>1?99:0;st.goal=null;setTip(null);cv.current.focus({preventScroll:true})};
  const move3=e=>{const a=ptr.get(e.pointerId);if(!a){if(e.pointerType!=='touch')point3(e);return}st.over=null;st.moved+=Math.abs(e.clientX-a[0])+Math.abs(e.clientY-a[1]);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(st.moved>4){if(st.hover){st.hover=null;kick()}if(spin)setSpin(false)}};
  const wheel3=()=>{st.goal=null;if(st.hover||tip)leave()};
  const key=e=>{const m={ArrowLeft:[12,0],ArrowRight:[-12,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];
    if(m){e.preventDefault();setSpin(false);
      if(is3d){const g=goal(),z=Math.max(1,g.k);aim({lng:g.lng-m[0]/z,lat:g.lat-m[1]/z},180);return}
      st.fly=null;st.rot=[st.rot[0]+m[0]/st.k,Math.max(-85,Math.min(85,st.rot[1]+m[1]/st.k))];if(flatMap)st.pan-=m[1]*4;kick()}
    else if(e.key==='+'||e.key==='=')zoom(1.25);else if(e.key==='-')zoom(.8)};
  const tc=tip&&cities.find(c=>c.id===tip.id),top=tc&&topOf(tc,codes);
  const tool=(n,name,fn,pressed)=>html`<button class="icon" id=${pressed==null?undefined:n==='route'?'arcs-toggle':'night-toggle'} aria-label=${name} title=${name} aria-pressed=${pressed} onClick=${fn}><${Icon} n=${n}/></button>`;
  return html`<section class="stage" aria-label="City map"><div class="world">
    ${is3d&&html`<div ref=${host} id="globe-3d" style=${{position:'absolute',inset:0}} onPointerDown=${down3} onPointerMove=${move3} onPointerUp=${up} onPointerCancel=${e=>ptr.delete(e.pointerId)} onPointerLeave=${leave} onWheel=${wheel3}/>`}
    <canvas ref=${cv} id="globe-canvas" style=${{pointerEvents:is3d?'none':'auto'}} tabIndex="0" role="img" aria-label="World map of ${cities.length} cities. Arrow keys rotate, plus and minus zoom. The rankings table lists the same cities." onPointerDown=${down} onPointerMove=${move_} onPointerUp=${up} onPointerCancel=${e=>ptr.delete(e.pointerId)} onPointerLeave=${leave} onKeyDown=${key}/>
    ${tc&&html`<div class="tip num" key=${tc.id} style=${{left:tip.x,top:tip.y}}><div class="row"><h3>${tc.name}</h3><${Badge} t=${scale.tier(val(tc,codes,metric))} small/></div><span class="mute">${flag(tc.country)} ${tc.country}</span>
      <div class="row"><span class="mute">Population</span><b>${short(tc.population)}</b></div><div class="row"><span class="mute">Air (PM2.5)</span><${Air} v=${tc.pm25} note/></div><div class="row"><span class="mute">Rate per 100k</span><b>${int(sum(tc,codes))}</b></div>${metric==='total'&&html`<div class="row"><span class="mute">Estimated cases</span><b>${short(val(tc,codes,'total'))}</b></div>`}
      ${top&&html`<hr/><div class="mute">Top condition</div><b>${top.condition_name}</b><div class="row"><${Code} c=${top.icd10_code}/><span>${int(top.rate_per_100k)} per 100k</span></div>`}</div>`}</div>
    <div class="tools"><div class="stack">${tool('plus','Zoom in',()=>zoom(1.4))}${tool('minus','Zoom out',()=>zoom(1/1.4))}${tool('reset','Reset view',()=>{const c=CENTER[region];fly(c[0],flatMap?0:c[1],1)})}</div>
      ${!flatMap&&html`<div class="stack">${tool(spin?'pause':'play',spin?'Stop rotation':'Start rotation',()=>setSpin(!spin))}${is3d&&tool(night?'sun':'moon',night?'Switch to day':'Switch to night',()=>setNight(!night),night)}${is3d&&tool('route','Flight / Spread Arcs',()=>setArcs(!arcs),arcs)}</div>`}</div>
    <div class="legend num"><b>${label}</b><span>${metric==='rate'?'Rate per 100k':'Total cases'}</span><i style=${heat?{background:HOTBAR}:null}/><div>${heat?html`<span>Less heat</span><span>More heat</span>`:html`<span>${show(scale.a,metric)}</span><span>${show(scale.mid,metric)}</span><span>${show(scale.b,metric)}</span>`}</div>
      ${note&&html`<p class="wide-only">${note}</p>`}${heat&&html`<p>Heat adds up nearby cities, so areas with many cities glow more.</p>`}${is3d&&!heat&&html`<p class="wide-only">From afar, countries show their cities’ average.</p>`}${is3d&&arcs&&html`<p>Arcs are example travel links, not tracked spread.</p>`}</div>
  </section>`;
}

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
const TopList=({list,codes,metric,scale,label,onSel,pins,onPin,clearQ})=>html`<section class="card box" id="top-list"><header><div><h2>Highest burden</h2><p class="mute small">${label}, ${metric==='rate'?'per 100,000 residents':'estimated cases'}. Choose a city to open it on the globe.</p></div></header>
  ${list.length?html`<ol class="top10 num">${list.slice(0,10).map((c,i)=>{const v=val(c,codes,metric);return html`<li key=${c.id}><button class="hit" onClick=${()=>onSel(c.id)}><span class="mute">${i+1}</span><span><b>${c.name}</b> <span class="mute small">${flag(c.country)} ${c.country}</span></span><b>${show(v,metric)}</b><span class="bar"><i style=${{width:v/(val(list[0],codes,metric)||1)*100+'%',background:scale.color(v)}}/></span></button><${PinBtn} id=${c.id} name=${c.name} pins=${pins} onPin=${onPin}/></li>`})}</ol>`:html`<${Empty} title="No cities here"><p>Try another spelling, a country, or a code such as E11.</p><button class="btn" style=${{marginTop:14}} onClick=${clearQ}>Clear search and region</button><//>`}</section>`;
function Side({city,year,trendLabel,onShare,pins,onPin,onBrief,simOn,list,all,codes,metric,scale,label,onSel,onCode,code,median}){
  const ref=useRef(),[more,setMore]=useState(false);useEffect(()=>{if(ref.current)ref.current.scrollTop=0;setMore(false)},[city.id]);
  useEffect(()=>{const f=e=>e.key==='Escape'&&!document.querySelector('dialog[open],.tour,.menu,.sugg,.slide')&&onSel(null);addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[city.id]);
  const rank=list.findIndex(c=>c.id===city.id)+1,v=val(city,codes,metric),set=new Set(codes),first=topOf(city,codes),air=airOf(city.pm25),pinned=pins.includes(city.id);
  const conds=[...city.conditions].sort((a,b)=>set.has(b.icd10_code)-set.has(a.icd10_code)||b.rate_per_100k-a.rate_per_100k),peak=conds.reduce((m,x)=>Math.max(m,x.rate_per_100k),1),odd=standout(city,median);
  const compare=()=>{const cat=CATS.map(k=>{const cs=[...ICD.values()].filter(m=>m.category===k.id).map(m=>m.code);return {...k,v:sum(city,cs),avg:d3.mean(all,c=>sum(c,cs))}}),max=d3.max(cat,k=>Math.max(k.v,k.avg))||1;
    return html`${odd&&html`<p style=${{marginBottom:18}}><span class="mute">Stands out for</span> <b>${odd.x.condition_name}</b>, ${times(odd.k)} times the middle city. <${Code} c=${odd.x.icd10_code} onPick=${onCode}/></p>`}
      <p class="mute small">Rate by category. The white tick marks the average of all cities.</p><div class="cats num">${cat.map(k=>html`<div key=${k.id}><div class="row"><span>${k.id}</span><b>${int(k.v)}</b></div><div class="bar"><i style=${{width:k.v/max*100+'%',background:k.color}}/><u style=${{left:`calc(${k.avg/max*100}% - 1px)`}}/></div></div>`)}</div>`};
  const trend=()=>{const line=d3.range(FIRST,NOW+1).map(y=>({year:y,v:past(city,codes,y)}));
    return html`<p class="mute small">${trendLabel}, per 100k. Earlier years are modeled back-casts${simOn&&year===NOW?'; the last point is your projection':''}.</p><${R.ResponsiveContainer} width="100%" height=${140}><${R.LineChart} data=${line} margin=${{top:14,right:8,left:0,bottom:0}}><${R.XAxis} dataKey="year" ticks=${[FIRST,NOW]} stroke=${MUTE} tickLine=${false} axisLine=${{stroke:GRID}} padding=${{left:16,right:16}}/><${R.YAxis} hide domain=${['dataMin','dataMax']}/><${R.Tooltip} content=${p=>html`<${Tip} ...${p} metric="rate"/>`}/><${R.Line} dataKey="v" name="Rate" stroke="#fdba8c" strokeWidth=${2.4} dot=${false} isAnimationActive=${false}/>${year<NOW&&html`<${R.ReferenceLine} x=${year} stroke="#f8fafc" strokeDasharray="3 3"/>`}<//><//>`};
  return html`<aside class="side drawer glass" key="drawer" aria-label="${city.name} details"><div class="scrolly" ref=${ref}>
    <header><div><h2>${city.name}</h2><p class="mute">${flag(city.country)} ${city.country} · ${short(city.population)} people</p></div><button class="icon" aria-label="Close city details" title="Close (Esc)" onClick=${()=>onSel(null)}><${Icon} n="x"/></button></header>
    <div class="actions"><button aria-pressed=${pinned} id="pin-city" onClick=${()=>onPin(city.id)}><${Icon} n=${pinned?'check':'thumb'}/>${pinned?'Pinned':'Pin to Compare'}</button><button id="share-city" onClick=${()=>onShare(city.id)}><${Icon} n="link"/>Copy Share Link</button><button id="brief-city" onClick=${()=>onBrief(city.id)}><${Icon} n="printer"/>Print Brief</button></div>
    <div class="herogrid num"><div class="hcard main"><span class="cap">${metric==='rate'?'Total rate per 100k':'Estimated cases'}</span><p class="big">${show(v,metric)}</p><div class="row"><span class="mute small">${label}${simOn?html`. <b>Simulated projection</b>`:''}</span><${Badge} t=${scale.tier(v)}/></div></div>
      <div class="hcard"><span class="cap">#1 diagnosis</span>${first?html`<b class="mid">${first.condition_name}</b><div><${Code} c=${first.icd10_code} onPick=${onCode}/></div>`:html`<b class="mid">None in this filter</b>`}</div>
      <div class="hcard"><span class="cap">Air quality, PM2.5</span><b class="mid">${+city.pm25.toFixed(1)} <small>µg/m³</small></b><div><span class="air ${air[2]}"><b>${air[1]}</b></span></div></div></div>
    <${LiveAir} city=${city}/>
    <h3>${more?`All ${conds.length} conditions`:'Top 5 conditions'}</h3><p class="mute small">Cases per 100,000. Select one for details.</p>
    <ul class="conds num">${(more?conds:conds.slice(0,5)).map(x=>html`<li key=${x.icd10_code} class=${code===x.icd10_code?'on':''}><details><summary><span class="row"><span class="nm">${x.condition_name}</span><b>${int(x.rate_per_100k)}</b></span><span class="bar"><i style=${{width:Math.max(1,x.rate_per_100k/peak*100)+'%',background:CAT[x.category].color}}/></span></summary>
      <div class="meta"><${Code} c=${x.icd10_code} onPick=${onCode}/><span>${short(x.cases_total)} cases${ICD.get(x.icd10_code).yearly?' a year':''}</span><span>${signed(x.daily_change_pct)}${x.daily_change_pct==null?' daily change':' today'}</span></div><div class="meta"><span>${x.icd10_chapter}</span><span>${x.source}</span></div></details></li>`)}</ul>
    ${conds.length>5&&html`<button class="btn more" id="all-conditions" aria-expanded=${more} onClick=${()=>setMore(!more)}>${more?'Show only the top 5':`Show all ${conds.length} ICD-10 conditions`}</button>`}
    <${Fold} title="Trend" hint="${FIRST} to ${NOW}">${trend}<//>
    <${Fold} title="Compared with other cities" hint="By category">${compare}<//>
    <${Fold} title="City facts" hint="Rank, cases, air">${()=>html`<dl class="facts num"><div><dt>Rank in this view</dt><dd>${rank?`${int(rank)} of ${int(list.length)}`:'Outside filter'}</dd></div><div><dt>${metric==='rate'?'Estimated cases':'Rate per 100k'}</dt><dd>${metric==='rate'?short(val(city,codes,'total')):int(sum(city,codes))}</dd></div><div><dt>Daily change</dt><dd>${signed(move(city,codes))}</dd></div><div><dt>Region</dt><dd>${city.region}</dd></div></dl>
      <div class="airbar" aria-hidden="true"><i style=${{left:Math.min(100,Math.sqrt(city.pm25/100)*100)+'%'}}/></div><p class="mute small">PM2.5 is ${city.pm25<=5?'within':(city.pm25/5).toFixed(1).replace('.0','')+' times'} the WHO annual guideline of 5 µg/m³. Modeled annual mean, not a monitor reading.</p>`}<//></div></aside>`;
}
const past=(c,codes,y)=>{let s=0;const src=y===NOW&&!c.base&&!c.orig?.base?c:today(c);for(const k of codes){const x=src.by[k];if(x)s+=x.rate_per_100k/(1+growth(c.region,x.category)/100)**(NOW-y)}return s};
const standout=(c,median)=>{let b=null;for(const x of c.conditions){const m=median[x.icd10_code];if(m>0&&x.rate_per_100k>=50){const k=x.rate_per_100k/m;if(k>1.15&&(!b||k>b.k))b={x,k}}}return b};

/* ---------- charts ---------- */
function Tip({active,payload,label,metric,sum:tot,suffix=''}){
  if(!active||!payload?.length)return null;const src=payload[0].payload.lead||{};
  return html`<div class="ctip num"><b>${label==null?payload[0].payload.name:label}</b>${payload.map(p=>{const l=src[p.dataKey];return html`<div key=${p.dataKey}><div class="row"><span><i class="sw" style=${{background:p.color||p.fill}}/>${p.name}</span><b>${show(p.value,metric)}${suffix}</b></div>${l&&html`<div class="lead">Led by ${l.n} <${Code} c=${l.c}/><br/>${l.s}</div>`}</div>`})}${tot&&payload.length>1&&html`<div class="row"><span>Total</span><b>${show(d3.sum(payload,p=>p.value),metric)}</b></div>`}</div>`;
}
const Keys=({items})=>html`<ul class="keys">${items.map(([n,c])=>html`<li key=${n}><i class="sw" style=${{background:c}}/>${n}</li>`)}</ul>`;
const axis={stroke:MUTE,tickLine:false,axisLine:{stroke:GRID}};
function StackBars({data,cats,metric,height,onPick,w=122}){
  return html`<${R.ResponsiveContainer} width="100%" height=${height}><${R.BarChart} layout="vertical" data=${data} margin=${{top:0,right:18,left:0,bottom:0}} barSize=${17}>
    <${R.CartesianGrid} horizontal=${false} stroke=${GRID}/><${R.XAxis} type="number" ...${axis} tickFormatter=${tick} tickCount=${5}/><${R.YAxis} type="category" dataKey="name" width=${w} interval=${0} ...${axis}/>
    <${R.Tooltip} cursor=${{fill:'#ffffff0d'}} wrapperStyle=${{zIndex:5}} content=${p=>html`<${Tip} ...${p} metric=${metric} sum/>`}/>
    ${cats.map((k,i)=>html`<${R.Bar} key=${k.id} dataKey=${k.id} name=${k.id} stackId="a" fill=${k.color} stroke="#1c2740" strokeWidth=${1} radius=${i===cats.length-1?[0,5,5,0]:0} isAnimationActive=${false} style=${onPick?{cursor:'pointer'}:null} onClick=${onPick?d=>onPick(d.id):undefined}/>`)}<//><//>`;
}
function Distribution({cities,codes,code,onCode}){
  const [tip,setTip]=useState(null);
  const rows=useMemo(()=>codes.map(k=>{const v=cities.filter(c=>c.by[k]).map(c=>[c.by[k].rate_per_100k,c]).sort((a,b)=>a[0]-b[0]);if(!v.length)return null;const n=v.map(x=>x[0]);return {m:ICD.get(k),n,med:d3.median(n),lo:d3.quantile(n,.1),hi:d3.quantile(n,.9),max:v[v.length-1],src:v[v.length-1][1].by[k].source}}).filter(Boolean).sort((a,b)=>b.med-a.med),[cities,codes]);
  const x=v=>Math.max(0,Math.min(100,Math.log10(Math.max(1,v))/5*100));
  const at=(e,r)=>setTip({r,x:Math.min(e.clientX+16,innerWidth-336),y:Math.min(e.clientY+14,innerHeight-250)});
  return html`<div class="dist num" onPointerLeave=${()=>setTip(null)}><div class="axis"><span>Condition</span><span>Code</span><span class="ax sv">${['1','10','100','1K','10K','100K'].map(t=>html`<span key=${t}>${t}</span>`)}</span><span class="r">Median</span></div>
    ${rows.map(r=>html`<button key=${r.m.code} class=${code===r.m.code?'on':''} onClick=${()=>onCode(r.m.code)} onPointerMove=${e=>at(e,r)} aria-label="${r.m.name}, ICD-10 ${r.m.code}, median ${int(r.med)} per 100,000"><span class="nm"><span class="dot" style=${{background:CAT[r.m.category].color}}/>${r.m.name}</span><${Code} c=${r.m.code}/><span class="sv"><svg class="st" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="100" y1="13" y2="13" stroke=${GRID} vector-effect="non-scaling-stroke"/><rect x=${x(r.lo)} width=${Math.max(.4,x(r.hi)-x(r.lo))} y="7" height="12" fill=${CAT[r.m.category].color} opacity=".32"/><path d=${[...new Set(r.n.map(v=>x(v).toFixed(1)))].map(v=>`M${v} 8V18`).join('')} stroke=${CAT[r.m.category].color} opacity=".75" vector-effect="non-scaling-stroke"/><line x1=${x(r.med)} x2=${x(r.med)} y1="2" y2="24" stroke="#f8fafc" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg></span><b class="r md">${int(r.med)}</b></button>`)}
    ${tip&&html`<div class="ctip float num" style=${{left:tip.x,top:tip.y}}><b>${tip.r.m.name}</b><${Code} c=${tip.r.m.code}/><p class="mute" style=${{margin:'8px 0'}}>${tip.r.m.chapter}</p><div class="row"><span>Median city</span><b>${int(tip.r.med)}</b></div><div class="row"><span>Middle 80% of cities</span><b>${int(tip.r.lo)}–${int(tip.r.hi)}</b></div><div class="row"><span>Highest, ${tip.r.max[1].name}</span><b>${int(tip.r.max[0])}</b></div><p class="mute" style=${{marginTop:8}}>${tip.r.src}</p></div>`}</div>`;
}
function Analytics({year,all,list,regional,codes,cat,code,label,metric,onOpen,onCode}){
  const [end,setEnd]=useState('high');
  const inCat=useMemo(()=>CATS.map(k=>({...k,codes:codes.filter(c=>ICD.get(c).category===k.id)})).filter(k=>k.codes.length),[codes]);
  const lead=cs=>k=>{let b=null;for(const c of k.codes){const v=d3.sum(cs,x=>(x.by[c]?.rate_per_100k||0)*x.population);if(!b||v>b.v)b={v,c}}const x=cs.find(x=>x.by[b.c])?.by[b.c];return x&&[k.id,{c:b.c,n:x.condition_name,s:x.source}]};
  const leads=cs=>Object.fromEntries(inCat.map(lead(cs)).filter(Boolean));
  const bars=(end==='high'?list.slice(0,12):list.slice(-12).reverse()).map(c=>({id:c.id,name:c.name,lead:leads([c]),...Object.fromEntries(inCat.map(k=>[k.id,val(c,k.codes,metric)]))}));
  const regions=REGIONS.map(r=>{const cs=all.filter(c=>c.region===r),pop=d3.sum(cs,c=>c.population);return {name:r,n:cs.length,lead:leads(cs),...Object.fromEntries(inCat.map(k=>{const t=d3.sum(cs,c=>val(c,k.codes,'total'));return [k.id,metric==='rate'?t/pop*1e5:t]}))}}).filter(r=>r.n).sort((a,b)=>d3.sum(inCat,k=>b[k.id]-a[k.id]));
  const ck=inCat.map(k=>[k.id,k.color]),unit=metric==='rate'?'per 100,000 residents':'estimated cases';
  return html`<div class="view"><div class="charts">
    <section class="card box"><header><div><h2>Top cities compared</h2><p class="mute small">${label}, ${unit}. Select a bar to open the city.</p></div><div class="seg"><button aria-pressed=${end==='high'} onClick=${()=>setEnd('high')}>Highest</button><button aria-pressed=${end==='low'} onClick=${()=>setEnd('low')}>Lowest</button></div></header>
      <${Keys} items=${ck}/>${bars.length?html`<${StackBars} data=${bars} cats=${inCat} metric=${metric} height=${bars.length*33+40} onPick=${onOpen}/>`:html`<${Empty} title="No cities to compare">Clear the search or pick another region.<//>`}</section>
    <section class="card box"><header><div><h2>Regional burden by ICD-10 category</h2><p class="mute small">${label}. ${metric==='rate'?'Population-weighted rate per 100,000 across the cities tracked':'Estimated cases summed across the cities tracked'}</p></div></header>
      <${Keys} items=${ck}/><${StackBars} data=${regions} cats=${inCat} metric=${metric} height=${regions.length*66+40}/></section></div>
    <section class="card box"><header><div><h2>How widely each condition varies</h2><p class="mute small">Cases per 100,000 on a log scale. Each colored tick is a city, the shaded band holds the middle 80%, and the white line is the median. Select a row to filter by its code.</p></div></header>
      ${regional.length?html`<${Distribution} cities=${regional} codes=${cat==='All'?[...ICD.keys()]:[...ICD.values()].filter(m=>m.category===cat).map(m=>m.code)} code=${code} onCode=${onCode}/>`:html`<${Empty} title="No cities here">Pick another region.<//>`}</section>
    <div class="charts"><${F.Scatter} ...${{list,codes,label}} onOpen=${onOpen}/><${F.Chapters} ...${{list,codes,label}} onCode=${onCode}/></div>
    <${F.AirScatter} ...${{list,year}} onOpen=${onOpen}/></div>`;
}

/* ---------- table ---------- */
const AZ=new Intl.Collator('en').compare;
function Table({list,codes,metric,scale,label,median,pins,onPin,onExport,onOpen,onCode,clearQ}){
  const [sort,setSort]=useState(null),s=sort||{k:metric,d:-1};useEffect(()=>setSort(null),[metric]);
  const rows=useMemo(()=>list.map((c,i)=>{const t=topOf(c,codes),o=standout(c,median);return {c,rank:i+1,name:c.name,region:c.region,population:c.population,total:val(c,codes,'total'),rate:sum(c,codes),pm:c.pm25,change:move(c,codes),t,top:t?.condition_name||'',o:o?.x,odd:o?.x.condition_name||'',source:t?.source||''}}),[list,codes,median]);
  const hits=useMemo(()=>[...rows].sort((a,b)=>{const x=a[s.k],y=b[s.k];return x==null?1:y==null?-1:s.d*(typeof x==='string'?AZ(x,y):x-y)||a.rank-b.rank}),[rows,s.k,s.d]);
  const box=useRef(),pg=F.usePages(hits,()=>{if(box.current)box.current.scrollTop=0});
  const cols=[['rank','Rank'],['name','City'],['region','Region'],['population','Population',1],['total','Est. cases',1],['rate','Rate per 100k',1],['pm','Air (PM2.5)',1],['change','Daily change',1],['top','Top condition'],['odd','Stands out for'],['source','Source']];
  const cx=x=>x&&html`<div class="cx"><span>${x.condition_name}</span><${Code} c=${x.icd10_code} onPick=${onCode}/></div>`;
  return html`<div class="view"><p class="mute" aria-live="polite">${int(list.length)} ${list.length===1?'city':'cities'}, showing ${label}. “Stands out for” is the condition furthest above the middle city.</p>
    <div class="acts"><b>Export Filtered Data</b><button class="btn" disabled=${!hits.length} onClick=${()=>onExport('csv',hits.map(r=>r.c))}><${Icon} n="download"/>CSV</button><button class="btn" disabled=${!hits.length} onClick=${()=>onExport('json',hits.map(r=>r.c))}><${Icon} n="download"/>JSON</button><span class="mute small">${int(hits.length)} ${hits.length===1?'city':'cities'}, ${codes.length} ICD-10 ${codes.length===1?'code':'codes'}</span></div>
    <div class="card">${hits.length?html`<div class="scroll" ref=${box} tabIndex="0" role="region" aria-label="City rankings"><table class="rank num"><thead><tr>${cols.map(([k,n,r])=>html`<th key=${k} class=${r?'r':''} aria-sort=${s.k===k?(s.d>0?'ascending':'descending'):undefined}><button onClick=${()=>setSort({k,d:s.k===k?-s.d:r?-1:1})}>${n}${s.k===k?(s.d>0?' ↑':' ↓'):''}</button></th>`)}</tr></thead>
    <tbody>${pg.rows.map(r=>html`<tr key=${r.c.id} onClick=${()=>onOpen(r.c.id)}><td class="mute">${r.rank}</td><td><div class="pinrow"><${PinBtn} id=${r.c.id} name=${r.name} pins=${pins} onPin=${onPin}/><div><button class="nmb">${r.name}</button><div class="mute small">${flag(r.c.country)} ${r.c.country}</div></div></div></td><td>${r.region}</td><td class="r">${short(r.population)}</td><td class="r">${int(r.total)}</td><td class="r"><b>${int(r.rate)}</b><div><${Badge} t=${scale.tier(metric==='rate'?r.rate:r.total)} small/></div></td><td class="r"><${Air} v=${r.pm} note/></td><td class="r">${signed(r.change)}</td><td>${cx(r.t)}</td><td>${cx(r.o)}</td><td class="mute small">${r.source}</td></tr>`)}</tbody></table></div><${F.Pager} ...${pg}/>`:html`<${Empty} title="We could not find that one"><p>Try a city, a country, a condition such as asthma, or a code such as I25.</p><button class="btn" style=${{marginTop:14}} onClick=${clearQ}>Clear search and region</button><//>`}</div></div>`;
}

/* ---------- update modal ---------- */
const saver={fn:null};(async()=>{try{saver.fn=await window.claude?.use?.('downloads')}catch{}})();
// 'saved', 'declined' or 'blocked'
async function saveFile(filename,data,type){
  const blob=data instanceof Blob?data:new Blob([data],{type});
  if(saver.fn)try{await saver.fn.save({filename,data:blob});return 'saved'}catch(e){return e?.code==='declined'?'declined':'blocked'}
  if(window.claude?.use)return 'blocked';
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);return 'saved'}
function Modal({open,close,data,text,setText,onApply,onSim,onReset}){
  const dlg=useRef(),[replace,setReplace]=useState(false),[over,setOver]=useState(false),[note,setNote]=useState('');
  useEffect(()=>{const d=dlg.current;if(open&&!d.open){d.showModal();setNote('')}else if(!open&&d.open)d.close()},[open]);
  const res=useMemo(()=>open?parseData(text,data.cities,replace):null,[text,data,replace,open]);
  const put=t=>{setText(t);setNote('')},read=f=>f&&f.text().then(put);
  const dl=async(filename,body,type)=>{const r=await saveFile(filename,body,type);
    if(r==='saved')setNote(filename+' saved.');else if(r==='declined')setNote('The download was cancelled.');else{setText(body);setNote('This view cannot save files, so the content is in the box above. Use Copy to take it with you.')}};
  const copy=async()=>{try{await navigator.clipboard.writeText(text);setNote('Copied.')}catch{setNote('Copying was blocked. Select the text and copy it by hand.')}};
  return html`<dialog ref=${dlg} class="sidebox" onClose=${close} onClick=${e=>{if(e.target===dlg.current)close()}} aria-labelledby="mt"><div class="modal">
    <header><div><h2 id="mt">Update daily data</h2><p class="mute">Paste JSON or CSV, or drop a file on the box. For a city that is already here, send only the ICD-10 records that changed.</p></div><button class="icon" aria-label="Close" onClick=${close}><${Icon} n="x"/></button></header>
    <div class="acts"><button class="btn" onClick=${()=>dl('city-health-icd10-template.json',jsonOf(templateCities().map(plain)),'application/json')}><${Icon} n="download"/>Download JSON Template</button><button class="btn" onClick=${()=>put(sampleUpdate(data.cities))}><${Icon} n="flask"/>Load Sample Update</button><label class="btn" for="file"><${Icon} n="upload"/>Open file</label><input id="file" class="sr" type="file" accept=".json,.csv,.tsv,.txt" onChange=${e=>{read(e.target.files[0]);e.target.value=''}}/></div>
    <label class="sr" for="paste">City data as JSON or CSV</label><textarea id="paste" class=${over?'over':''} spellcheck="false" value=${text} onChange=${e=>put(e.target.value)} placeholder=${'city,country,icd10_code,rate_per_100k,source\nLagos,Nigeria,B50.9,14850,Ministry bulletin\nTokyo,Japan,J11.1,4390,NIID weekly report'} onDragOver=${e=>{e.preventDefault();setOver(true)}} onDragLeave=${()=>setOver(false)} onDrop=${e=>{e.preventDefault();setOver(false);read(e.dataTransfer.files[0])}}/>
    ${res&&(res.fatal?html`<div class="msg bad" role="status"><${Icon} n="alert"/><div>${res.fatal}${res.errs?.length>0&&html`<ul>${res.errs.map((e,i)=>html`<li key=${i}>${e}</li>`)}</ul>`}</div></div>`:html`<div class="msg good" role="status"><${Icon} n="check"/><div>Ready: ${res.updated} updated, ${res.added} new${res.codes?`, ${res.codes} new ICD-10 ${res.codes>1?'codes':'code'}`:''}. The dashboard will show ${res.total} ${res.total===1?'city':'cities'}.${res.errs.length>0&&html`<div>Worth a look:</div><ul>${res.errs.map((e,i)=>html`<li key=${i}>${e}</li>`)}</ul>`}</div></div>`)}
    <div class="acts"><div class="seg" role="group" aria-label="How to apply"><button aria-pressed=${!replace} onClick=${()=>setReplace(false)}>Merge New Cities</button><button aria-pressed=${replace} onClick=${()=>setReplace(true)}>Replace All Data</button></div>
      <button class="btn main" disabled=${!res||res.fatal} onClick=${()=>onApply(res)}><${Icon} n="refresh"/>Apply update</button>${text&&html`<button class="btn" onClick=${copy}><${Icon} n="copy"/>Copy</button>`}</div>
    <p class="mute small">${replace?'Replace shows only the cities in the box. You can undo it straight after.':'Merge keeps every current city, updates the ones you include and adds the new ones.'}</p>
    ${note&&html`<p role="status">${note}</p>`}<hr/>
    <div class="acts"><button class="btn" onClick=${onSim}><${Icon} n="flask"/>Simulate Daily Refresh</button><button class="btn" onClick=${()=>dl('city-health-current.json',jsonOf(data.cities.map(plain),data.at),'application/json')}><${Icon} n="download"/>Export JSON</button><button class="btn" onClick=${()=>dl('city-health-current.csv',csvOf(data.cities),'text/csv')}><${Icon} n="download"/>Export CSV</button>${data.kind!=='Modeled baseline'&&html`<button class="btn" onClick=${onReset}><${Icon} n="reset"/>Reset to baseline</button>`}</div>
    <p class="mute small">Simulated and sample values are labeled as not real. Updates stay in this browser; export to move them elsewhere.</p>
    <details><summary>Field reference</summary><table class="schema"><tbody>${[['city, country','Together they identify the city'],['region',REGIONS.join(', ')],['lat, lng','Decimal degrees'],['population','Number of people, such as 19200000'],['pm25','Optional: annual mean PM2.5 in µg/m³'],['conditions','List of ICD-10 records with the fields below. In CSV, use one line per city and condition.'],['icd10_code','Such as I25.10. The WHO form I25.1 is matched too. New codes are welcome.'],['condition_name, category','Needed only for a code that is new here. Categories: '+CATS.map(c=>c.id).join(', ')],['icd10_chapter','Filled in from the code'],['rate_per_100k or cases_total','Either one; the other is worked out from the population'],['daily_change_pct','Optional; worked out from the previous rate if left out'],['source','Shown beside the record'],['updatedAt','Optional, JSON only: ISO time shown as Last updated']].map(([a,b])=>html`<tr key=${a}><td><code>${a}</code></td><td>${b}</td></tr>`)}</tbody></table></details>
  </div></dialog>`;
}

/* ---------- app ---------- */
const S={times,html,R,Icon,Code,Empty,Keys,Tip,Badge,CATS,CAT,ICD,REGIONS,NOW,int,short,tick,show,sum,val,past,hydrate,record,flag,fold,when,axis,GRID,MUTE,topOf,standout,FIRST,SITE,Air,airOf,today,linkOf,slugsFor,copyText,median:{}};
const F=makeFeatures(S);
const VIEWS=[['globe','globe','Globe'],['analytics','chart','Charts'],['rankings','list','Rankings']];
const viewOf=()=>{const h=location.hash.slice(1);return VIEWS.some(v=>v[0]===h)?h:null},wantsCompare=()=>location.hash==='#compare';
// one-click starting points; "go" returns the filters, the look of the map and one sentence about what is on screen
const STORIES=[
  {id:'heart',icon:'❤️',name:'Cardiovascular Hotspots',cat:'Cardiovascular',map:'pins',arcs:false,text:r=>`${r} has the highest modeled cardiovascular rates. Taller, redder columns mean higher.`},
  {id:'air',icon:'🫁',name:'Air Pollution & Asthma',code:'J45.909',map:'heat',arcs:false,text:()=>'Asthma is diagnosed more in richer places, so its heat does not simply follow dirty air.',act:'See the PM2.5 chart'},
  {id:'sugar',icon:'🩸',name:'10-Year Diabetes Trend',code:'E11.9',map:'pins',arcs:false,play:true,text:()=>'Type 2 diabetes from 2015 to 2026. Earlier years are modeled, not records.'},
  {id:'routes',icon:'🦟',name:'Global Infectious Routes',cat:'Infectious',map:'pins',arcs:true,spin:true,text:r=>`Infectious rates are highest in ${r}. Arcs are example travel links, not tracked spread.`}];
const DEFAULT_PINS=['los angeles|united states','tokyo|japan','london|united kingdom'];
function App({boot}){
  const [data,setData]=useState(load),link=useRef(null);link.current??=readLink(data.cities);const L=link.current; // what the address asked for
  const [view,setView]=useState(viewOf()||(L.sel||L.pins?'globe':boot.view)||'globe');
  const [panel,setPanel]=useState(wantsCompare()||L.pins&&!L.sel&&!viewOf()?'compare':boot.panel||null),[menu,setMenu]=useState(false),[map,setMap]=useState(boot.map||'pins'),[webgl,setWebgl]=useState(EARTH!==false),[cmd,setCmd]=useState(null),[story,setStory]=useState(null);
  const [year,setYear]=useState(L.year||boot.year||NOW),[playing,setPlaying]=useState(false);
  const [cat,setCat]=useState(CAT[boot.cat]?boot.cat:'All'),[code,setCode]=useState(L.code||(ICD.has(boot.code)?boot.code:'')),[region,setRegion]=useState(boot.region||'All'),[metric,setMetric]=useState(boot.metric||'rate');
  const [sel,setSel]=useState(L.sel||boot.sel||null),[q,setQ]=useState(boot.q||''),[open,setOpen]=useState(!!boot.open),[text,setText]=useState(boot.text||''),[toast,setToast]=useState(null),[sugg,setSugg]=useState(false);
  const [pins,setPinsRaw]=useState(()=>{const p=L.pins||F.store.get('gchdm-pins',null)||boot.pins||boot.cmp;return Array.isArray(p)?p.slice(0,F.MAX):DEFAULT_PINS});
  const [saved,setSavedRaw]=useState(()=>{const v=F.store.get('gchdm-views',null)||boot.saved;return Array.isArray(v)?v.filter(x=>x?.name&&x.v):[]});
  const [sim,setSim]=useState({...F.ZERO,...boot.sim}),[simOn,setSimOn]=useState(!!boot.simOn),[brief,setBrief]=useState(null),[tour,setTour]=useState(-1);
  const setPins=p=>{setPinsRaw(p);F.store.set('gchdm-pins',p)},setSaved=v=>{setSavedRaw(v);F.store.set('gchdm-views',v)};
  const live=useRef();live.current={view,year,cat,code,region,metric,sel,q,open,text,pins,saved,sim,simOn,panel,map};
  useEffect(()=>{try{window.claude?.hot?.snapshot(()=>live.current)}catch{}const f=()=>{if(wantsCompare())setPanel('compare');else if(viewOf())setView(viewOf())};addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),9000);return()=>clearTimeout(t)},[toast]);
  const openPanel=x=>{setToast(t=>t?.act?null:t);setMenu(false);if(innerWidth<=1100)setSel(null);setPanel(x)};
  const go=v=>{setToast(t=>t?.act?null:t);setMenu(false);setPanel(p=>p==='sim'?p:null);setView(v);if(v!==view)scrollTo({top:0});try{location.hash=v}catch{}};
  const put=(d,msg)=>{setData(d);save(d);setOpen(false);setToast({msg,undo:data});if(sel&&!d.cities.some(c=>c.id===sel))setSel(null)};
  useMemo(()=>syncCodes(data.cities),[data]);if(code&&!ICD.has(code))setCode('');
  const simD=React.useDeferredValue(sim),yearD=React.useDeferredValue(year),cache=useRef({});
  // each year is worked out once per dataset, so replaying the timeline is instant
  const timed=useMemo(()=>{const k=cache.current;if(k.data!==data){k.data=data;k.years={}}return k.years[yearD]??=atYear(data.cities,yearD)},[data,yearD]);
  const proj=useMemo(()=>simOn?F.project(timed,simD):timed,[timed,simD,simOn]);
  useEffect(()=>{if(!playing)return;if(year>=NOW){setPlaying(false);return}const t=setTimeout(()=>setYear(y=>Math.min(NOW,y+1)),950);return()=>clearTimeout(t)},[playing,year]);
  const play=()=>{if(playing)return setPlaying(false);if(year>=NOW)setYear(FIRST);setPlaying(true)};
  const all=proj,found=useMemo(()=>search(q,all),[q,all]);
  // a typed code or condition drives the view, unless the words match a city first
  const byCity=found.cities.length>0,qCodes=!byCity&&found.codes.length?found.codes:null,miss=q.trim().length>1&&!byCity&&!qCodes;
  const codes=useMemo(()=>code?[code]:qCodes||(cat==='All'?[...ICD.keys()]:[...ICD.values()].filter(m=>m.category===cat).map(m=>m.code)),[code,qCodes?.join(),cat,data]);
  const trendLabel=code||qCodes?.length===1?ICD.get(codes[0]).name:qCodes?`${qCodes.length} matching conditions`:cat==='All'?'All conditions':cat,label=trendLabel+(yearD<NOW?`, ${yearD}`:'');
  const regional=useMemo(()=>all.filter(c=>region==='All'||c.region===region),[all,region]);
  const list=useMemo(()=>{const s=byCity?new Set(found.cities):null;return miss?[]:regional.filter(c=>(!s||s.has(c.id))&&codes.some(k=>c.by[k])).sort((a,b)=>val(b,codes,metric)-val(a,codes,metric))},[regional,found,miss,codes,metric]);
  const scale=useScale(data.cities,codes,metric),city=all.find(c=>c.id===sel)||null;
  const focus=useMemo(()=>byCity||miss?new Set(list.map(c=>c.id)):code||qCodes?new Set(list.slice(0,10).map(c=>c.id)):null,[list,code,qCodes?.join(),byCity,miss]);
  const median=useMemo(()=>Object.fromEntries([...ICD.keys()].map(k=>[k,d3.median(all.filter(c=>c.by[k]),c=>c.by[k].rate_per_100k)])),[all]);S.median=median;
  const pop=d3.sum(list,c=>c.population),cases=d3.sum(list,c=>val(c,codes,'total')),clearQ=()=>{setQ('');setRegion('All')};
  const baseList=useMemo(()=>{const s=new Set(list.map(c=>c.id));return timed.filter(c=>s.has(c.id))},[list,timed]),gains=useMemo(()=>({all:F.prevented(baseList,sim,codes),...Object.fromEntries(F.LEVERS.map(l=>[l.id,F.prevented(baseList,{[l.id]:sim[l.id]},codes)]))}),[baseList,sim,codes]);
  const onPin=id=>{if(pins.includes(id))return setPins(pins.filter(x=>x!==id));const here=pins.filter(x=>all.some(c=>c.id===x));if(here.length>=F.MAX)return setToast({msg:'Four cities are pinned already. Unpin one first.',act:['Open Compare',()=>openPanel('compare')]});setPins([...here,id]);setToast({msg:`${all.find(c=>c.id===id).name} pinned. ${here.length+1} of ${F.MAX}.`,act:['Open Compare',()=>openPanel('compare')]})};
  const applyView=v=>{setCat(CAT[v.cat]?v.cat:'All');setCode(ICD.has(v.code)?v.code:'');setRegion(REGIONS.includes(v.region)?v.region:'All');setMetric(v.metric==='total'?'total':'rate');setQ(v.q||'');setPlaying(false);setYear(v.year>=FIRST&&v.year<=NOW?v.year:NOW);setSel(null)};
  const suggest=[label,region==='All'?'':'in '+region,metric==='total'?'by total cases':'',byCity?`matching ${q}`:''].filter(Boolean).join(' ');
  /* the address always describes what is on screen, and Copy Share Link gives the same address on the public site */
  const slugs=useMemo(()=>slugsFor(data.cities),[data]),pinSlugs=pins.map(id=>slugs.get(id)).filter(Boolean),ownPins=panel==='compare'||pins.join()!==DEFAULT_PINS.join();
  const here=linkOf({city:slugs.get(sel),icd:code,compare:ownPins?pinSlugs:null,year},panel==='compare'?'#compare':view==='globe'?'':'#'+view);
  useEffect(()=>{const t=setTimeout(()=>{try{history.replaceState(history.state,'',location.pathname+here+(location.hash&&view==='globe'&&panel!=='compare'?'#globe':''))}catch{}},250);return()=>clearTimeout(t)},[here]);
  const share=async id=>{const url=SITE+'/'+(typeof id==='string'?linkOf({city:slugs.get(id),icd:code,year}):here);setToast(await copyText(url)?{msg:'Link copied!',link:true}:{msg:url})};
  const exportList=async(kind,cs)=>{const set=new Set(codes),out=cs.map(c=>({...c,conditions:c.conditions.filter(x=>set.has(x.icd10_code))})),body=kind==='csv'?csvOf(out):jsonOf(out.map(plain),data.at),name='city-health-filtered.'+kind,r=await saveFile(name,body,kind==='csv'?'text/csv':'application/json');
    setToast(r==='saved'?{msg:name+' saved.'}:r==='declined'?{msg:'The export was cancelled.'}:{msg:'This view cannot save files.',act:['Copy instead',async()=>{try{await navigator.clipboard.writeText(body);setToast({msg:'Copied to the clipboard.'})}catch{setToast({msg:'Copying was blocked too. Use Export in Update Daily Data.'})}}]})};
  const keys=useRef();keys.current=e=>{
    if(tour>=0){if(e.key==='Escape')setTour(-1);return}
    const busy=document.querySelector('dialog[open]'),field=/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if(e.key==='Escape'&&!busy&&!sugg){if(menu){setMenu(false);document.getElementById('tools-btn')?.focus()}else if(panel)setPanel(null);return}
    if(e.ctrlKey||e.metaKey||e.altKey||busy||field)return;
    if(e.key==='/'){e.preventDefault();const i=document.getElementById('city-search');i.focus();i.select()}
    else if(e.key.toLowerCase()==='c'){e.preventDefault();openPanel(panel==='compare'?null:'compare')}};
  useEffect(()=>{const f=e=>keys.current(e);addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[]);
  useEffect(()=>{if(!menu)return;const f=e=>{if(!e.target.closest?.('.toolbox'))setMenu(false)};document.addEventListener('pointerdown',f,true);return()=>document.removeEventListener('pointerdown',f,true)},[menu]);
  const startTour=()=>{setToast(null);setSel(null);setMenu(false);setPanel(null);scrollTo({top:0});setSugg(false);go('globe');requestAnimationFrame(()=>setTour(0))},npin=pins.filter(x=>all.some(c=>c.id===x)).length;
  const openCity=id=>{setSel(id);setPanel(p=>p==='sim'&&innerWidth>1100?p:null);go('globe');scrollTo({top:0,behavior:still?'auto':'smooth'})};
  const pickCode=c=>{setCode(c);setCat('All');setQ('');setSugg(false)};
  const enter=e=>{if(e.key==='Escape')setSugg(false);if(e.key==='Enter'){setSugg(false);if(byCity&&list[0])openCity(found.cities.find(id=>list.some(c=>c.id===id)));else if(qCodes)pickCode(qCodes[0])}};
  const pickCity=id=>{setSel(id);if(id&&innerWidth<=1100)setPanel(null)};
  /* stories: the caption stays only while the filters are still the ones the story set */
  const filterKey=[cat,code,region,metric,q].join('|'),telling=story&&story.key===filterKey?STORIES.find(x=>x.id===story.id):null;
  const tell=t=>{const cs=t.code?[t.code]:[...ICD.values()].filter(m=>m.category===t.cat).map(m=>m.code),region=d3.greatest(REGIONS,g=>{const x=all.filter(c=>c.region===g),n=d3.sum(x,c=>c.population);return n?d3.sum(x,c=>sum(c,cs)*c.population)/n:0});
    setSel(null);setQ('');setSugg(false);setPanel(null);setCat(t.cat||'All');setCode(t.code||'');setRegion('All');setMetric('rate');setMap(t.map==='heat'&&!webgl?'flat':t.map);
    setPlaying(!!t.play);setYear(t.play?FIRST:NOW);setCmd({at:t.id==='heart'?CENTER[region]:t.id==='air'?CENTER['North America']:t.id==='sugar'?[60,20]:[20,10],k:t.id==='heart'?1.5:1,arcs:t.arcs,spin:t.spin});
    setStory({id:t.id,text:t.text(region),key:[t.cat||'All',t.code||'','All','rate',''].join('|')})};
  const seeAir=()=>{go('analytics');setTimeout(()=>document.getElementById('air-scatter')?.scrollIntoView({behavior:still?'auto':'smooth',block:'center'}),350)};
  const filtered=cat!=='All'||code||region!=='All'||q,clearAll=()=>{setCat('All');setCode('');setRegion('All');setQ('');setSel(null)};
  const codeNote=code?`${ICD.get(code).chapter}${ICD.get(code).who!==code?`. WHO edition code: ${ICD.get(code).who}`:''}`:'';
  const filters=html`<div class="filters" role="group" aria-label="Filters"><div class="frow">
    <select id="category" class=${cat!=='All'?'set':''} aria-label="Category" value=${cat} onChange=${e=>{setCat(e.target.value);setCode('');if(qCodes)setQ('')}}><option value="All">All categories</option>${CATS.map(k=>html`<option key=${k.id}>${k.id}</option>`)}</select>
    <select id="icd-ref" class=${code?'set':''} aria-label="ICD-10 code" title=${codeNote||undefined} value=${code} onChange=${e=>pickCode(e.target.value)}><option value="">All ICD-10 codes</option>${CATS.map(k=>html`<optgroup key=${k.id} label=${k.id}>${[...ICD.values()].filter(m=>m.category===k.id).map(m=>html`<option key=${m.code} value=${m.code}>${m.code}  ${m.name}</option>`)}</optgroup>`)}</select>
    <select id="region" class=${region!=='All'?'set':''} aria-label="Region" value=${region} onChange=${e=>{setRegion(e.target.value);setSel(null)}}><option value="All">All regions</option>${REGIONS.map(r=>html`<option key=${r}>${r}</option>`)}</select>
    <select id="metric" aria-label="Metric" value=${metric} onChange=${e=>setMetric(e.target.value)}><option value="rate">Rate per 100k</option><option value="total">Total cases</option></select>
    ${view==='globe'&&html`<div class="seg proj" role="group" aria-label="Map type">${[['pins',webgl?'3D Pins':'Globe'],...(webgl?[['heat','3D Heatmap']]:[]),['flat','Flat']].map(([m,n])=>html`<button key=${m} aria-pressed=${map===m} onClick=${()=>setMap(m)}>${n}</button>`)}</div>`}
    ${filtered&&html`<button class="fclear" id="clear-filters" onClick=${clearAll}><${Icon} n="x"/>Clear</button>`}
    ${simOn&&html`<span class="fclear on num">Projection, ${short(gains.all)} prevented<button aria-label="Return to baseline data" onClick=${()=>setSimOn(false)}><${Icon} n="x"/></button></span>`}</div></div>`;
  const time=html`<${F.Timeline} ...${{year,playing,play}} setYear=${y=>{setPlaying(false);setYear(y)}}/>`;
  const item=(id,ic,name,about,fn,extra)=>html`<button key=${id} id=${id} role="menuitem" onClick=${()=>{setMenu(false);fn()}}><${Icon} n=${ic}/><span><b>${name}</b><small>${about}</small></span>${extra}</button>`;
  return html`<header class="top glass"><div class="brand"><svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#13233f" stroke="#2dd4bf" strokeWidth="2"/><path d="M4 16h6l3-7 5 14 3-7h7" fill="none" stroke="#f8fafc" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round"/></svg><h1>Global City Health <span>& Disease Monitor</span></h1></div>
      <div class="find" onBlur=${e=>{if(!e.currentTarget.contains(e.relatedTarget))setSugg(false)}}><${Icon} n="search"/><input class="in" id="city-search" type="search" autocomplete="off" placeholder="Search 2,000+ cities, diseases, or ICD-10 codes..." aria-label="Search by city, country, condition or ICD-10 code" value=${q} onFocus=${()=>setSugg(true)} onChange=${e=>{setQ(e.target.value);setSugg(true);if(code)setCode('')}} onKeyDown=${enter}/>
          ${!q&&html`<kbd class="slash">/</kbd>`}${q&&html`<button class="clr" aria-label="Clear search" onClick=${()=>setQ('')}><${Icon} n="x"/></button>`}
          ${sugg&&(found.codes.length>0||found.cities.length>0||miss)&&html`<div class="sugg">${miss&&html`<p>No city, condition or code matches “${q.trim()}”.</p>`}${found.codes.length>0&&html`<p>Conditions</p>${found.codes.slice(0,8).map(c=>html`<button key=${c} onClick=${()=>pickCode(c)}><${Code} c=${c}/><span>${ICD.get(c).name}</span></button>`)}`}${found.cities.length>0&&html`<p>Cities</p>${found.cities.slice(0,8).map(id=>{const c=all.find(c=>c.id===id);return html`<button key=${id} onClick=${()=>{setQ('');setSugg(false);openCity(id)}}><span>${flag(c.country)}</span><span>${c.name} <span class="mute small">${c.country}</span></span></button>`})}`}</div>`}</div>
      <nav class="seg" aria-label="Views">${VIEWS.map(([id,ic,n])=>html`<button key=${id} aria-current=${view===id?'page':undefined} aria-label=${n} id=${'nav-'+id} onClick=${()=>go(id)}><${Icon} n=${ic}/><span>${n}</span></button>`)}</nav>
      <div class="toolbox" onBlur=${e=>{if(menu&&e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setMenu(false)}}><button class="btn" id="tools-btn" aria-haspopup="menu" aria-expanded=${menu} onClick=${()=>setMenu(!menu)}>Tools<${Icon} n="down"/></button>
        ${menu&&html`<div class="menu" role="menu">
          ${item('sim-toggle','sliders','What-If Simulator','Test cleaner air, prevention and vaccines',()=>openPanel('sim'))}
          ${item('nav-compare','columns',`Compare Cities (${npin})`,'Up to four side by side',()=>openPanel('compare'),html`<kbd>C</kbd>`)}
          ${item('saved-views','bookmark','Saved Views','Keep a set of filters',()=>openPanel('views'))}
          ${item('update','refresh','Update Data','Import, export or simulate a refresh',()=>setOpen(true))}<hr/>
          ${item('share','link','Copy Share Link','To exactly what you see now',()=>share())}
          ${item('tour','play','Take a 30-Second Tour','See where everything is',startTour)}
          <p class="num" id="stamp">Last updated ${when(data.at)}<br/>${data.kind}${simOn?', projected':''}</p></div>`}</div></header>
    <main class=${view==='globe'?'':'page'}>
    ${view==='globe'?html`<div class="hero ${city?'open':''} ${panel==='sim'?'left':''}">
        <${Globe} ...${{cities:regional,all,codes,metric,scale,sel,region,focus,label,map:webgl||map!=='heat'?map:'pins',cmd}} note=${codeNote} onReady=${setWebgl} onSel=${pickCity}/>
        <div class="over">${filters}<div class="stories" role="group" aria-label="Insight stories"><div class="frow">${STORIES.map(t=>html`<button key=${t.id} class="story" id=${'story-'+t.id} aria-pressed=${telling?.id===t.id} onClick=${()=>tell(t)}><span aria-hidden="true">${t.icon}</span>${t.name}</button>`)}</div></div></div>
        ${telling&&!city?html`<div class="caption" role="status"><p>${story.text}</p>${telling.act&&html`<button onClick=${seeAir}>${telling.act}</button>`}<button aria-label="Close story" onClick=${()=>setStory(null)}><${Icon} n="x"/></button></div>`:!list.length&&html`<div class="caption" role="status"><p>Nothing matches here.</p><button onClick=${clearAll}>Clear filters</button></div>`}
        ${time}${city&&html`<${Side} ...${{city,list,all,codes,metric,scale,label,trendLabel,code,median}} year=${yearD} onShare=${share} onSel=${setSel} onCode=${pickCode} ...${{pins,onPin,simOn}} onBrief=${setBrief}/>`}
      </div>
      <section class="page glance" id="glance"><button class="peek" onClick=${()=>document.getElementById('glance').scrollIntoView({behavior:still?'auto':'smooth'})}>At a glance<${Icon} n="down"/></button>
        <dl class="kpis num"><div class="card"><dt>Cities shown</dt><dd>${int(list.length)} <small>of ${int(all.length)}</small></dd></div><div class="card"><dt>Residents covered</dt><dd>${short(pop)}</dd></div><div class="card"><dt>Estimated cases</dt><dd>${short(cases)}</dd></div><div class="card"><dt>Average rate per 100k</dt><dd>${pop?int(cases/pop*1e5):'–'} <small>weighted</small></dd></div></dl>
        <${TopList} ...${{list,codes,metric,scale,label,pins,onPin,clearQ}} onSel=${openCity}/></section>`
    :html`${filters}${time}${code&&html`<p class="mute small codenote"><${Code} c=${code}/> ${codeNote}</p>`}`}
    ${view==='analytics'&&html`<${Analytics} ...${{all,list,regional,codes,cat,code,label,metric}} year=${yearD} onOpen=${openCity} onCode=${pickCode}/>`}
    ${view==='rankings'&&html`<${Table} ...${{list,codes,metric,scale,label,median,clearQ,pins,onPin}} onExport=${exportList} onOpen=${openCity} onCode=${pickCode}/>`}</main>
    ${panel==='sim'&&html`<${F.Slide} id="sim-panel" side="left" title="What-If Simulator" about="Move a slider and watch the globe, charts and rankings respond." close=${()=>setPanel(null)}><${F.Simulator} ...${{sim,setSim,label}} on=${simOn} setOn=${setSimOn} saved=${gains.all} byLever=${gains} count=${list.length}/><//>`}
    ${panel==='compare'&&html`<${F.Slide} id="compare-panel" wide scrim title="Compare Cities" about="Pin up to four cities to see them side by side." close=${()=>setPanel(null)}><${F.Compare} ...${{all,pins,setPins,cat,codes,label,trendLabel,metric,data,simOn}} year=${yearD} onOpen=${openCity} onCode=${pickCode}/><//>`}
    ${panel==='views'&&html`<${F.Slide} id="views-panel" scrim title="Saved Views" about="Return to a set of filters in one click." close=${()=>setPanel(null)}><${F.Views} ...${{saved,setSaved,suggest}} current=${{cat,code,region,metric,q,year}} apply=${v=>{applyView(v);setPanel(null)}} isBaseline=${data.kind==='Modeled baseline'} resetData=${()=>{put(baseline(),'Default dataset restored');setPanel(null)}}/><//>`}
    <footer><div><div><h3>Medical data disclaimer</h3><p>The built-in figures are modeled estimates made for this prototype. They follow broad national and regional patterns; they are not official city counts and were not taken from the databases of the organizations listed here. Please do not use them for diagnosis, treatment, coding, billing or policy decisions. For a health concern, talk with a clinician.</p>
      <p>Codes follow ICD-10-CM, with the WHO edition’s form shown where it differs, and chapters follow the WHO edition. Rates are crude, for all ages. A person with two conditions counts in both, so totals are diagnoses rather than people. Influenza, pneumonia, tuberculosis, malaria, dengue and gastroenteritis are episodes per year that reach medical care. Urban boundaries differ between cities.</p>
      <p>Most city names, positions and populations come from <a href="https://www.geonames.org" target="_blank" rel="noopener">GeoNames</a> (CC BY 4.0). Their disease rates and air quality are modeled from nearby cities and the country’s pattern.</p>
      <p>Earlier years on the timeline are not records. They apply one yearly growth rate per region and category to the current rates, at today’s population. PM2.5 values are approximate recent annual means, not monitor readings, and stay the same on the timeline.</p></div>
      <div><h3>Reference organizations</h3><ul>${ORGS.map(([n,u,d])=>html`<li key=${n}><a href=${u} target="_blank" rel="noopener">${n}</a>: ${d}</li>`)}</ul></div></div></footer>
    <${Modal} open=${open} close=${()=>setOpen(false)} ...${{data,text,setText}}
      onApply=${r=>{const sample=/Sample update, not real data/.test(text);put(commit(data,r.build(),r.at||new Date().toISOString(),sample?'Sample update':'Your data'),`${r.updated} updated, ${r.added} new`);setText('')}}
      onSim=${()=>put(commit(data,simulate(data),new Date().toISOString(),'Simulated refresh'),`Simulated refresh applied to ${all.length} cities`)}
      onReset=${()=>put(baseline(),'Baseline restored')}/>
    <${F.Brief} city=${brief&&all.find(c=>c.id===brief)||null} data=${data} simOn=${simOn} year=${yearD} url=${SITE+'/'+linkOf({city:slugs.get(brief),year})} close=${()=>setBrief(null)} saveFile=${saveFile}/>
    ${tour>=0&&html`<${F.Tour} step=${tour} setStep=${setTour}/>`}
    ${toast&&html`<div class="toast" role="status">${toast.link&&html`<${Icon} n="check"/>`}<span>${toast.msg}</span>${toast.undo&&html`<button onClick=${()=>{setData(toast.undo);save(toast.undo);setToast(null)}}><${Icon} n="undo"/>Undo</button>`}${toast.act&&html`<button onClick=${()=>{const f=toast.act[1];setToast(null);f()}}>${toast.act[0]}</button>`}</div>`}`;
}
const start=d=>ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} boot=${d||{}}/>`);
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
}
