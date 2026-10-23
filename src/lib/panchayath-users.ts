import {z} from 'zod';
import {djangoRequest} from './api';

/** Django PanchayathUserView: POST /api/panchayath-users/, PATCH /api/panchayath-users/<uuid>/ (Super Admin only).
 * Django signs staff in by email, so email is required; username is a display/login handle; passwords go only to Django. */
export const panchayathUserInputSchema=z.object({
  name:z.string().trim().min(2).max(150),
  mobile:z.string().trim().max(15),
  email:z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
  username:z.string().trim().min(3).max(150),
  panchayathId:z.string().uuid('Assign an active Panchayath.'),
  status:z.enum(['Active','Inactive']),
  password:z.string().optional(),
});
export type PanchayathUserInput=z.infer<typeof panchayathUserInputSchema>;
const outSchema=z.object({id:z.string(),name:z.string(),username:z.string(),status:z.string()}).passthrough();

const clean=(i:PanchayathUserInput)=>{const p=panchayathUserInputSchema.parse(i);const{password,...rest}=p;return password&&password.trim()?{...rest,password}:rest;};

export async function createPanchayathUser(input:PanchayathUserInput){
  if(!input.password||!input.password.trim())throw new z.ZodError([{code:'custom',path:['password'],message:'Set an initial password.'}]);
  return outSchema.parse(await djangoRequest('/api/panchayath-users/',{method:'POST',body:JSON.stringify(clean(input))}));
}
/** Omitting password keeps the current one; a non-empty password resets it. */
export async function updatePanchayathUser(id:string,input:PanchayathUserInput){
  const pk=z.string().uuid().parse(id);
  return outSchema.parse(await djangoRequest(`/api/panchayath-users/${pk}/`,{method:'PATCH',body:JSON.stringify(clean(input))}));
}
export async function setPanchayathUserStatus(id:string,status:'Active'|'Inactive'){
  const pk=z.string().uuid().parse(id);
  return outSchema.parse(await djangoRequest(`/api/panchayath-users/${pk}/`,{method:'PATCH',body:JSON.stringify({status})}));
}
