{
const {useState,useEffect,useMemo,useRef,useCallback}=React;
const html=htm.bind(React.createElement);
const R=Recharts, still=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- categories, ICD-10 registry ---------- */
const CATS=[['Cardiovascular','#338ced'],['Respiratory','#e76624'],['Metabolic','#00a888'],['Infectious','#d28e05'],['Neurological/Mental Health','#e24d8b']].map(([id,color])=>({id,color}));
const CAT=Object.fromEntries(CATS.map(c=>[c.id,c]));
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
const GRID='#47597680',MUTE='#b3c0d4',KEY='gchdm-v2',NOW=2026;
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
bookmark:'<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
printer:'<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
columns:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>',
sliders:'<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
thumb:'<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
flask:'<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/>'}; // Lucide (ISC)
const Icon=({n})=>html`<svg class="i" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML=${{__html:ICONS[n]}}/>`;

/* ---------- formatting ---------- */
const int=n=>n>0&&n<10?String(+n.toFixed(1)):Math.round(n).toLocaleString('en-US');
const short=n=>n>=1e9?(n/1e9).toFixed(2)+'B':n>=1e6?(n/1e6).toFixed(n>=1e8?0:1)+'M':n>=1e4?Math.round(n/1e3)+'K':int(n);
const tick=n=>d3.format('.3~s')(n).replace('k','K').replace('G','B');
const when=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const signed=p=>p==null?'–':Math.abs(p)<.005?'0.00%':(p>0?'+':'−')+Math.abs(p).toFixed(2)+'%';
const show=(v,m)=>m==='rate'?int(v):short(v);
const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’]/g,"'").replace(/ł/gi,"l").toLowerCase().trim();
const idOf=(a,b)=>fold(a)+'|'+fold(b);
const ISO=Object.fromEntries(COUNTRY_ROWS.split('\n').map(l=>l.split('|')).map(p=>[fold(p[0]),p[1]]));
const flag=c=>{const i=ISO[fold(c)];return i?String.fromCodePoint(...[...i].map(x=>127397+x.charCodeAt(0))):''};

/* ---------- city model ----------
   city = {id,name,country,region,lat,lng,population,conditions:[full ICD-10 records],by:{code:record}} */
const rnd=r=>r<10?Math.round(r*10)/10:r<1000?Math.round(r):Math.round(r/10)*10;
const record=(code,rate,pop,chg,source)=>{const m=ICD.get(code);return {category:m.category,condition_name:m.name,icd10_code:code,icd10_chapter:m.chapter,cases_total:Math.round(rate*pop/1e5),rate_per_100k:rate,daily_change_pct:chg,source}};
const hydrate=(b,conditions)=>{const c={id:b.id,name:b.name,country:b.country,region:b.region,lat:b.lat,lng:b.lng,population:b.population,conditions:conditions.sort((a,b)=>b.rate_per_100k-a.rate_per_100k)};c.by=Object.fromEntries(c.conditions.map(x=>[x.icd10_code,x]));return c};
const sum=(c,codes)=>{let s=0;for(const k of codes)s+=c.by[k]?.rate_per_100k||0;return s};
const val=(c,codes,metric)=>metric==='rate'?sum(c,codes):sum(c,codes)*c.population/1e5;
const move=(c,codes)=>{let a=0,b=0;for(const k of codes){const x=c.by[k];if(x&&x.daily_change_pct!=null){a+=x.rate_per_100k*x.daily_change_pct;b+=x.rate_per_100k}}return b?a/b:null};
const topOf=(c,codes)=>{const s=new Set(codes);return c.conditions.find(x=>s.has(x.icd10_code)&&x.rate_per_100k>0)};
const growth=(region,category)=>(TRENDS[region]||TRENDS.Asia)[CATS.findIndex(k=>k.id===category)]||0;
// modeled day-to-day drift: the yearly trend spread over a year, plus flu season
const drift=(code,region,lat)=>{const m=ICD.get(code);return +(growth(region,m.category)/365+(code==='J11.1'?(lat>20?.6:lat<-20?-.4:.05):0)).toFixed(3)};

let BASE=null;
function baseCities(){
  if(BASE)return BASE;const K={};
  COUNTRY_ROWS.split('\n').forEach(l=>{const [n,,region,pf,inf]=l.split('|');K[n]={region,pf:PROFILES[pf],inf:inf.split(',').map(Number)}});
  const INF=['A15.0','B20','B18.1','B18.2','B50.9','A90'];
  return BASE=CITY_ROWS.split('\n').flatMap(l=>{const i=l.indexOf(':'),country=l.slice(0,i),k=K[country];
    return l.slice(i+1).split(';').map(s=>{const [name,lat,lng,pop,...f]=s.split(','),mult=f.map(Number),population=Math.round(pop*1e6);
      const raw={...Object.fromEntries(PROFILE_CODES.map((c,j)=>[c,k.pf[j]])),...Object.fromEntries(INF.map((c,j)=>[c,k.inf[j]]))};
      return hydrate({id:idOf(name,country),name,country,region:k.region,lat:+lat,lng:+lng,population},
        Object.entries(raw).map(([c,r])=>{const m=ICD.get(c),j=CATS.findIndex(x=>x.id===m.category);return record(c,rnd(r*(mult[j]??1)),population,drift(c,k.region,+lat),'Modeled (ref. '+m.ref+')')}))})});
}
const snap=(cities,at)=>({at,r:Object.fromEntries(cities.map(c=>[c.id,Object.fromEntries(c.conditions.map(x=>[x.icd10_code,x.rate_per_100k]))]))});
const baseline=()=>{const cities=baseCities();return {cities,at:BASELINE_AT,kind:'Modeled baseline',log:[snap(cities,BASELINE_AT)]}};
const commit=(d,cities,at,kind)=>({cities,at,kind,log:[...d.log,snap(cities,at)].slice(-12)});
function simulate(d){
  const n=d3.randomNormal();
  return d.cities.map(c=>hydrate(c,c.conditions.map(x=>{const y=ICD.get(x.icd10_code).yearly,m=y?6:1.5;const p=Math.max(-m,Math.min(m,n()*(y?2.2:.45))),r=+(x.rate_per_100k*(1+p/100)).toFixed(1);
    return record(x.icd10_code,r,c.population,+p.toFixed(2),'Simulated, not real data')})));
}

