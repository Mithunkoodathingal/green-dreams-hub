import {createFileRoute} from '@tanstack/react-router';
import {MissionPage} from '@/components/public-site';
import {pageHead} from '@/lib/seo';
export const Route=createFileRoute('/mission-vision')({head:()=>pageHead('Our mission and vision','Accessible responsible waste management for a cleaner healthier future.'),component:MissionPage});
