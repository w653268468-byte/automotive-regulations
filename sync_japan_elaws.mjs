import fs from 'node:fs';

const source='https://laws.e-gov.go.jp/api/1/lawlists/1';
const response=await fetch(source,{signal:AbortSignal.timeout(30000)});
if(!response.ok)throw new Error(`e-Gov law list: ${response.status}`);
const xml=await response.text();
const relevant=/自動車|道路運送車両|道路交通|原動機付自転車|自動運転|燃料消費|排出ガス|道路運送法|道路運送事業|軽車両|駐車場|交通安全|車両制限|スパイクタイヤ|車両停留施設|車両等の構造|故障車両|運転免許/;
const unrelated=/海上|船舶|鉄道|核燃料|放射性|自転車|外国軍用品|動力車操縦者|航空|空港/;
const entries=[];
for(const match of xml.matchAll(/<LawNameListInfo>([\s\S]*?)<\/LawNameListInfo>/g)){
  const field=name=>match[1].match(new RegExp(`<${name}>([\\s\\S]*?)<\\/${name}>`))?.[1]||'';
  const id=field('LawId'),title=field('LawName'),lawNo=field('LawNo');
  if(!id||!relevant.test(title)||(unrelated.test(title)&&!/原動機付自転車/.test(title)))continue;
  entries.push({
    id:`jp-elaws-${id}`,country:'日本',topic:'汽车与道路运输法规',code:lawNo,title,
    url:`https://laws.e-gov.go.jp/law/${id}`,
    apiTextUrl:`https://laws.e-gov.go.jp/api/1/lawdata/${id}`,
    source:'日本 e-Gov 法令检索',kind:'page',vehicles:['乘用车','商用车','摩托车'],
    note:'官方法令全文；车型适用性和施行日期以原文为准。',catalogSource:source
  });
}
fs.writeFileSync('catalog-japan-elaws.json',JSON.stringify(entries,null,2)+'\n');
console.log('Japanese law full-text records',entries.length,fs.statSync('catalog-japan-elaws.json').size);

