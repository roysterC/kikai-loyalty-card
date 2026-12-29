import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kikai Stamps", template: "%s | Kikai Stamps" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#fafaf8", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={GeistSans.variable}>
      <body className="min-h-dvh font-sans text-base leading-normal antialiased">{children}</body>
    </html>
  );
}