/* ---------- import and export ---------- */
const KEYS={name:/^(city|name|cityname)$/,country:/^country/,region:/^(region|continent)$/,lat:/^lat/,lng:/^(lng|lon)/,population:/^pop/,code:/^(icd|code$)/,cname:/^condition(name)?$/,category:/^(category|diseasecategory)$/,rate:/^(rate|rateper100k)/,cases:/^(cases|totalcases)/,chg:/^(dailychange|change)/,source:/^source/,chapter:/chapter/};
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
    if(p.region){const g=REGIONS.find(x=>fold(x)===fold(p.region));if(!g)return bad('region must be one of '+REGIONS.join(', '));p.region=g}
    if(!old){const miss=['country','region','lat','lng','population'].filter(f=>!(f in p));if(miss.length)return bad('new city is missing '+miss.join(', '))}
    const id=old?.id||idOf(p.name,p.country);if(out.has(id))return bad('appears twice, first entry kept');
    const base={id,name:old?.name||p.name,country:old?.country||p.country,region:p.region||old.region,lat:p.lat??old.lat,lng:p.lng??old.lng,population:p.population??old.population};
    const by=new Map((old?.conditions||[]).map(x=>[x.icd10_code,record(x.icd10_code,x.rate_per_100k,base.population,x.daily_change_pct,x.source)]));
    // older four-category files: shape the regional average to the category rates given
    if(!Array.isArray(rawConds)&&OLD.some(k=>k in top)){
      if(old&&/^Modeled estimate/.test(top.source||'')){skipped++;return}
      const peers=baseCities().filter(c=>c.region===base.region);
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
      if(old&&!ok&&!['lat','lng','population','region'].some(f=>f in p&&p[f]!==old[f]))return bad('nothing to change');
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
const plain=c=>({city:c.name,country:c.country,region:c.region,lat:c.lat,lng:c.lng,population:c.population,conditions:c.conditions});
const jsonOf=(cities,at)=>JSON.stringify({schema:'city-health-icd10/2',updatedAt:at||new Date().toISOString(),cities},null,2);
const csvOf=cs=>d3.csvFormat(cs.flatMap(c=>c.conditions.map(x=>({city:c.name,country:c.country,region:c.region,lat:c.lat,lng:c.lng,population:c.population,...x}))));
const templateCities=()=>['new york|united states','lagos|nigeria'].map(id=>baseCities().find(c=>c.id===id));
function sampleUpdate(cities){
  const have=new Set(cities.map(c=>c.id)),base=baseCities(),src='Sample update, not real data';
  const news=[['Akureyri','Iceland','Europe',65.68,-18.1,20000,'Reykjavik'],['Huye','Rwanda','Africa',-2.6,29.74,60000,'Kigali'],['Lautoka','Fiji','Oceania',-17.61,177.45,70000,'Suva']];
  const conds=(from,pop,f)=>from.conditions.map((x,i)=>record(x.icd10_code,rnd(x.rate_per_100k*(1+f*Math.sin(i*2.4))),pop,x.daily_change_pct,src));
  const small=['London','Tokyo','Nairobi'].map(n=>cities.find(c=>c.name===n)).filter(Boolean).map(c=>({...plain(c),conditions:c.conditions.filter(x=>/J11|A09/.test(x.icd10_code)).map(x=>{const r=+(x.rate_per_100k*1.04).toFixed(1);return record(x.icd10_code,r,c.population,4,src)})}));
  return jsonOf([...news.filter(n=>!have.has(idOf(n[0],n[1]))).map(([city,country,region,lat,lng,population,like])=>({city,country,region,lat,lng,population,conditions:conds(base.find(c=>c.name===like),population,.08)})),...small]);
}

/* ---------- storage: one browser only ---------- */
const pack=d=>({v:2,built:baseCities().length,at:d.at,kind:d.kind,log:d.log,codes:[...ICD.values()].filter(m=>!BUILT_IN.includes(m.code)).map(m=>[m.code,m.who,m.name,m.category,m.yearly?'y':'p',m.ref,m.words]),cities:d.cities.map(({conditions,by,...b})=>({...b,c:conditions.map(x=>[x.icd10_code,x.rate_per_100k,x.daily_change_pct,x.source])}))});
const save=d=>{const p=pack(d);for(const log of [p.log,p.log.slice(-3)])try{localStorage.setItem(KEY,JSON.stringify({...p,log}));return}catch{}};
function load(){
  try{const p=JSON.parse(localStorage.getItem(KEY));if(p?.v===2&&p.cities.length){
    const base=baseCities(),grown=p.built!==base.length;if(grown&&p.kind==='Modeled baseline')return baseline();
    p.codes.forEach(a=>addCode(...a));const cities=p.cities.map(b=>hydrate(b,b.c.map(([k,r,g,s])=>record(k,r,b.population,g,s))));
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
function search(q,cities){
  const s=fold(q),none={cities:[],codes:[]};if(s.length<2)return none;
  const metas=[...ICD.values()],asCode=s.replace(/^icd-?10:?\s*/,'');
  if(/^[a-z]\d/.test(asCode))return {isCode:true,cities:[],codes:metas.filter(m=>fold(m.code).startsWith(asCode)||fold(m.who).startsWith(asCode)||fold(m.code).replace('.','').startsWith(asCode)).map(m=>m.code)};
  const starts=x=>fold(x).split(/[\s(/,]+/).some((w,i,a)=>a.slice(i).join(' ').startsWith(s));
  return {codes:metas.filter(m=>starts(m.name)||starts(m.words)).map(m=>m.code),cities:cities.filter(c=>starts(c.name)||starts(c.country)).map(c=>c.id)};
}

/* ---------- small shared parts ---------- */
const HEAT=d3.scaleLinear([0,.45,.7,1],['#2dd4bf','#fbbf24','#fb8c5a','#f43f5e']).clamp(true);
function useScale(cities,codes,metric){return useMemo(()=>{const [a=0,b=1]=d3.extent(cities,c=>val(c,codes,metric)),s=d3.scaleSqrt([a,b],[0,1]).clamp(true),t=v=>a===b?.5:s(v);return {a,b,mid:s.invert(.5),t,color:v=>HEAT(t(v)),tier:v=>t(v)<.34?'lo':t(v)<.67?'mid':'hi'}},[cities,codes,metric])}
const TIER={lo:'Lower',mid:'Moderate',hi:'Elevated'};
const Badge=({t,small})=>html`<span class="badge ${t}">${TIER[t]}${small?'':' burden'}</span>`;
const Code=({c,onPick,bare})=>{const m=ICD.get(c),txt=(bare?'':'ICD-10: ')+c;return onPick?html`<button class="icd" title="${m.name}. ${m.chapter}. Show cities for this code." onClick=${e=>{e.stopPropagation();onPick(c)}}>${txt}</button>`:html`<span class="icd">${txt}</span>`};
const Empty=({title,children})=>html`<div class="none"><svg class="art" viewBox="0 0 150 110" aria-hidden="true"><ellipse cx="72" cy="100" rx="48" ry="6" fill="#0f172a" opacity=".6"/><circle cx="68" cy="52" r="36" fill="#2b3f63"/><path d="M42 40q10-14 24-12 6 8-4 13-2 9-12 9-7-2-8-10zM74 58q14-6 22 2-1 15-13 20-9-6-9-22z" fill="#4f7a8f"/><path d="M32 52a36 36 0 0 1 20-32" fill="none" stroke="#fdba8c" stroke-width="3" stroke-linecap="round"/><circle cx="58" cy="54" r="2.6" fill="#f8fafc"/><circle cx="78" cy="54" r="2.6" fill="#f8fafc"/><path d="M62 65q6 4 12 0" fill="none" stroke="#f8fafc" stroke-width="2.4" stroke-linecap="round"/><circle cx="104" cy="66" r="17" fill="#fdba8c22" stroke="#fdba8c" stroke-width="4"/><path d="m116 79 14 15" stroke="#fdba8c" stroke-width="7" stroke-linecap="round"/><path d="M128 22v10M123 27h10M16 22v8M12 26h8" stroke="#2dd4bf" stroke-width="2.4" stroke-linecap="round"/></svg><h3>${title}</h3><div>${children}</div></div>`;

/* ---------- globe ---------- */
let WORLD=null;const worldReady=fetch('world.json').then(r=>r.json()).then(w=>{WORLD={land:topojson.feature(w,w.objects.land),countries:topojson.feature(w,w.objects.countries),borders:topojson.mesh(w,w.objects.countries,(a,b)=>a!==b)}}).catch(()=>{});
const baseOf=(flat,w,h)=>flat?Math.min((w-16)/5.5,(h-70)/2.8):Math.min(w,h-16)/2-22;
const auras=new Map();
const aura=t=>{const k=Math.round(t*14);if(!auras.has(k)){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),col=d3.color(HEAT(k/14)),r=g.createRadialGradient(64,64,8,64,64,64);[[0,.8],[.4,.46],[.8,.2],[.94,.12],[1,0]].forEach(([o,a])=>{col.opacity=a;r.addColorStop(o,col.formatRgb())});g.fillStyle=r;g.fillRect(0,0,128,128);auras.set(k,c)}return auras.get(k)};
// D3 canvas: the flat map, and the globe where WebGL or globe.gl is unavailable
function CanvasGlobe({cities,codes,metric,scale,sel,onSel,region,focus,label,flatMap,bar}){
  const cv=useRef(),st=useRef({rot:flatMap?[-11,-18]:[-20,-18],k:1,pan:0,hover:null,grow:new Map(),pts:[]}).current;
  const [spin,setSpin]=useState(!still),[tip,setTip]=useState(null);
  const p=useRef();p.current={cities,codes,metric,scale,sel,flatMap,spin,focus};
  const draw=useCallback(()=>{
    const el=cv.current;if(!el)return;const w=el.clientWidth,h=el.clientHeight,dpr=Math.min(2,devicePixelRatio||1);if(!w||!h)return;
    if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)}
    const {cities,codes,metric,scale,sel,flatMap,focus}=p.current,g=el.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
    const base=baseOf(flatMap,w,h),k=st.k;st.scale=base*k;
    const proj=(flatMap?d3.geoNaturalEarth1().rotate([st.rot[0],0]):d3.geoOrthographic().rotate(st.rot).clipAngle(90)).scale(st.scale).translate([w/2,h/2+(flatMap?st.pan:0)]).precision(.4);
    const path=d3.geoPath(proj,g),fill=(o,c)=>{g.beginPath();path(o);g.fillStyle=c;g.fill()},line=(o,c,lw)=>{g.beginPath();path(o);g.strokeStyle=c;g.lineWidth=lw;g.stroke()};
    let sea='#1a2a49';
    if(!flatMap){const R0=st.scale,glow=g.createRadialGradient(w/2,h/2,R0*.96,w/2,h/2,R0*1.1);glow.addColorStop(0,'#8fb4ea55');glow.addColorStop(1,'#8fb4ea00');g.fillStyle=glow;g.fillRect(0,0,w,h);sea=g.createRadialGradient(w/2-R0*.35,h/2-R0*.4,R0*.1,w/2,h/2,R0);sea.addColorStop(0,'#2b4470');sea.addColorStop(1,'#152240')}
    fill({type:'Sphere'},sea);line(d3.geoGraticule10(),'#c9dcff12',1);
    if(WORLD){fill(WORLD.land,'#3d5178');line(WORLD.borders,'#1a284899',.8)}
    line({type:'Sphere'},'#a5bfe866',1.2);
    const mid=[-st.rot[0],-st.rot[1]],crowd=Math.min(1,(220/Math.max(1,cities.length))**.35),zf=Math.max(.74,Math.min(1.3,.8+(k-1)*.34))*(w<520?.88:1)*(crowd+(1-crowd)*Math.max(0,Math.min(1,(k-1)/3))); // more cities, smaller markers until you zoom in
    const pri=c=>c.id===sel?3:c.id===st.hover?2:focus?.has(c.id)?1:0;
    const pts=cities.filter(c=>flatMap||d3.geoDistance([c.lng,c.lat],mid)<1.5).map(c=>{const v=val(c,codes,metric),t=scale.t(v),xy=proj([c.lng,c.lat]),e=st.grow.get(c.id)||0;return {c,v,t,x:xy[0],y:xy[1],e,p:pri(c),core:(4.2+3.8*t)*zf*(1+.45*e),halo:(11+27*t)*zf*(1+.3*e)}}).filter(q=>q.x>-40&&q.y>-40&&q.x<w+40&&q.y<h+40).sort((a,b)=>b.p-a.p||b.t-a.t);
    // where cores would collide, the lower one becomes a compact pin so every city stays visible
    const placed=[];for(const q of pts){q.mini=!q.p&&placed.some(o=>Math.hypot(o.x-q.x,o.y-q.y)<(o.core+q.core)*1.15);if(q.mini)q.core=Math.min(q.core,3*Math.max(1,zf));else placed.push(q)}
    st.pts=pts;const dim=q=>focus&&!q.p?.28:1;
    for(const q of [...pts].reverse())if(!q.mini){g.globalAlpha=dim(q)*(focus?.has(q.c.id)?1:.85);g.drawImage(aura(q.t),q.x-q.halo,q.y-q.halo,q.halo*2,q.halo*2)}
    const s=pts.find(q=>q.c.id===sel);
    if(s){const ph=still?.35:(performance.now()%2400)/2400;for(const o of still?[.35]:[ph,(ph+.5)%1]){g.globalAlpha=(1-o)*.9;g.beginPath();g.arc(s.x,s.y,s.core+4+o*34,0,7);g.strokeStyle='#fff4e6';g.lineWidth=2.4*(1-o)+.4;g.stroke()}}
    for(const q of [...pts].reverse()){const col=HEAT(q.t);g.globalAlpha=dim(q);
      g.beginPath();g.arc(q.x,q.y,q.core+1.6,0,7);g.fillStyle='#0f172a';g.fill();
      g.beginPath();g.arc(q.x,q.y,q.core,0,7);g.fillStyle=col;g.fill();
      if(!q.mini){const r=q.core*.62,gl=g.createRadialGradient(q.x,q.y,0,q.x,q.y,r);gl.addColorStop(0,'#fffdf7');gl.addColorStop(.35,'#fffdf7cc');gl.addColorStop(1,'#fffdf700');g.fillStyle=gl;g.beginPath();g.arc(q.x,q.y,r,0,7);g.fill();
        g.beginPath();g.arc(q.x,q.y,q.core,0,7);g.strokeStyle='#f8fafc';g.lineWidth=q.p>1?2.4:1.5;g.stroke()}}
    g.globalAlpha=1;g.font='600 13px Figtree,system-ui,sans-serif';g.textBaseline='middle';g.lineJoin='round';const boxes=[],min=k<1.6?1e7:k<2.8?4e6:0;
    for(const q of [...pts].sort((a,b)=>b.p-a.p||(focus?b.t-a.t:b.c.population-a.c.population))){if(!q.p&&(focus||q.c.population<min))continue;const tw=g.measureText(q.c.name).width,x=q.x+q.core+6,b=[x-2,q.y-9,x+tw+2,q.y+9];
      if(q.p<2&&(b[2]>w-4||boxes.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1])||pts.some(o=>o!==q&&o.x+o.core>b[0]&&o.x-o.core<b[2]&&o.y+o.core>b[1]&&o.y-o.core<b[3])))continue;
      boxes.push(b);g.strokeStyle='#0f172ae0';g.lineWidth=3.5;g.strokeText(q.c.name,x,q.y);g.fillStyle='#fdf8f0';g.fillText(q.c.name,x,q.y)}
  },[]);
  // one frame loop: runs only while something moves
  const kick=useCallback(()=>{if(st.raf)return;st.last=0;const loop=ms=>{st.raf=0;const P=p.current,gap=st.last?ms-st.last:33;let busy=!!P.sel&&!still;
      if(!st.last||gap>=30){
        if(st.fly){const f=st.fly;f.t0??=ms;const u=still?1:Math.min(1,(ms-f.t0)/850),e=d3.easeCubicInOut(u);st.rot=[f.from[0]+f.dl*e,f.from[1]+f.dp*e];st.k=f.fk+(f.k-f.fk)*e;st.pan=f.fp+(f.tp-f.fp)*e;if(u===1)st.fly=null}
        else if(P.spin&&!P.flatMap)st.rot=[st.rot[0]+Math.min(gap,60)*.005,st.rot[1]];
        for(const id of new Set([...st.grow.keys(),st.hover]))if(id){const now=st.grow.get(id)||0,to=id===st.hover?1:0,n=still?to:now+(to-now)*.3;if(Math.abs(n-to)<.02)to?st.grow.set(id,1):st.grow.delete(id);else{st.grow.set(id,n);busy=true}}
        draw();st.last=ms}
      if(busy||st.fly||(P.spin&&!P.flatMap))st.raf=requestAnimationFrame(loop)};st.raf=requestAnimationFrame(loop)},[]);
  const fly=useCallback((lng,lat,k)=>{const from=[...st.rot];let tp=0;const el=cv.current;if(p.current.flatMap&&el)tp=-(d3.geoNaturalEarth1().scale(baseOf(true,el.clientWidth,el.clientHeight)*k).translate([0,0])([0,lat])[1]);
    st.fly={from,dl:((-lng-from[0]+540)%360+360)%360-180,dp:-lat-from[1],fk:st.k,k,fp:st.pan,tp};kick()},[]);
  const zoom=f=>{st.fly=null;st.k=Math.max(.8,Math.min(12,st.k*f));setTip(null);kick()};
  useEffect(()=>{kick()});
  useEffect(()=>{worldReady.then(kick);document.fonts?.ready.then(kick);const el=cv.current,ro=new ResizeObserver(()=>{draw();kick()});ro.observe(el);const wheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015))};el.addEventListener('wheel',wheel,{passive:false});return()=>{ro.disconnect();el.removeEventListener('wheel',wheel);cancelAnimationFrame(st.raf);st.raf=0}},[]);
  const first=useRef(true);
  useEffect(()=>{if(first.current){first.current=false;if(region==='All')return}const c=CENTER[region];if(region!=='All')setSpin(false);fly(c[0],flatMap&&region==='All'?0:c[1],region==='All'?1:flatMap?2.2:region==='Europe'?2.6:1.6)},[region]);
  useEffect(()=>{setTip(null);if(!sel)return;setSpin(false);const c=p.current.cities.find(c=>c.id===sel);if(c)fly(c.lng,c.lat,Math.max(st.k,1.8))},[sel]);
  const only=focus&&focus.size===1?[...focus][0]:null;useEffect(()=>{const c=only&&p.current.cities.find(c=>c.id===only);if(c){setSpin(false);fly(c.lng,c.lat,Math.max(st.k,1.8))}},[only]);
  const hit=e=>{const b=cv.current.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let best=null,bd=1e9;for(const q of st.pts){const d=Math.hypot(q.x-x,q.y-y);if(d<Math.max(q.core+4,e.pointerType==='touch'?20:9)&&d<bd){bd=d;best=q}}return best};
  const ptr=useRef(new Map()).current;
  const down=e=>{try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}ptr.set(e.pointerId,[e.clientX,e.clientY]);st.moved=ptr.size>1?99:0;st.fly=null;setTip(null)};
  const move_=e=>{
    if(!ptr.has(e.pointerId)){const q=hit(e),id=q?.c.id||null;if(id!==st.hover){st.hover=id;cv.current.classList.toggle('hot',!!q);if(q&&p.current.spin)setSpin(false);const W=cv.current.clientWidth,H=cv.current.clientHeight;setTip(q?{id,x:q.x+290>W?Math.max(8,q.x-284):q.x+20,y:Math.max(8,Math.min(H-250,q.y-90))}:null);kick()}return}
    const a=ptr.get(e.pointerId),dx=e.clientX-a[0],dy=e.clientY-a[1];
    if(ptr.size===2){const o=[...ptr].find(([i])=>i!==e.pointerId)[1],d0=Math.hypot(a[0]-o[0],a[1]-o[1]),d1=Math.hypot(e.clientX-o[0],e.clientY-o[1]);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(d0>0)zoom(d1/d0);return}
    ptr.set(e.pointerId,[e.clientX,e.clientY]);st.moved+=Math.abs(dx)+Math.abs(dy);if(st.moved>4&&spin)setSpin(false);
    const k=57.3/st.scale;st.rot=[st.rot[0]+dx*k,flatMap?st.rot[1]:Math.max(-85,Math.min(85,st.rot[1]-dy*k))];if(flatMap)st.pan=Math.max(-1.45*st.scale,Math.min(1.45*st.scale,st.pan+dy));kick()};
  const up=e=>{const tap=ptr.has(e.pointerId)&&st.moved<=6&&ptr.size===1;ptr.delete(e.pointerId);if(tap){const q=hit(e);if(q)onSel(q.c.id)}};
  const key=e=>{const m={ArrowLeft:[12,0],ArrowRight:[-12,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];if(m){e.preventDefault();setSpin(false);st.fly=null;st.rot=[st.rot[0]+m[0]/st.k,Math.max(-85,Math.min(85,st.rot[1]+m[1]/st.k))];if(flatMap)st.pan-=m[1]*4;kick()}else if(e.key==='+'||e.key==='=')zoom(1.25);else if(e.key==='-')zoom(.8)};
  return html`<section class="card stage" aria-label="City map">
    <canvas ref=${cv} id="globe-canvas" tabIndex="0" role="img" aria-label="World map of ${cities.length} cities. Arrow keys rotate, plus and minus zoom. The rankings table lists the same cities." onPointerDown=${down} onPointerMove=${move_} onPointerUp=${up} onPointerCancel=${e=>ptr.delete(e.pointerId)} onPointerLeave=${()=>{st.hover=null;setTip(null);kick()}} onKeyDown=${key}/>
    ${bar}<${GlobeTools} zoomIn=${()=>zoom(1.4)} zoomOut=${()=>zoom(1/1.4)} reset=${()=>{const c=CENTER[region];fly(c[0],flatMap?0:c[1],1)}} spin=${spin} setSpin=${flatMap?null:setSpin}/>
    <${GlobeLegend} ...${{label,metric,scale}}/><${GlobeTip} tip=${tip} ...${{cities,codes,metric,scale}}/>
  </section>`;
}

