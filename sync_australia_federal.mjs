import fs from 'node:fs';

// The Register's documented public API returns the primary legislative PDF directly.
// Do not crawl www.legislation.gov.au; its robots.txt specifies a 10-second delay.
const api='https://api.prod.legislation.gov.au/v1';
const terms=['Vehicle','Motorcycle','Road Transport','Automotive'];
async function request(url,options={}){let last;for(let attempt=0;attempt<3;attempt++){try{return await fetch(url,{...options,signal:AbortSignal.timeout(30000)})}catch(e){last=e;await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)))}}throw last}
const found=new Map();
for(const term of terms){
  for(let skip=0;skip<3000;skip+=500){
    const u=new URL(api+'/Titles');u.searchParams.set('$filter',`contains(name,'${term}')`);u.searchParams.set('$select','id,name,isInForce,isPrincipal');u.searchParams.set('$orderby','id');u.searchParams.set('$top','500');u.searchParams.set('$skip',String(skip));
    const r=await request(u);if(!r.ok)throw new Error(`Australian register titles ${term} ${skip}: ${r.status}`);
    const rows=(await r.json()).value;
    for(const row of rows)found.set(row.id,row);
    if(rows.length<500)break;
  }
}
const existing=new Set(JSON.parse(fs.readFileSync('catalog-australia-adr.json','utf8')).map(x=>x.url.match(/legislation\.gov\.au\/([A-Z]\d+[A-Z]\d+)/i)?.[1]).filter(Boolean));
const existingAdr=new Set(JSON.parse(fs.readFileSync('catalog-australia-adr.json','utf8')).map(x=>x.code.match(/ADR\s*(\d+\/\d+)/i)?.[1]).filter(Boolean));
const selected=[...found.values()].filter(x=>{
  if(existing.has(x.id))return false;
  const title=x.name||'';
  const adr=title.match(/Australian Design Rule\s*(\d+\/\d+)/i);
  if(adr&&existingAdr.has(adr[1])&&!/Amendment/i.test(title))return false;
  if(/\b(CASA|aviation|aircraft|tax|insurance|customs|workplace|disability|maritime|rail|COVID|coronavirus)\b/i.test(title))return false;
  return /^(?:Road Vehicle Standards|Motor Vehicle Standards|National Heavy Vehicle Standards|Vehicle Standard \(Australian Design Rule|Vehicle Emission|Vehicle Fuel Consumption|Motorcycle Standard|Australian Vehicle)/i.test(title)||
    /^Heavy Vehicle National Law/i.test(title)&&/standards|mass|dimension|vehicle safety|brak|emission|equipment|roadworth/i.test(title)||
    /^Road Transport/i.test(title)&&/vehicle|motor|road transport (?:act|regulation|rules)/i.test(title);
});
let cursor=0;const records=[],failed=[];
async function worker(){while(cursor<selected.length){const x=selected[cursor++];
  const url=`${api}/documents/find(registerId='${x.id}',type='Primary',format='Pdf',uniqueTypeNumber=0,volumeNumber=0,rectificationVersionNumber=0)`;
  try{
    const r=await request(url,{headers:{Range:'bytes=0-8'}});
    if(!r.ok||!/pdf/i.test(r.headers.get('content-type')||'')){failed.push([x.id,r.status]);await r.body?.cancel();continue}
    const signature=Buffer.from(await r.arrayBuffer()).subarray(0,5).toString('ascii');
    if(signature!=='%PDF-'){failed.push([x.id,'invalid PDF signature']);continue}
    const vehicles=[];if(/passenger|light vehicle|motor car/i.test(x.name))vehicles.push('乘用车');if(/heavy vehicle|freight|truck|bus|commercial/i.test(x.name))vehicles.push('商用车');if(/motorcycle|moped|L-Group/i.test(x.name))vehicles.push('摩托车');
    records.push({id:`au-register-${x.id}`,country:'澳大利亚',topic:/emission|fuel|energy|noise/i.test(x.name)?'排放与经济性':/Heavy Vehicle|Road Transport/i.test(x.name)?'商用车与道路运输':'车辆标准与认证',code:x.id,title:x.name,url,source:'澳大利亚联邦法规登记册 · 官方 PDF API',kind:'pdf',vehicles,recordType:x.isInForce?'在册生效':'历史法规',note:'官方原始法规 PDF；现行合并文本及适用范围以登记册为准。',catalogSource:`https://www.legislation.gov.au/${x.id}`});
  }catch(e){failed.push([x.id,String(e)])}
}}
await Promise.all(Array.from({length:4},worker));
records.sort((a,b)=>a.code.localeCompare(b.code));
let shard=[],size=2,index=1;
function save(){if(!shard.length)return;fs.writeFileSync(`catalog-australia-federal-${index++}.json`,JSON.stringify(shard,null,2)+'\n');shard=[];size=2}
for(const record of records){const bytes=Buffer.byteLength(JSON.stringify(record))+2;if(size+bytes>600000)save();shard.push(record);size+=bytes}save();
console.log(JSON.stringify({titles:found.size,candidates:selected.length,verified:records.length,failed:failed.length,shards:index-1,sample:failed.slice(0,8)}));

