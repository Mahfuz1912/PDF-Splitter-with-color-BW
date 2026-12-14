import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import HowItWorks from "@/components/HowItWorks";
import PrivacySection from "@/components/PrivacySection";
import Footer from "@/components/Footer";
import { SITE_URL } from "@/lib/constants/appConfig";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "PDF Splitter",
      url: SITE_URL,
      description:
        "Privacy-first browser PDF suite to split color and black & white pages, merge and organize multiple PDFs, and swap any two PDF pages directly.",
      inLanguage: ["en", "bn"],
    },
    {
      "@type": "SoftwareApplication",
      name: "PDF Splitter",
      url: SITE_URL,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (Web Browser)",
      browserRequirements: "Requires JavaScript",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      featureList: [
        "Automatic Color Print vs. Black & White PDF page separation",
        "Colored text, diagram, chart, and image detection",
        "Custom PDF page range extraction",
        "Multi-PDF merge, delete, replace, insert, and page reordering",
        "Direct 1-to-1 PDF page swapping without shifting surrounding pages",
        "100% local client-side browser processing with zero server uploads",
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "How do I separate color pages from black and white pages in a PDF for printing?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Upload your PDF in the Color & B&W Split tool. PDF Splitter locally detects colored text, charts, and images, lets you review or adjust any page, and exports two separate lossless PDFs in exact page order.",
          },
        },
        {
          "@type": "Question",
          name: "How can I swap two PDF pages (such as page 1 and page 9) without shifting other pages?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Switch to the Page Swapper tool, upload your PDF, and select or drag any two pages (for example #1 and #9). Only those two pages exchange positions while all other pages stay untouched.",
          },
        },
        {
          "@type": "Question",
          name: "Are my PDF documents uploaded to any server?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. All PDF analysis, thumbnail rendering, swapping, merging, and exporting happen 100% locally inside your browser using PDF.js and pdf-lib. Your files never leave your device.",
          },
        },
      ],
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <Header />
      <main>
        <HeroSection />
        <HowItWorks />
        <PrivacySection />
      </main>
      <Footer />
    </>
  );
}
