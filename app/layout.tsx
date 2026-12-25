import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./manager.css";

export const metadata: Metadata = {
  title: "Burodepoche",
  description: "Clients, planning, devis et factures des artisans et des indépendants.",
  robots: { index:false, follow:false },
  manifest: '/manifest.webmanifest',
  appleWebApp: {capable:true, title:'Burodepoche', statusBarStyle:'default'},
  other: { 'apple-mobile-web-app-capable': 'yes' },
  icons: {
    icon: '/favicon.svg',
    apple: [{url:'/apple-touch-icon.png',sizes:'180x180',type:'image/png'}]
  }
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: 'cover', themeColor:'#f6f8fc'
};
export default function RootLayout({children}: Readonly<{children:React.ReactNode}>) {
  return <html lang="fr"><body>{children}</body></html>;
}
