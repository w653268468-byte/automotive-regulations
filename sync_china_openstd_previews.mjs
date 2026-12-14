import fs from 'node:fs';

const base='https://openstd.samr.gov.cn/bzgk/gb/';
const terms=['汽车','机动车','摩托车','乘用车','商用车','电动汽车'];
const candidates=new Map(),failures=[];
const output='catalog-china-openstd-previews.json';
const existingRaw=fs.existsSync(output)?JSON.parse(fs.readFileSync(output,'utf8')):[];
const existing=[...new Map(existingRaw.map(x=>[x.code,x])).values()];
const known=new Set(existing.map(x=>x.id));
const knownCodes=new Set(existing.map(x=>x.code));
const progressPath='data/openstd-probed.json';
const probed=new Set(fs.existsSync(progressPath)?JSON.parse(fs.readFileSync(progressPath,'utf8')):[]);
for(const term of terms){
 let previous='';
 for(let page=1;page<=25;page++){
  const url=new URL('std_list',base);
  url.searchParams.set('p.p2',term);url.searchParams.set('page',String(page));url.searchParams.set('pageSize','50');
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!r.ok)break;
   const html=await r.text();
   const matches=[...html.matchAll(/<tr>\s*<td>\d+<\/td>([\s\S]*?)<\/tr>/g)];
   if(!matches.length)break;
   const first=matches[0][1].match(/showInfo\('([A-F0-9]{32})'\)/)?.[1];
   if(!first||first===previous)break;previous=first;
   for(const match of matches){
    const row=match[1],hcno=row.match(/showInfo\('([A-F0-9]{32})'\)/)?.[1];
    const code=row.match(/showInfo\('[A-F0-9]{32}'\);">\s*((?:GB|GB\/T)\s*[^<]+)<\/a>/)?.[1]?.trim();
    const title=row.match(/class="mytxt"[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/)?.[1]?.replace(/<[^>]+>/g,'').replace(/&nbsp;|&#160;/g,' ').replace(/\s+/g,' ').trim();
    if(!hcno||!code||!title)continue;
    if(!/汽车|机动车|摩托车|乘用车|商用车|电动汽车|挂车|车辆|车用|轮胎|制动|转向|驾驶/.test(title))continue;
    if(/半导体|电子元器件|电线电缆|家用电器|玩具|自行车|轨道交通|船舶|铁路|航空/.test(title))continue;
    candidates.set(hcno,{hcno,code,title});
   }
   if(matches.length<50)break;
  }catch(error){failures.push({term,page,error:String(error)});break}
 }
}

const limit=Math.max(1,Number(process.env.OPENSTD_MAX_PROBES||250));
const pending=[...candidates.values()].filter(x=>!known.has(`cn-openstd-${x.hcno}`)&&!knownCodes.has(x.code)&&!probed.has(x.hcno)).slice(0,limit),rows=[...existing];let cursor=0,networkFailures=0;
async function worker(){while(cursor<pending.length){const x=pending[cursor++];try{
 if(networkFailures>=12)break;
 const detail=`https://openstd.samr.gov.cn/bzgk/std/newGbInfo?hcno=${x.hcno}`;
 const r=await fetch(detail,{signal:AbortSignal.timeout(20000)});if(!r.ok)continue;
 const html=await r.text();
 if(!html.includes(x.code.replace(/\s+/g,' '))||!html.includes('在线预览')){probed.add(x.hcno);continue}
 const cookie=r.headers.get('set-cookie')?.split(';')[0]||'';
 const preview=`https://openstd.samr.gov.cn/bzgk/std/showGb?type=online&hcno=${x.hcno}&request_locale=zh_CN`;
 const v=await fetch(preview,{headers:{Cookie:cookie,Referer:detail},signal:AbortSignal.timeout(25000)});
 if(!v.ok||v.url.includes('/404.jsp')){await v.body?.cancel();probed.add(x.hcno);continue}
 const view=await v.text();
 if(!view.includes('在线预览|')||!view.includes('pdfImg')){probed.add(x.hcno);continue}
 const vehicles=/摩托车|轻便摩/.test(x.title)?['摩托车']:/重型|货车|客车|商用车|挂车/.test(x.title)?['商用车']:/乘用车/.test(x.title)?['乘用车']:['乘用车','商用车'];
 const topic=/燃料消耗|能量消耗|排放|油耗|电耗|碳排放|CO2/.test(x.title)?'排放与能耗':/动力|最高车速|加速|爬坡|牵引/.test(x.title)?'动力性与整车性能':/制动|安全|碰撞/.test(x.title)?'车辆安全':/电池|充电/.test(x.title)?'电动汽车与电池':'车辆标准';
 rows.push({id:`cn-openstd-${x.hcno}`,country:'中国',topic,code:x.code,title:x.title,url:detail,source:'国家标准全文公开系统 · 已核验在线预览',kind:'preview',vehicles,note:'已核验官方在线预览页面可打开；请在内置阅读窗点击“在线预览”。下载权限、标准现行状态与适用范围以官方页面为准。'});
 probed.add(x.hcno);
 }catch(error){failures.push({code:x.code,error:String(error)});networkFailures++}}}
await Promise.all(Array.from({length:2},worker));
const unique=[...new Map(rows.map(x=>[x.code,x])).values()];
unique.sort((a,b)=>a.code.localeCompare(b.code,'zh'));
fs.writeFileSync(output,JSON.stringify(unique,null,2)+'\n');
fs.mkdirSync('data',{recursive:true});
fs.writeFileSync(progressPath,JSON.stringify([...probed].sort())+'\n');
console.log(JSON.stringify({candidates:candidates.size,attempted:pending.length,verifiedOnline:unique.length,probed:probed.size,failures:failures.length,sample:failures.slice(0,5)},null,2));

