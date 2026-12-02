import fs from 'node:fs';
const rows=JSON.parse(fs.readFileSync('catalog-us-agency-rules-1.json','utf8'));
let cursor=0;const failed=[];
async function worker(){while(cursor<rows.length){const row=rows[cursor++];try{
 const response=await fetch(row.url,{headers:{Range:'bytes=0-7'},signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error(`HTTP ${response.status}`);
 const stream=response.body.getReader();const {value}=await stream.read();await stream.cancel();
 if(!Buffer.from(value||[]).subarray(0,5).equals(Buffer.from('%PDF-')))throw Error('PDF signature missing');
}catch(error){failed.push({code:row.code,error:String(error)})}}}
await Promise.all(Array.from({length:5},worker));
console.log(JSON.stringify({checked:rows.length,failed},null,2));
if(failed.length)process.exitCode=1;

