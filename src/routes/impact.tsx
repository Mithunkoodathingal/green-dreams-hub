import {createFileRoute} from '@tanstack/react-router';
import {ImpactPage} from '@/components/public-site';
import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/impact')({head:()=>pageHead('Our impact','Healthier families and communities. Verified Green Dreams impact metrics.'),component:ImpactPage});
