import "./globals.css";
import Providers from "@/components/Providers";

export const metadata = {
  title: "PDF Splitter — Separate Color Print & B&W PDF Pages",
  description:
    "Private, browser-based PDF splitter that separates color pages (including colored text and charts) from black & white pages for printing.",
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
