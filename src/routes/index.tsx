import {createFileRoute} from '@tanstack/react-router';
import {HomePage} from '@/components/public-site';
import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/')({head:()=>pageHead('Clean Today. Green Tomorrow. Better Forever.','Responsible household biomedical waste collection in Kozhikode, Kerala.'),component:HomePage});
