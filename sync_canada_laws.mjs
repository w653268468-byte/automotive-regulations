import fs from 'node:fs';

const source='https://laws-lois.justice.gc.ca/eng/XML/Legis.xml';
const response=await fetch(source,{signal:AbortSignal.timeout(30000)});
if(!response.ok)throw new Error(`Canada Justice index: ${response.status}`);
const xml=await response.text();
const relevant=/motor vehicle|automobile|motorcycle|road transport|road vehicle|commercial vehicle|heavy-duty vehicle|light-duty vehicle|fuel consumption|\btires?\b|motor carrier|vehicle emission|vehicle safety|highway traffic|electric vehicle|transport of dangerous goods/i;
const entries=[];
for(const match of xml.matchAll(/<(Act|Regulation)\b[^>]*>([\s\S]*?)<\/\1>/g)){
  const field=name=>match[2].match(new RegExp(`<${name}>([\\s\\S]*?)<\\/${name}>`))?.[1]||'';
  if(field('Language')!=='eng')continue;
  const title=field('Title'),id=field('UniqueId'),code=field('OfficialNumber')||id;
  const toc=field('LinkToHTMLToC').replace(/^http:/,'https:');
  if(!id||!toc||!relevant.test(title))continue;
  entries.push({
    id:`ca-justice-${id}`,country:'加拿大',topic:'汽车与道路运输法规',code,title,
    url:toc.replace(/index\.html$/i,'FullText.html'),
    source:'加拿大司法部 · 法律法规全文',kind:'page',
    vehicles:['乘用车','商用车','摩托车'],
    note:'官方整合全文；适用车型及现行状态以正文为准。',catalogSource:source
  });
}
fs.writeFileSync('catalog-canada-laws.json',JSON.stringify(entries,null,2)+'\n');
console.log('Canadian full-text acts and regulations',entries.length,fs.statSync('catalog-canada-laws.json').size);

