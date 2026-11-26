import './style.css';
import type { ReactNode } from 'react';
export const metadata={title:'NanoPiCode AI Workspace',description:'Single-owner AI team workspace'};
export default function RootLayout({children}:{children:ReactNode}){return <html lang="en" suppressHydrationWarning><body suppressHydrationWarning>{children}</body></html>;}
