import fs from 'node:fs';

const root = 'https://www.ecfr.gov/api/versioner/v1';
const structureUrl = `${root}/structure/current/title-49.json?chapter=III`;
const [structureResponse, titlesResponse] = await Promise.all([
  fetch(structureUrl), fetch(`${root}/titles.json`),
]);
if (!structureResponse.ok || !titlesResponse.ok) throw new Error('eCFR API unavailable');
const structure = await structureResponse.json();
const titles = await titlesResponse.json();
const date = titles.titles.find(x => x.number === 49)?.up_to_date_as_of;
if (!date) throw new Error('Title 49 date unavailable');
const entries = [];
function walk(node, part = '') {
  if (node.type === 'part') part = node.identifier;
  if (node.type === 'section' && !node.reserved && /^\d+$/.test(part)) {
    const number = node.identifier;
    const title = (node.label_description || node.label || '').replace(/^§\s*\S+\s*/, '').trim();
    entries.push({
      id: `us-fmcsa-${number.replace(/[^\w]/g, '-')}`,
      country: '美国', topic: '商用车运营安全', code: `49 CFR ${number}`, title,
      url: `https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/part-${part}/section-${number}`,
      apiTextUrl: `${root}/full/${date}/title-49.xml?part=${part}&section=${number}`,
      source: 'eCFR · Title 49 Chapter III', kind: 'page', vehicles: ['商用车'],
      note: '美国联邦汽车运输安全管理局法规；适用范围以原文为准。'
    });
  }
  for (const child of node.children ?? []) walk(child, part);
}
walk(structure);
const maxBytes = 650_000;
let shard = [], size = 2, index = 1;
function save() {
  if (!shard.length) return;
  const file = `catalog-fmcsa-${index++}.json`;
  fs.writeFileSync(file, JSON.stringify(shard, null, 2) + '\n');
  console.log(`${file}: ${shard.length} records, ${fs.statSync(file).size} bytes`);
  shard = []; size = 2;
}
for (const entry of entries) {
  const bytes = Buffer.byteLength(JSON.stringify(entry)) + 2;
  if (size + bytes > maxBytes) save();
  shard.push(entry); size += bytes;
}
save();
console.log(`Total official full-text sections: ${entries.length}`);
