import fs from 'node:fs';

const query='PREFIX cdm: <http://publications.europa.eu/ontology/cdm#> SELECT DISTINCT ?celex WHERE { ?w cdm:work_is_about_concept_eurovoc <http://eurovoc.europa.eu/4654> ; cdm:resource_legal_id_celex ?celex . FILTER(REGEX(STR(?celex),"^3[0-9]{4}[RL][0-9]{4}$")) }';
const response=await fetch('https://publications.europa.eu/webapi/rdf/sparql?query='+encodeURIComponent(query),{headers:{Accept:'application/sparql-results+json'},signal:AbortSignal.timeout(60000)});
if(!response.ok)throw new Error(`Cellar SPARQL ${response.status}`);
const ids=[...new Set((await response.json()).results.bindings.map(x=>x.celex.value))];
const existing=new Set(JSON.parse(fs.readFileSync('catalog-eu-cellar.json','utf8')).map(x=>x.celex));
const pending=ids.filter(x=>!existing.has(x));
const records=[];const failures=[];let cursor=0;
function clean(s){return s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|\u00a0/g,' ').replace(/&amp;/g,'&').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g,' ').trim()}
async function worker(){while(cursor<pending.length){const celex=pending[cursor++];try{
  const r=await fetch('http://publications.europa.eu/resource/celex/'+celex,{headers:{Accept:'application/xhtml+xml','Accept-Language':'eng'},signal:AbortSignal.timeout(30000)});
  if(!r.ok||!/xhtml/i.test(r.headers.get('content-type')||'')){failures.push([celex,r.status]);await r.body?.cancel();continue}
  const html=await r.text();const titles=[...html.matchAll(/<p class="oj-doc-ti"[^>]*>([\s\S]*?)<\/p>/gi)].slice(0,4).map(x=>clean(x[1]));
  const title=titles.filter(x=>x&&!/^(Text with|ANNEX|of \d)/i.test(x)).join(' — ').slice(0,400)||`${celex[5]==='L'?'Directive':'Regulation'} ${celex.slice(1,5)}/${Number(celex.slice(6))}`;
  if(!/motor vehicle|vehicle|tyre|transport|emission|approval|safety|car|lorry|truck|bus|trailer|fuel|engine|automobile/i.test(title)){failures.push([celex,'irrelevant title']);continue}
  const vehicles=[];
  if(/passenger|car\b|light vehicle/i.test(title))vehicles.push('乘用车');
  if(/commercial|heavy.goods|truck|lorry|bus\b|coach\b/i.test(title))vehicles.push('商用车');
  if(/motorcycle|moped|two.wheel|three.wheel|quadricycle/i.test(title))vehicles.push('摩托车');
  records.push({id:`eu-eurovoc-${celex}`,country:'欧盟',topic:/emission|fuel|CO2|carbon dioxide/i.test(title)?'排放与经济性':'车辆认证与安全',code:`EU ${celex[5]==='L'?'Directive':'Regulation'} ${celex.slice(1,5)}/${Number(celex.slice(6))}`,celex,title,url:r.url.replace(/^http:/,'https:'),source:'欧盟出版局 Cellar · EuroVoc 机动车主题',kind:'page',vehicles,note:'官方英文全文。适用车类和现行状态请按正文核对。'});
}catch(e){failures.push([celex,String(e)])}}}
await Promise.all(Array.from({length:6},worker));
records.sort((a,b)=>a.celex.localeCompare(b.celex));
fs.writeFileSync('catalog-eu-eurovoc.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({candidates:ids.length,prior:existing.size,verified:records.length,failed:failures.length,sample:failures.slice(0,8)}));

