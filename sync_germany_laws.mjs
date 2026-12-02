import fs from 'node:fs';

const source='https://www.gesetze-im-internet.de/gii-toc.xml';
const response=await fetch(source,{signal:AbortSignal.timeout(30000)});
if(!response.ok)throw new Error(`German federal law index: ${response.status}`);
const xml=await response.text();
const include=/Kraftfahrzeug|Straßenverkehr|Strassenverkehr|Straßengüterverkehr|Güterkraftverkehr|Personenbeförderung|Elektromobilität|Altfahrzeug|Fahrzeug.Zulassung|Fahrzeugzulassung|Typgenehmigung|Personenkraftwagen|Lastkraftwagen|Motorrad|\bReifen\b|Ottokraftstoff|Dieselkraftstoff|\bKraftstoff(?:e|en)?\b|Führerschein|Fahrerlaubnis|Kraftomnibus|Elektrokleinstfahrzeug/i;
const exclude=/Luftfahrt|Luftfahrzeug|Flugzeug|Eisenbahn|Schiff|Binnenschiff|Schienenfahrzeug|Triebfahrzeug|Kampffahrzeug|Hochwasserschutz|Fahrrad|Krankenversicherung|Steuergesetz|Kraftfahrzeughilfe zur beruflichen Rehabilitation|finanziellen Kompensation zugunsten der Länder/i;
function clean(s){return s.replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g,' ').trim()}
const candidates=[...xml.matchAll(/<item>\s*<title>([\s\S]*?)<\/title>\s*<link>([^<]+)<\/link>\s*<\/item>/g)]
  .map(x=>({title:clean(x[1]),xmlUrl:x[2].replace(/^http:/,'https:')}))
  .filter(x=>include.test(x.title)&&!exclude.test(x.title));
let cursor=0;const records=[],failures=[];
async function worker(){while(cursor<candidates.length){const x=candidates[cursor++];const index=x.xmlUrl.replace(/xml\.zip$/,'');try{
  const r=await fetch(index,{signal:AbortSignal.timeout(30000)});if(!r.ok){failures.push([index,r.status]);continue}
  const html=new TextDecoder('iso-8859-1').decode(await r.arrayBuffer());const path=html.match(/href="([^"]+\.pdf)"/i)?.[1];if(!path){failures.push([index,'no PDF']);continue}
  const url=new URL(path,index).href;const h=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(30000)});
  if(!h.ok||!/pdf/i.test(h.headers.get('content-type')||'')){failures.push([url,h.status]);continue}
  const slug=new URL(index).pathname.split('/').filter(Boolean).at(-1);
  const vehicles=[];if(/Personenkraftwagen|Pkw/i.test(x.title))vehicles.push('乘用车');if(/Güterkraftverkehr|Lastkraftwagen|Kraftomnibus|Personenbeförderung/i.test(x.title))vehicles.push('商用车');if(/Motorrad|Kraftrad|Kleinkraftrad/i.test(x.title))vehicles.push('摩托车');
  records.push({id:`de-gii-${slug}`,country:'德国',topic:/Abgas|Emission|Kraftstoff|Verbrauch|Reifen/i.test(x.title)?'排放与经济性':'车辆与道路运输法规',code:slug.toUpperCase(),title:x.title,url,source:'德国联邦司法部 · Gesetze im Internet',kind:'pdf',vehicles,note:'联邦司法部提供的现行整合文本 PDF；具有法律效力的公布版本及适用范围请核对联邦法律公报。',catalogSource:index});
}catch(e){failures.push([index,String(e)])}}}
await Promise.all(Array.from({length:4},worker));
records.sort((a,b)=>a.code.localeCompare(b.code));
fs.writeFileSync('catalog-germany-laws.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({candidates:candidates.length,verified:records.length,failed:failures.length,sample:failures.slice(0,8)}));

