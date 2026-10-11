import {createFileRoute} from '@tanstack/react-router';
import {TechnologyPage} from '@/components/public-site';
import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/technology')({head:()=>pageHead('Our technology','QR identification, digital records and responsible operational tracking.'),component:TechnologyPage});
