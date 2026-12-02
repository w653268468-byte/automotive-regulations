import fs from 'node:fs';

const root='https://www.boe.es/datosabiertos/api/legislacion-consolidada';
const terms=['vehículos','automóviles','motocicletas','tráfico','circulación','transporte por carretera','transporte terrestre','homologación vehículos','seguridad vial','emisiones vehículos','camiones','autobuses','tacógrafo','carburantes','gasolina','gasóleo','inspección técnica de vehículos','mercancías peligrosas por carretera','estaciones de servicio','ciclomotores','autocaravanas'];
const titlePattern=/veh[ií]cul|autom[oó]vil|motocicl|ciclomotor|autocaravan|cami[oó]n|autob[uú]s|autobuses|tac[oó]graf|tr[aá]fico|circulaci[oó]n|transporte\s+(?:por\s+carretera|terrestre)|mercanc[ií]as\s+peligrosas\s+por\s+carretera|seguridad\s+vial|neum[aá]tic|carburante|gasolina|gas[oó]leo|estacion(?:es)?\s+de\s+servicio/i;
const docs=new Map();
for(const term of terms){
  const url=new URL(root);
  url.searchParams.set('query',JSON.stringify({query:{query_string:{query:`titulo:${term}`}}}));
  url.searchParams.set('limit','-1');
  const response=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw new Error(`${term}: ${response.status}`);
  const body=await response.json();
  for(const doc of body.data??[])if(doc.identificador&&titlePattern.test(doc.titulo||'')&&!/COVID|estado de alarma|pandemia/i.test(doc.titulo||''))docs.set(doc.identificador,doc);
  console.log(term,(body.data??[]).length,docs.size);
}
const records=[...docs.values()].map(doc=>({
  id:`es-boe-${doc.identificador}`,country:'西班牙',topic:'道路交通与车辆法规',
  code:doc.identificador,title:doc.titulo,url:doc.url_html_consolidada,
  source:'西班牙 BOE · 官方整合全文',kind:'page',vehicles:['乘用车','商用车','摩托车'],
  publicationDate:doc.fecha_publicacion,recordType:doc.vigencia_agotada==='S'?'历史法规':'整合法规',
  note:'官方整合文本；现行状态、车型适用性和修订以 BOE 页面为准。',catalogSource:root
})).filter(x=>x.url);
fs.writeFileSync('catalog-spain-boe.json',JSON.stringify(records,null,2)+'\n');
console.log('Spanish consolidated vehicle laws',records.length,fs.statSync('catalog-spain-boe.json').size);

