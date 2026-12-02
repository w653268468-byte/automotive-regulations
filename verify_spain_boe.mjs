import fs from 'node:fs';
const records=JSON.parse(fs.readFileSync('catalog-spain-boe.json','utf8'));
let cursor=0;const failed=[];
async function worker(){while(cursor<records.length){const record=records[cursor++];try{
  const response=await fetch(record.url,{method:'HEAD',signal:AbortSignal.timeout(15000)});
  if(!response.ok||!/html/i.test(response.headers.get('content-type')||''))failed.push([record.code,response.status]);
}catch(e){failed.push([record.code,String(e)])}}}
await Promise.all(Array.from({length:5},worker));
console.log(JSON.stringify({records:records.length,verified:records.length-failed.length,failed:failed.length,sample:failed.slice(0,12)}));
if(failed.length)process.exitCode=1;

