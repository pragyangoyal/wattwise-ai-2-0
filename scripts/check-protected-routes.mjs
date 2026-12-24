import {writeFileSync} from 'node:fs';
const origin=process.argv[2];
if(!origin||!/^https:\/\/wattwise-ai-2-0-[a-z0-9]+-techz5\.vercel\.app$/.test(origin))throw new Error('Supply the exact verified WattWise generated HTTPS preview origin.');
const id='10000000-0000-4000-8000-000000000001',period={start:'2026-10-01',end:'2026-10-31'},dataPath=`/api/data?propertyId=${id}&resource=property_appliances`;
const cases=[
 ['GET','/api/properties'],['POST','/api/properties',{name:'Anonymous probe'}],['PATCH','/api/properties',{id,name:'Anonymous probe'}],['DELETE',`/api/properties?id=${id}`],
 ['GET','/api/account'],['PATCH','/api/account',{display_name:'Anonymous probe'}],['DELETE','/api/account',{confirmation:'DELETE'}],
 ['GET',dataPath],['POST',dataPath,{data:{}}],['PATCH',dataPath,{id,data:{}}],['DELETE',dataPath+`&id=${id}`],
 ['GET',`/api/estimates?propertyId=${id}`],['POST','/api/estimates',{propertyId:id,period}],
 ['GET',`/api/bills/preview?propertyId=${id}&jobId=${id}`],['POST','/api/bills/upload'],
 ['POST','/api/bills/register',{propertyId:id,groupId:id,paths:[`${id}/${id}/${id}/0.png`]}],
 ['POST','/api/bills/extract',{propertyId:id,jobId:id}],['POST','/api/bills/move',{sourcePropertyId:id,targetPropertyId:'10000000-0000-4000-8000-000000000002',billId:id}],
 ['POST','/api/assistant',{propertyId:id,question:'Anonymous probe',period}],['POST','/api/assistant/actions',{propertyId:id,question:'List my appliances',period}],
];
const results=[];
for(let i=0;i<cases.length;i+=4){
 await Promise.all(cases.slice(i,i+4).map(async([method,path,body])=>{
  const response=await fetch(origin+path,{method,redirect:'manual',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});
  results.push({method,path,status:response.status,pass:response.status===401});
 }));
}
const result={origin,checkedAt:new Date().toISOString(),credentialsUsed:false,passed:results.filter(r=>r.pass).length,total:results.length,results};
writeFileSync('output/deployment/readiness-protected-routes.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
if(results.some(r=>!r.pass))process.exitCode=1;
