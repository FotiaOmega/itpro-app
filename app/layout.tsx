import type { Metadata, Viewport } from "next";
import rescue from "./rescue.js?raw";
import { Started } from "./Started";
import "./tokens.css";
import "./tints.css";
import "./globals.css";
import "./manager.css";
import "./public.css";
import "./site.css";

export const metadata: Metadata = {
  title: "Arwetowa",
  description: "Clients, planning, devis et factures des artisans et des indépendants.",
  robots: { index:false, follow:false },
  manifest: '/manifest.webmanifest',
  appleWebApp: {capable:true, title:'Arwetowa', statusBarStyle:'default'},
  other: { 'apple-mobile-web-app-capable': 'yes' },
  icons: {
    icon: '/favicon.svg',
    apple: [{url:'/apple-touch-icon.png',sizes:'180x180',type:'image/png'}]
  }
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: 'cover', 
  // Le fond de la page, dans les deux thèmes de « tokens.css » : la barre du téléphone se fond avec l'application.
  themeColor:[{media:'(prefers-color-scheme:light)',color:'#f1f5f4'},{media:'(prefers-color-scheme:dark)',color:'#0d1413'}]
};
export default function RootLayout({children}: Readonly<{children:React.ReactNode}>) {
  return <html lang="fr"><body><script dangerouslySetInnerHTML={{__html:rescue}}/>{children}<Started/></body></html>;
}
