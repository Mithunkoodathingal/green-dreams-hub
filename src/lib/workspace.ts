import {z} from 'zod';
import {serverPanchayathSchema,serverWardSchema} from './geography';

/** Current Django models support geography only; absent operations are not empty business records. */
export const liveWorkspaceSchema=z.object({
 schemaVersion:z.literal(1),
 capabilities:z.object({geography:z.boolean(),operations:z.literal(false)}).strict(),
 scope:z.object({status:z.enum(['organization','unassigned']),reason:z.string().nullable()}).strict(),
 geography:z.object({panchayaths:z.array(serverPanchayathSchema),wards:z.array(serverWardSchema)}).strict(),
}).strict().superRefine((data,ctx)=>{
 if(data.scope.status==='unassigned'&&(data.capabilities.geography||data.geography.panchayaths.length||data.geography.wards.length))ctx.addIssue({code:z.ZodIssueCode.custom,message:'Unassigned workspace must not contain geography records.'});
});
export type LiveWorkspace=z.infer<typeof liveWorkspaceSchema>;