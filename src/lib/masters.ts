import {z} from 'zod';
import {djangoRequest} from './api';

/** Category and brand masters share Django's SimpleMasterView contract. */
export const masterInputSchema=z.object({
  name:z.string().trim().min(2).max(120),
  detail:z.string().trim().max(300),
  status:z.enum(['Active','Inactive']),
});
const masterSchema=masterInputSchema.extend({id:z.string().uuid()});
export type MasterInput=z.infer<typeof masterInputSchema>;

const endpoints={categories:'/api/categories/',brands:'/api/brands/'} as const;
export type SimpleMasterKind=keyof typeof endpoints;

export async function createMaster(kind:SimpleMasterKind,input:MasterInput){
  return masterSchema.parse(await djangoRequest(endpoints[kind],{method:'POST',body:JSON.stringify(masterInputSchema.parse(input))}));
}
export async function updateMaster(kind:SimpleMasterKind,id:string,input:MasterInput){
  const pk=z.string().uuid().parse(id);
  return masterSchema.parse(await djangoRequest(`${endpoints[kind]}${pk}/`,{method:'PATCH',body:JSON.stringify(masterInputSchema.parse(input))}));
}
export async function deactivateMaster(kind:SimpleMasterKind,id:string){
  const pk=z.string().uuid().parse(id);
  return masterSchema.parse(await djangoRequest(`${endpoints[kind]}${pk}/`,{method:'PATCH',body:JSON.stringify({status:'Inactive'})}));
}

/** Agents are staff accounts in Django; creation needs an email (used as the login username). */
export const agentInputSchema=masterInputSchema.extend({
  email:z.string().trim().email('Enter a valid email address.').max(254),
  mobile:z.string().trim().max(15),
  password:z.string().min(1,'Set an initial password.').refine(value=>value.trim().length>0,'Set an initial password.'),
});
const agentSchema=z.object({id:z.string().uuid(),name:z.string(),status:z.enum(['Active','Inactive']),detail:z.string().optional()});
export type AgentInput=z.infer<typeof agentInputSchema>;

export async function createAgent(input:AgentInput){
  return agentSchema.parse(await djangoRequest('/api/agents/',{method:'POST',body:JSON.stringify(agentInputSchema.parse(input))}));
}
export async function updateAgent(id:string,input:Partial<Omit<AgentInput,'password'>>){
  const pk=z.string().uuid().parse(id);
  return agentSchema.parse(await djangoRequest(`/api/agents/${pk}/`,{method:'PATCH',body:JSON.stringify(agentInputSchema.omit({password:true}).partial().parse(input))}));
}
export async function deactivateAgent(id:string){
  const pk=z.string().uuid().parse(id);
  return agentSchema.parse(await djangoRequest(`/api/agents/${pk}/`,{method:'PATCH',body:JSON.stringify({status:'Inactive'})}));
}
