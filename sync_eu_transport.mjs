import fs from 'node:fs';

const concepts=[2430,4047,4533,3110]; // EuroVoc tyres, road safety, road transport, vehicle registration
const prior=new Set([...JSON.parse(fs.readFileSync('catalog-eu-cellar.json','utf8')),...JSON.parse(fs.readFileSync('catalog-eu-eurovoc.json','utf8'))].map(x=>x.celex));
const ids=new Set();
for(const id of concepts){
  const q=`PREFIX cdm: <http://publications.europa.eu/ontology/cdm#> SELECT DISTINCT ?celex WHERE { ?w cdm:work_is_about_concept_eurovoc <http://eurovoc.europa.eu/${id}> ; cdm:resource_legal_id_celex ?celex . FILTER(REGEX(STR(?celex),"^3[0-9]{4}[RL][0-9]{4}$")) }`;
  const r=await fetch('https://publications.europa.eu/webapi/rdf/sparql?query='+encodeURIComponent(q),{headers:{Accept:'application/sparql-results+json'},signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw new Error(`Cellar EuroVoc ${id}: ${r.status}`);
  for(const x of (await r.json()).results.bindings)if(!prior.has(x.celex.value))ids.add(x.celex.value);
}
const pending=[...ids],records=[],failures=[];let cursor=0;
function clean(s){return s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|\u00a0/g,' ').replace(/&amp;/g,'&').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g,' ').trim()}
async function worker(){while(cursor<pending.length){const celex=pending[cursor++];try{
  const r=await fetch('http://publications.europa.eu/resource/celex/'+celex,{headers:{Accept:'application/xhtml+xml','Accept-Language':'eng'},signal:AbortSignal.timeout(30000)});
  if(!r.ok||!/xhtml/i.test(r.headers.get('content-type')||'')){failures.push([celex,r.status]);await r.body?.cancel();continue}
  const html=await r.text();const title=[...html.matchAll(/<p class="oj-doc-ti"[^>]*>([\s\S]*?)<\/p>/gi)].slice(0,4).map(x=>clean(x[1])).filter(x=>x&&!/^(Text with|ANNEX|of \d)/i.test(x)).join(' — ').slice(0,400);
  if(!/motor vehicle|vehicle|tyre|road transport|road safety|road freight|transport of goods|passenger transport|driver|lorry|truck|bus|trailer|fuel|engine|automobile|carriage by road/i.test(title)){failures.push([celex,'irrelevant title']);continue}
  const vehicles=[];if(/passenger|car\b|light vehicle/i.test(title))vehicles.push('乘用车');if(/commercial|heavy.goods|truck|lorry|bus\b|road freight/i.test(title))vehicles.push('商用车');if(/motorcycle|moped|two.wheel|three.wheel|quadricycle/i.test(title))vehicles.push('摩托车');
  records.push({id:`eu-transport-${celex}`,country:'欧盟',topic:/emission|fuel|CO2|carbon dioxide/i.test(title)?'排放与经济性':'道路运输与车辆安全',code:`EU ${celex[5]==='L'?'Directive':'Regulation'} ${celex.slice(1,5)}/${Number(celex.slice(6))}`,celex,title,url:r.url.replace(/^http:/,'https:'),source:'欧盟出版局 Cellar · EuroVoc 道路运输主题',kind:'page',vehicles,note:'官方英文全文；适用范围和现行状态请按正文核对。'});
}catch(e){failures.push([celex,String(e)])}}}
await Promise.all(Array.from({length:6},worker));
records.sort((a,b)=>a.celex.localeCompare(b.celex));
fs.writeFileSync('catalog-eu-transport.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({candidates:pending.length,verified:records.length,failed:failures.length,sample:failures.slice(0,8)}));

