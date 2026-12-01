import fs from 'node:fs';

// Published final rules are historical rulemaking documents, not necessarily current CFR text.
const terms = ['motor vehicle','commercial motor vehicle','motorcycle','vehicle emission','fuel economy','truck safety','bus safety','automobile'];
const fields = ['document_number','title','html_url','pdf_url','publication_date','agencies','cfr_references'];
const docs = new Map();
for (const term of terms) {
  let page = 1, total = 0;
  do {
    const url = new URL('https://www.federalregister.gov/api/v1/documents.json');
    url.searchParams.set('conditions[term]',term);
    url.searchParams.set('conditions[type][]','RULE');
    url.searchParams.set('per_page','1000');
    url.searchParams.set('page',String(page));
    for (const field of fields) url.searchParams.append('fields[]',field);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${term} page ${page}: ${response.status}`);
    const body = await response.json();
    total = body.count;
    for (const doc of body.results) if (doc.pdf_url && doc.document_number) docs.set(doc.document_number,doc);
    console.log(term,page,body.results.length,total);
    page++;
  } while ((page-1)*1000 < total);
}
const related = /motor\s*vehicle|automob|motorcycl|vehicle\s+(emission|safety|standard|fuel|brake|equipment|lighting)|fuel\s+economy|heavy[- ]duty|light[- ]duty|truck|bus\b|school\s+bus|tires?\b|airbag|seat\s*belt|crashworth|road\s+safety|diesel\s+engine|spark[- ]ignition\s+engine|motor\s+carrier/i;
const records = [...docs.values()].filter(doc => related.test(doc.title||''))
  .sort((a,b) => a.document_number.localeCompare(b.document_number))
  .map(doc => ({
    id:`us-fr-${doc.document_number}`,country:'美国',topic:'法规修订与公告',
    code:`FR ${doc.document_number}`,title:doc.title,
    url:doc.pdf_url,source:'Federal Register · 最终规则',kind:'pdf',
    vehicles:/motor\s*carrier|heavy[- ]duty|truck|bus\b/i.test(doc.title)?['商用车']:
      /motorcycl/i.test(doc.title)?['摩托车']:['乘用车','商用车'],
    publicationDate:doc.publication_date,recordType:'历史最终规则',
    note:'官方公开 PDF；该文件记录发布时的最终规则，现行条文请另查 eCFR。车型适用性以原文为准。'
  }));
let shard=[],bytes=2,index=1;
function save(){
  if(!shard.length)return;
  const path=`catalog-fr-${index++}.json`;
  fs.writeFileSync(path,JSON.stringify(shard,null,2)+'\n');
  console.log(path,shard.length,fs.statSync(path).size);
  shard=[];bytes=2;
}
for(const record of records){
  const n=Buffer.byteLength(JSON.stringify(record))+2;
  if(bytes+n>500000)save();
  shard.push(record);bytes+=n;
}
save();
console.log('unique final rules with vehicle-related titles',records.length,'candidate union',docs.size);
