export interface CollectionLine {category: string; brand: string; weight: number; rate: number}
export function calculateTotals(lines: CollectionLine[], cgstRate = 9, sgstRate = 9) {
 const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
 const gross = round(lines.reduce((s,l) => s + round(l.weight*l.rate),0));
 const cgst = round(gross*cgstRate/100), sgst = round(gross*sgstRate/100);
 return {gross,cgst,sgst,net:round(gross+cgst+sgst)};
}
export const money = (n: number) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
export function paymentStatus(total: number, paid: number) {return paid >= total ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Pending';}
