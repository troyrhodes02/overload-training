import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { THEME_COLORS } from "@overload/shared/appearance/appearance";
import { APPEARANCE_BOOT_SCRIPT } from "@/lib/appearance/boot-script";
import { SITE_DESCRIPTION } from "@/lib/marketing/site";

// Geist, the Overload 2.0 Layered typeface (RD-2), self-hosted by next/font.
const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  title: "Overload",
  description: SITE_DESCRIPTION,
  applicationName: "Overload",
  // icon.png / apple-icon.png / opengraph-image.png in this directory are
  // picked up automatically by Next's file conventions and wired into the
  // favicon, Apple touch icon, and social preview — no manual <link> config.
  openGraph: {
    title: "Overload",
    description: SITE_DESCRIPTION,
    siteName: "Overload",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Browser chrome matches the app surface per color scheme (System). An
  // explicit Light or Dark choice overrides both (boot script / applier).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* First paint in this device's last appearance (no flash); static,
            no account data — the shell re-applies the stored value. */}
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_BOOT_SCRIPT }} />
      </head>
      <body className={`${geist.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
