import fs from 'node:fs';
import zlib from 'node:zlib';

const config=JSON.parse(fs.readFileSync('cloud-config.json','utf8').replace(/^\uFEFF/,''));
const seenCodes=new Set(),seenUrls=new Set(),rows=[];
for(const url of config.catalogUrls){
  const name=decodeURIComponent(new URL(url).pathname.split('/').at(-1));
  const entries=JSON.parse(fs.readFileSync(name,'utf8').replace(/^\uFEFF/,''));
  for(const row of entries){
    const key=String(row.country+'|'+(row.code||row.id)).toLowerCase();
    const canonical=String(row.url||'').replace(/\/@@display-file\/file$/,'').replace(/\/$/,'').toLowerCase();
    if(!key||seenCodes.has(key)||canonical&&seenUrls.has(canonical))continue;
    seenCodes.add(key);if(canonical)seenUrls.add(canonical);rows.push(row);
  }
}
const output='catalog-snapshot.json.gz';
fs.writeFileSync(output,zlib.gzipSync(Buffer.from(JSON.stringify(rows),'utf8'),{level:9}));
console.log(JSON.stringify({records:rows.length,compressedBytes:fs.statSync(output).size}));

