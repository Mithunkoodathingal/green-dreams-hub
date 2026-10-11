import {createFileRoute} from '@tanstack/react-router';import {OperationsModule} from '@/components/operations';import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/operations/$module')({head:({params})=>pageHead(params.module.replaceAll('-',' '),'Green Dreams operational workspace.'),component:Page});
function Page(){const {module}=Route.useParams();return <OperationsModule module={module}/>;}
