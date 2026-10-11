import {createFileRoute} from '@tanstack/react-router';import {CustomerPage} from '@/components/operations';import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/operations/customer/$id')({head:()=>pageHead('Customer details','Green Dreams collection management workspace.'),component:Page});
function Page(){const {id}=Route.useParams();return <CustomerPage id={id}/>;}
