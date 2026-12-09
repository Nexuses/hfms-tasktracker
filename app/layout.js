import './globals.css';
export const metadata = { title: 'CX Platform – Product Tracker · Nexuses', description: 'Product development tracker for the RSM VoC Kuwait platform and the CX SaaS product' };
export default function RootLayout({ children }) {
  return (<html lang="en"><head>
    <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <link rel="icon" href="https://www.nexuses.in/assets/img/logo.webp" />
  </head><body>{children}</body></html>);
}
