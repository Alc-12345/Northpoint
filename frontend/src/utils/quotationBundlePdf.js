import { amcCells, amcColumns } from "../../../backend/shared/amc.js";
import { formatDocumentDate, formatDocumentValues, commercialIssuer } from "./documentDate.js";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { amountInWords } from "./amountInWords.js";
import { documentTypes, fillTemplate, normalizeCommercialDraft, quotationTotals } from "../../../backend/shared/hrDocuments.js";
import { phaseTotal } from "./commercialDocument.js";

const money = value => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const W = 595.28, H = 841.89, M = 28, WIDTH = W - M * 2;

export async function quotationBundlePdf(quotation, commercial, suppliedFonts) {
  if (commercial) commercial = normalizeCommercialDraft(commercial);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const fonts = await Promise.all(["latin-400", "latin-ext-400", "latin-700", "latin-ext-700"].map(async (name, i) => {
    const bytes = suppliedFonts?.[i] || await fetch(`${import.meta.env?.BASE_URL || "/"}fonts/noto-sans-${name}-normal.woff`).then(response => {
      if (!response.ok) throw new Error("Unable to load PDF fonts. Please retry.");
      return response.arrayBuffer();
    });
    const font = await pdf.embedFont(bytes, { subset: true });
    return { font, characters: new Set(font.getCharacterSet()) };
  }));
  const fontFor = (char, bold) => {
    const entry = fonts.slice(bold ? 2 : 0, bold ? 4 : 2).find(item => item.characters.has(char.codePointAt(0)));
    if (!entry) throw new Error(`The PDF font does not support “${char}”. Please use Latin characters.`);
    return entry.font;
  };
  const measure = (text, size, bold = false) => [...String(text)].reduce((sum, char) => sum + fontFor(char, bold).widthOfTextAtSize(char, size), 0);
  const wrap = (text, width, size, bold = false) => String(text ?? "").split("\n").flatMap(paragraph => {
    const lines = [];
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      if (line && measure(`${line} ${word}`, size, bold) > width) { lines.push(line); line = ""; }
      for (const char of (line ? " " : "") + word) {
        if (line && measure(line + char, size, bold) > width) { lines.push(line); line = ""; }
        line += char;
      }
    }
    return [...lines, line];
  });
  let page, y;
  const text = (value, x, top, size = 9, bold = false) => {
    for (const char of String(value)) {
      const font = fontFor(char, bold);
      page.drawText(char, { x, y: top - size, size, font, color: rgb(.12, .14, .17) });
      x += font.widthOfTextAtSize(char, size);
    }
  };
  let quoteMode = true;
  const nextPage = () => { page = pdf.addPage([W, quoteMode ? 20000 : H]); y = page.getHeight() - M; };
  const ensure = height => { if (!quoteMode && y - height < M) nextPage(); };
  const paragraph = (value, size = 9, bold = false, width = WIDTH, x = M) => {
    for (const line of wrap(value, width, size, bold)) { ensure(size * 1.45); text(line, x, y, size, bold); y -= size * 1.45; }
    y -= 5;
  };
  const heading = label => {
    ensure(38);
    page.drawRectangle({ x: M, y: y - 18, width: WIDTH, height: 18, color: rgb(.93, .94, .96) });
    text(label, M + 5, y - 3, 10, true); y -= 25;
  };
  const section = (label, value) => { if (value) { heading(label); paragraph(value, 9, false, WIDTH - 10, M + 5); y -= 5; } };
  const logo = async source => {
    if (!source) return;
    const response = await fetch(source);
    if (!response.ok) throw new Error("Unable to load the company logo.");
    const bytes = await response.arrayBuffer();
    const image = bytes.byteLength && new Uint8Array(bytes)[0] === 137 ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    const scale = Math.min(260 / image.width, 95 / image.height);
    page.drawImage(image, { x: M, y: y - image.height * scale, width: image.width * scale, height: image.height * scale });
    y -= image.height * scale + 12;
  };
  const row = (cells, widths, bold = false, size = 9) => {
    const lines = cells.map((cell, i) => wrap(cell, widths[i] - 12, size, bold));
    let offset = 0;
    const count = Math.max(...lines.map(cell => cell.length));
    const fullHeight = count * size * 1.4 + 12;
    // Keep a row together whenever it fits on a fresh page. Oversized rows still flow.
    if (!quoteMode && fullHeight <= H - 2 * M) ensure(fullHeight);
    while (offset < count) {
      ensure(size * 1.4 + 12);
      const available = quoteMode ? count : Math.max(1, Math.floor((y - M - 12) / (size * 1.4)));
      const take = Math.min(count - offset, available);
      const height = take * size * 1.4 + 12;
      let x = M;
      cells.forEach((_, i) => {
        if (quoteMode) {
          if (bold) page.drawRectangle({ x, y: y - height, width: widths[i], height, color: rgb(.92, .93, .96) });
          page.drawLine({ start: { x, y: y - height }, end: { x: x + widths[i], y: y - height }, thickness: .5, color: rgb(.78, .81, .86) });
        } else page.drawRectangle({ x, y: y - height, width: widths[i], height, borderWidth: .5, borderColor: rgb(.4, .4, .4) });
        lines[i].slice(offset, offset + take).forEach((line, index) => text(line, quoteMode && i > 0 ? x + widths[i] - 6 - measure(line, size, bold) : x + 6, y - 5 - index * size * 1.4, size, bold));
        x += widths[i];
      });
      y -= height; offset += take;
      if (offset < count) nextPage();
    }
  };
  nextPage();
  const q = formatDocumentValues(quotation.values);
  const headerTop = y;
  await logo(quotation.company?.logo);
  text("QUOTATION", W - M - measure("QUOTATION", 21, true), headerTop - 10, 21, true);
  y = Math.min(y, headerTop - 40) - 6;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: .5, color: rgb(.8, .82, .85) });
  y -= 12;
  const top = y;
  const columns = [
    ["FROM", [["COMPANY NAME", q.companyName], ["COMPANY ADDRESS", q.companyAddress], ["GSTIN", q.companyGstin], ["EMAIL", q.companyEmail], ["PHONE", q.companyPhone]]],
    ["BILL TO", [["CLIENT NAME", q.recipientName], ["CLIENT ADDRESS", q.recipientAddress], ["CLIENT EMAIL", q.recipientEmail]]],
    ["QUOTATION DETAILS", [["QUOTATION NO.", q.documentNumber], ["ISSUED", q.issueDate], ["VALID UNTIL", q.validUntil]]],
  ];
  let lowest = top;
  const columnGap = 12;
  const columnWidths = [1.3, 1, 1].map(weight => (WIDTH - columnGap * 2) * weight / 3.3);
  columns.forEach(([title, fields], i) => {
    y = top; const x = M + columnWidths.slice(0, i).reduce((sum, width) => sum + width, 0) + i * columnGap;
    const width = columnWidths[i];
    page.drawRectangle({ x, y: y - 18, width, height: 18, color: rgb(.93, .94, .96) });
    text(title, x + 5, y - 3, 9, true);
    y -= 25;
    fields.filter(([, value]) => value).forEach(([label, value]) => {
      paragraph(label, 8, true, width - 10, x + 5);
      paragraph(value, 9, false, width - 10, x + 5);
    });
    lowest = Math.min(lowest, y);
  });
  y = lowest - 10;
  const widths = [WIDTH * .52, WIDTH * .1, WIDTH * .18, WIDTH * .2];
  row(["DESCRIPTION", "QTY", "RATE (INR)", "AMOUNT (INR)"], widths, true, 8);
  quotation.items.forEach(item => row([item.description, item.quantity, Number(item.rate).toLocaleString("en-IN"), (Number(item.quantity) * Number(item.rate)).toLocaleString("en-IN")], widths));
  y -= 12;
  const totals = quotationTotals(quotation.items, q.taxRate);
  const summaryTop = y;
  const summaryGap = 18, summaryWidth = (WIDTH - summaryGap) / 2;
  page.drawRectangle({ x: M, y: y - 18, width: summaryWidth, height: 18, color: rgb(.93, .94, .96) });
  text("AMOUNT IN WORDS", M + 5, y - 3, 9, true);
  y -= 25;
  paragraph(amountInWords(Math.round(totals.total)), 9, false, summaryWidth - 10, M + 5);
  const wordsBottom = y;
  const totalsX = M + summaryWidth + summaryGap;
  y = summaryTop;
  [["Subtotal", totals.subtotal], [`GST (${q.taxRate}%)`, totals.tax], ["Total", totals.total]].forEach(([label, value], index) => {
    if (index === 2) page.drawRectangle({ x: totalsX, y: y - 20, width: summaryWidth, height: 20, color: rgb(.93, .94, .96) });
    const formatted = `INR ${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
    text(label, totalsX + 5, y - 4, 9, index === 2);
    text(formatted, totalsX + summaryWidth - 5 - measure(formatted, 9, index === 2), y - 4, 9, index === 2);
    y -= 22;
  });
  y = Math.min(wordsBottom, y) - 8;
  const termsTop = y;
  const gap = 16, paymentWidth = WIDTH * .36, termsWidth = WIDTH - paymentWidth - gap;
  const columnHeading = (title, x, width) => {
    page.drawRectangle({ x, y: y - 18, width, height: 18, color: rgb(.93, .94, .96) });
    text(title, x + 5, y - 3, 9, true); y -= 28;
  };
  columnHeading("PAYMENT DETAILS", M, paymentWidth);
  const payment = quotation.paymentDetails || quotation.company?.paymentDetails || {};
  for (const [label, value] of [["PAYMENT METHOD", payment.method], ["BANK NAME", payment.bankName], ["ACCOUNT NAME", payment.accountName], ["ACCOUNT NUMBER", payment.accountNumber], ["IFSC CODE", payment.ifscCode]]) {
    if (!value) continue;
    paragraph(label, 8, true, paymentWidth - 10, M + 5);
    paragraph(value, 9, false, paymentWidth - 10, M + 5);
  }
  const paymentBottom = y;
  y = termsTop;
  const termsX = M + paymentWidth + gap;
  columnHeading("TERMS & CONDITIONS", termsX, termsWidth);
  paragraph(String(q.invoiceTerms || "").replace(/\n\s*\n/g, "\n").trim(), 8, false, termsWidth - 10, termsX + 5);
  y = Math.min(paymentBottom, y) - 24;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: .5, color: rgb(.78, .81, .86) });
  y -= 12;
  const signatureLine = (value, size, bold = false) => {
    for (const line of wrap(value || "", WIDTH, size, bold)) {
      text(line, W - M - measure(line, size, bold), y, size, bold);
      y -= size * 1.45;
    }
  };
  signatureLine("AUTHORIZED SIGNATORY", 7, true);
  signatureLine(q.signatory, 9);
  y -= 8;
  signatureLine(`For ${q.companyName}`, 9);
  y -= 5;
  const quotePage = page;
  const used = quotePage.getHeight() - M - y;
  const scale = Math.min(1, (H - 2 * M) / used);
  if (scale < .7) throw new Error("This quotation has too much content for one readable page. Shorten item descriptions or terms before downloading.");
  const embedded = await pdf.embedPage(quotePage, { left: M, bottom: y, right: W - M, top: quotePage.getHeight() - M });
  pdf.removePage(0);
  page = pdf.addPage([W, H]);
  page.drawPage(embedded, { x: M, y: H - M - used * scale, width: WIDTH * scale, height: used * scale });
  if (!commercial) {
    page.drawText(`${q.documentNumber} | 1 / 1`, { x: M, y: 12, size: 7, font: fonts[0].font });
    pdf.setTitle(`Quotation ${q.documentNumber}`);
    return new Blob([await pdf.save()], { type: "application/pdf" });
  }
  quoteMode = false; nextPage();
  const c = formatDocumentValues(commercial.values);
  await logo(commercial.company?.logo);
  paragraph("COMMERCIAL JUSTIFICATION REPORT", 18, true);
  paragraph(`Prepared for ${c.recipientName}\n${c.documentNumber} | ${c.issueDate}\n${c.projectName}${c.projectPeriod ? ` | ${c.projectPeriod}` : ""}`, 10, true);
  if (c.recipientEmail) paragraph(`Client email: ${c.recipientEmail}`);
  if (c.recipientAddress) {
    paragraph("Client Address:", 10, true);
    paragraph(c.recipientAddress);
  }
  section("Scope & Deliverables", c.scope);
  section("Project Overview & Commercial Justification", c.overview);
  if (c.originalTimeline?.length) {
    heading(`Original Development Phase${c.originalPhase ? `: ${c.originalPhase}` : ""}`);
    const widths = [WIDTH / 3, WIDTH / 3, WIDTH / 3];
    row(["Timeline", "Scope Expansion / Work Description", "Estimated Commercial Value (₹)"], widths, true);
    c.originalTimeline.forEach(item => row([formatDocumentDate(item.timeline), item.description, money(item.amount)], widths));
    const total = phaseTotal(c.originalTimeline);
    row(["Net Total Initial Commercial Value (₹)", `${money(total)} (${amountInWords(total)})`], [WIDTH * 2 / 3, WIDTH / 3], true);
    y -= 15;
  }
  if (c.hostingItems?.length) {
    heading("Hosting, Server Infrastructure and AMC");
    const widths = [WIDTH * .34, WIDTH * .15, WIDTH * .17, WIDTH * .16, WIDTH * .18];
    row(amcColumns, widths, true, 8);
    c.hostingItems.forEach(item => row(amcCells(item), widths, false, 8));
    y -= 15;
    paragraph("AMC charges are payable on a monthly/quarterly basis, as selected in the agreement. All AMC charges are exclusive of GST, which will be charged additionally at the applicable rate of 18%.");
  }
  const signatureWidth = WIDTH * .34;
  const signatures = [[c.recipientName, c.clientSignatory, c.clientSignatoryTitle], [commercialIssuer.name, commercialIssuer.signatory, commercialIssuer.title]];
  const signatureHeight = Math.max(...signatures.map(([name, person, title]) => wrap(`For ${name}`, signatureWidth, 10, true).length * 14.5 + (person ? wrap(person, signatureWidth, 10, true).length * 14.5 + 5 : 0) + (title ? wrap(title, signatureWidth, 10).length * 14.5 + 5 : 0))) + 95;
  const closing = fillTemplate(commercial.template || documentTypes.commercials.template, c);
  const closingHeight = 25 + wrap(closing, WIDTH - 10, 9).length * 9 * 1.45 + 10;
  // Keep the closing note and signatures together if the whole block fits on a page.
  if (closingHeight + signatureHeight <= H - 2 * M) ensure(closingHeight + signatureHeight);
  section("Closing Note", closing);
  ensure(signatureHeight);
  y -= 8;
  paragraph("ACCEPTANCE & SIGNATURE", 12, true);
  y -= 30;
  const signatureTop = y;
  signatures.forEach(([name, person, title], index) => {
    const x = index ? W - M - signatureWidth : M;
    y = signatureTop;
    page.drawLine({ start: { x, y }, end: { x: x + signatureWidth, y }, thickness: 1 });
    y -= 18;
    paragraph(`For ${name}`, 10, true, signatureWidth, x);
    y -= 8;
    if (person) paragraph(person, 10, true, signatureWidth, x);
    if (title) paragraph(title, 10, false, signatureWidth, x);
  });
  pdf.getPages().forEach((page, index) => page.drawText(`${q.documentNumber} | ${index + 1} / ${pdf.getPageCount()}`, { x: M, y: 12, size: 7, font: fonts[0].font }));
  pdf.setTitle(`Quotation ${q.documentNumber} and Commercials`);
  return new Blob([await pdf.save()], { type: "application/pdf" });
}

export async function downloadQuotationBundle(quotation, commercial) {
  const blob = await quotationBundlePdf(quotation, commercial);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${quotation.values.documentNumber.replace(/[^a-zA-Z0-9_-]/g, "_")}-quotation-commercials.pdf`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
 
export async function downloadQuotationPdf(quotation) {
  const blob = await quotationBundlePdf(quotation);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${quotation.values.documentNumber.replace(/[^a-zA-Z0-9_-]/g, "_")}-quotation.pdf`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
