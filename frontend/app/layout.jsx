import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import RouteGuard from "@/components/layout/RouteGuard";
import Navbar from "@/components/layout/Navbar";
import Toaster from "@/components/ui/Toaster";
import SiteFooter from "@/components/layout/SiteFooter";

export const metadata = {
  title: "HandArt Marketplace",
  description: "Join HandArt, a growing home for Indian handmade craft. Artisan registration is open, with COD and 0% commission.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,200..800;1,6..72,200..800&family=Plus+Jakarta+Sans:wght@300..800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <AppProvider>
          <a className="skip-link" href="#main-content">Skip to content</a>
          <Navbar />
          <main id="main-content" tabIndex={-1}><RouteGuard>{children}</RouteGuard></main>
          <SiteFooter />
          <Toaster />
        </AppProvider>
      </body>
    </html>
  );
}
