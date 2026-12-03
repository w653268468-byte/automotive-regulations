import fs from 'node:fs';

const endpoint='https://documents.un.org/api/symbol/access';
const existing=new Set(JSON.parse(fs.readFileSync('catalog-un-ods.json','utf8')).map(x=>x.code));
const knownTitles={
  100:'UN Regulation No. 100 — Electric power train safety',
  101:'UN Regulation No. 101 — CO2 emissions, fuel and electric energy consumption and electric range',
  117:'UN Regulation No. 117 — Tyre rolling resistance, rolling noise and wet grip',
  136:'UN Regulation No. 136 — Electric power train safety for category L vehicles',
};
const candidates=Array.from({length:145},(_,add)=>({add,symbol:`E/ECE/TRANS/505/REV.2/ADD.${add}`}));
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
 records.push({id:`un-ods-rev2-r${number}`,country:'联合国法规',topic:number===101||number===117?'排放与能耗':'车辆技术法规',code,title:knownTitles[number]||`UN Regulation No. ${number} — 1958 Agreement addendum`,url:pdf,source:'联合国官方文件系统 · 1958 协定旧版增编',kind:'pdf',vehicles:number===136?['摩托车']:['乘用车','商用车','摩托车'],note:'联合国官方历史增编；并非现行合并文本。适用车型、修订与现行版本请核对 UNECE。',catalogSource:url.href});
}catch(e){failed.push([x.symbol,String(e)])}}}
await Promise.all(Array.from({length:8},worker));
records.sort((a,b)=>Number(a.code.match(/\d+/)[0])-Number(b.code.match(/\d+/)[0]));
fs.writeFileSync('catalog-un-ods-rev2.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({probed:candidates.length,verified:records.length,failed:failed.length,sample:failed.slice(0,5)}));

