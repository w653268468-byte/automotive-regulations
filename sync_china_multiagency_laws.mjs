import fs from 'node:fs';

const candidates=[
 ['发改委令第22号','汽车产业投资管理规定','汽车产业投资','https://www.ndrc.gov.cn/fggz/cyfz/zcyfz/201812/W020190910696671381410.pdf',['乘用车','商用车'],'pdf'],
 ['商务部等令2012年第12号','机动车强制报废标准规定','车辆报废','https://www.mofcom.gov.cn/zfxxgk/zc/gz/art/2021/art_8476f4d444ad4eb789fcef62678ea6df.html',['乘用车','商用车','摩托车'],'page'],
 ['商务部等令2020年第2号','报废机动车回收管理办法实施细则','报废回收','https://www.mofcom.gov.cn/zcfb/zgdwjjmywg/art/2020/art_c6d8abd78552478596ea58d23ba2af3e.html',['乘用车','商用车','摩托车'],'page'],
 ['商务部令2017年第1号','汽车销售管理办法','汽车销售','https://www.mofcom.gov.cn/zfxxgk/zc/gz/art/2021/art_95d7efc27e8e437fbc2cd9d7d884862a.html',['乘用车','商用车'],'page'],
 ['商务部等令2005年第2号','二手车流通管理办法','二手车流通','https://www.mofcom.gov.cn/zfxxgk/zc/gz/art/2021/art_0c3e709626c245e8ab6cf4a426f4ceec.html',['乘用车','商用车','摩托车'],'page'],
 ['公安部令第164号','机动车登记规定','机动车登记','https://jtgl.beijing.gov.cn/jgj/jgxx/flfg/gabgz/11186809/index.html',['乘用车','商用车','摩托车'],'page'],
 ['公安部令第172号','机动车驾驶证申领和使用规定','驾驶证管理','https://jtgl.beijing.gov.cn/jgj/jgxx/flfg/gabgz/543498902/index.html',['乘用车','商用车','摩托车'],'page'],
 ['公安部令第163号','道路交通安全违法行为记分管理办法','道路交通安全','https://jtgl.beijing.gov.cn/jgj/jgxx/flfg/gabgz/11186803/index.html',['乘用车','商用车','摩托车'],'page'],
 ['道路运输条例（2026修订）','中华人民共和国道路运输条例','道路运输','https://xzfg.moj.gov.cn/front/law/detail?LawID=1806',['商用车'],'page'],
];
const rows=[],failures=[];
for(const [code,title,topic,url,vehicles,kind] of candidates){try{
 const response=await fetch(url,{signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw Error(`HTTP ${response.status}`);
 if(kind==='pdf'){
  const reader=response.body.getReader(),first=await reader.read();await reader.cancel();
  if(!first.value||Buffer.from(first.value).subarray(0,5).toString('ascii')!=='%PDF-')throw Error('PDF signature absent');
 }else{
  const html=await response.text();
  if(!html.includes(title)||!(/第一条|第一章/.test(html)))throw Error('full legal text absent');
 }
 rows.push({id:`cn-multiagency-${rows.length+1}`,country:'中国',topic,code,title,url,source:'中国政府部门公开法规全文',kind,vehicles,note:'官方公开正文或 PDF；条文现行效力、修订与适用范围请核对发布机关。'});
}catch(error){failures.push({code,error:String(error)})}}
fs.writeFileSync('catalog-china-multiagency-laws.json',JSON.stringify(rows,null,2)+'\n');
console.log(JSON.stringify({candidates:candidates.length,verified:rows.length,failures},null,2));

