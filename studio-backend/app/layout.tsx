import type {Metadata} from 'next';import './globals.css';
export const metadata:Metadata={title:'Shlokam Yoga · Student Manager',description:'Shlokam Yoga student memberships, payments, receipts and renewals.',icons:{icon:'/favicon.svg'}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>}
