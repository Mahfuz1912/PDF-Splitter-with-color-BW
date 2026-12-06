import { PDFDocument, StandardFonts, degrees, rgb, grayscale, cmyk } from "pdf-lib";

const SAMPLE_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR42mP8z8DwnwEIGBgcQAgAE+oD/dP7R7oAAAAASUVORK5CYII=";

export function getSamplePngBytes() {
  return Buffer.from(SAMPLE_PNG_BASE64, "base64");
}

export async function createBwTextOnlyPdf(pageCount = 3) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`Lab Report Section ${i + 1}: Black text`, { x: 50, y: 730, size: 14, font, color: rgb(0, 0, 0) });
    page.drawText(`Dark charcoal slate text`, { x: 50, y: 715, size: 11, font, color: rgb(17 / 255, 24 / 255, 39 / 255) });
    page.drawText(`Subtitle in neutral RGB gray`, { x: 50, y: 700, size: 12, font, color: rgb(0.45, 0.45, 0.45) });
    page.drawText(`Grayscale helper note`, { x: 50, y: 675, size: 11, font, color: grayscale(0.3) });
    page.drawText(`CMYK black-only body text`, { x: 50, y: 650, size: 11, font, color: cmyk(0, 0, 0, 0.85) });
    page.drawRectangle({ x: 50, y: 580, width: 480, height: 40, borderColor: grayscale(0.5), borderWidth: 1.5 });
  }
  return new Uint8Array(await doc.save());
}

export async function createColoredTextPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);

  // Mostly black text, with ONE colored heading (must still route to Color Print!)
  page.drawText("Experiment 4: Circuit Analysis", {
    x: 50,
    y: 730,
    size: 18,
    font,
    color: rgb(0.05, 0.35, 0.85),
  });
  for (let line = 0; line < 14; line++) {
    page.drawText(`Observation line ${line + 1}: Measured voltage across resistor R1 remained steady.`, {
      x: 50,
      y: 690 - line * 24,
      size: 11,
      font,
      color: rgb(0, 0, 0),
    });
  }
  return new Uint8Array(await doc.save());
}

export async function createLabReportMixedPagesPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  // Page 1: B&W cover / black text
  const p1 = doc.addPage([612, 792]);
  p1.drawText("Lab Report Title Page (Black & White)", { x: 50, y: 700, size: 18, font, color: rgb(0, 0, 0) });

  // Page 2: Colored heading text -> Color
  const p2 = doc.addPage([612, 792]);
  p2.drawText("Figure 1 Results (Blue Heading)", { x: 50, y: 720, size: 14, font, color: rgb(0.1, 0.3, 0.85) });
  p2.drawText("Body text in standard black ink.", { x: 50, y: 690, size: 11, font, color: rgb(0, 0, 0) });

  // Page 3: Pure B&W gray table -> B&W
  const p3 = doc.addPage([612, 792]);
  p3.drawRectangle({ x: 50, y: 600, width: 500, height: 80, borderColor: rgb(0.2, 0.2, 0.2), borderWidth: 1 });
  p3.drawText("Data Table 1 (Grayscale)", { x: 60, y: 650, size: 12, font, color: grayscale(0.15) });

  // Page 4: Colored vector diagram -> Color
  const p4 = doc.addPage([612, 792]);
  p4.drawRectangle({ x: 60, y: 400, width: 220, height: 140, color: rgb(0.85, 0.2, 0.15) });
  p4.drawText("Thermal Chart", { x: 60, y: 560, size: 12, font, color: rgb(0, 0, 0) });

  // Page 5: B&W conclusion -> B&W
  const p5 = doc.addPage([612, 792]);
  p5.drawText("Conclusion: Standard black text only.", { x: 50, y: 720, size: 12, font, color: rgb(0, 0, 0) });

  return new Uint8Array(await doc.save());
}

export async function createRotatedPagesPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  const p1 = doc.addPage([600, 800]);
  p1.setRotation(degrees(90));
  p1.drawText("Rotated 90 Colored Title", { x: 60, y: 700, size: 18, font, color: rgb(0.8, 0.1, 0.1) });

  const p2 = doc.addPage([600, 800]);
  p2.setRotation(degrees(180));
  p2.drawText("Rotated 180 Black Text", { x: 60, y: 700, size: 14, font, color: rgb(0, 0, 0) });

  const p3 = doc.addPage([600, 800]);
  p3.setRotation(degrees(270));
  p3.drawRectangle({ x: 40, y: 300, width: 300, height: 200, color: rgb(0.1, 0.6, 0.3) });

  return new Uint8Array(await doc.save());
}

export async function createMultiDimensionPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  const p1 = doc.addPage([612, 792]);
  p1.drawText("Letter portrait B&W", { x: 40, y: 720, size: 12, font, color: rgb(0, 0, 0) });

  const p2 = doc.addPage([842, 595]);
  p2.drawText("A4 landscape colored text", { x: 40, y: 520, size: 16, font, color: rgb(0.1, 0.4, 0.85) });

  const p3 = doc.addPage([500, 500]);
  p3.drawRectangle({ x: 50, y: 50, width: 400, height: 400, color: rgb(0.2, 0.7, 0.4) });

  return new Uint8Array(await doc.save());
}

export async function createImageEmbeddedPdf() {
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(getSamplePngBytes());
  const page = doc.addPage([600, 800]);
  page.drawImage(img, { x: 40, y: 40, width: 520, height: 700 });
  return new Uint8Array(await doc.save());
}

export async function createLargeMultiPagePdf(totalPages = 40) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 1; i <= totalPages; i++) {
    const page = doc.addPage([600, 800]);
    if (i % 2 === 1) {
      page.drawText(`Page ${i}: Colored header`, { x: 45, y: 720, size: 14, font, color: rgb(0.1, 0.3, 0.85) });
    } else {
      page.drawText(`Page ${i}: Black & white body`, { x: 45, y: 720, size: 12, font, color: rgb(0, 0, 0) });
    }
  }
  return new Uint8Array(await doc.save());
}

export function createCorruptedPdfBytes() {
  return new TextEncoder().encode("%PDF-1.7\n%corrupted-stream-without-xref-or-pages\n%%EOF");
}

export function createEncryptedLikePdfBytes() {
  const raw = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>
endobj
4 0 obj
<< /Filter /Standard /V 2 /R 3 /Length 128 /O <00112233445566778899AABBCCDDEEFF00112233445566778899AABBCCDDEEFF> /U <00112233445566778899AABBCCDDEEFF00112233445566778899AABBCCDDEEFF> /P -4 >>
endobj
xref
0 5
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000190 00000 n 
trailer
<< /Size 5 /Root 1 0 R /Encrypt 4 0 R >>
startxref
430
%%EOF`;
  return new TextEncoder().encode(raw);
}
