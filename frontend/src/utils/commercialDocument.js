import { amcCells, amcColumns } from "../../../backend/shared/amc.js";
import { formatDocumentDate, formatDocumentValues, commercialIssuer } from "./documentDate.js";
import { fillTemplate, normalizeCommercialDraft } from "../../../backend/shared/hrDocuments.js";
import { amountInWords } from "./amountInWords.js";

const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
export const phaseTotal = rows => (Array.isArray(rows) ? rows : []).reduce((total, row) => total + Math.round(Number(row.amount || 0) * 100), 0) / 100;

export function commercialHtml({ values: v, template }, logo) {
  ({ values: v, template } = normalizeCommercialDraft({ type: "commercials", values: v, template }));
  v = formatDocumentValues(v);
  const section = (title, text) => text ? `<section><h2>${title}</h2><div class="prose">${escape(text)}</div></section>` : "";
  const phase = (title, period, rows) => {
    if (!Array.isArray(rows) || !rows.length) return "";
    const total = phaseTotal(rows);
    const totalWords = amountInWords(total);
    const tableMoney = value => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
    return `<section class="phase"><h2>${title}${period ? `: ${escape(period)}` : ""}</h2><table><colgroup><col><col><col></colgroup><thead><tr><th>Timeline</th><th>Scope Expansion / Work Description</th><th>Estimated Commercial Value (₹)</th></tr></thead><tbody>${rows.map(row => `<tr><td>${escape(formatDocumentDate(row.timeline))}</td><td>${escape(row.description)}</td><td>${tableMoney(row.amount)}</td></tr>`).join("")}</tbody><tfoot><tr><td colspan="2" class="total-label">Net Total Initial Commercial Value (₹)</td><td><strong>${tableMoney(total)}</strong> (${escape(totalWords)})</td></tr></tfoot></table></section>`;
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(v.documentNumber)} - Commercial Justification Report</title><style>
  *{box-sizing:border-box}body{margin:0;background:#eee;color:#1f242b;font:12px/1.45 Arial,sans-serif}.page{max-width:210mm;margin:24px auto;background:white;padding:10mm;overflow-wrap:anywhere}.brand{display:block;max-width:260px;max-height:95px;object-fit:contain;object-position:left;margin-bottom:12px}.address,.prose,td{white-space:pre-wrap}h1{font-size:22px;margin:0 0 12px}h2{font-size:13px;background:#edf0f5;padding:6px;margin:0 0 8px}p{margin:0 0 12px}.meta{margin-bottom:16px}section{margin-bottom:18px}table{border-collapse:collapse;table-layout:fixed;width:100%;font-size:12px;line-height:1.4}col{width:33.333333%}th,td{border:1px solid #777;text-align:left;vertical-align:top;padding:6px}.total-label{vertical-align:middle}thead{display:table-header-group}tfoot{display:table-row-group}.acceptance{break-inside:avoid;margin-top:30px}.signature-columns{display:grid;grid-template-columns:1fr 1fr;gap:24%}.signature-line{border-top:1px solid #111;margin:85px 0 18px}@page{size:A4;margin:12mm}@media print{body{background:white}.page{max-width:none;margin:0;padding:0}h2{break-after:avoid}tr,.acceptance{break-inside:avoid}}@media screen and (max-width:650px){.page{margin:0;padding:18px}}
  </style></head><body><article class="page"><header><img class="brand" src="${escape(logo)}" alt="${escape(v.companyName)} logo"><h1>COMMERCIAL JUSTIFICATION REPORT</h1><p class="address">${escape(v.companyName)}<br>${escape(v.companyAddress)}<br>${escape([["GSTIN", v.companyGstin], ["", v.companyEmail], ["", v.companyPhone]].filter(([, value]) => value).map(([label, value]) => label ? `${label}: ${value}` : value).join(" | "))}</p><div class="meta"><strong>Prepared for ${escape(v.recipientName)}<br>${escape(v.documentNumber)} | ${escape(v.issueDate)}<br>${escape(v.projectName)}${v.projectPeriod ? ` | ${escape(v.projectPeriod)}` : ""}</strong>${v.recipientEmail ? `<br>Client email: ${escape(v.recipientEmail)}` : ""}${v.recipientAddress ? `<br><strong>Client Address:</strong><br><span class="address">${escape(v.recipientAddress)}</span>` : ""}</div></header>
  ${section("Scope &amp; Deliverables", v.scope)}
  ${section("Project Overview & Commercial Justification", v.overview)}
  ${phase("Original Development Phase", v.originalPhase, v.originalTimeline)}
  ${v.hostingItems?.length ? `<section><h2>Hosting, Server Infrastructure and AMC</h2><table><thead><tr>${amcColumns.map(label => `<th>${escape(label)}</th>`).join("")}</tr></thead><tbody>${v.hostingItems.map(row => `<tr>${amcCells(row).map(cell => `<td>${escape(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table><p style="margin-top:14px">AMC charges are payable on a monthly/quarterly basis, as selected in the agreement. All AMC charges are exclusive of GST, which will be charged additionally at the applicable rate of 18%.</p></section>` : ""}
  ${section("Closing Note", fillTemplate(template || "", v))}
  <section class="acceptance"><h2>ACCEPTANCE &amp; SIGNATURE</h2><div class="signature-columns"><div><div class="signature-line"></div><p><strong>For ${escape(v.recipientName)}</strong></p><strong>${escape(v.clientSignatory)}</strong><br>${escape(v.clientSignatoryTitle)}</div><div><div class="signature-line"></div><p><strong>For ${commercialIssuer.name}</strong></p><strong>${commercialIssuer.signatory}</strong><br>${commercialIssuer.title}</div></div></section></article></body></html>`;
}
