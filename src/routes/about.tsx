import {createFileRoute} from '@tanstack/react-router';
import {AboutPage} from '@/components/public-site';
import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/about')({head:()=>pageHead('About us','Discover Green Dreams and our commitment to homes and communities.'),component:AboutPage});
