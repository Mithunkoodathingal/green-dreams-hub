import {createFileRoute} from '@tanstack/react-router';
import {ServicesPage} from '@/components/public-site';
import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/services')({head:()=>pageHead('Household collection services','Explore collection services for diapers, sanitary pads, urine and dialysis waste.'),component:ServicesPage});
