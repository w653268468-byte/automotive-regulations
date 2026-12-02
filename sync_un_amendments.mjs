import fs from 'node:fs';

const base=JSON.parse(fs.readFileSync('catalog-un-ods.json','utf8'));
const endpoint='https://documents.un.org/api/symbol/access';
let cursor=0;const records=[],failures=[];
async function probe(symbol){
  const url=new URL(endpoint);url.searchParams.set('l','en');url.searchParams.set('s',symbol);url.searchParams.set('t','pdf');
  for(let attempt=0;attempt<2;attempt++)try{
    const response=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(18000)});
    return {url:url.href,pdf:/application\/pdf/i.test(response.headers.get('content-type')||'')?response.url:null};
  }catch(e){if(attempt===1)throw e}
}
async function worker(){while(cursor<base.length){const item=base[cursor++];const baseSymbol=new URL(item.catalogSource).searchParams.get('s');let misses=0;
  for(let amendment=1;amendment<=15&&misses<2;amendment++){
    const symbol=`${baseSymbol}/AMEND.${amendment}`;
    try{
      const result=await probe(symbol);
      if(!result.pdf){misses++;continue}
      misses=0;
      const sample=await fetch(result.pdf,{headers:{Range:'bytes=0-8'},signal:AbortSignal.timeout(18000)});
      if(!sample.ok||Buffer.from(await sample.arrayBuffer()).subarray(0,5).toString('ascii')!=='%PDF-'){failures.push([symbol,'invalid PDF']);continue}
      records.push({id:`un-ods-${item.code.replace(/\s/g,'').toLowerCase()}-amend-${amendment}`,country:'联合国法规',topic:'车辆技术法规修订',code:`${item.code}/Amend.${amendment}`,title:`${item.title} — Amendment ${amendment}`,url:result.pdf,source:'联合国官方文件系统 · 1958 协定修订',kind:'pdf',vehicles:item.vehicles,note:'正式修订文件，仅载修订内容；完整现行要求须结合原法规及后续修订阅读。',catalogSource:result.url});
    }catch(e){failures.push([symbol,String(e)]);misses++}
  }
}}
await Promise.all(Array.from({length:6},worker));
records.sort((a,b)=>a.code.localeCompare(b.code,undefined,{numeric:true}));
fs.writeFileSync('catalog-un-amendments.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({base:base.length,amendments:records.length,failed:failures.length,sample:failures.slice(0,8)}));

