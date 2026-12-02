import fs from 'node:fs';

const root='https://docs.eaeunion.org';
const terms=['колесных транспортных средств','электронных паспортов транспортных средств','автомобильному бензину'];
const found=new Map();
function strip(value){return value.replace(/<[^>]+>/g,' ').replace(/&ndash;/g,'–').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()}
for(const term of terms){
  for(let page=1;page<=12;page++){
    const url=new URL('/documents/search/',root);url.searchParams.set('q',term);if(page>1)url.searchParams.set('PAGEN_2',String(page));
    const response=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!response.ok)throw new Error(`EAEU search ${term} page ${page}: ${response.status}`);
    const html=await response.text();const cards=html.split('<div class="DocSearchResult_Item">').slice(1);
    const before=found.size;
    for(const card of cards){
      const path=card.match(/<a href="(\/documents\/\d+\/\d+\/)"[^>]*class="DocSearchResult_Item__Link"/i)?.[1];
      const code=strip(card.match(/class="DocSearchResult_Item__Link"[^>]*>([\s\S]*?)<\/a>/i)?.[1]||'');
      const title=strip(card.match(/class="DocSearchResult_Item__Text">([\s\S]*?)<\/div>/i)?.[1]||'');
      const pdf=card.match(/class="DocSearchResult_Item__Langs">[\s\S]*?<a href="([^\"]+\.pdf)"/i)?.[1];
      if(!path||!title||!pdf)continue;
      if(!/Акты Евразийской экономической комиссии|Акты Комиссии Таможенного союза/i.test(card.slice(0,1000)))continue;
      if(!/колесн.{0,25}транспортн|транспортн.{0,15}паспорт|автомобильн.{0,20}(?:бензин|топлив)|дизельн.{0,15}топлив/i.test(title))continue;
      if(/^О проекте\b/i.test(title))continue;
      if(/белой жести|сельскохозяйственн|авиационн.{0,15}техник/i.test(title)&&!/автомобильн/i.test(title))continue;
      found.set(path,{path,code,title,pdf:new URL(pdf,root).href});
    }
    console.log(term,page,cards.length,found.size);
    if(cards.length<100||(page>2&&found.size===before))break;
  }
}
let cursor=0;const candidates=[...found.values()],records=[],failures=[];
async function worker(){while(cursor<candidates.length){const x=candidates[cursor++];try{
  const response=await fetch(x.pdf,{headers:{Range:'bytes=0-8'},signal:AbortSignal.timeout(20000)});
  if(!response.ok||!/pdf/i.test(response.headers.get('content-type')||'')){failures.push([x.path,response.status]);await response.body?.cancel();continue}
  const signature=Buffer.from(await response.arrayBuffer()).subarray(0,5).toString('ascii');
  if(signature!=='%PDF-'){failures.push([x.path,'invalid PDF signature']);continue}
  const docId=x.path.match(/(\d+)\/$/)?.[1];
  records.push({id:`eaeu-${docId}`,country:'俄罗斯',topic:/бензин|топлив/i.test(x.title)?'燃料与排放':'车辆认证与技术法规',code:`EAEU DOC ${docId}`,title:`${x.code}：${x.title}`,url:x.pdf,source:'欧亚经济委员会 · 官方 PDF',kind:'pdf',vehicles:['乘用车','商用车','摩托车'],note:'欧亚经济联盟共同文件；俄罗斯适用性及现行状态以官方文件为准。',catalogSource:new URL(x.path,root).href});
}catch(e){failures.push([x.path,String(e)])}}}
await Promise.all(Array.from({length:4},worker));
records.sort((a,b)=>a.catalogSource.localeCompare(b.catalogSource));
fs.writeFileSync('catalog-eaeu-vehicles.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({candidates:candidates.length,verified:records.length,failed:failures.length,sample:failures.slice(0,8)}));

