import {createFileRoute} from '@tanstack/react-router';
import {EnquiryPage} from '@/components/public-site';
import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/contact')({head:()=>pageHead('Contact and coverage','Enquire about Green Dreams collection coverage and community partnerships.'),component:EnquiryPage});
