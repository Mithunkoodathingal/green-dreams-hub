import {createFileRoute} from '@tanstack/react-router';
import {EnquiryPage} from '@/components/public-site';
import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/book-collection')({validateSearch:(s:Record<string,unknown>)=>({category:typeof s['category']==='string'?s['category']:''}),head:()=>pageHead('Book a collection','Request household waste collection and enquire about availability.'),component:Page});
function Page(){const {category}=Route.useSearch();return <EnquiryPage collection initialCategory={category}/>;}
