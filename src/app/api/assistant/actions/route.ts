import { z } from 'zod';
import { apiError, ApiError, authorizeProperty } from '@/lib/server/supabase';
import { interpretCommand, mutationSchema, fingerprint } from '@/lib/assistant-actions';
import { applianceSchema, periodDates, type Tariff } from '@/lib/energy';
export const runtime='nodejs';
const scope=z.object({propertyId:z.string().uuid()});
export async function POST(req:Request){try{
 const input=scope.extend({question:z.string().trim().min(1).max(2000),period:z.object({start:z.string(),end:z.string()})}).parse(await req.json());
 const {db,user}=await authorizeProperty(input.propertyId);periodDates(input.period);
 const tables=['property_appliances','simulations','tariff_profiles','bills'] as const;
 const rows=await Promise.all(tables.map(table=>db.from(table).select('id,name,data').eq('property_id',input.propertyId).eq('user_id',user.id).order('created_at',{ascending:false}).limit(500)));
 for(const row of rows)if(row.error)throw row.error;
 const appliances=(rows[0].data||[]).map(r=>applianceSchema.parse({...r.data,id:r.id}));
 const bill=rows[3].data?.find(r=>r.data.confirmed&&r.data.startDate===input.period.start&&r.data.endDate===input.period.end);
 const result=interpretCommand(input.question,{appliances,scenarios:rows[1].data||[],period:input.period,tariff:rows[2].data?.[0]?.data as Tariff|undefined,currentBill:bill?.data.totalAmount,currentBillKwh:bill?.data.billedKwh});
 return Response.json(result||{unsupported:true});
}catch(e){return apiError(e);}}
export async function PATCH(req:Request){try{
 const input=scope.extend({confirmed:z.literal(true),action:mutationSchema}).parse(await req.json());
 const {db,user}=await authorizeProperty(input.propertyId);const a=input.action;let version:string|undefined;
 if(a.kind!=='add'){
  z.string().uuid().parse(a.id);
  const {data:row,error}=await db.from(a.resource).select('id,data,updated_at').eq('id',a.id).eq('property_id',input.propertyId).eq('user_id',user.id).single();
  if(error||!row)throw new ApiError(404,'Resource not found in this household.');
  version=row.updated_at;
  const current=a.resource==='property_appliances'?applianceSchema.parse({...row.data,id:row.id}):row.data;
  if(fingerprint(current)!==a.expected)throw new ApiError(409,'Resource changed since the proposal. Ask again and review the new action.');
 }
 if(a.kind==='delete'){
  const {data,error}=await db.from(a.resource).delete().eq('id',a.id).eq('property_id',input.propertyId).eq('user_id',user.id).eq('updated_at',version!).select('id');if(error)throw error;if(!data?.length)throw new ApiError(409,'Resource was already changed.');
 }else{
  const data=applianceSchema.parse({...a.data,id:a.kind==='add'?crypto.randomUUID():a.id});
  const query=a.kind==='add'?db.from(a.resource).insert({name:a.name,data,user_id:user.id,property_id:input.propertyId}):db.from(a.resource).update({name:a.name,data}).eq('id',a.id).eq('property_id',input.propertyId).eq('user_id',user.id).eq('updated_at',version!);
  const result=await query.select('id').single();if(result.error)throw result.error;
 }
 return Response.json({completed:true});
}catch(e){return apiError(e);}}
