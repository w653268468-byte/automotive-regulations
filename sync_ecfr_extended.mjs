import fs from 'node:fs';

const root = 'https://www.ecfr.gov/api/versioner/v1';
const titleResponse = await fetch(`${root}/titles.json`);
if (!titleResponse.ok) throw new Error(`eCFR titles: ${titleResponse.status}`);
const titleDates = Object.fromEntries((await titleResponse.json()).titles.map(x => [x.number, x.up_to_date_as_of]));
const groups = [
  {name:'phmsa', title:49, parts:[171,172,173,177,178,180], topic:'危险品道路运输', vehicles:['商用车']},
  {name:'epa', title:40, parts:[85,86,600,1036,1037,1051,1065,1066,1068], topic:'排放与能耗', vehicles:['乘用车','商用车','摩托车']},
];
for (const group of groups) {
  const entries = [];
  for (const part of group.parts) {
    const url = `${root}/structure/current/title-${group.title}.json?part=${part}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    const tree = await response.json();
    function walk(node) {
      if (node.type === 'section' && !node.reserved) {
        const number = node.identifier;
        entries.push({
          id:`us-${group.name}-${number.replace(/[^\w]/g,'-')}`,country:'美国',
          topic:group.topic,code:`${group.title} CFR ${number}`,
          title:(node.label_description||node.label||'').replace(/^§\s*\S+\s*/,'').trim(),
          url:`https://www.ecfr.gov/current/title-${group.title}/part-${part}/section-${number}`,
          apiTextUrl:`${root}/full/${titleDates[group.title]}/title-${group.title}.xml?part=${part}&section=${number}`,
          source:`eCFR · Title ${group.title} Part ${part}`,kind:'page',vehicles:group.vehicles,
          note:'车辆适用性和版本日期请以原文为准。'
        });
      }
      for (const child of node.children??[]) walk(child);
    }
    walk(tree);
  }
  let shard=[], bytes=2, index=1;
  function save() {
    if (!shard.length) return;
    const path=`catalog-${group.name}-${index++}.json`;
    fs.writeFileSync(path,JSON.stringify(shard,null,2)+'\n');
    console.log(path,shard.length,fs.statSync(path).size);
    shard=[];bytes=2;
  }
  for (const entry of entries) {
    const n=Buffer.byteLength(JSON.stringify(entry))+2;
    if(bytes+n>650000)save();
    shard.push(entry);bytes+=n;
  }
  save();
  console.log(group.name,'total',entries.length);
}
