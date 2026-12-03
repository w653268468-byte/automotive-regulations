import fs from 'node:fs';

const root='https://xxgk.mot.gov.cn/zhengce/';
const manual=new Set(JSON.parse(fs.readFileSync('catalog-china-transport.json','utf8')).map(x=>x.url));
const candidateMap=new Map();
const pages=Array.from({length:67},(_,i)=>i);
let cursor=0;const failures=[];
async function worker(){while(cursor<pages.length){const page=pages[cursor++];try{
 const url=root+(page===0?'fdzdgklist.html':`fdzdgklist_${page}.html`);
 const response=await fetch(url,{signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error(`HTTP ${response.status}`);
 const html=await response.text();
 for(const match of html.matchAll(/<a href="([^"]+)"[^>]*title="([^"]+)"/g)){
  const title=match[2].replace(/&[^;]+;/g,' ').trim();
  if(!/汽车|机动车|道路运输|道路货物|道路旅客|客运|货运|出租|车辆|燃料|新能源|公交|驾驶员|驾驶人/.test(title))continue;
  if(/铁路|民航|航空|港口|船舶|邮政|水运|海事|航运|公路工程|道路建设|市场信用/.test(title))continue;
  const link=new URL(match[1],url).href;
  if(!link.startsWith('https://xxgk.mot.gov.cn/')||manual.has(link))continue;
  candidateMap.set(link,{title,url:link});
 }
}catch(error){failures.push({page,error:String(error)})}}}
await Promise.all(Array.from({length:6},worker));
console.log('index pages',pages.length,'candidates',candidateMap.size,'failures',failures.length);
const candidates=[...candidateMap.values()],rows=[];cursor=0;
async function detailWorker(){while(cursor<candidates.length){const candidate=candidates[cursor++];try{
 const response=await fetch(candidate.url,{signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw Error(`HTTP ${response.status}`);
 const html=await response.text();
 if(!/第[一1]条|第一章/.test(html))continue;
 if(!/规定|办法|条例|规则|规范|实施细则/.test(candidate.title))continue;
 if(/解读|征求意见|草案|公示|目录|名单|达标车型|公告|的决定|城市轨道|乏燃料/.test(candidate.title))continue;
 if(manual.has(candidate.url))continue;
 const title=candidate.title.replace(/^交通运输部(等.*?部门)?关于(印发|发布|修改)/,'').replace(/（中华人民共和国.*$/,'').trim();
 const codeMatch=html.match(/(?:交通运输部令|交通部令)(?:20\d{2})年第\d+号/);
 const code=codeMatch?codeMatch[0]:`MOT ${new URL(candidate.url).pathname.match(/t\d+_(\d+)/)?.[1]||rows.length+1}`;
 const vehicles=/摩托车/.test(title)?['摩托车']:/出租汽车|网约车/.test(title)?['乘用车']:/驾驶员培训|机动车维修/.test(title)?['乘用车','商用车','摩托车']:['商用车'];
 rows.push({id:`cn-mot-archive-${rows.length+1}`,country:'中国',topic:/危险货物/.test(title)?'危险货物运输':/客运|公交/.test(title)?'道路客运':/货运|货物/.test(title)?'道路货运':/维修/.test(title)?'车辆维修与售后':/驾驶/.test(title)?'驾驶培训与从业':'商用车辆管理',code,title,url:candidate.url,source:'交通运输部官方法规全文',kind:'page',vehicles,note:'官方公开正文；该页面可能是发布时或修订时文本，现行效力请在交通运输部页面核对。'});
}catch(error){failures.push({url:candidate.url,error:String(error)})}}}
await Promise.all(Array.from({length:8},detailWorker));
 const manualTitles=new Set(JSON.parse(fs.readFileSync('catalog-china-transport.json','utf8')).map(x=>x.title));
 const unique=[...new Map(rows.filter(x=>!manualTitles.has(x.title)).map(x=>[x.title,x])).values()];
unique.sort((a,b)=>a.title.localeCompare(b.title,'zh'));
fs.writeFileSync('catalog-china-mot-archive.json',JSON.stringify(unique,null,2)+'\n');
console.log(JSON.stringify({verified:unique.length,detailFailures:failures.length,sample:failures.slice(0,5)},null,2));

