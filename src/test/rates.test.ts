import {describe,it,expect} from 'vitest';
import {rateForCategory} from '@/components/operations';
import {buildSeed, type StoreData} from '@/lib/demo-store';

function workspace(rates:{name:string;value:number;status?:string}[],settingsRate=0):StoreData{
 const d=buildSeed();
 d.masters.rates=rates.map((r,i)=>({id:`rate-${i}`,name:r.name,status:r.status??'Active',value:r.value}));
 d.settings.rate=settingsRate;
 return d;
}

describe('Category-matched taxable rates',()=>{
 it('matches a rate master whose name mentions the waste category',()=>{
  const d=workspace([{name:'Dialysis Waste Rate Per KG',value:60},{name:'Diaper Waste Rate Per KG',value:50}]);
  expect(rateForCategory(d,'Baby Diapers')).toBe(50);
  expect(rateForCategory(d,'Adult Diapers')).toBe(50);
  expect(rateForCategory(d,'Dialysis Bags')).toBe(60);
  expect(rateForCategory(d,'Dialysis Tubes')).toBe(60);
 });
 it('ignores inactive rate masters when matching',()=>{
  const d=workspace([{name:'Diaper Waste Rate Per KG',value:50,status:'Inactive'},{name:'Dialysis Waste Rate Per KG',value:60}]);
  expect(rateForCategory(d,'Adult Diapers')).toBe(60);
 });
 it('falls back to the company Settings rate when no master matches the category',()=>{
  const d=workspace([{name:'Dialysis Waste Rate Per KG',value:60}],45);
  expect(rateForCategory(d,'Sanitary Pads')).toBe(45);
 });
 it('falls back to the first active rate master when neither category match nor Settings rate exists',()=>{
  const d=workspace([{name:'General Waste Rate',value:30}]);
  expect(rateForCategory(d,'Sanitary Pads')).toBe(30);
 });
 it('returns zero when no rate is configured anywhere',()=>{
  expect(rateForCategory(workspace([]),'Baby Diapers')).toBe(0);
 });
});
