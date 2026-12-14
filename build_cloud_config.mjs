import fs from 'node:fs';

const base='https://raw.githubusercontent.com/w653268468-byte/automotive-regulations/main/';
const names=fs.readdirSync('.').filter(name=>name.endsWith('.json'));
const prefixes=['catalog-fmcsa-','catalog-nhtsa-','catalog-phmsa-','catalog-epa-','catalog-fr-','catalog-brazil-','catalog-australia-federal-'];
const selected=[
  'catalog-russia-southafrica-fulltext.json',
  'catalog-eaeu-vehicles.json',
  'catalog-un-ods.json',
  'catalog-un-ods-rev1.json',
  'catalog-un-ods-rev2.json',
  'catalog-un-amendments.json',
  'catalog-south-africa-traffic.json',
  'catalog-india-ais.json',
  'catalog-germany-laws.json',
  'catalog-us-fuels.json',
  'catalog-china-fulltext.json',
  'catalog-china-dynamics.json',
  'catalog-china-transport.json',
  'catalog-china-mot-archive.json',
  'catalog-china-powertrain.json',
  'catalog-china-mee-standards.json',
  'catalog-china-mee-noise.json',
  'catalog-china-openstd-previews.json',
  'catalog-china-multiagency-laws.json',
  'catalog-us-agency-rules-1.json',
  'catalog-eu-cellar.json',
  'catalog-eu-eurovoc.json',
  'catalog-eu-transport.json',
  'catalog.json',
  ...names.filter(name=>prefixes.some(prefix=>name.startsWith(prefix))).sort(),
  'catalog-australia-adr.json',
  'catalog-saudi-technical.json',
  'catalog-vietnam-fulltext.json',
  'catalog-vietnam-register.json',
  'catalog-japan-elaws.json',
  'catalog-canada-laws.json',
  'catalog-spain-boe.json',
].filter((name,index,array)=>array.indexOf(name)===index&&fs.existsSync(name));
const config={sourcesUrl:base+'sources.json',catalogUrl:base+'catalog.json',catalogUrls:selected.map(name=>base+name)};
fs.writeFileSync('cloud-config.json','\uFEFF'+JSON.stringify(config,null,2)+'\n');
console.log(`Readable catalog shards: ${selected.length}`);

