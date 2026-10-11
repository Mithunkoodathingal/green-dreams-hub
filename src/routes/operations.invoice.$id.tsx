import {createFileRoute} from '@tanstack/react-router';import {InvoicePage} from '@/components/operations';import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/operations/invoice/$id')({head:()=>pageHead('Invoice preview','Green Dreams collection management workspace.'),component:Page});
function Page(){const {id}=Route.useParams();return <InvoicePage id={id}/>;}
