import StudentApp from './student-app';
import './student-app.css';
export const dynamic='force-dynamic';
export const metadata={title:'Shlokam Yoga Student App',description:'Your yoga batch, live classes and membership access in one place.',applicationName:'Shlokam Yoga',manifest:'/student.webmanifest',appleWebApp:{capable:true,statusBarStyle:'default',title:'Shlokam Yoga'},twitter:{card:'summary_large_image',title:'Shlokam Yoga Student App',description:'Sign in to join your live yoga class.',images:['/student-app-logo.png']},alternates:{canonical:'https://register.shlokamyoga.com/learn'},icons:{icon:'/student-icon-v2-192.png',apple:'/student-icon-v2-192.png'},robots:{index:false,follow:false},openGraph:{title:'Shlokam Yoga Student App',description:'Sign in to join your Shlokam Yoga live class.',url:'https://register.shlokamyoga.com/learn',siteName:'Shlokam Yoga',images:[{url:'/student-app-logo.png'}]}};
export const viewport={themeColor:'#164b38'};
export default function Learn(){return <StudentApp/>}