/* ---------- 3D satellite globe (globe.gl) ----------
   Needs: globe.gl on the page (window.Globe), world.json, and the shared helpers above. */
const GlobeGL=window.Globe; // globe.gl's own global, kept apart from the Globe component below
const TEX='https://unpkg.com/three-globe@2.45.7/example/img/';
const SKIN={
  day:{img:TEX+'earth-blue-marble.jpg',air:'#7dd3fc',airAlt:.17,fill:.4},
  night:{img:TEX+'earth-night.jpg',air:'#6366f1',airAlt:.24,fill:.15}};
const BUMP=TEX+'earth-topology.png';
const HUBS=['New York','London','Tokyo','Dubai','Singapore','São Paulo','Johannesburg','Frankfurt','Sydney','Los Angeles'];
const ROUTES=[[0,1],[0,9],[0,5],[0,7],[1,3],[1,4],[1,6],[1,7],[2,9],[2,4],[2,8],[3,4],[3,6],[3,7],[4,8],[5,7],[5,6],[8,9]];
// country names in world.json that differ from the names in data.js
const ATLAS={'United States of America':'United States','Dem. Rep. Congo':'DR Congo','Congo':'Republic of the Congo','Dominican Rep.':'Dominican Republic','Central African Rep.':'Central African Republic','Eq. Guinea':'Equatorial Guinea','eSwatini':'Eswatini','Turkey':'Türkiye','Solomon Is.':'Solomon Islands','Bosnia and Herz.':'Bosnia and Herzegovina','Macedonia':'North Macedonia','S. Sudan':'South Sudan'};
// keep only the warm, bright pixels of the night texture: those are the city lights
const lightsOf=map=>{const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(map.image,0,0,2048,1024);const d=g.getImageData(0,0,2048,1024),x=d.data;
  for(let i=0;i<x.length;i+=4){const k=Math.max(0,Math.min(1,(x[i]-x[i+2]*.75+4)/26));x[i]=255*k;x[i+1]=205*k;x[i+2]=130*k}
  g.putImageData(d,0,0);const t=map.clone();t.source=new map.source.constructor(c);t.needsUpdate=true;return t};
