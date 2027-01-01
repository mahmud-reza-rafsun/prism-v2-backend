// Simple PDF buffer builder — notun dependency charai text table PDF.
// Helvetica font, A4 page, line beshi hole notun page.

const escapePdfText = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

export interface PdfLine {
  text: string;
  size?: number;
  bold?: boolean;
}

export const buildTextPdf = (lines: PdfLine[]): Buffer => {
  const linesPerPage = 44;
  const pages: PdfLine[][] = [];
  for (let i = 0; i < lines.length; i += linesPerPage) {
    pages.push(lines.slice(i, i + linesPerPage));
  }
  if (!pages.length) pages.push([{ text: "" }]);

  const objects: string[] = [];
  const addObject = (body: string) => {
    objects.push(body);
    return objects.length; // 1-based object number
  };

  // Object 1: Catalog, 2: Pages (page object number pore bosbe),
  // 3: Helvetica, 4: Helvetica-Bold
  addObject("<< /Type /Catalog /Pages 2 0 R >>");
  addObject(""); // placeholder, sheshe fill hobe
  addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  const pageObjectNumbers: number[] = [];
  for (const pageLines of pages) {
    let content = "";
    let y = 800;
    for (const line of pageLines) {
      const size = line.size || 10;
      const font = line.bold ? "F2" : "F1";
      // Non-ASCII character PDF standard font e ashe na, tai bad
      const text = escapePdfText(line.text.replace(/[^\x20-\x7E]/g, ""));
      content += `BT /${font} ${size} Tf 40 ${y} Td (${text}) Tj ET\n`;
      y -= size + 6;
    }
    const contentObject = addObject(
      `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}endstream`,
    );
    const pageObject = addObject(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> ` +
        `/Contents ${contentObject} 0 R >>`,
    );
    pageObjectNumbers.push(pageObject);
  }

  objects[1] =
    `<< /Type /Pages /Kids [${pageObjectNumbers.map((n) => `${n} 0 R`).join(" ")}] ` +
    `/Count ${pageObjectNumbers.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf +=
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
};
