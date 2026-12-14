import "./globals.css";
import Providers from "@/components/Providers";
import { APP_NAME, DEVELOPER_INFO, SITE_URL } from "@/lib/constants/appConfig";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "PDF Splitter — Split Color & B&W Pages, Merge, Reorder & Swap PDF Pages Locally",
    template: `%s | ${APP_NAME}`,
  },
  description:
    "Free, 100% private browser-based PDF tools: automatically separate color print pages from black & white pages, merge & edit multiple PDFs, extract custom page ranges, or swap any two PDF pages directly without uploading your files.",
  keywords: [
    "PDF Splitter",
    "separate color and black and white PDF pages",
    "split color PDF pages for printing",
    "lab report color B&W PDF separator",
    "swap PDF pages",
    "PDF page swapper",
    "merge PDF locally",
    "reorder PDF pages",
    "extract custom PDF pages",
    "client-side PDF editor",
    "no upload PDF tool",
    "privacy first PDF splitter",
  ],
  applicationName: APP_NAME,
  authors: [{ name: DEVELOPER_INFO.name, url: "https://github.com/Mahfuz1912" }],
  creator: `${DEVELOPER_INFO.name} (${DEVELOPER_INFO.handle})`,
  publisher: APP_NAME,
  category: "Utilities",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: APP_NAME,
    title: "PDF Splitter — Split Color & B&W Pages, Merge, Reorder & Swap PDF Pages",
    description:
      "Separate color print pages from black & white pages, combine multiple PDFs, and swap page positions 1-to-1—100% locally in your browser with zero file uploads.",
    locale: "en_US",
    alternateLocale: ["bn_BD"],
  },
  twitter: {
    card: "summary_large_image",
    title: "PDF Splitter — Color/B&W Split, Multi-PDF Organizer & Page Swapper",
    description:
      "Privacy-first PDF tools in your browser: split color vs. B&W pages for printing, merge & edit PDFs, and swap page positions directly.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  verification: {
    google: "0klWc7PmXJgnnK9Ge_p11f1jr7BHg8UYwSJY97qlJ7o",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
};

// Runs before paint so the correct theme is applied with no flash.
const themeScript = `try{var t=localStorage.getItem("theme");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
