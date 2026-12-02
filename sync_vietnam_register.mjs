import fs from 'node:fs';

const base='https://www.vr.org.vn';
async function request(url,options={}){let last;for(let attempt=0;attempt<3;attempt++){try{return await fetch(url,{...options,signal:AbortSignal.timeout(30000)})}catch(e){last=e;await new Promise(resolve=>setTimeout(resolve,800*(attempt+1)))}}throw last}
function clean(s){return s.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&nbsp;|&#160;/g,' ').replace(/\s+/g,' ').trim()}
const listed=[];
for(let page=1;page<=8;page++){
  const url=base+'/van-ban/Pages/home.aspx'+(page>1?'?Page='+page:'');
  const r=await request(url);if(!r.ok)throw new Error(`Vietnam Register page ${page}: ${r.status}`);
  const html=await r.text();
  for(const m of html.matchAll(/<tr>\s*<td>\s*<a href="([^"]*ItemID=(\d+))"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/td>\s*<td>([\s\S]*?)<\/td>/gi)){
    const title=clean(m[4]);
    if(!/ô tô|mô tô|xe cơ giới|xe máy|đường bộ|phương tiện giao thông cơ giới|xe điện/i.test(title)||/tàu|đường sắt|đường thủy|hàng hải|máy bay|thủy nội địa/i.test(title))continue;
    const code=clean(m[3]);
    if(!/(?:\/TT-|\/NĐ-|\/QH|\/QĐ-)/i.test(code))continue;
    listed.push({id:m[2],code,title,url:new URL(m[1],base).href});
  }
}
const candidates=[...new Map(listed.map(x=>[x.id,x])).values()];
let cursor=0;const records=[],failures=[];
async function worker(){while(cursor<candidates.length){const x=candidates[cursor++];try{
  const r=await request(x.url);if(!r.ok)throw new Error(`detail ${r.status}`);
  const html=await r.text();
  const links=[...new Set([...html.matchAll(/href="([^"]+\.pdf(?:\?[^"]*)?)"/gi)].map(m=>new URL(m[1].replace(/&amp;/g,'&'),base).href))]
    .filter(u=>new URL(u).hostname.endsWith('vr.org.vn'));
  const attachments=[];
  for(const link of links){try{const h=await request(link,{method:'HEAD'});if(h.ok&&/pdf/i.test(h.headers.get('content-type')||''))attachments.push(link)}catch{}}
  if(!attachments.length){failures.push([x.id,'no verified PDF']);continue}
  const vehicles=[];if(/ô tô con|xe ô tô con/i.test(x.title))vehicles.push('乘用车');if(/ô tô tải|rơ moóc|xe chở hàng/i.test(x.title))vehicles.push('商用车');if(/mô tô|xe gắn máy/i.test(x.title))vehicles.push('摩托车');
  records.push({id:`vn-register-${x.id}`,country:'越南',topic:/khí thải|năng lượng|tiêu thụ nhiên liệu/i.test(x.title)?'排放与经济性':'车辆技术法规',code:x.code,title:x.title,url:attachments[0],attachments,source:'越南车辆登记局 · 官方法规',kind:'pdf',vehicles,note:'官方 PDF；修订和现行状态以原文为准。',catalogSource:x.url});
}catch(e){failures.push([x.id,String(e)])}}}
await Promise.all(Array.from({length:4},worker));
records.sort((a,b)=>a.code.localeCompare(b.code));
fs.writeFileSync('catalog-vietnam-register.json',JSON.stringify(records,null,2)+'\n');
console.log(JSON.stringify({candidates:candidates.length,verified:records.length,attachments:records.reduce((n,x)=>n+x.attachments.length,0),failures:failures.slice(0,8)}));

