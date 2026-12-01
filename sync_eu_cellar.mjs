import fs from 'node:fs';

const sources=[
  {url:'https://single-market-economy.ec.europa.eu/sectors/automotive-industry/legislation/motor-vehicles-trailers_en',vehicles:['乘用车','商用车']},
  {url:'https://single-market-economy.ec.europa.eu/sectors/automotive-industry/legislation/two-and-three-wheel-vehicles-and-quadricycles_en',vehicles:['摩托车']},
];
function clean(s){return s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g,' ').trim()}
const candidates=new Map();
for(const source of sources){
  const response=await fetch(source.url);
  if(!response.ok)throw new Error(`European Commission index: ${response.status}`);
  const html=await response.text();
  for(const li of html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)){
    const anchor=li[1].match(/<a\b[^>]*href="(https:\/\/eur-lex\.europa\.eu\/eli\/[^"#]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if(!anchor)continue;
    const eli=anchor[1].replace(/&amp;/g,'&');
    const match=eli.match(/\/eli\/(reg|reg_del|reg_impl|dir|dec|dec_impl|dec_del)\/(\d{4})\/(\d+)(?:\/|$)/i);
    if(!match)continue;
    const type=/^reg/i.test(match[1])?'R':/^dir/i.test(match[1])?'L':'D';
    const celex=`3${match[2]}${type}${match[3].padStart(4,'0')}`;
    const prior=candidates.get(celex);
    candidates.set(celex,{celex,eli,title:clean(li[1]).slice(0,350),vehicles:[...new Set([...(prior?.vehicles||[]),...source.vehicles])],catalogSource:source.url});
  }
}
const records=[],failures=[];
let cursor=0;
const list=[...candidates.values()];
async function worker(){
  while(cursor<list.length){
    const candidate=list[cursor++];
    const endpoint=`http://publications.europa.eu/resource/celex/${candidate.celex}`;
    try{
      const r=await fetch(endpoint,{headers:{Accept:'application/xhtml+xml','Accept-Language':'eng'},signal:AbortSignal.timeout(20000)});
      if(!r.ok||!/xhtml/i.test(r.headers.get('content-type')||'')){
        failures.push({celex:candidate.celex,status:r.status});await r.body?.cancel();continue;
      }
      const url=r.url.replace(/^http:/,'https:');
      await r.body?.cancel();
      const label=candidate.celex[5]==='L'?'EU Directive':candidate.celex[5]==='D'?'EU Decision':'EU';
      records.push({id:`eu-cellar-${candidate.celex}`,country:'欧盟',topic:/emission|fuel|CO2|carbon dioxide/i.test(candidate.title)?'排放与经济性':'车辆认证与安全',
        code:`${label} ${candidate.celex.slice(1,5)}/${Number(candidate.celex.slice(6))}`,celex:candidate.celex,title:candidate.title,url,source:'欧盟委员会目录 · 欧盟出版局 Cellar 全文',kind:'page',
        vehicles:candidate.vehicles,note:'官方英文全文；适用范围、修订和现行状态以 EUR-Lex 为准。',catalogSource:candidate.catalogSource,eli: candidate.eli});
    }catch(error){failures.push({celex:candidate.celex,error:String(error)})}
  }
}
await Promise.all(Array.from({length:4},worker));
records.sort((a,b)=>a.code.localeCompare(b.code));
fs.writeFileSync('catalog-eu-cellar.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({candidates:list.length,verified:records.length,failed:failures.length,failures:failures.slice(0,6)}));
