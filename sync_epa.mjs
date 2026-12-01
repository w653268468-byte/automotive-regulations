import fs from 'node:fs';

const parts = [86, 600, 1037];
const titlesResponse = await fetch('https://www.ecfr.gov/api/versioner/v1/titles.json');
if (!titlesResponse.ok) throw new Error(`eCFR titles API ${titlesResponse.status}`);
const titles = await titlesResponse.json();
const issueDate = titles.titles.find(title => title.number === 40)?.up_to_date_as_of;
if (!issueDate) throw new Error('Missing Title 40 issue date');
const generated = [];
function sections(node, result) {
  if (node.type === 'section' && !node.reserved) result.push(node);
  for (const child of node.children ?? []) sections(child, result);
}
for (const part of parts) {
  const api = `https://www.ecfr.gov/api/versioner/v1/structure/current/title-40.json?part=${part}`;
  const response = await fetch(api, {headers: {'User-Agent': 'AutomotiveRegulationsCatalog/1.0'}});
  if (!response.ok) throw new Error(`eCFR API ${part}: ${response.status}`);
  const tree = await response.json();
  const list = [];
  sections(tree, list);
  for (const section of list) {
    const number = section.identifier;
    const title = (section.label_description || section.label || '').replace(/^§\s*\S+\s*/, '').trim();
    generated.push({
      id: `us-epa-${number.replace(/[^a-z0-9]/gi, '-')}`,
      country: '美国',
      topic: part === 600 ? '经济性' : '排放',
      code: `40 CFR ${number}`,
      title,
      url: `https://www.ecfr.gov/current/title-40/part-${part}/section-${number}`,
      apiTextUrl: `https://www.ecfr.gov/api/versioner/v1/full/${issueDate}/title-40.xml?part=${part}&section=${number}`,
      source: 'eCFR · Title 40', kind: 'page',
      vehicles: ['乘用车', '商用车', '摩托车'],
      note: '车型为检索标签；实际适用范围以原文为准。',
      catalogSource: api
    });
  }
}
const path = 'catalog.json';
const catalog = JSON.parse(fs.readFileSync(path, 'utf8'));
const manual = catalog.filter(item => !item.id?.startsWith('us-epa-'));
const used = new Set(manual.map(item => `${item.country}|${item.code}`.toLowerCase()));
const added = generated.filter(item => !used.has(`${item.country}|${item.code}`.toLowerCase()));
const merged = [...manual, ...added];
fs.writeFileSync(path, JSON.stringify(merged, null, 2) + '\n');
console.log(JSON.stringify({parts, generated: generated.length, added: added.length, total: merged.length}));