const isInfectious=codes=>codes.length>0&&codes.every(k=>k==='J11.1'||ICD.get(k)?.category==='Infectious');
const rgba=(c,a)=>{const x=d3.rgb(c);return `rgba(${Math.round(x.r)},${Math.round(x.g)},${Math.round(x.b)},${a})`};
const CLEAR='rgba(0,0,0,0)',MACRO=1.6,GONE=1.2; // choropleth: full above 1.6, faded out by 1.2
const webgl=(()=>{let ok;return()=>ok??=(()=>{try{const g=document.createElement('canvas').getContext('webgl2');g?.getExtension('WEBGL_lose_context')?.loseContext();return !!g&&typeof GlobeGL==='function'}catch{return false}})()})();
const POV={All:innerWidth<700?2.4:1.9,Africa:1.6,Asia:1.7,Europe:.95,'North America':1.6,'South America':1.6,Oceania:1.5};

function Globe3D({cities,all,codes,metric,scale,sel,onSel,region,focus,label,night,arcs,bar}){
  const box=useRef(),G=useRef(null),st=useRef({pts:new Map(),alt:POV.All,step:null,fade:null,hover:null}).current;
  const [tip,setTip]=useState(null),[spin,setSpin]=useState(!still),[ready,setReady]=useState(false);
  const pool=all||cities,p=useRef();p.current={cities,codes,metric,scale,sel,focus,onSel,night};
  // markers shrink as the camera comes closer, so dense areas open up instead of merging
  const size=()=>Math.max(.05,Math.min(1.15,(st.alt/2.3)**.9))*(p.current.cities.length>220?.72:1);

  /* city beacons: a translucent halo disc under a raised column */
  const paint=useCallback(ms=>{
    const g=G.current;if(!g)return;const {cities,codes,metric,scale,sel,focus}=p.current,k=size(),out=[],keep=new Set();
    for(const c of cities){
      const v=val(c,codes,metric),t=scale.t(v),on=c.id===sel,hot=c.id===st.hover,lit=on||hot||focus?.has(c.id),dim=focus&&!lit,col=HEAT(t),grow=on||hot?1.45:1;keep.add(c.id);
      let d=st.pts.get(c.id);if(!d)st.pts.set(c.id,d=[{},{halo:true}]);
      Object.assign(d[0],{id:c.id,c,lat:c.lat,lng:c.lng,r:(.42+.3*t)*k*grow,h:(.014+.13*t)*k*(on||hot?1.2:1),col:rgba(on?'#fff4e6':col,dim?.3:1)});
      Object.assign(d[1],{id:c.id,c,lat:c.lat,lng:c.lng,r:(1+1.7*t)*k*grow,h:.0065,col:rgba(col,dim?.07:lit?.42:.26)});
      out.push(d[1],d[0]);
    }
    for(const id of st.pts.keys())if(!keep.has(id))st.pts.delete(id);
    g.pointsTransitionDuration(still?0:ms).pointsData(out);
  },[]);

  /* names: biggest cities from afar, more as you approach */
  const names=useCallback(()=>{
    const g=G.current;if(!g)return;const {cities,sel,focus}=p.current,a=st.alt,min=a>1.6?1.5e7:a>.9?8e6:a>.45?3e6:0,cap=a>.9?24:40,c0=g.pointOfView();
    const pri=c=>c.id===sel?3:c.id===st.hover?2:focus?.has(c.id)?1:0;
    const list=cities.filter(c=>pri(c)||(!focus&&c.population>=min)).filter(c=>pri(c)>1||a>1.6||d3.geoDistance([c.lng,c.lat],[c0.lng,c0.lat])<Math.max(.12,a*.75)).sort((x,y)=>pri(y)-pri(x)||y.population-x.population);
    const kept=[],W=box.current.clientWidth,H=box.current.clientHeight;
    for(const c of list){if(kept.length>=cap)break;const q=g.getScreenCoords(c.lat,c.lng,.01);if(!q)continue;const w=c.name.length*7.4+14,b=[q.x,q.y-9,q.x+w,q.y+9];
      const front=d3.geoDistance([c.lng,c.lat],[c0.lng,c0.lat])<1.45;
      if(pri(c)<2&&front&&(b[0]<0||b[2]>W||b[1]<0||b[3]>H||kept.some(o=>o.front&&b[0]<o.b[2]&&b[2]>o.b[0]&&b[1]<o.b[3]&&b[3]>o.b[1])))continue;
      kept.push({c,b,front})}
    g.htmlElementsData(kept.map(({c})=>{let n=st.names?.get(c.id);if(!n){n={id:c.id,lat:c.lat,lng:c.lng,name:c.name};(st.names??=new Map()).set(c.id,n)}return n}));
  },[]);

  /* country shading */
  const shade=useCallback(()=>{const g=G.current;if(!g||!st.rates)return;const f=st.fade??1,a=SKIN[p.current.night?'night':'day'].fill*f;
    g.polygonCapColor(d=>{const v=st.rates.get(d.country);return v==null||a<.01?CLEAR:rgba(p.current.scale.color(v),+a.toFixed(3))})},[]);

  /* create once, destroy on unmount */
  useEffect(()=>{
    const el=box.current,g=new GlobeGL(el,{animateIn:false,rendererConfig:{antialias:true,alpha:true}});G.current=g;
    const px=Math.min(2,devicePixelRatio||1);g.renderer().setPixelRatio(px);
    g.width(el.clientWidth).height(el.clientHeight).backgroundColor(CLEAR).showAtmosphere(true).bumpImageUrl(BUMP)
      .pointLat('lat').pointLng('lng').pointAltitude('h').pointRadius('r').pointColor('col').pointResolution(14).pointsMerge(false).pointLabel(()=>'')
      .ringLat('lat').ringLng('lng').ringAltitude(.008).ringColor(()=>t=>`rgba(255,244,230,${(1-t)*.95})`).ringMaxRadius('max').ringPropagationSpeed('speed').ringRepeatPeriod(1100)
      .polygonGeoJsonGeometry('geometry').polygonAltitude(.004).polygonSideColor(()=>CLEAR).polygonStrokeColor(()=>'rgba(255,255,255,0.14)').polygonsTransitionDuration(0).polygonCapColor(()=>CLEAR).polygonLabel(()=>'')
      .arcStartLat('aLat').arcStartLng('aLng').arcEndLat('bLat').arcEndLng('bLng').arcColor('color').arcStroke(.5).arcAltitudeAutoScale(.35).arcDashLength(.4).arcDashGap(.25).arcDashInitialGap('gap').arcDashAnimateTime(still?0:2400).arcsTransitionDuration(still?0:500).arcLabel(()=>'')
      .htmlLat('lat').htmlLng('lng').htmlAltitude(.012).htmlTransitionDuration(0).htmlElement(d=>{const e=document.createElement('div');e.className='g-name';const s=document.createElement('span');s.textContent=d.name;e.append(s);return e})
      // only cities (and the solid globe in front of far-side cities) take the pointer: never countries or arcs
      .pointerEventsFilter(o=>{for(let x=o;x;x=x.parent){const t=x.__globeObjType;if(t)return t==='point'||t==='globe'}return false})
      .onPointClick(d=>p.current.onSel(d.id))
      .onPointHover(d=>{const id=d?.id||null;if(id===st.hover)return;st.hover=id;paint(140);names();
        if(!d){setTip(null);return}setSpin(false);const q=g.getScreenCoords(d.lat,d.lng,.02),W=el.clientWidth,H=el.clientHeight;setTip({id,x:q.x+290>W?Math.max(8,q.x-284):q.x+20,y:Math.max(8,Math.min(H-250,q.y-90))})})
      .onZoom(({altitude})=>{
        st.alt=altitude;
        const f=Math.round(Math.max(0,Math.min(1,altitude>MACRO?1:(altitude-GONE)/(MACRO-GONE)))*12)/12;if(f!==st.fade){st.fade=f;shade()}
        const s=Math.round(Math.log2(Math.max(.02,altitude))*4);if(s!==st.step){st.step=s;paint(0)}
        clearTimeout(st.late);st.late=setTimeout(names,120)});
    const mat=g.globeMaterial();mat.bumpScale=6;if('shininess' in mat)mat.shininess=6;
    const c=g.controls();c.autoRotateSpeed=.45;c.enableDamping=true;c.dampingFactor=.12;c.minDistance=101.5;c.maxDistance=520;c.addEventListener('start',()=>{setSpin(false);setTip(null)});
    g.pointOfView({lat:CENTER.All[1],lng:CENTER.All[0],altitude:POV.All},0);
    const ro=new ResizeObserver(()=>{const w=el.clientWidth,h=el.clientHeight;if(w&&h){g.width(w).height(h);names()}});ro.observe(el);
    // fetch the other skin early so Day / Night switches without a wait
    const warm=setTimeout(()=>{const i=new Image();i.crossOrigin='anonymous';i.src=SKIN.night.img},2500);
    let live=true;worldReady.then(()=>{if(live&&WORLD?.countries){st.shapes=WORLD.countries.features.filter(f=>f.properties.name!=='Antarctica').map(f=>({geometry:f.geometry,country:ATLAS[f.properties.name]||f.properties.name}));setReady(true)}});
    return()=>{live=false;ro.disconnect();clearTimeout(warm);clearTimeout(st.late);G.current=null;const gl=g.renderer();st.lights?.dispose();st.lights=null;g._destructor();gl.forceContextLoss();el.replaceChildren();st.pts.clear();st.names=null}
  },[]);

  useEffect(()=>{const s=SKIN[night?'night':'day'];G.current.globeImageUrl(s.img).atmosphereColor(s.air).atmosphereAltitude(s.airAlt);shade();
    // at night only the city-light pixels glow; land and sea keep their normal shading
    const m=G.current.globeMaterial(),glow=map=>{m.emissiveMap=map;m.emissive.set(map?'#ffffff':'#000000');m.emissiveIntensity=map?1.5:1;m.needsUpdate=true};glow(null);
    if(!night)return;const t=setInterval(()=>{if(m.map?.image?.src?.endsWith('earth-night.jpg')){clearInterval(t);try{glow(st.lights??=lightsOf(m.map))}catch{}}},80);return()=>clearInterval(t)},[night]);
  useEffect(()=>{paint(400);names()},[cities,codes,metric,scale,focus,sel]);
  useEffect(()=>{ // population-weighted average of each country's tracked cities; in Total cases mode, the average city
    const m=new Map();for(const c of pool){const o=m.get(c.country)||[0,0,0],v=val(c,codes,metric);m.set(c.country,[o[0]+v*c.population,o[1]+c.population,o[2]+v])}
    const n=d3.rollup(pool,v=>v.length,c=>c.country);
    st.rates=new Map([...m].map(([k,[a,b,s]])=>[k,metric==='rate'?a/b:s/n.get(k)]));
    if(ready&&!st.drawn){st.drawn=true;G.current.polygonsData(st.shapes)}shade()},[pool,codes,metric,scale,ready]);
  useEffect(()=>{
    if(!arcs){G.current.arcsData([]);return}
    const hub=HUBS.map(n=>pool.find(c=>c.name===n)),near=new Set(cities.map(c=>c.id));
    const col=c=>rgba(scale.color(val(c,codes,metric)),.8);
    G.current.arcsData(ROUTES.map(([i,j],n)=>[hub[i],hub[j],n]).filter(([a,b])=>a&&b&&(near.has(a.id)||near.has(b.id))).map(([a,b,n])=>({aLat:a.lat,aLng:a.lng,bLat:b.lat,bLng:b.lng,gap:(n*.37)%1,color:[col(a),col(b)]})));
  },[arcs,pool,cities,codes,metric,scale]);
  useEffect(()=>{const c=sel&&pool.find(c=>c.id===sel);G.current.ringsData(c?[{lat:c.lat,lng:c.lng,max:still?1.6:3.4,speed:still?.4:2.2}]:[])},[sel]);
  useEffect(()=>{const c=G.current.controls();c.autoRotate=spin},[spin]);

  /* region, city and search flying */
  const fly=(lat,lng,altitude,ms=1000)=>{setTip(null);G.current?.pointOfView({lat,lng,altitude},still?0:ms)};
  const home=()=>fly(CENTER[region][1],CENTER[region][0],POV[region]||1.6);
  const first=useRef(true);
  useEffect(()=>{if(first.current){first.current=false;if(region==='All')return}if(region!=='All')setSpin(false);home()},[region]);
  useEffect(()=>{setTip(null);const c=sel&&pool.find(c=>c.id===sel);if(c){setSpin(false);fly(c.lat,c.lng,Math.min(st.alt,.75))}},[sel]);
  const only=focus&&focus.size===1?[...focus][0]:null;useEffect(()=>{const c=only&&pool.find(c=>c.id===only);if(c){setSpin(false);fly(c.lat,c.lng,Math.min(st.alt,.9))}},[only]);
  const zoom=f=>{const v=G.current.pointOfView();fly(v.lat,v.lng,Math.max(.05,Math.min(4,v.altitude*f)),260)};
  const key=e=>{const m={ArrowLeft:[0,-12],ArrowRight:[0,12],ArrowUp:[10,0],ArrowDown:[-10,0]}[e.key];if(m){e.preventDefault();setSpin(false);const v=G.current.pointOfView(),s=Math.min(1,v.altitude/1.5);fly(Math.max(-85,Math.min(85,v.lat+m[0]*s)),v.lng+m[1]*s,v.altitude,200)}else if(e.key==='+'||e.key==='=')zoom(.75);else if(e.key==='-')zoom(1.33)};

  return html`<section class="card stage" aria-label="City map">
    <div ref=${box} id="globe-canvas" class="globe3d" tabIndex="0" role="img" aria-label="Satellite globe of ${cities.length} cities. Arrow keys rotate, plus and minus zoom. The rankings table lists the same cities." onKeyDown=${key} onPointerLeave=${()=>{if(st.hover){st.hover=null;setTip(null);paint(140);names()}}}/>
    ${bar}<${GlobeTools} zoomIn=${()=>zoom(1/1.4)} zoomOut=${()=>zoom(1.4)} reset=${home} spin=${spin} setSpin=${setSpin}/>
    <${GlobeLegend} ...${{label,metric,scale}}>From afar, countries are shaded by the average of their tracked cities.${arcs?' Arcs are illustrative travel links between major hubs, not tracked spread of disease.':''}<//>
    <${GlobeTip} tip=${tip} ...${{cities,codes,metric,scale}}/></section>`;
}

