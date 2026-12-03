import fs from 'node:fs';

const endpoint='https://documents.un.org/api/symbol/access';
const existing=new Set([...JSON.parse(fs.readFileSync('catalog-un-ods.json','utf8')),...JSON.parse(fs.readFileSync('catalog-un-ods-rev2.json','utf8'))].map(x=>x.code));
const knownTitles={
  13:'UN Regulation No. 13 — Braking of heavy vehicles and trailers',
  51:'UN Regulation No. 51 — Motor vehicle noise emissions',
  83:'UN Regulation No. 83 — Light-duty vehicle pollutant emissions',
  89:'UN Regulation No. 89 — Speed limitation',
};
const candidates=Array.from({length:100},(_,add)=>({add,symbol:`E/ECE/TRANS/505/REV.1/ADD.${add}`}));
let cursor=0;const records=[],failed=[];
async function worker(){while(cursor<candidates.length){const x=candidates[cursor++];const url=new URL(endpoint);url.searchParams.set('l','en');url.searchParams.set('s',x.symbol);url.searchParams.set('t','pdf');try{
 const head=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(25000)});
 if(!head.ok||!/application\/pdf/i.test(head.headers.get('content-type')||''))continue;
 const pdf=head.url;
 const sample=await fetch(pdf,{headers:{Range:'bytes=0-7'},signal:AbortSignal.timeout(25000)});
 if(!sample.ok){failed.push([x.symbol,sample.status]);await sample.body?.cancel();continue}
 const reader=sample.body.getReader();const first=await reader.read();await reader.cancel();
 if(!first.value||Buffer.from(first.value).subarray(0,5).toString('ascii')!=='%PDF-'){failed.push([x.symbol,'invalid signature']);continue}
 const number=x.add+1,code=`UN R${number}`;
 if(existing.has(code))continue;
 records.push({id:`un-ods-rev1-r${number}`,country:'联合国法规',topic:number===83?'排放与能耗':number===51?'车辆噪声':number===89?'动力性与整车性能':'车辆技术法规',code,title:knownTitles[number]||`UN Regulation No. ${number} — 1958 Agreement addendum`,url:pdf,source:'联合国官方文件系统 · 1958 协定旧版增编',kind:'pdf',vehicles:number===13?['商用车']:['乘用车','商用车','摩托车'],note:'联合国官方历史增编；并非现行合并文本。适用车型、修订与现行版本请核对 UNECE。',catalogSource:url.href});
}catch(e){failed.push([x.symbol,String(e)])}}}
await Promise.all(Array.from({length:8},worker));
records.sort((a,b)=>Number(a.code.match(/\d+/)[0])-Number(b.code.match(/\d+/)[0]));
fs.writeFileSync('catalog-un-ods-rev1.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({probed:candidates.length,verified:records.length,failed:failed.length,sample:failed.slice(0,5)}));


