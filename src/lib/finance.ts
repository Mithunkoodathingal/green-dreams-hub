export interface CollectionLine {category: string; brand: string; weight: number; rate: number}
/** CGST/SGST percentages are always supplied by the caller (workspace settings); there is no built-in default so a deleted or changed backend rate can never silently reappear. */
export function calculateTotals(lines: CollectionLine[], cgstRate: number, sgstRate: number) {
 const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
 const gross = round(lines.reduce((s,l) => s + round(l.weight*l.rate),0));
 const cgst = round(gross*cgstRate/100), sgst = round(gross*sgstRate/100);
 return {gross,cgst,sgst,net:round(gross+cgst+sgst)};
}
export const money = (n: number) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
export function paymentStatus(total: number, paid: number) {return paid >= total ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Pending';}

/** Customer-level totals across every invoice of one customer. Each invoice's balance is computed first, then summed. */
export function customerTotals(collections:{customerId:string;net:number;paid:number}[],customerId:string){const own=collections.filter(c=>c.customerId===customerId);const r=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;return {invoices:own.length,billed:r(own.reduce((s,c)=>s+c.net,0)),paid:r(own.reduce((s,c)=>s+c.paid,0)),outstanding:r(own.reduce((s,c)=>s+Math.max(0,c.net-c.paid),0))};}
