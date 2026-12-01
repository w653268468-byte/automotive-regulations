import fs from 'node:fs';

const source='https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-Senatran/resolucoes-contran';
const response=await fetch(source);
if(!response.ok)throw new Error(`CONTRAN index: ${response.status}`);
const html=await response.text();
function clean(value){
  return value.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ')
    .replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
    .replace(/\s+/g,' ').trim();
}
const records=new Map();
for(const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
  const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(x=>x[1]);
  if(cells.length<4)continue;
  const code=clean(cells[0]);
  if(!/^\d{1,4}$/.test(code))continue;
  const match=cells[0].match(/href\s*=\s*["']([^"']+\.pdf(?:\/@@display-file\/file)?)["']/i);
  if(!match)continue;
  const url=new URL(match[1],source).href;
  const title=clean(cells[3]);
  if(!title)continue;
  const vehicles=/motocicl|ciclomotor/i.test(title)?['摩托车']:
    /caminh|ônibus|onibus|transporte de cargas|veículos de carga/i.test(title)?['商用车']:
    ['乘用车','商用车','摩托车'];
  records.set(code,{
    id:`br-contran-${code}`,country:'巴西',topic:'道路交通与车辆管理',
    code:`CONTRAN ${code}`,title,url,source:'巴西交通运输部 · CONTRAN',kind:'pdf',
    vehicles,publicationDate:clean(cells[1]),
    note:'官方公开 PDF；修订、废止和现行状态请核对官方索引。',catalogSource:source
  });
}
const entries=[...records.values()].sort((a,b)=>Number(b.code.split(' ')[1])-Number(a.code.split(' ')[1]));
let shard=[],bytes=2,index=1;
function save(){
  if(!shard.length)return;
  const path=`catalog-brazil-${index++}.json`;
  fs.writeFileSync(path,JSON.stringify(shard,null,2)+'\n');
  console.log(path,shard.length,fs.statSync(path).size);
  shard=[];bytes=2;
}
for(const entry of entries){
  const n=Buffer.byteLength(JSON.stringify(entry))+2;
  if(bytes+n>450000)save();
  shard.push(entry);bytes+=n;
}
save();
console.log('CONTRAN PDFs',entries.length);
