import {createFileRoute} from '@tanstack/react-router';import {LoginPage} from '@/components/login-page';import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/login')({head:()=>pageHead('Staff sign in','Sign in to the Green Dreams collection management workspace.'),component:LoginPage});
