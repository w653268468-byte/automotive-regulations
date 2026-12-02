import fs from 'node:fs';

// Official pages with the complete instrument text; explanatory pages and standard catalog pages are excluded.
const candidates=[
 ['道路交通安全法','中华人民共和国道路交通安全法','交通安全','https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/bgt/art/2023/art_79dc72ea621f4a9b8adec327abf5d0e1.html',['乘用车','商用车','摩托车']],
 ['道路交通安全法实施条例','中华人民共和国道路交通安全法实施条例','交通安全','https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/bgt/art/2023/art_92d27a3736be4585af2357930349374c.html',['乘用车','商用车','摩托车']],
 ['工信部令第50号','道路机动车辆生产企业及产品准入管理办法','车辆生产与准入','https://www.miit.gov.cn/gyhxxhb/jgsj/cyzcyfgs/bmgz/jdcjxl/art/2018/art_9672933044d04df983d08fdea4bddeac.html',['乘用车','商用车','摩托车']],
 ['工信部令第39号','新能源汽车生产企业及产品准入管理规定','新能源汽车准入','https://www.miit.gov.cn/gyhxxhb/jgsj/cyzcyfgs/bmgz/jdcjxl/art/2020/art_530f18ac6d234b6fb178129b2c8bbdc2.html',['乘用车','商用车']],
 ['工信部等令第44号','乘用车企业平均燃料消耗量与新能源汽车积分并行管理办法','燃料经济性','https://www.miit.gov.cn/zcfg/jdcjxl/art/2023/art_6641aacdfd2041c692ecc06bcc93f5d2.html',['乘用车']],
 ['新能源汽车废旧动力电池回收和综合利用管理暂行办法','新能源汽车废旧动力电池回收和综合利用管理暂行办法','动力电池回收','https://www.miit.gov.cn/zcfg/jdcjxl/art/2026/art_640a0abfac6549feb6ead9c591b7680d.html',['乘用车','商用车']],
 ['新建纯电动乘用车企业管理规定','新建纯电动乘用车企业管理规定','车辆生产与准入','https://www.miit.gov.cn/gyhxxhb/jgsj/cyzcyfgs/bmgz/jdcjxl/art/2015/art_62e1e0acfd2044c1b6c22e55de1f43c5.html',['乘用车']],
 ['汽车产业发展政策','汽车产业发展政策','产业政策','https://wap.miit.gov.cn/zwgk/zcwj/flfg/art/2020/art_649622639e3a448aae22d70fa8cc2009.html',['乘用车','商用车','摩托车']],
 ['汽车数据安全管理若干规定（试行）','汽车数据安全管理若干规定（试行）','汽车数据与网络安全','https://wap.miit.gov.cn/gyhxxhb/jgsj/cyzcyfgs/bmgz/xxtxl/art/2022/art_6c31c457291248cc9f95d1dd5f9979c3.html',['乘用车','商用车']],
 ['乘用车生产企业及产品准入管理规则','乘用车生产企业及产品准入管理规则','车辆生产与准入','https://www.miit.gov.cn/zwgk/zcwj/wjfb/gg/art/2020/art_884c69a0ddba4d7f97180bda91bb1b3f.html',['乘用车']],
 ['国务院令第626号','缺陷汽车产品召回管理条例','车辆召回','https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/zlfzs/art/2023/art_564f8622288c4eb09f0b77df10c092f9.html',['乘用车','商用车']],
 ['质检总局令第176号','缺陷汽车产品召回管理条例实施办法','车辆召回','https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/fgs/art/2023/art_e99c10ddbe3d489a935530e5caa8b264.html',['乘用车','商用车']],
 ['市场监管总局等令第40号','机动车排放召回管理规定','排放与召回','https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/fgs/art/2023/art_c3eebf22eafe40a28964c200082f7d5b.html',['乘用车','商用车','摩托车']],
 ['市场监管总局令第43号','家用汽车产品修理更换退货责任规定','售后与三包','https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/fgs/art/2023/art_6be7658b4a754005b6c6c25f137076ee.html',['乘用车']],
 ['国务院令第715号','报废机动车回收管理办法','报废回收','https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/bgt/art/2023/art_b77eb0f24b084d0983ccba6a5b714d3c.html',['乘用车','商用车','摩托车']],
];
const rows=[],failures=[];
for(const [code,title,topic,url,vehicles] of candidates){
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error(`HTTP ${response.status}`);
  const html=await response.text();
  if(!html.includes(title)||!(/第[一1]条|第一章/.test(html)))throw Error('full legal text not found in official page');
  rows.push({id:`cn-law-${rows.length+1}`,country:'中国',topic,code,title,url,source:new URL(url).hostname.includes('miit.gov.cn')?'工业和信息化部官方法规全文':'国家市场监管总局官方法规全文',kind:'page',vehicles,note:'官方公开全文；修订和现行效力请以发布机关最新页面为准。'});
 }catch(error){failures.push({code,error:String(error)})}
}
fs.writeFileSync('catalog-china-fulltext.json',JSON.stringify(rows,null,2)+'\n');
console.log(JSON.stringify({candidates:candidates.length,verified:rows.length,failures},null,2));
if(failures.length)process.exitCode=1;

