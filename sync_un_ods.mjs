import fs from 'node:fs';

const endpoint='https://documents.un.org/api/symbol/access';
const titleMap=JSON.parse(fs.readFileSync('un-regulation-titles.json','utf8'));
const candidates=Array.from({length:181},(_,add)=>({add,symbol:`E/ECE/TRANS/505/REV.3/ADD.${add}`}));
let cursor=0;const records=[],failed=[];
async function worker(){while(cursor<candidates.length){const x=candidates[cursor++];const url=new URL(endpoint);url.searchParams.set('l','en');url.searchParams.set('s',x.symbol);url.searchParams.set('t','pdf');try{
  const head=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(20000)});
  if(!head.ok||!/application\/pdf/i.test(head.headers.get('content-type')||''))continue;
  const pdf=head.url;
  const sample=await fetch(pdf,{headers:{Range:'bytes=0-8'},signal:AbortSignal.timeout(20000)});
  if(!sample.ok){failed.push([x.symbol,sample.status]);await sample.body?.cancel();continue}
  const signature=Buffer.from(await sample.arrayBuffer()).subarray(0,5).toString('ascii');
  if(signature!=='%PDF-'){failed.push([x.symbol,'invalid signature']);continue}
  const number=x.add===0?0:x.add+1;
  if(number===147)continue;
  const code=`UN R${number}`;
  records.push({id:`un-ods-r${number}`,country:'联合国法规',topic:'车辆技术法规',code,title:titleMap[code]||`UN Regulation No. ${number} — 官方英文全文`,url:pdf,source:'联合国官方文件系统 · 1958 协定增编',kind:'pdf',vehicles:['乘用车','商用车','摩托车'],note:'联合国官方文件；该增编可能存在后续修订，现行合并版本及适用车型须核对 UNECE。',catalogSource:url.href});
}catch(e){failed.push([x.symbol,String(e)])}}}
await Promise.all(Array.from({length:6},worker));
records.sort((a,b)=>Number(a.code.match(/\d+/)[0])-Number(b.code.match(/\d+/)[0]));
fs.writeFileSync('catalog-un-ods.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({probed:candidates.length,verified:records.length,failed:failed.length,sample:failed.slice(0,8)}));

