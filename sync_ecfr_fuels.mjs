import fs from 'node:fs';

const root='https://www.ecfr.gov/api/versioner/v1';
const parts=[79,80,88,1090];
const titles=await (await fetch(root+'/titles.json')).json();
const date=titles.titles.find(x=>x.number===40)?.up_to_date_as_of;
if(!date)throw new Error('eCFR Title 40 version date unavailable');
const candidates=[];
for(const part of parts){
  const r=await fetch(`${root}/structure/current/title-40.json?part=${part}`);
  if(!r.ok)throw new Error(`eCFR part ${part}: ${r.status}`);
  const tree=await r.json();
  function walk(node){
    if(node.type==='section'&&!node.reserved){
      const section=node.identifier;
      candidates.push({id:`us-fuels-${section.replace(/[^\w]/g,'-')}`,country:'美国',topic:part===88?'清洁燃料车辆':'燃料与排放',code:`40 CFR ${section}`,title:(node.label_description||node.label||'').replace(/^§\s*\S+\s*/,'').trim(),url:`https://www.ecfr.gov/current/title-40/part-${part}/section-${section}`,apiTextUrl:`${root}/full/${date}/title-40.xml?part=${part}&section=${section}`,source:`eCFR · Title 40 Part ${part}`,kind:'page',vehicles:['乘用车','商用车','摩托车'],note:'官方电子法规 XML 正文；车型适用性以原文为准。'});
    }
    for(const child of node.children||[])walk(child);
  }
  walk(tree);
}
const records=[],failures=[];
for(const part of parts){
  const r=await fetch(`${root}/full/${date}/title-40.xml?part=${part}`,{signal:AbortSignal.timeout(60000)});
  if(!r.ok||!/xml/i.test(r.headers.get('content-type')||''))throw new Error(`eCFR full part ${part}: ${r.status}`);
  const xml=await r.text();
  const present=new Set([...xml.matchAll(/<DIV\d+\s+N="([^"]+)"\s+TYPE="SECTION"/g)].map(x=>x[1]));
  for(const x of candidates.filter(x=>x.code.startsWith(`40 CFR ${part}.`))){
    if(present.has(x.code.slice(7)))records.push(x);
    else failures.push([x.code,'section absent from full XML']);
  }
}
records.sort((a,b)=>a.code.localeCompare(b.code));
fs.writeFileSync('catalog-us-fuels.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({candidates:candidates.length,verified:records.length,failed:failures.length,sample:failures.slice(0,8)}));

