import fs from 'node:fs';

const api = 'https://www.ecfr.gov/api/versioner/v1/structure/current/title-49.json?chapter=V';
const response = await fetch(api, {headers: {'User-Agent': 'AutomotiveRegulationsCatalog/1.0'}});
if (!response.ok) throw new Error(`eCFR API ${response.status}`);
const tree = await response.json();
const titlesResponse = await fetch('https://www.ecfr.gov/api/versioner/v1/titles.json');
if (!titlesResponse.ok) throw new Error(`eCFR titles API ${titlesResponse.status}`);
const titles = await titlesResponse.json();
const issueDate = titles.titles.find(title => title.number === 49)?.up_to_date_as_of;
if (!issueDate) throw new Error('Missing Title 49 issue date');
const parts = [];
function visit(node) {
  if (node.type === 'part') parts.push(node);
  for (const child of node.children ?? []) visit(child);
}
visit(tree);
const included = parts.filter(part => /^\d+$/.test(part.identifier) &&
  Number(part.identifier) >= 523 && Number(part.identifier) <= 595 && !part.reserved);
const generated = [];
function sections(node, result) {
  if (node.type === 'section' && !node.reserved) result.push(node);
  for (const child of node.children ?? []) sections(child, result);
}
for (const part of included) {
  const sectionList = [];
  sections(part, sectionList);
  for (const section of sectionList) {
    const number = section.identifier;
    const title = (section.label_description || section.label || '').replace(/^§\s*\S+\s*/, '').trim();
    const code = part.identifier === '571' && /^571\.\d+$/.test(number) && Number(number.split('.')[1]) >= 100
      ? `FMVSS ${number.split('.')[1]}` : `49 CFR ${number}`;
    const topic = Number(part.identifier) <= 538 ? '经济性'
      : Number(part.identifier) <= 545 ? '防盗'
      : [565, 566, 567, 568, 591, 592, 593, 594].includes(Number(part.identifier)) ? '认证'
      : '安全';
    generated.push({
      id: `us-cfr-${number.replace(/[^a-z0-9]/gi, '-')}`,
      country: '美国', topic, code, title,
      url: `https://www.ecfr.gov/current/title-49/subtitle-B/chapter-V/part-${part.identifier}/section-${number}`,
      apiTextUrl: `https://www.ecfr.gov/api/versioner/v1/full/${issueDate}/title-49.xml?part=${part.identifier}&section=${number}`,
      source: 'eCFR · Title 49 Chapter V', kind: 'page',
      vehicles: ['乘用车', '商用车', '摩托车'],
      note: '车型为检索标签；实际适用范围以原文为准。',
      catalogSource: api
    });
  }
}
const path = 'catalog.json';
const catalog = JSON.parse(fs.readFileSync(path, 'utf8'));
const manual = catalog.filter(item => !item.id?.startsWith('us-cfr-'));
const used = new Set(manual.map(item => `${item.country}|${item.code}`.toLowerCase()));
const added = generated.filter(item => !used.has(`${item.country}|${item.code}`.toLowerCase()));
const merged = [...manual, ...added];
fs.writeFileSync(path, JSON.stringify(merged, null, 2) + '\n');
console.log(JSON.stringify({parts: included.length, generated: generated.length, added: added.length, total: merged.length}));

