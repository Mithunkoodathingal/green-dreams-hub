import {describe,it,expect} from 'vitest';
import {calculateTotals,paymentStatus} from '@/lib/finance';
import {enquirySchema} from '@/lib/api';
describe('Financial estimates',()=>{
 it('calculates taxable amount plus configurable CGST and SGST',()=>{expect(calculateTotals([{category:'Baby Diapers',brand:'Others',weight:2,rate:45}])).toEqual({gross:90,cgst:8.1,sgst:8.1,net:106.2});});
 it('rounds multi-item totals to paise',()=>{expect(calculateTotals([{category:'a',brand:'b',weight:1.23,rate:45},{category:'a',brand:'b',weight:2.01,rate:45}],9,9)).toEqual({gross:145.8,cgst:13.12,sgst:13.12,net:172.04});});
 it('distinguishes unpaid, partial and paid states',()=>{expect(paymentStatus(100,0)).toBe('Pending');expect(paymentStatus(100,25)).toBe('Partially Paid');expect(paymentStatus(100,100)).toBe('Paid');});
 it('rejects invalid public request data',()=>{expect(enquirySchema.safeParse({name:'x',mobile:'123',consent:false}).success).toBe(false);});
});
