import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'WattWise AI · Know your energy', description: 'Transparent energy estimates, reviewed electricity bills and practical savings.' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
