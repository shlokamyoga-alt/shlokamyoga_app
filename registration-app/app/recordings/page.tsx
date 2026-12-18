import type {Metadata} from 'next';
import RecordingTracker from '../../components/recording-tracker';
export const metadata:Metadata={
 title:{absolute:'Recording Tracker · Shlokam Yoga'},
 manifest:'/recordings.webmanifest',
 robots:{index:false,follow:false},
 appleWebApp:{capable:true,title:'Recordings'},
 icons:{apple:'/student-icon-v2-192.png'}
};
export default function Page(){return <RecordingTracker employee/>}
