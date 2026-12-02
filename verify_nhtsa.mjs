import fs from 'node:fs';
const records=JSON.parse(fs.readFileSync('catalog-nhtsa-1.json'));
const parts=[...new Set(records.map(x=>x.url.match(/part-(\d+)/)?.[1]))].filter(Boolean);
let cursor=0;const failed=[],verified=new Set();
async function worker(){while(cursor<parts.length){const part=parts[cursor++];const sample=records.find(x=>x.url.includes(`/part-${part}/`));const url=sample.apiTextUrl.replace(/&section=[^&]+/,'');try{
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!response.ok){failed.push([part,response.status]);continue}
  const xml=await response.text();
  for(const record of records.filter(x=>x.url.includes(`/part-${part}/`))){const section=record.code.replace('49 CFR ','');if(new RegExp(`N="${section.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}"[^>]*TYPE="SECTION"`).test(xml))verified.add(record.id);else failed.push([section,'section missing'])}
}catch(e){failed.push([part,String(e)])}}}
await Promise.all(Array.from({length:2},worker));
console.log(JSON.stringify({parts:parts.length,records:records.length,verified:verified.size,failed:failed.length,sample:failed.slice(0,8)}));
if(failed.length)process.exitCode=1;

