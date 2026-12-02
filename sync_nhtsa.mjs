import fs from 'node:fs';

const root='https://www.ecfr.gov/api/versioner/v1';
const [structureResponse,titlesResponse]=await Promise.all([
  fetch(`${root}/structure/current/title-49.json?chapter=V`,{signal:AbortSignal.timeout(30000)}),
  fetch(`${root}/titles.json`,{signal:AbortSignal.timeout(30000)})
]);
if(!structureResponse.ok||!titlesResponse.ok)throw new Error('eCFR NHTSA structure unavailable');
const structure=await structureResponse.json();
const date=(await titlesResponse.json()).titles.find(x=>x.number===49)?.up_to_date_as_of;
if(!date)throw new Error('Title 49 date unavailable');
const records=[];
function walk(node,part=''){
  if(node.type==='part')part=node.identifier;
  if(node.type==='section'&&!node.reserved&&/^\d+$/.test(part)){
    const number=node.identifier;
    const title=(node.label_description||node.label||'').replace(/^§\s*\S+\s*/,'').trim();
    const n=Number(part);
    const topic=n===571?'机动车安全标准':n>=531&&n<=538?'燃油经济性':n>=577&&n<=595?'召回与维修':'车辆安全与准入';
    records.push({id:`us-nhtsa-${number.replace(/[^\w]/g,'-')}`,country:'美国',topic,code:`49 CFR ${number}`,title,
      url:`https://www.ecfr.gov/current/title-49/subtitle-B/chapter-V/part-${part}/section-${number}`,
      apiTextUrl:`${root}/full/${date}/title-49.xml?part=${part}&section=${number}`,
      source:`美国国家公路交通安全管理局 · 49 CFR Part ${part}`,kind:'page',vehicles:['乘用车','商用车','摩托车'],
      note:'官方 eCFR 正文；具体适用车型和生效日期请以条文为准。'});
  }
  for(const child of node.children??[])walk(child,part);
}
walk(structure);
let shard=[],size=2,index=1;
function save(){if(!shard.length)return;const path=`catalog-nhtsa-${index++}.json`;fs.writeFileSync(path,JSON.stringify(shard,null,2)+'\n');console.log(path,shard.length);shard=[];size=2}
for(const record of records){const bytes=Buffer.byteLength(JSON.stringify(record))+2;if(size+bytes>650000)save();shard.push(record);size+=bytes}
save();
console.log('NHTSA sections',records.length,'snapshot',date);

