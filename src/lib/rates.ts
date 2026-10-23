import {z} from 'zod';
import {djangoRequest} from './api';

/** Rate masters are separate from tax settings and historical invoice snapshots. */
export const rateInputSchema=z.object({
  name:z.string().trim().min(2).max(100),
  detail:z.string().trim().max(300),
  status:z.enum(['Active','Inactive']),
  value:z.number().finite().positive('Rate must be greater than zero.'),
});
const rateSchema=rateInputSchema.extend({id:z.string().uuid()});
export type RateInput=z.infer<typeof rateInputSchema>;
export async function createRate(input:RateInput){
  return rateSchema.parse(await djangoRequest('/api/rates/',{method:'POST',body:JSON.stringify(rateInputSchema.parse(input))}));
}
export async function updateRate(id:string,input:RateInput){
  const pk=z.string().uuid().parse(id);
  return rateSchema.parse(await djangoRequest(`/api/rates/${pk}/`,{method:'PATCH',body:JSON.stringify(rateInputSchema.parse(input))}));
}
export async function deactivateRate(id:string){
  const pk=z.string().uuid().parse(id);
  return rateSchema.parse(await djangoRequest(`/api/rates/${pk}/`,{method:'PATCH',body:JSON.stringify({status:'Inactive'})}));
}