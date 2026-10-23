import {describe,expect,it} from 'vitest';
import {buildSeed} from '@/lib/demo-store';
import {scopeData,lookupCustomerByQR,can,localDay} from '@/lib/access';
import {validatePlacement,validateRoute,validateWard,collectionState} from '@/lib/hierarchy';
import {customerTotals} from '@/lib/finance';
import {filterReport,emptyFilters} from '@/components/ops-reports';

const d=buildSeed(Date.parse('2026-10-14T06:00:00Z'));
const agent={id:'a1',name:'Demo Agent A',role:'Collection Agent',expiresAt:0,agentId:'a1'};
const pu={id:'pu-1',name:'PU',role:'Panchayath User',expiresAt:0,panchayathId:'p1'};

describe('role scoping',()=>{
 it('Super Admin can edit existing Panchayaths and wards',()=>{expect(can('Super Admin','edit-geography')).toBe(true);});
 it('Manager can edit existing Panchayaths and wards',()=>{expect(can('Manager','edit-geography')).toBe(true);});
 it('other roles cannot edit existing Panchayaths and wards',()=>{for(const role of ['Collection Agent','Panchayath User','Unknown'])expect(can(role,'edit-geography')).toBe(false);});
 it('agent sees only assigned routes, their customers and own collections',()=>{const s=scopeData(d,agent).data;expect(s.masters.routes.map(r=>r.id).sort()).toEqual(['r1','r3']);expect(s.customers.every(c=>['r1','r3'].includes(c.routeId))).toBe(true);expect(s.collections.every(c=>c.agentId==='a1')).toBe(true);});
 it('panchayath user sees only their panchayath',()=>{const s=scopeData(d,pu).data;expect(s.customers.length).toBeGreaterThan(0);expect(s.customers.every(c=>c.panchayathId==='p1')).toBe(true);expect(s.collections.every(c=>c.panchayathId==='p1')).toBe(true);expect(s.masters.wards.every(w=>w.panchayathId==='p1')).toBe(true);});
 it('panchayath user without assignment is blocked',()=>{const s=scopeData(d,{...pu,panchayathId:undefined});expect(s.blocked).toBeTruthy();expect(s.data.customers).toHaveLength(0);});
 it('export permissions',()=>{expect(can('Collection Agent','export-customers')).toBe(false);expect(can('Panchayath User','export-customers')).toBe(false);expect(can('Manager','export-customers')).toBe(true);expect(can('Collection Agent','export-collections-today')).toBe(true);});
});
describe('QR lookup',()=>{
 it('resolves opaque token and rejects others',()=>{const r=lookupCustomerByQR('gd:household:GD-QR-1001',d.customers);expect('customer' in r&&r.customer.id).toBe('GD-1001');expect('error' in lookupCustomerByQR('{"name":"x"}',d.customers)).toBe(true);expect('error' in lookupCustomerByQR('gd:household:GD-QR-9999',d.customers)).toBe(true);});
});
describe('hierarchy validation',()=>{
 it('rejects ward from another panchayath and route not covering ward',()=>{expect(validatePlacement(d,{panchayathId:'p1',wardId:'w3',routeId:'r2'})['wardId']).toBeTruthy();expect(validatePlacement(d,{panchayathId:'p1',wardId:'w1',routeId:'r2'})['routeId']).toBeTruthy();expect(validatePlacement(d,{panchayathId:'p1',wardId:'w2',routeId:'r3'})).toEqual({});});
 it('ward numbers unique per panchayath only',()=>{expect(validateWard(d,{id:'n',panchayathId:'p1',wardNo:'01',location:'X'})['wardNo']).toBeTruthy();expect(validateWard(d,{id:'n',panchayathId:'p2',wardNo:'03',location:'Kallai'})).toEqual({});});
 it('route needs wards within selected panchayaths',()=>{expect(validateRoute(d,{id:'n',name:'New',panchayathIds:['p1'],wardIds:[],agentId:''})['wardIds']).toBeTruthy();expect(validateRoute(d,{id:'n',name:'New',panchayathIds:['p1'],wardIds:['w3'],agentId:''})['wardIds']).toBeTruthy();expect(validateRoute(d,{id:'n',name:'New',panchayathIds:['p1','p2'],wardIds:['w1','w4'],agentId:'a2'})).toEqual({});});
});
describe('collection status',()=>{
 const now=new Date('2026-10-14T06:00:00Z');const c=(id:string)=>d.customers.find(x=>x.id===id)!;
 it('weekly collected 2 days ago is completed, 9 days ago pending, Other fixed',()=>{expect(collectionState(c('GD-1001'),d.collections,now).state).toBe('completed');expect(collectionState(c('GD-1003'),d.collections,now).state).toBe('pending');expect(collectionState(c('GD-1004'),d.collections,now).state).toBe('fixed');});
});
describe('finance and reports',()=>{
 it('customer totals span every invoice',()=>{const t=customerTotals(d.collections,'GD-1002');expect(t.invoices).toBe(3);expect(t.outstanding).toBeGreaterThan(0);});
 it('brand filter counts only matching lines',()=>{const rows=filterReport(d,{...emptyFilters,brand:'Pampers'});const kg=rows.reduce((s,r)=>s+r.weight,0);expect(kg).toBeCloseTo(1.2+2.5);});
 it('date filter inclusive',()=>{const day=localDay(d.collections[0]!.date);expect(filterReport(d,{...emptyFilters,from:day,to:day}).length).toBeGreaterThan(0);});
});
