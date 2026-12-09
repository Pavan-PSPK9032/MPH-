/**
 * Small dependency-free export helpers.
 * - CSV opens directly in Excel (UTF-8 BOM so accents render correctly).
 * - buildReceiptPdf writes a one-page A4 receipt with the standard PDF stream.
 */

export function toCsv(columns, rows) {
  const escape = (value) => {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@]/.test(text)) text = `'${text}`; // stop spreadsheet formula injection
    if (/[",\n\r]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
    return text;
  };
  const header = columns.map((c) => escape(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => escape(typeof c.value === 'function' ? c.value(row) : row[c.key])).join(','));
  return `\uFEFF${[header, ...body].join('\r\n')}\r\n`;
}

const pdfText = (value) => String(value ?? '')
  .replace(/\\/g, '\\\\')
  .replace(/\(/g, '\\(')
  .replace(/\)/g, '\\)')
  .replace(/[^\x20-\x7E]/g, '?');

function money(amount, currency) {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: String(currency || 'usd').toUpperCase() }).format(Number(amount) || 0);
  } catch {
    return `${String(currency || 'USD').toUpperCase()} ${(Number(amount) || 0).toFixed(2)}`;
  }
}

export function buildReceiptPdf({ churchName, address, email, phone, donation }) {
  const lines = [
    { size: 20, bold: true, text: churchName || 'Church' },
    { size: 10, text: address || '' },
    { size: 10, text: [phone, email].filter(Boolean).join('  |  ') },
    { size: 16, bold: true, text: 'Donation Receipt', gap: 28 },
    { size: 11, text: `Receipt number: ${donation.receiptNo || donation.reference}`, gap: 18 },
    { size: 11, text: `Date: ${new Date(donation.verifiedAt || donation.createdAt || Date.now()).toLocaleDateString('en-US')}` },
    { size: 11, text: `Donor: ${donation.anonymous ? 'Anonymous' : donation.donorName || 'Anonymous'}` },
    { size: 11, text: `Reference: ${donation.reference}` },
    { size: 11, text: `Purpose: ${donation.purpose || 'General fund'}` },
    { size: 11, text: `Payment method: ${donation.method}` },
    { size: 14, bold: true, text: `Amount: ${money(donation.amount, donation.currency)}`, gap: 26 },
    { size: 10, text: 'Status: VERIFIED' },
    { size: 9, text: 'This receipt confirms a donation received and verified by the church office.', gap: 28 },
    { size: 9, text: 'Keep this document for your records. No goods or services were provided in exchange.' }
  ];

  const content = ['BT'];
  let y = 790;
  for (const line of lines) {
    if (!line.text) continue;
    const font = line.bold ? '/F2' : '/F1';
    content.push(`${font} ${line.size} Tf`, `1 0 0 1 60 ${y} Tm`, `(${pdfText(line.text)}) Tj`);
    y -= line.gap || line.size + 7;
  }
  content.push('ET');
  const stream = `${content.join('\n')}\n`;

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}endstream`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}