/* ---------- parts shared by the 3D globe and the D3 map ---------- */
const GlobeTools=({zoomIn,zoomOut,reset,spin,setSpin})=>html`<div class="tools"><button class="icon" aria-label="Zoom in" onClick=${zoomIn}><${Icon} n="plus"/></button><button class="icon" aria-label="Zoom out" onClick=${zoomOut}><${Icon} n="minus"/></button><button class="icon" aria-label="Reset view" onClick=${reset}><${Icon} n="reset"/></button>
  ${setSpin&&html`<button class="icon" aria-label=${spin?'Stop rotation':'Start rotation'} onClick=${()=>setSpin(!spin)}><${Icon} n=${spin?'pause':'play'}/></button>`}</div>`;
const GlobeLegend=({label,metric,scale,children})=>html`<div class="legend num">${label}, ${metric==='rate'?'rate per 100k':'total cases'}<i></i><div><span>${show(scale.a,metric)}</span><span>${show(scale.mid,metric)}</span><span>${show(scale.b,metric)}</span></div>${children&&html`<p>${children}</p>`}</div>`;
function GlobeTip({tip,cities,codes,metric,scale}){
  const tc=tip&&cities.find(c=>c.id===tip.id),top=tc&&topOf(tc,codes);if(!tc)return null;
  return html`<div class="tip num" key=${tc.id} style=${{left:tip.x,top:tip.y}}><div class="row"><h3>${tc.name}</h3><${Badge} t=${scale.tier(val(tc,codes,metric))} small/></div><span class="mute">${flag(tc.country)} ${tc.country}</span>
      <div class="row"><span class="mute">Population</span><b>${short(tc.population)}</b></div><div class="row"><span class="mute">Rate per 100k</span><b>${int(sum(tc,codes))}</b></div>${metric==='total'&&html`<div class="row"><span class="mute">Estimated cases</span><b>${short(val(tc,codes,'total'))}</b></div>`}
      ${top&&html`<hr/><div class="mute">Top condition</div><b>${top.condition_name}</b><div class="row"><${Code} c=${top.icd10_code}/><span>${int(top.rate_per_100k)} per 100k</span></div>`}</div>`;
}

/* ---------- Globe: picks the view and holds the toolbar ---------- */
const Globe=props=>{
  const [flat,setFlat]=useState(false),[night,setNight]=useState(false),three=webgl(),infectious=isInfectious(props.codes),[arcs,setArcs]=useState(infectious);
  // arcs follow the filter: on for infectious codes, off for everything else; the pill overrides until the next change
  const key=props.codes.join();useEffect(()=>setArcs(infectious),[key]);
  const bar=html`<div class="gbar"><div class="seg" role="group" aria-label="Map type"><button aria-pressed=${!flat} onClick=${()=>setFlat(false)}>${three?'3D Satellite':'Globe'}</button><button aria-pressed=${flat} onClick=${()=>setFlat(true)}>Flat map</button></div>
    ${!flat&&three&&html`<div class="seg" role="group" aria-label="Globe lighting"><button aria-pressed=${!night} onClick=${()=>setNight(false)}>Day</button><button aria-pressed=${night} onClick=${()=>setNight(true)}>Night</button></div>
    <div class="seg"><button id="arcs-toggle" aria-pressed=${arcs} title="Illustrative links between travel hubs" onClick=${()=>setArcs(!arcs)}>Flight / Spread Arcs</button></div>`}</div>`;
  return flat||!three?html`<${CanvasGlobe} key=${flat?'flat':'ball'} ...${props} flatMap=${flat} bar=${bar}/>`:html`<${Globe3D} ...${props} night=${night} arcs=${arcs} bar=${bar}/>`;
};

