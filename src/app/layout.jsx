// The outer HTML of every page: <html>, <head> (title, fonts, styles) and <body>.
import '@/styles/01-base.css';
import '@/styles/02-academy.css';
import '@/styles/03-listings.css';
import '@/styles/04-challenges.css';
import '@/styles/05-qhomeprop.css';
import '@/styles/06-modal-toast.css';
import '@/styles/07-login.css';
import '@/styles/08-features.css';
import '@/styles/09-motion.css';
import '@/styles/10-dashboards.css';

export const metadata = {
  title: 'QHomes Agent Hub',
  description: 'Internal system for QHomes Realty agents, team leaders and HQ.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&family=Figtree:wght@400;500;600;700&display=swap"
        />
      </head>
      {/* The app adds classes to <body> itself (for example when the phone menu is open). */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
