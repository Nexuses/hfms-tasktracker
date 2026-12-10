import './globals.css';
export const metadata = { title: 'HFMS Website – Task Tracker · Nexuses', description: 'Task tracker for the HFMS Website: 11 features in 3 phases, Nov 2026 to Mar 2027' };
export default function RootLayout({ children }) {
  return (<html lang="en"><head>
    <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  </head><body>{children}</body></html>);
}
