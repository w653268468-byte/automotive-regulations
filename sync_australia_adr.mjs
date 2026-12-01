import fs from 'node:fs';

const source='https://www.infrastructure.gov.au/infrastructure-transport-vehicles/vehicles/vehicle-design-regulation/australian-design-rules/third-edition';
const response=await fetch(source);
if(!response.ok)throw new Error(`ADR source: ${response.status}`);
const html=await response.text();
function clean(s){return s.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()}
const records=new Map();
for(const block of html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3\b|<h2\b|$)/gi)){
  const heading=clean(block[1]);
  if(!/^ADR\s+\d+/i.test(heading))continue;
  for(const anchor of block[2].matchAll(/<a\b[^>]*href="(https:\/\/www\.legislation\.gov\.au\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)){
    const code=clean(anchor[2]).replace(/\s+/g,' ');
    if(!/^ADR\s+\d+\/\d+$/i.test(code))continue;
    const title=heading.replace(/^ADR\s+\d+\s*[—–-]\s*/i,'');
    const topic=/emission|smoke|noise/i.test(title)?'排放与噪声':/fuel|energy consumption/i.test(title)?'经济性':'车辆安全与认证';
    const vehicles=/heavy|bus|trailer/i.test(title)?['商用车']:/motorcycle|moped|two.wheeled/i.test(title)?['摩托车']:['乘用车','商用车','摩托车'];
    records.set(code,{
      id:`au-${code.replace(/[^\d]/g,'-')}`,country:'澳大利亚',topic,code,title,
      url:anchor[1].replace(/&amp;/g,'&'),source:'澳大利亚联邦法规登记册 · ADR',kind:'page',
      vehicles,note:'官方完整法规页面；适用车型与生效日期以正文为准。',catalogSource:source
    });
  }
}
const entries=[...records.values()];
fs.writeFileSync('catalog-australia-adr.json',JSON.stringify(entries,null,2)+'\n');
console.log('ADR full-text links',entries.length,fs.statSync('catalog-australia-adr.json').size);