/* ---------- side panel and drawer ---------- */
const PinBtn=({id,name,pins,onPin,wide})=>{const on=pins.includes(id);return html`<button class=${wide?'btn':'icon pinb'} aria-pressed=${on} aria-label=${wide?undefined:on?`Unpin ${name}`:`Pin ${name} to compare`} title=${on?'Pinned to Compare':'Pin to Compare'} onClick=${e=>{e.stopPropagation();onPin(id)}}><${Icon} n=${on?'check':'thumb'}/>${wide&&(on?'Pinned to Compare':'Pin to Compare')}</button>`};
function Side({city,pins,onPin,onBrief,simOn,list,all,codes,metric,scale,label,onSel,onCode,code,median,clearQ}){
  const ref=useRef(),[more,setMore]=useState(false);useEffect(()=>{if(ref.current)ref.current.scrollTop=0;setMore(false)},[city?.id]);
  useEffect(()=>{if(!city)return;const f=e=>e.key==='Escape'&&!document.querySelector('dialog[open],.tour,.pop,.sugg')&&onSel(null);addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[city?.id]);
  if(!city)return html`<aside class="card side" key="list"><div class="scrolly">${list.length?html`<h2>Highest burden</h2><p class="mute small">${label}, ${metric==='rate'?'per 100,000 residents':'estimated cases'}. Choose a city for its full ICD-10 breakdown.</p>
    <ol class="top10 num">${list.slice(0,10).map((c,i)=>{const v=val(c,codes,metric);return html`<li key=${c.id}><button class="hit" onClick=${()=>onSel(c.id)}><span class="mute">${i+1}</span><span><b>${c.name}</b> <span class="mute small">${flag(c.country)} ${c.country}</span></span><b>${show(v,metric)}</b><span class="bar"><i style=${{width:v/(val(list[0],codes,metric)||1)*100+'%',background:scale.color(v)}}/></span></button><${PinBtn} id=${c.id} name=${c.name} pins=${pins} onPin=${onPin}/></li>`})}</ol>`:html`<${Empty} title="No cities here"><p>Try another spelling, a country, or a code such as E11.</p><button class="btn" style=${{marginTop:14}} onClick=${clearQ}>Clear search and region</button><//>`}</div></aside>`;
  const rank=list.findIndex(c=>c.id===city.id)+1,v=val(city,codes,metric),set=new Set(codes);
  const cat=CATS.map(k=>{const cs=[...ICD.values()].filter(m=>m.category===k.id).map(m=>m.code);return {...k,v:sum(city,cs),avg:d3.mean(all,c=>sum(c,cs))}}),max=d3.max(cat,k=>Math.max(k.v,k.avg))||1;
  const conds=[...city.conditions].sort((a,b)=>set.has(b.icd10_code)-set.has(a.icd10_code)||b.rate_per_100k-a.rate_per_100k),odd=standout(city,median);
  const line=d3.range(NOW-9,NOW+1).map(y=>({year:y,v:past(city,codes,y)}));
  return html`<aside class="card side drawer" key="drawer" aria-label="${city.name} details"><div class="scrolly" ref=${ref}><header><div><h2>${city.name}</h2><p class="mute">${flag(city.country)} ${city.country}, ${city.region}</p></div><button class="icon" aria-label="Close city details" title="Close (Esc)" onClick=${()=>onSel(null)}><${Icon} n="x"/></button></header>
    <div class="two"><${PinBtn} wide id=${city.id} name=${city.name} pins=${pins} onPin=${onPin}/><button class="btn" onClick=${()=>onBrief(city.id)}><${Icon} n="printer"/>Print / Save PDF Brief</button></div>
    <div class="row" style=${{alignItems:'center'}}><p class="big num">${show(v,metric)}</p><${Badge} t=${scale.tier(v)}/></div><p class="mute">${label}, ${metric==='rate'?'per 100,000 residents':'estimated cases'}${simOn?html`. <b>Simulated projection</b>`:''}</p>
    <dl class="facts num"><div><dt>Population</dt><dd>${short(city.population)}</dd></div><div><dt>Rank in this view</dt><dd>${rank?`${rank} of ${list.length}`:'Outside filter'}</dd></div><div><dt>${metric==='rate'?'Estimated cases':'Rate per 100k'}</dt><dd>${metric==='rate'?short(val(city,codes,'total')):int(sum(city,codes))}</dd></div><div><dt>Daily change</dt><dd>${signed(move(city,codes))}</dd></div></dl>
    ${odd&&html`<p style=${{marginBottom:20}}><span class="mute">Stands out for</span> <b>${odd.x.condition_name}</b>, ${odd.k>=10?Math.round(odd.k):odd.k.toFixed(1)} times the middle city. <${Code} c=${odd.x.icd10_code} onPick=${onCode}/></p>`}
    <h3>Rate by category</h3><p class="mute small">White tick marks the average of all cities</p>
    <div class="cats num">${cat.map(k=>html`<div key=${k.id}><div class="row"><span>${k.id}</span><b>${int(k.v)}</b></div><div class="bar"><i style=${{width:k.v/max*100+'%',background:k.color}}/><u style=${{left:`calc(${k.avg/max*100}% - 1px)`}}/></div></div>`)}</div>
    <h3>Conditions</h3><ul class="conds num">${(more?conds:conds.slice(0,6)).map(x=>html`<li key=${x.icd10_code} class=${code===x.icd10_code?'on':''}><div class="row"><b><span class="dot" style=${{background:CAT[x.category].color}}/>${x.condition_name}</b><b>${int(x.rate_per_100k)}</b></div><div class="meta"><${Code} c=${x.icd10_code} onPick=${onCode}/><span>${short(x.cases_total)} cases${ICD.get(x.icd10_code).yearly?' a year':''}</span><span>${signed(x.daily_change_pct)} today</span></div><div class="meta"><span>${x.icd10_chapter}</span><span>${x.source}</span></div></li>`)}</ul>
    ${conds.length>6&&html`<button class="btn" style=${{width:'100%',marginBottom:22}} onClick=${()=>setMore(!more)}>${more?'Show fewer':`Show all ${conds.length} conditions`}</button>`}
    <h3>${label}, ${NOW-9} to latest</h3><p class="mute small">Earlier years are modeled back-casts, per 100k${simOn?'; the last point is your projection':''}</p><${R.ResponsiveContainer} width="100%" height=${112}><${R.LineChart} data=${line} margin=${{top:12,right:8,left:0,bottom:0}}><${R.XAxis} dataKey="year" ticks=${[NOW-9,NOW]} stroke=${MUTE} tickLine=${false} axisLine=${{stroke:GRID}} padding=${{left:16,right:16}}/><${R.YAxis} hide domain=${['dataMin','dataMax']}/><${R.Tooltip} content=${p=>html`<${Tip} ...${p} metric="rate"/>`}/><${R.Line} dataKey="v" name="Rate" stroke="#fdba8c" strokeWidth=${2.4} dot=${false} isAnimationActive=${false}/><//><//></div></aside>`;
}
const past=(c,codes,y)=>{let s=0;const src=y<NOW&&c.orig||c;for(const k of codes){const x=src.by[k];if(x)s+=x.rate_per_100k/(1+growth(c.region,x.category)/100)**(NOW-y)}return s};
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
    ${rows.map(r=>html`<button key=${r.m.code} class=${code===r.m.code?'on':''} onClick=${()=>onCode(r.m.code)} onPointerMove=${e=>at(e,r)} aria-label="${r.m.name}, ICD-10 ${r.m.code}, median ${int(r.med)} per 100,000"><span class="nm"><span class="dot" style=${{background:CAT[r.m.category].color}}/>${r.m.name}</span><${Code} c=${r.m.code}/><span class="sv"><svg class="st" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="100" y1="13" y2="13" stroke=${GRID} vector-effect="non-scaling-stroke"/><rect x=${x(r.lo)} width=${Math.max(.4,x(r.hi)-x(r.lo))} y="7" height="12" fill=${CAT[r.m.category].color} opacity=".32"/><path d=${r.n.map(v=>`M${x(v).toFixed(2)} 8V18`).join('')} stroke=${CAT[r.m.category].color} opacity=".75" vector-effect="non-scaling-stroke"/><line x1=${x(r.med)} x2=${x(r.med)} y1="2" y2="24" stroke="#f8fafc" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg></span><b class="r md">${int(r.med)}</b></button>`)}
    ${tip&&html`<div class="ctip float num" style=${{left:tip.x,top:tip.y}}><b>${tip.r.m.name}</b><${Code} c=${tip.r.m.code}/><p class="mute" style=${{margin:'8px 0'}}>${tip.r.m.chapter}</p><div class="row"><span>Median city</span><b>${int(tip.r.med)}</b></div><div class="row"><span>Middle 80% of cities</span><b>${int(tip.r.lo)}–${int(tip.r.hi)}</b></div><div class="row"><span>Highest, ${tip.r.max[1].name}</span><b>${int(tip.r.max[0])}</b></div><p class="mute" style=${{marginTop:8}}>${tip.r.src}</p></div>`}</div>`;
}
function Analytics({all,list,regional,codes,cat,code,label,metric,onOpen,onCode}){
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
    <div class="charts"><${F.Scatter} ...${{list,codes,label}} onOpen=${onOpen}/><${F.Chapters} ...${{list,codes,label}} onCode=${onCode}/></div></div>`;
}

/* ---------- table ---------- */
function Table({list,codes,metric,scale,label,median,pins,onPin,onExport,onOpen,onCode,clearQ}){
  const [sort,setSort]=useState(null),[cap,setCap]=useState(100),s=sort||{k:metric,d:-1};useEffect(()=>setSort(null),[metric]);useEffect(()=>setCap(100),[list,sort]);
  const rows=useMemo(()=>list.map((c,i)=>{const t=topOf(c,codes),o=standout(c,median);return {c,rank:i+1,name:c.name,region:c.region,population:c.population,total:val(c,codes,'total'),rate:sum(c,codes),change:move(c,codes),t,top:t?.condition_name||'',o:o?.x,odd:o?.x.condition_name||'',source:t?.source||''}}),[list,codes,median]);
  const hits=[...rows].sort((a,b)=>{const x=a[s.k],y=b[s.k];return x==null?1:y==null?-1:s.d*(typeof x==='string'?x.localeCompare(y):x-y)||a.rank-b.rank});
  const cols=[['rank','Rank'],['name','City'],['region','Region'],['population','Population',1],['total','Est. cases',1],['rate','Rate per 100k',1],['change','Daily change',1],['top','Top condition'],['odd','Stands out for'],['source','Source']];
  const cx=x=>x&&html`<div class="cx"><span>${x.condition_name}</span><${Code} c=${x.icd10_code} onPick=${onCode}/></div>`;
  return html`<div class="view"><p class="mute" aria-live="polite">${list.length} ${list.length===1?'city':'cities'}, showing ${label}. “Stands out for” is the condition furthest above the middle city.</p>
    <div class="acts"><b>Export Filtered Data</b><button class="btn" disabled=${!hits.length} onClick=${()=>onExport('csv',hits.map(r=>r.c))}><${Icon} n="download"/>CSV</button><button class="btn" disabled=${!hits.length} onClick=${()=>onExport('json',hits.map(r=>r.c))}><${Icon} n="download"/>JSON</button><span class="mute small">${hits.length} ${hits.length===1?'city':'cities'}, ${codes.length} ICD-10 ${codes.length===1?'code':'codes'}</span></div>
    <div class="card">${hits.length?html`<div class="scroll" tabIndex="0" role="region" aria-label="City rankings"><table class="rank num"><thead><tr>${cols.map(([k,n,r])=>html`<th key=${k} class=${r?'r':''} aria-sort=${s.k===k?(s.d>0?'ascending':'descending'):undefined}><button onClick=${()=>setSort({k,d:s.k===k?-s.d:r?-1:1})}>${n}${s.k===k?(s.d>0?' ↑':' ↓'):''}</button></th>`)}</tr></thead>
    <tbody>${hits.slice(0,cap).map(r=>html`<tr key=${r.c.id} onClick=${()=>onOpen(r.c.id)}><td class="mute">${r.rank}</td><td><div class="pinrow"><${PinBtn} id=${r.c.id} name=${r.name} pins=${pins} onPin=${onPin}/><div><button class="nmb">${r.name}</button><div class="mute small">${flag(r.c.country)} ${r.c.country}</div></div></div></td><td>${r.region}</td><td class="r">${short(r.population)}</td><td class="r">${int(r.total)}</td><td class="r"><b>${int(r.rate)}</b><div><${Badge} t=${scale.tier(metric==='rate'?r.rate:r.total)} small/></div></td><td class="r">${signed(r.change)}</td><td>${cx(r.t)}</td><td>${cx(r.o)}</td><td class="mute small">${r.source}</td></tr>`)}</tbody></table></div>${hits.length>cap&&html`<div class="acts" style=${{padding:16}}><button class="btn" onClick=${()=>setCap(cap+100)}>Show ${Math.min(100,hits.length-cap)} more</button><button class="btn" onClick=${()=>setCap(hits.length)}>Show all ${hits.length}</button><span class="mute small">Showing ${cap} of ${hits.length}. Exports include every city.</span></div>`}`:html`<${Empty} title="We could not find that one"><p>Try a city, a country, a condition such as asthma, or a code such as I25.</p><button class="btn" style=${{marginTop:14}} onClick=${clearQ}>Clear search and region</button><//>`}</div></div>`;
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
  return html`<dialog ref=${dlg} onClose=${close} aria-labelledby="mt"><div class="modal">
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
    <details><summary>Field reference</summary><table class="schema"><tbody>${[['city, country','Together they identify the city'],['region',REGIONS.join(', ')],['lat, lng','Decimal degrees'],['population','Number of people, such as 19200000'],['conditions','List of ICD-10 records with the fields below. In CSV, use one line per city and condition.'],['icd10_code','Such as I25.10. The WHO form I25.1 is matched too. New codes are welcome.'],['condition_name, category','Needed only for a code that is new here. Categories: '+CATS.map(c=>c.id).join(', ')],['icd10_chapter','Filled in from the code'],['rate_per_100k or cases_total','Either one; the other is worked out from the population'],['daily_change_pct','Optional; worked out from the previous rate if left out'],['source','Shown beside the record'],['updatedAt','Optional, JSON only: ISO time shown as Last updated']].map(([a,b])=>html`<tr key=${a}><td><code>${a}</code></td><td>${b}</td></tr>`)}</tbody></table></details>
  </div></dialog>`;
}

