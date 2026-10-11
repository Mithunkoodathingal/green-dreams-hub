import {createFileRoute} from '@tanstack/react-router';import {NewCollectionPage} from '@/components/operations';import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/operations/new-collection')({validateSearch:(s:Record<string,unknown>)=>({customer:typeof s['customer']==='string'?s['customer']:''}),head:()=>pageHead('New collection','Identify a household and record waste, photo evidence and payment.'),component:Page});
function Page(){const {customer}=Route.useSearch();return <NewCollectionPage initialCustomer={customer}/>;}
