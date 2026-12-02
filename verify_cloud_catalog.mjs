import fs from 'node:fs';

const config=JSON.parse(fs.readFileSync('cloud-config.json','utf8').replace(/^\uFEFF/,''));
const seen=new Map(),seenUrls=new Set(),errors=[];
const results=await Promise.all(config.catalogUrls.map(async url=>{
  for(let attempt=0;attempt<2;attempt++)try{
    const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const rows=await response.json();
    if(!Array.isArray(rows))throw new Error('not an array');
    return {url,rows};
  }catch(error){if(attempt===1)return {url,error:String(error)}}
}));
for(const result of results){
  if(result.error){errors.push({url:result.url,error:result.error});continue}
  for(const row of result.rows){
      if(!row.country||!row.title||!row.url)continue;
      const key=String(row.country+'|'+(row.code||row.id)).toLowerCase();
      const canonicalUrl=String(row.url).replace(/\/@@display-file\/file$/,'').replace(/\/$/,'').toLowerCase();
      if(!seen.has(key)&&!seenUrls.has(canonicalUrl)){seen.set(key,row);seenUrls.add(canonicalUrl)}
  }
}
const byCountry={};for(const row of seen.values())byCountry[row.country]=(byCountry[row.country]||0)+1;
console.log(JSON.stringify({shards:config.catalogUrls.length,unique:seen.size,byCountry,errors},null,2));
if(errors.length)process.exitCode=1;

