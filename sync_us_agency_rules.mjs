import fs from 'node:fs';

const agencies=['national-highway-traffic-safety-administration','federal-motor-carrier-safety-administration','federal-highway-administration','environmental-protection-agency','pipeline-and-hazardous-materials-safety-administration'];
const related=/motor\s*vehicle|automob|motorcycl|moped|vehicle\s+(emission|safety|standard|fuel|brake|equipment|lighting)|fuel\s+economy|heavy[- ]duty|light[- ]duty|truck|\bbus\b|school\s+bus|tires?\b|airbag|seat\s*belt|crashworth|road\s+safety|diesel\s+engine|motor\s+carrier|highway\s+traffic|vehicle\s+registration|hazardous\s+materials\s+transport/i;
const docs=new Map();
for(const agency of agencies){
 const years=agency==='environmental-protection-agency'?Array.from({length:new Date().getUTCFullYear()-1993},(_,i)=>1994+i):[null];
 for(const year of years){
  let page=1,total=0;
  do{
    const url=new URL('https://www.federalregister.gov/api/v1/documents.json');
    url.searchParams.append('conditions[agencies][]',agency);
    url.searchParams.append('conditions[type][]','RULE');
    if(year)url.searchParams.set('conditions[publication_date][year]',String(year));
    url.searchParams.set('per_page','1000');url.searchParams.set('page',String(page));
    for(const field of ['document_number','title','pdf_url','publication_date'])url.searchParams.append('fields[]',field);
    let response;
    for(let attempt=0;attempt<3;attempt++){
      try{response=await fetch(url,{signal:AbortSignal.timeout(45000)});if(response.ok)break;throw Error(`HTTP ${response.status}`)}
      catch(e){if(attempt===2)throw Error(`${agency} page ${page}: ${e}`);await new Promise(r=>setTimeout(r,1000*(attempt+1)))}
    }
    const body=await response.json();total=body.count;
    for(const doc of body.results)if(doc.pdf_url&&doc.document_number&&related.test(doc.title||''))docs.set(doc.document_number,doc);
    console.log(agency,year||'all',page,body.results.length,total,docs.size);
    page++;
  }while((page-1)*1000<total);
 }
}
const priorCodes=new Set(fs.readdirSync('.').filter(name=>/^catalog-fr-\d+\.json$/.test(name)).flatMap(name=>JSON.parse(fs.readFileSync(name,'utf8'))).map(row=>row.code));
const unrelated=/rubber tire manufacturing|marine diesel|bus depot|transported by aircraft|truckee meadows|nutting truck|algonquin gas|highway traffic noise|construction noise|nonroad technical/i;
const rows=[...docs.values()].filter(doc=>!priorCodes.has(`FR ${doc.document_number}`)&&!unrelated.test(doc.title||'')).sort((a,b)=>a.document_number.localeCompare(b.document_number)).map(doc=>({
  id:`us-agency-fr-${doc.document_number}`,country:'美国',topic:'法规修订与公告',code:`FR ${doc.document_number}`,title:doc.title,
  url:doc.pdf_url,source:'Federal Register · 交通与环保机构最终规则',kind:'pdf',
  vehicles:/motor\s*carrier|heavy[- ]duty|truck|\bbus\b|hazardous\s+materials/i.test(doc.title)?['商用车']:/motorcycl|moped/i.test(doc.title)?['摩托车']:['乘用车','商用车'],
  publicationDate:doc.publication_date,recordType:'历史最终规则',
  note:'官方公开 PDF；这是发布时的最终规则文件，不代表现行编纂条文。车型适用性请核对原文。'
}));
let shard=[],bytes=2,index=1;
function save(){if(!shard.length)return;const file=`catalog-us-agency-rules-${index++}.json`;fs.writeFileSync(file,JSON.stringify(shard,null,2)+'\n');console.log(file,shard.length);shard=[];bytes=2}
for(const row of rows){const n=Buffer.byteLength(JSON.stringify(row))+2;if(bytes+n>500000)save();shard.push(row);bytes+=n}save();
console.log('verified-rule-records',rows.length);

