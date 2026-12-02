import fs from 'node:fs';

// Government of South Africa public search. This source contains historical amendments;
// titles describing drafts, consultations and administrative approvals are excluded.
const base='https://www.gov.za';
async function request(url,options={}){let last;for(let attempt=0;attempt<3;attempt++){try{return await fetch(url,{...options,signal:AbortSignal.timeout(30000)})}catch(e){last=e;await new Promise(resolve=>setTimeout(resolve,800*(attempt+1)))}}throw last}
const q=new URL(base+'/document');
q.searchParams.set('search_query','"Road Traffic Act: Regulations"');
q.searchParams.set('field_gcisdoc_doctype','All');
q.searchParams.set('field_gcisdoc_subjects','525');
const pages=[];
for(let page=0;page<8;page++){
  const u=new URL(q);u.searchParams.set('page',String(page));
  const r=await request(u);
  if(!r.ok)throw new Error(`South Africa search page ${page}: ${r.status}`);
  const html=await r.text();
  const matches=[...html.matchAll(/<a[^>]*href="(\/documents\/(?:notices|acts|regulations)[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)]
    .map(x=>({url:base+x[1].replace(/&amp;/g,'&'),title:x[2].replace(/<[^>]*>/g,' ').replace(/&#039;/g,"'").replace(/\s+/g,' ').trim()}))
    .filter(x=>/road traffic act.*regulations/i.test(x.title)&&!/draft|comments? invited|proposed|consultation|approved|application|amount payable|tariff|fees?|service provider/i.test(x.title));
  pages.push(...matches);
  if(!html.includes('page='+String(page+1)))break;
}
const candidates=[...new Map(pages.map(x=>[x.url,x])).values()];
let cursor=0;const records=[],failures=[];
async function worker(){while(cursor<candidates.length){const x=candidates[cursor++];try{
  const r=await request(x.url);if(!r.ok)throw Error(`page ${r.status}`);
  const html=await r.text();
  const links=[...new Set([...html.matchAll(/href="([^"]+\.pdf(?:\?[^"]*)?)"/gi)].map(m=>new URL(m[1].replace(/&amp;/g,'&'),base).href))]
    .filter(u=>new URL(u).hostname==='www.gov.za');
  const verified=[];
  for(const pdf of links){
    const h=await request(pdf,{method:'HEAD'});
    if(!h.ok||!/pdf/i.test(h.headers.get('content-type')||'')){failures.push([pdf,h.status]);continue}
    verified.push(pdf);
  }
  if(verified.length){
    const file=new URL(verified[0]).pathname.split('/').pop();
    records.push({id:'za-traffic-'+file,country:'南非',topic:'道路交通与车辆技术',code:file.replace(/\.pdf$/i,'').toUpperCase(),title:x.title,url:verified[0],attachments:verified,source:'南非政府 · Government Gazette',kind:'pdf',vehicles:[],note:'官方公报 PDF；历史修订或更正，现行状态及适用车型请核对正文。',catalogSource:x.url});
  }
}catch(e){failures.push([x.url,String(e)])}}}
await Promise.all(Array.from({length:4},worker));
const unique=[...new Map(records.map(x=>[x.url,x])).values()].sort((a,b)=>a.code.localeCompare(b.code));
fs.writeFileSync('catalog-south-africa-traffic.json',JSON.stringify(unique,null,2)+'\n');
console.log(JSON.stringify({candidates:candidates.length,verified:unique.length,failures:failures.slice(0,8)}));

