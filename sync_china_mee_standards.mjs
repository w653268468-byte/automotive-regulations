import fs from 'node:fs';

const root='https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/dqhjbh/dqydywrwpfbz/';
const entries=new Map();
const failures=[];
for(let page=0;page<12;page++){
 const url=new URL(page?`index_${page}.shtml`:'',root).href;
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(20000)});
  if(!response.ok)break;
  const html=await response.text();
  if(!html.includes('标准'))break;
  for(const m of html.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)){
   const title=m[2].replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/g,' ').replace(/\s+/g,' ').trim();
   if(!/汽车|机动车|柴油车|汽油车|摩托车|轻便摩托车|车用汽油|车用柴油|车用天然气|车用发动机/.test(title))continue;
   if(/非道路|铁路|船舶|油气回收|加油站|油品运输/.test(title))continue;
   const link=new URL(m[1],url).href;
   if(link.startsWith(root)&&/\.shtml$/.test(link))entries.set(link,title);
  }
 }catch(error){failures.push({url,error:String(error)})}
}

let cursor=0;const candidates=[...entries],rows=[];
async function worker(){while(cursor<candidates.length){const [pageUrl,title]=candidates[cursor++];try{
 const response=await fetch(pageUrl,{signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error(`page HTTP ${response.status}`);
 const html=await response.text();
 const pdfs=[...html.matchAll(/href=["']([^"']+\.pdf)["']/gi)].map(m=>new URL(m[1],pageUrl).href).filter(u=>u.startsWith('https://www.mee.gov.cn/'));
 if(!pdfs.length)continue;
 const pdf=pdfs[0];
 const proof=await fetch(pdf,{headers:{Range:'bytes=0-15'},signal:AbortSignal.timeout(25000)});
 if(!proof.ok)throw Error(`PDF HTTP ${proof.status}`);
 const reader=proof.body.getReader();const first=await reader.read();await reader.cancel();
 if(!first.value||new TextDecoder('ascii').decode(first.value.slice(0,5))!=='%PDF-')throw Error('PDF signature absent');
 const normalized=title.replace(/[—－–−]/g,'-');
 const code=normalized.match(/\b(?:GB(?:\/T)?|HJ(?:\/T)?)\s*\d+(?:\.\d+)?\s*-\s*\d{4}\b/)?.[0].replace(/\s+/g,' ').replace(/\s*-\s*/g,'-')||title;
 const vehicles=/摩托车/.test(title)?['摩托车']:/重型|柴油车|载货|三轮汽车|低速货车/.test(title)?['商用车']:['乘用车','商用车'];
 rows.push({id:`cn-mee-${rows.length+1}`,country:'中国',topic:'排放与能耗',code,title:title.replace(/\s+(?:GB|HJ)(?:\/T)?\s*\d+[\s\S]*$/,'').trim(),url:pdf,source:'生态环境部公开标准 PDF',kind:'pdf',vehicles,note:`官方公开 PDF；栏目页：${pageUrl}。旧版标准或修改单可能已被替代，现行效力与实施日期请在官方栏目核对。`});
 }catch(error){failures.push({url:pageUrl,error:String(error)})}}}
await Promise.all(Array.from({length:5},worker));
rows.sort((a,b)=>a.code.localeCompare(b.code));
rows.forEach((x,i)=>x.id=`cn-mee-${i+1}`);
fs.writeFileSync('catalog-china-mee-standards.json',JSON.stringify(rows,null,2)+'\n');
console.log(JSON.stringify({candidatePages:entries.size,verifiedPdfs:rows.length,failures:failures.slice(0,10)},null,2));

