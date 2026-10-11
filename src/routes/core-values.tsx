import {createFileRoute} from '@tanstack/react-router';
import {CoreValuesPage} from '@/components/public-site';
import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/core-values')({head:()=>pageHead('Our core values','Health, protection, trust, innovation and community empowerment.'),component:CoreValuesPage});
