import { z } from 'zod';
import { apiError,authorizeProperty } from '@/lib/server/supabase';
import { applianceSchema,estimateProperty,calculateTariff,type Tariff } from '@/lib/energy';
const schema=z.object({propertyId:z.string().uuid(),period:z.object({start:z.string(),end:z.string()})});
export async function POST(req:Request){try{
  const {propertyId,period}=schema.parse(await req.json());const {db,user}=await authorizeProperty(propertyId);
  const results=await Promise.all([db.from('property_appliances').select('id,data').eq('property_id',propertyId).eq('user_id',user.id),db.from('tariff_profiles').select('data').eq('property_id',propertyId).eq('user_id',user.id).order('created_at',{ascending:false}).limit(1)]);
  for(const result of results)if(result.error)throw result.error;
  const appliances=(results[0].data||[]).map(row=>applianceSchema.parse({...row.data,id:row.id}));const estimate=estimateProperty(appliances,period);
  const tariff=results[1].data?.[0]?.data as Tariff|undefined;
  const snapshot={...estimate,period,tariff:tariff||null,cost:tariff?calculateTariff(estimate.kwh,tariff,estimate.days):null,appliances,generatedAt:new Date().toISOString()};
  const {data:id,error}=await db.rpc('save_energy_estimate',{p_property_id:propertyId,p_estimate:snapshot,p_items:estimate.items});if(error)throw error;
  return Response.json({id,data:snapshot},{status:201});
}catch(e){return apiError(e);}}
export async function GET(req:Request){try{const propertyId=z.string().uuid().parse(new URL(req.url).searchParams.get('propertyId'));const {db,user}=await authorizeProperty(propertyId);const {data,error}=await db.from('energy_estimates').select('*').eq('property_id',propertyId).eq('user_id',user.id).order('created_at',{ascending:false}).limit(100);if(error)throw error;return Response.json(data);}catch(e){return apiError(e);}}
