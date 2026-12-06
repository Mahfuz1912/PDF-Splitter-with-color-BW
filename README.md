# PDF Splitter

A privacy-first, browser-based PDF splitting application built with Next.js App Router, React, JavaScript, Tailwind CSS, PDF.js, and pdf-lib — built to separate **Color Print pages** (including colored text, charts, and color images) from **Black & White / Normal Print pages** without altering a single element inside your PDF.

> **Privacy Notice:** Your files never leave your device. All PDF processing happens locally in your browser. We do not upload or store your documents.

---

## Features

- **100% Local Processing:** File validation, PDF loading, color/B&W analysis, page previews, and lossless PDF export run entirely in the browser using `File`, `ArrayBuffer`, `Uint8Array`, `Blob`, and `URL.createObjectURL()`.
- **No Backend / No Storage:** No database, authentication, cloud uploads, cookies, `sessionStorage`, or `IndexedDB`. Only the user's Light/Dark theme preference is stored in `localStorage`.
- **Hybrid Color & B&W Detection Engine (`lib/pdf/`):**
  - **Operator-Level Color Detection (`colorDetector.js`):** Inspects PDF.js graphics state operators (`setFillRGBColor`, `setStrokeRGBColor`, `setFillCMYKColor`, `setStrokeCMYKColor`, `setFillGray`, `setStrokeGray`) across text rendering and vector drawing operations—routing pages with **even a single colored heading or line of colored text** to **Color Print** while keeping neutral grayscale text/borders in **B&W / Normal** and ignoring invisible OCR text (`Tr = 3`).
  - **Rendered Pixel Color Sampling (`pdfRenderer.js` + `colorDetector.js`):** Renders a lightweight offscreen canvas sample for pages with embedded images, shadings, or Form XObjects and checks RGBA pixel chroma so color photos/diagrams go to **Color Print** and grayscale images/scans go to **B&W / Normal**.
  - **Configurable Presets (`classificationConfig.js`):** `anyColor` (default, catches any colored text, charts, or images), `balanced`, and `majorColor`.
- **Interactive Page Review & Manual Correction:**
  - Lazy thumbnail rendering via `IntersectionObserver` and a concurrency-limited `PdfRenderQueue`.
  - Filter by **All Pages**, **Color Print**, **B&W / Normal**, or **Review**.
  - Single-page quick overrides, multi-page selection, and batch assignment.
  - Full-size `PDFPreview` modal with zoom (`50%`–`250%`), keyboard navigation, and color/signal metrics.
- **Lossless Page-Copying Export (`pdfExporter.js`):**
  - Uses `pdf-lib` (`copyPages`) to copy original pages untouched—preserving all fonts, vector graphics, text, page dimensions, rotation, and ascending serial order.
  - Outputs `<name>_color-pages.pdf` and `<name>_bw-pages.pdf` (skipping empty outputs if one category has 0 pages).

---

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Running Tests

```bash
npm test
```

### Production Build

```bash
npm run build
npm run start
```
