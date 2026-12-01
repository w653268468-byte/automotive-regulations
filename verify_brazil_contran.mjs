import fs from 'node:fs';

const records=[1,2].flatMap(i=>JSON.parse(fs.readFileSync(`catalog-brazil-${i}.json`,'utf8')));
let cursor=0,passed=0;
const failures=[];
async function worker(){
  while(cursor<records.length){
    const record=records[cursor++];
    let failure;
    for(let attempt=0;attempt<3;attempt++){
      try{
        const response=await fetch(record.url,{method:'HEAD',signal:AbortSignal.timeout(25000)});
        if(response.ok&&/pdf/i.test(response.headers.get('content-type')||'')){
          passed++;failure=null;break;
        }
        failure={code:record.code,status:response.status,type:response.headers.get('content-type'),url:record.url};
      }catch(error){failure={code:record.code,error:String(error),url:record.url}}
      await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
    }
    if(failure)failures.push(failure);
  }
}
await Promise.all(Array.from({length:5},worker));
fs.writeFileSync('verify-brazil-report.json',JSON.stringify({total:records.length,verified:passed,failures},null,2)+'\n');
console.log(JSON.stringify({total:records.length,verified:passed,failed:failures.length}));
