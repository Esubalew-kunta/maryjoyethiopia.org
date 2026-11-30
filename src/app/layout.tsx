import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: {
    default: "Mary Joy Ethiopia",
    template: "%s",
  },
  // Keep the site out of search engines, by request. public/.htaccess sends the
  // same rule as an X-Robots-Tag header, which also covers PDFs and images.
  robots: { index: false, follow: false },
  icons: {
    icon: [
      { url: "/uploads/2024/05/cropped-cropped-logo-1-1-64x64.png", sizes: "32x32" },
      { url: "/uploads/2024/05/cropped-cropped-logo-1-1-300x300.png", sizes: "192x192" },
    ],
    apple: "/uploads/2024/05/cropped-cropped-logo-1-1-300x300.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
