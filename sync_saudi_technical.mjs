import fs from 'node:fs';

const source='https://saso.gov.sa/en/Laws-And-Regulations/technical_regulations/Pages/default.aspx';
const response=await fetch(source);
if(!response.ok)throw new Error(`SASO: ${response.status}`);
const html=await response.text();
const records=[];
for(const match of html.matchAll(/<a\s+href=['"]([^'"]+\.pdf)['"]\s+class=['"]rulesAndRegulationsListItem[^'"]*['"][\s\S]*?<h2>\s*([^<]+)\s*<\/h2>/gi)){
  const title=match[2].replace(/\s+/g,' ').trim();
  if(!/vehicle|automotive|transport tank/i.test(title))continue;
  const url=match[1].replace(/&amp;/g,'&');
  const slug=new URL(url).pathname.split('/').pop().replace(/\.pdf$/i,'');
  records.push({id:`sa-saso-${slug.toLowerCase()}`,country:'沙特阿拉伯',topic:'车辆技术法规',
    code:`SASO ${slug}`,title,url,source:'SASO · 官方技术法规 PDF',kind:'pdf',
    vehicles:/motorcycle/i.test(title)?['摩托车']:['乘用车','商用车'],
    note:'官方公开 PDF；修订及适用日期以 SASO 公告为准。',catalogSource:source});
}
fs.writeFileSync('catalog-saudi-technical.json',JSON.stringify(records,null,2)+'\n');
console.log('SASO vehicle-related PDFs on first index page',records.length);
