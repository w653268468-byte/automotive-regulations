import fs from 'node:fs';

const candidates=[
 ['MOT 2023 车辆技术管理','道路运输车辆技术管理规定','商用车辆技术管理','https://xxgk.mot.gov.cn/2020/gz/202305/t20230506_3822090.html',['商用车']],
 ['MOT 2026 道路货运','道路货物运输及站场管理规定','道路货运','https://xxgk.mot.gov.cn/gz/202602/t20260213_4200294.html',['商用车']],
 ['MOT 2023 道路客运','道路旅客运输及客运站管理规定','道路客运','https://xxgk.mot.gov.cn/2020/gz/202312/t20231208_3964373.html',['商用车']],
 ['MOT 2026 危险货运','道路危险货物运输管理规定','危险货物运输','https://xxgk.mot.gov.cn/gz/202602/t20260213_4200295.html',['商用车']],
 ['MOT 2019 危险货运安全','危险货物道路运输安全管理办法','危险货物运输','https://xxgk.mot.gov.cn/2020/gz/202112/t20211223_3632681.html',['商用车']],
 ['MOT 2023 机动车维修','机动车维修管理规定','车辆维修与售后','https://xxgk.mot.gov.cn/2020/gz/202312/t20231208_3964331.html',['乘用车','商用车','摩托车']],
 ['MOT 2026 驾驶培训','机动车驾驶员培训管理规定','驾驶培训','https://xxgk.mot.gov.cn/gz/202602/t20260213_4200279.html',['乘用车','商用车','摩托车']],
 ['MOT 2026 道路从业人员','道路运输从业人员管理规定','道路运输从业','https://xxgk.mot.gov.cn/gz/202602/t20260213_4200291.html',['商用车']],
 ['MOT 2017 城市公交','城市公共汽车和电车客运管理规定','城市公交','https://xxgk.mot.gov.cn/jigou/fgs/202006/t20200623_3307841.html',['商用车']],
 ['MOT 2022 车辆动态监督','道路运输车辆动态监督管理办法','商用车辆安全','https://xxgk.mot.gov.cn/2020/gz/202202/t20220223_3642769.html',['商用车']],
 ['MOT 2023 国际道路运输','国际道路运输管理规定','国际道路运输','https://xxgk.mot.gov.cn/2020/gz/202312/t20231208_3964348.html',['商用车']],
 ['MOT 2022 网约车','网络预约出租汽车经营服务管理暂行办法','出租汽车','https://xxgk.mot.gov.cn/2020/gz/202212/t20221206_3719857.html',['乘用车']],
 ['国务院令第593号','公路安全保护条例','道路货运','https://xxgk.mot.gov.cn/2020/jigou/fgs/202006/t20200623_3307992.html',['商用车']],
];
const rows=[],failures=[];
for(const [code,title,topic,url,vehicles] of candidates){
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error(`HTTP ${response.status}`);
  const html=await response.text();
  if(!html.includes(title)||!(/第[一1]条|第一章/.test(html)))throw Error('full regulation text not found');
  rows.push({id:`cn-mot-${rows.length+1}`,country:'中国',topic,code,title,url,source:'交通运输部官方法规全文',kind:'page',vehicles,note:'官方公开全文；具体适用范围及现行效力请以交通运输部页面为准。'});
 }catch(error){failures.push({code,error:String(error)})}
}
fs.writeFileSync('catalog-china-transport.json',JSON.stringify(rows,null,2)+'\n');
console.log(JSON.stringify({candidates:candidates.length,verified:rows.length,failures},null,2));
if(failures.length)process.exitCode=1;