/* ---------- app ---------- */
const S={html,R,Icon,Code,Empty,Keys,Tip,Badge,CATS,CAT,ICD,REGIONS,NOW,int,short,tick,show,sum,val,past,hydrate,record,flag,fold,when,axis,GRID,MUTE,topOf,standout,median:{}};
const F=makeFeatures(S);
const VIEWS=[['globe','globe','Globe'],['analytics','chart','Charts'],['rankings','list','Rankings'],['compare','columns','Compare']];
const viewOf=()=>{const h=location.hash.slice(1);return VIEWS.some(v=>v[0]===h)?h:null};
const guideOff=()=>{try{return localStorage.getItem('gchdm-guide')==='off'}catch{return false}};
function App({boot}){
  const [data,setData]=useState(load),[view,setView]=useState(viewOf()||boot.view||'globe');
  const [cat,setCat]=useState(CAT[boot.cat]?boot.cat:'All'),[code,setCode]=useState(ICD.has(boot.code)?boot.code:''),[region,setRegion]=useState(boot.region||'All'),[metric,setMetric]=useState(boot.metric||'rate');
  const [sel,setSel]=useState(boot.sel||null),[q,setQ]=useState(boot.q||''),[open,setOpen]=useState(!!boot.open),[text,setText]=useState(boot.text||''),[toast,setToast]=useState(null),[sugg,setSugg]=useState(false),[guide,setGuide]=useState(!guideOff());
  const [pins,setPinsRaw]=useState(()=>{const p=F.store.get('gchdm-pins',null)||boot.pins||boot.cmp;return Array.isArray(p)?p.slice(0,F.MAX):['los angeles|united states','tokyo|japan','london|united kingdom']});
  const [saved,setSavedRaw]=useState(()=>{const v=F.store.get('gchdm-views',null)||boot.saved;return Array.isArray(v)?v.filter(x=>x?.name&&x.v):[]});
  const [sim,setSim]=useState({...F.ZERO,...boot.sim}),[simOn,setSimOn]=useState(!!boot.simOn),[simOpen,setSimOpen]=useState(!!boot.simOpen),[brief,setBrief]=useState(null),[tour,setTour]=useState(-1),backTo=useRef('globe');
  const setPins=p=>{setPinsRaw(p);F.store.set('gchdm-pins',p)},setSaved=v=>{setSavedRaw(v);F.store.set('gchdm-views',v)};
  const live=useRef();live.current={view,cat,code,region,metric,sel,q,open,text,pins,saved,sim,simOn,simOpen};
  useEffect(()=>{try{window.claude?.hot?.snapshot(()=>live.current)}catch{}const f=()=>viewOf()&&setView(viewOf());addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),9000);return()=>clearTimeout(t)},[toast]);
  const go=v=>{setToast(t=>t?.act?null:t);if(v==='compare'&&view!=='compare')backTo.current=view;setView(v);try{location.hash=v}catch{}};
  const put=(d,msg)=>{setData(d);save(d);setOpen(false);setToast({msg,undo:data});if(sel&&!d.cities.some(c=>c.id===sel))setSel(null)};
  useMemo(()=>syncCodes(data.cities),[data]);if(code&&!ICD.has(code))setCode('');
  const simD=React.useDeferredValue(sim),proj=useMemo(()=>simOn?F.project(data.cities,simD):data.cities,[data,simD,simOn]);
  const all=proj,found=useMemo(()=>search(q,all),[q,all]);
  // a typed code or condition drives the view, unless the words match a city first
  const byCity=found.cities.length>0,qCodes=!byCity&&found.codes.length?found.codes:null,miss=q.trim().length>1&&!byCity&&!qCodes;
  const codes=useMemo(()=>code?[code]:qCodes||(cat==='All'?[...ICD.keys()]:[...ICD.values()].filter(m=>m.category===cat).map(m=>m.code)),[code,qCodes?.join(),cat,data]);
  const label=code||qCodes?.length===1?ICD.get(codes[0]).name:qCodes?`${qCodes.length} matching conditions`:cat==='All'?'All conditions':cat;
  const regional=useMemo(()=>all.filter(c=>region==='All'||c.region===region),[all,region]);
  const list=useMemo(()=>{const s=byCity?new Set(found.cities):null;return miss?[]:regional.filter(c=>(!s||s.has(c.id))&&codes.some(k=>c.by[k])).sort((a,b)=>val(b,codes,metric)-val(a,codes,metric))},[regional,found,miss,codes,metric]);
  const scale=useScale(data.cities,codes,metric),city=all.find(c=>c.id===sel)||null;
  const focus=useMemo(()=>byCity||miss?new Set(list.map(c=>c.id)):code||qCodes?new Set(list.slice(0,10).map(c=>c.id)):null,[list,code,qCodes?.join(),byCity,miss]);
  const median=useMemo(()=>Object.fromEntries([...ICD.keys()].map(k=>[k,d3.median(all.filter(c=>c.by[k]),c=>c.by[k].rate_per_100k)])),[all]);S.median=median;
  const pop=d3.sum(list,c=>c.population),cases=d3.sum(list,c=>val(c,codes,'total')),clearQ=()=>{setQ('');setRegion('All')};
  const baseList=useMemo(()=>{const s=new Set(list.map(c=>c.id));return data.cities.filter(c=>s.has(c.id))},[list,data]),gains=useMemo(()=>({all:F.prevented(baseList,sim,codes),...Object.fromEntries(F.LEVERS.map(l=>[l.id,F.prevented(baseList,{[l.id]:sim[l.id]},codes)]))}),[baseList,sim,codes]);
  const onPin=id=>{if(pins.includes(id))return setPins(pins.filter(x=>x!==id));const here=pins.filter(x=>all.some(c=>c.id===x));if(here.length>=F.MAX)return setToast({msg:'Four cities are pinned already. Unpin one first.',act:['Open Compare',()=>go('compare')]});setPins([...here,id]);setToast({msg:`${all.find(c=>c.id===id).name} pinned. ${here.length+1} of ${F.MAX}.`,act:['Open Compare',()=>go('compare')]})};
  const applyView=v=>{setCat(CAT[v.cat]?v.cat:'All');setCode(ICD.has(v.code)?v.code:'');setRegion(REGIONS.includes(v.region)?v.region:'All');setMetric(v.metric==='total'?'total':'rate');setQ(v.q||'');setSel(null)};
  const suggest=[label,region==='All'?'':'in '+region,metric==='total'?'by total cases':'',byCity?`matching ${q}`:''].filter(Boolean).join(' ');
  const exportList=async(kind,cs)=>{const set=new Set(codes),out=cs.map(c=>({...c,conditions:c.conditions.filter(x=>set.has(x.icd10_code))})),body=kind==='csv'?csvOf(out):jsonOf(out.map(plain),data.at),name='city-health-filtered.'+kind,r=await saveFile(name,body,kind==='csv'?'text/csv':'application/json');
    setToast(r==='saved'?{msg:name+' saved.'}:r==='declined'?{msg:'The export was cancelled.'}:{msg:'This view cannot save files.',act:['Copy instead',async()=>{try{await navigator.clipboard.writeText(body);setToast({msg:'Copied to the clipboard.'})}catch{setToast({msg:'Copying was blocked too. Use Export in Update Daily Data.'})}}]})};
  const keys=useRef();keys.current=e=>{
    if(tour>=0){if(e.key==='Escape')setTour(-1);return}
    if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
    if(e.key==='/'){e.preventDefault();const i=document.getElementById('city-search');i.scrollIntoView({block:'nearest'});i.focus();i.select()}
    else if(e.key.toLowerCase()==='c'){e.preventDefault();go(view==='compare'?backTo.current:'compare')}
    else if(e.key==='Escape'&&!sel&&simOpen&&!document.querySelector('.pop'))setSimOpen(false)};
  useEffect(()=>{const f=e=>keys.current(e);addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[]);
  const startTour=()=>{setToast(null);setSel(null);setSugg(false);go('globe');requestAnimationFrame(()=>setTour(0))},npin=pins.filter(x=>all.some(c=>c.id===x)).length;
  const openCity=id=>{setSel(id);go('globe');scrollTo({top:0,behavior:still?'auto':'smooth'})};
  const pickCode=c=>{setCode(c);setCat('All');setQ('');setSugg(false)};
  const enter=e=>{if(e.key==='Escape')setSugg(false);if(e.key==='Enter'){setSugg(false);if(byCity&&list[0])openCity(list[0].id);else if(qCodes)pickCode(qCodes[0])}};
  return html`<header class="top"><div class="brand"><h1>Global City Health${' '}& Disease Monitor</h1><p>Explore global public health trends, compare chronic and infectious conditions across world cities, and inspect official ICD-10 classifications.</p></div>
      <div class="stamp num" id="stamp"><${Icon} n="clock"/><span>Last updated<b>${when(data.at)}</b>${data.kind}${simOn?', projected':''}</span></div><button class="btn" id="tour" onClick=${startTour}><${Icon} n="play"/>Take a 30-Second Tour</button><button class="btn main" id="update" onClick=${()=>setOpen(true)}><${Icon} n="refresh"/>Update Daily Data</button></header>
    <main class="page">
    ${guide&&html`<aside class="guide" aria-label="Quick guide"><b>Quick guide</b><span><${Icon} n="pin"/>Click a glowing marker to open its city</span><span><${Icon} n="search"/>Search a name or an ICD-10 code like E11</span><span><${Icon} n="upload"/>Paste new figures under Update Daily Data</span><button class="icon" aria-label="Dismiss quick guide" onClick=${()=>{setGuide(false);try{localStorage.setItem('gchdm-guide','off')}catch{}}}><${Icon} n="x"/></button></aside>`}
    <section class="card tools1" aria-label="Search and filters"><div class="line">
        <nav class="seg" aria-label="Views">${VIEWS.map(([id,ic,n])=>html`<button key=${id} aria-current=${view===id?'page':undefined} id=${'nav-'+id} title=${id==='compare'?'Compare pinned cities (C)':undefined} onClick=${()=>go(id)}><${Icon} n=${ic}/>${n}${id==='compare'?html` (${npin})<kbd>C</kbd>`:''}</button>`)}</nav>
        <div class="find" onBlur=${e=>{if(!e.currentTarget.contains(e.relatedTarget))setSugg(false)}}><${Icon} n="search"/><input class="in" id="city-search" type="search" autocomplete="off" placeholder="City, condition or ICD-10 code" aria-label="Search by city, country, condition or ICD-10 code" value=${q} onFocus=${()=>setSugg(true)} onChange=${e=>{setQ(e.target.value);setSugg(true);if(code)setCode('')}} onKeyDown=${enter}/>
 ${!q&&html`<kbd class="slash">/</kbd>`}
          ${q&&html`<button class="clr" aria-label="Clear search" onClick=${()=>setQ('')}><${Icon} n="x"/></button>`}
          ${sugg&&(found.codes.length>0||found.cities.length>0)&&html`<div class="sugg">${found.codes.length>0&&html`<p>Conditions</p>${found.codes.slice(0,8).map(c=>html`<button key=${c} onClick=${()=>pickCode(c)}><${Code} c=${c}/><span>${ICD.get(c).name}</span></button>`)}`}${found.cities.length>0&&html`<p>Cities</p>${found.cities.slice(0,8).map(id=>{const c=all.find(c=>c.id===id);return html`<button key=${id} onClick=${()=>{setQ('');setSugg(false);openCity(id)}}><span>${flag(c.country)}</span><span>${c.name} <span class="mute small">${c.country}</span></span></button>`})}`}</div>`}</div>
        <select id="icd-ref" class="sel" aria-label="ICD-10 Code Reference" value=${code} onChange=${e=>pickCode(e.target.value)} style=${{flex:'0 1 330px'}}><option value="">ICD-10 Code Reference</option>${CATS.map(k=>html`<optgroup key=${k.id} label=${k.id}>${[...ICD.values()].filter(m=>m.category===k.id).map(m=>html`<option key=${m.code} value=${m.code}>${m.code}  ${m.name}</option>`)}</optgroup>`)}</select><${F.Views} ...${{saved,setSaved,suggest}} current=${{cat,code,region,metric,q}} apply=${applyView} isBaseline=${data.kind==='Modeled baseline'} resetData=${()=>put(baseline(),'Default dataset restored')}/></div>
      <div class="line"><div class="seg" role="group" aria-label="Disease category">${['All',...CATS.map(k=>k.id)].map(k=>html`<button key=${k} aria-pressed=${!code&&!qCodes&&cat===k} onClick=${()=>{setCat(k);setCode('');if(qCodes)setQ('')}}>${k!=='All'&&html`<i class="sw" style=${{background:CAT[k].color}}/>`}${k.replace('Neurological/','Neuro/')}</button>`)}</div>
        <select id="region" aria-label="Region" value=${region} onChange=${e=>{setRegion(e.target.value);setSel(null)}}><option value="All">All regions</option>${REGIONS.map(r=>html`<option key=${r}>${r}</option>`)}</select>
        <div class="seg" role="group" aria-label="Metric"><button aria-pressed=${metric==='rate'} onClick=${()=>setMetric('rate')}>Rate per 100k</button><button aria-pressed=${metric==='total'} onClick=${()=>setMetric('total')}>Total cases</button></div>
        <button class="btn" id="sim-toggle" aria-expanded=${simOpen} aria-controls="sim-panel" onClick=${()=>setSimOpen(!simOpen)}><${Icon} n="sliders"/>What-If Simulator</button></div>
      ${simOn&&!simOpen&&html`<div class="line"><span class="active"><b>Simulated Projection</b><span class="num">${short(gains.all)} cases prevented</span><button aria-label="Return to baseline data" onClick=${()=>setSimOn(false)}><${Icon} n="x"/></button></span><span class="mute small">All views show projected rates, not the baseline.</span></div>`}
      ${code&&html`<div class="line"><span class="active"><${Code} c=${code}/><b>${ICD.get(code).name}</b><button aria-label="Clear ICD-10 filter" onClick=${()=>setCode('')}><${Icon} n="x"/></button></span><span class="mute small">${ICD.get(code).chapter}${ICD.get(code).who!==code?`. WHO edition code: ${ICD.get(code).who}`:''}</span></div>`}</section>
    ${simOpen&&html`<${F.Simulator} ...${{sim,setSim,label}} on=${simOn} setOn=${setSimOn} saved=${gains.all} byLever=${gains} count=${list.length} close=${()=>setSimOpen(false)}/>`}
    ${view==='globe'&&html`<div class="view"><div class="work"><${Globe} ...${{cities:regional,all,codes,metric,scale,sel,region,focus,label}} onSel=${setSel}/><${Side} ...${{city,list,all,codes,metric,scale,label,code,median,clearQ}} onSel=${setSel} onCode=${pickCode} ...${{pins,onPin,simOn}} onBrief=${setBrief}/></div>
      <dl class="kpis num"><div class="card"><dt>Cities shown</dt><dd>${list.length} <small>of ${all.length}</small></dd></div><div class="card"><dt>Residents covered</dt><dd>${short(pop)}</dd></div><div class="card"><dt>Estimated cases</dt><dd>${short(cases)}</dd></div><div class="card"><dt>Average rate per 100k</dt><dd>${pop?int(cases/pop*1e5):'–'} <small>weighted</small></dd></div></dl></div>`}
    ${view==='analytics'&&html`<${Analytics} ...${{all,list,regional,codes,cat,code,label,metric}} onOpen=${openCity} onCode=${pickCode}/>`}
    ${view==='rankings'&&html`<${Table} ...${{list,codes,metric,scale,label,median,clearQ,pins,onPin}} onExport=${exportList} onOpen=${openCity} onCode=${pickCode}/>`}
    ${view==='compare'&&html`<${F.Compare} ...${{all,pins,setPins,cat,codes,label,metric,data,simOn}} onOpen=${openCity} onCode=${pickCode}/>`}</main>
    <footer><div><div><h3>Medical data disclaimer</h3><p>The built-in figures are modeled estimates made for this prototype. They follow broad national and regional patterns; they are not official city counts and were not taken from the databases of the organizations listed here. Please do not use them for diagnosis, treatment, coding, billing or policy decisions. For a health concern, talk with a clinician.</p>
      <p>Codes follow ICD-10-CM, with the WHO edition’s form shown where it differs, and chapters follow the WHO edition. Rates are crude, for all ages. A person with two conditions counts in both, so totals are diagnoses rather than people. Influenza, pneumonia, tuberculosis, malaria, dengue and gastroenteritis are episodes per year that reach medical care. Urban boundaries differ between cities.</p></div>
      <div><h3>Reference organizations</h3><ul>${ORGS.map(([n,u,d])=>html`<li key=${n}><a href=${u} target="_blank" rel="noopener">${n}</a>: ${d}</li>`)}</ul></div></div></footer>
    <${Modal} open=${open} close=${()=>setOpen(false)} ...${{data,text,setText}}
      onApply=${r=>{const sample=/Sample update, not real data/.test(text);put(commit(data,r.build(),r.at||new Date().toISOString(),sample?'Sample update':'Your data'),`${r.updated} updated, ${r.added} new`);setText('')}}
      onSim=${()=>put(commit(data,simulate(data),new Date().toISOString(),'Simulated refresh'),`Simulated refresh applied to ${all.length} cities`)}
      onReset=${()=>put(baseline(),'Baseline restored')}/>
    <${F.Brief} city=${brief&&all.find(c=>c.id===brief)||null} data=${data} simOn=${simOn} close=${()=>setBrief(null)} saveFile=${saveFile}/>
    ${tour>=0&&html`<${F.Tour} step=${tour} setStep=${setTour}/>`}
    ${toast&&html`<div class="toast" role="status">${toast.msg}${toast.undo&&html`<button onClick=${()=>{setData(toast.undo);save(toast.undo);setToast(null)}}><${Icon} n="undo"/>Undo</button>`}${toast.act&&html`<button onClick=${()=>{const f=toast.act[1];setToast(null);f()}}>${toast.act[0]}</button>`}</div>`}`;
}
const start=d=>ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} boot=${d||{}}/>`);
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
}
