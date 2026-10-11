import {createFileRoute,redirect} from '@tanstack/react-router';import {OperationsShell} from '@/components/ops-shell';import {currentSession} from '@/lib/api';
export const Route=createFileRoute('/operations')({ssr:false,beforeLoad:async()=>{const session=await currentSession();if(!session||session.expiresAt<Date.now())throw redirect({to:'/login'});return {session};},component:Layout});
function Layout(){const {session}=Route.useRouteContext();return <OperationsShell session={session}/>;}
