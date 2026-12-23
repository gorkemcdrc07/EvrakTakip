// Toplu Tutanak: real, text-based A4 PDF. The existing Word HTML is the
// single source of document wording, field values, headings and signatures.
import { jsPDF } from 'jspdf';

const FONT = 'EvoraTutanak';
const MM = 72 / 25.4;
const MARGIN = { top: 11.5 * MM, left: 13.5 * MM, right: 13.5 * MM, bottom: 10 * MM };
const BODY = 9.5;
const TITLE = 11;
const LINE = BODY * 1.18;
const FONT_FILES = { normal: 'LiberationSans-Regular.ttf', bold: 'LiberationSans-Bold.ttf' };
const fontCache = new Map();

async function getFont(url) {
    if (!fontCache.has(url)) {
        fontCache.set(url, (async () => {
            const response = await fetch(url);
            if (!response.ok) throw new Error('Tutanak yazı tipi yüklenemedi.');
            const bytes = new Uint8Array(await response.arrayBuffer());
            // Build in small chunks instead of exceeding the JS argument limit.
            let binary = '';
            for (let i = 0; i < bytes.length; i += 8192) {
                binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
            }
            return btoa(binary);
        })().catch(error => {
            fontCache.delete(url);
            throw error;
        }));
    }
    return fontCache.get(url);
}

const clean = value => (value || '').replace(/\s+/gu, ' ').trim();

// DOMParser does not attach the HTML to the page or apply the app's theme.
export function parseTutanakTemplate(html, Parser = DOMParser) {
    const document = new Parser().parseFromString(html, 'text/html');
    const title = clean(document.querySelector('.title')?.textContent);
    const info = Array.from(document.querySelectorAll('table.info tr')).map(row => {
        const cells = Array.from(row.cells);
        if (cells.length === 1 && cells[0].classList.contains('spacer')) return null;
        if (cells.length !== 3) throw new Error('Tutanak bilgi alanı şablonu geçersiz.');
        return cells.map(cell => clean(cell.textContent));
    });
    const paragraphs = Array.from(document.querySelectorAll('.text p'), node => clean(node.textContent));
    const signatures = Array.from(document.querySelectorAll('table.sign tr:first-child td'), cell => {
        const heading = clean(cell.querySelector('strong')?.textContent);
        const muted = cell.querySelector('.muted');
        const marks = muted ? Array.from(muted.childNodes)
            .filter(node => node.nodeType === 3).map(node => clean(node.textContent)).filter(Boolean) : [];
        const clone = cell.cloneNode(true);
        clone.querySelector('strong')?.remove();
        clone.querySelector('.muted')?.remove();
        return { heading, name: clean(clone.textContent), marks };
    });
    if (!title || info.filter(Boolean).length === 0 || !paragraphs.length ||
        signatures.length !== 2 || signatures.some(s => !s.heading || !s.name || s.marks.length !== 3)) {
        throw new Error('Tutanak şablonu değişmiş veya eksik; PDF oluşturulamadı.');
    }
    return { title, info, paragraphs, signatures };
}

function setFont(pdf, bold = false, size = BODY) {
    pdf.setFont(FONT, bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
}

// Words wrap to the actual embedded font metrics, including long sefer codes.
// A 1pt safety allowance keeps glyphs inside the allocated columns.
function wrap(pdf, content, width, firstIndent = 0) {
    const pending = clean(content).split(' ').filter(Boolean);
    if (!pending.length) return [{ text: '', indent: firstIndent }];
    const lines = [];
    let line = '';
    const available = () => width - (lines.length ? 0 : firstIndent) - 1;
    const push = () => {
        lines.push({ text: line, indent: lines.length ? 0 : firstIndent });
        line = '';
    };
    for (let word of pending) {
        const combined = line ? line + ' ' + word : word;
        if (pdf.getTextWidth(combined) <= available()) {
            line = combined;
            continue;
        }
        if (line) push();
        if (pdf.getTextWidth(word) <= available()) {
            line = word;
            continue;
        }
        for (const character of Array.from(word)) {
            if (line && pdf.getTextWidth(line + character) > available()) push();
            line += character;
        }
    }
    if (line) push();
    return lines;
}

function drawLine(pdf, line, x, y, { bold = false, size = BODY, width, align = 'left', gray = 0, justify = false } = {}) {
    setFont(pdf, bold, size);
    pdf.setTextColor(gray);
    if (!line.text) return;
    const indent = line.indent || 0;
    // Position each word for justification; jsPDF's UTF-16 word spacing
    // differs from standard PDF fonts, and first-line indent must stay intact.
    if (justify) {
        const words = line.text.split(' ');
        const extra = words.length > 1 ? (width - indent - pdf.getTextWidth(line.text)) / (words.length - 1) : 0;
        if (extra > 0 && words.length > 1) {
            let cursor = x + indent;
            words.forEach((word, index) => {
                const last = index === words.length - 1;
                pdf.text(last ? word : word + ' ', cursor, y);
                cursor += pdf.getTextWidth(word + ' ') + extra;
            });
            return;
        }
    }
    pdf.text(line.text, align === 'center' ? x + width / 2 : x + indent, y, { align });
}

export function renderTutanakPdf(model, fonts, PDF = jsPDF) {
    const pdf = new PDF({ unit: 'pt', format: 'a4', orientation: 'portrait', compress: true, putOnlyUsedFonts: true });
    for (const style of ['normal', 'bold']) {
        pdf.addFileToVFS(FONT_FILES[style], fonts[style]);
        pdf.addFont(FONT_FILES[style], FONT, style);
    }
    pdf.setProperties({ title: model.title, creator: 'EVORA' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const width = pageWidth - MARGIN.left - MARGIN.right;
    const bottom = pageHeight - MARGIN.bottom;
    const left = MARGIN.left;
    const labelWidth = 190 * 0.75;
    const colonWidth = 12 * 0.75;
    const valueWidth = width - labelWidth - colonWidth;
    let y = MARGIN.top;

    const addPage = () => {
        pdf.addPage('a4', 'portrait');
        y = MARGIN.top;
    };

    const ensure = height => {
        if (height > bottom - MARGIN.top) throw new Error('PDF alanı tek sayfaya sığmıyor.');
        if (y + height > bottom) addPage();
    };

    // Match the original template: centered title, 3-column information
    // table, justified legal paragraphs, then two signature columns.
    y += 16 * 0.75;
    drawLine(pdf, { text: model.title }, left, y + TITLE, { bold: true, size: TITLE, width, align: 'center' });
    y += TITLE * 1.18 + 34 * 0.75;

    for (const row of model.info) {
        if (!row) { y += 11 * 0.75; continue; }
        setFont(pdf, true);
        const labels = wrap(pdf, row[0], labelWidth);
        const colons = wrap(pdf, row[1], colonWidth);
        setFont(pdf);
        const values = wrap(pdf, row[2], valueWidth);
        const count = Math.max(labels.length, colons.length, values.length);
        const height = count * LINE + 1.5;
        // Usually one row stays together. Exceptionally long names may span
        // pages rather than being truncated or shrinking the whole document.
        if (height <= bottom - MARGIN.top) ensure(height);
        y += 0.75;
        for (let i = 0; i < count; i++) {
            ensure(LINE + 0.75);
            const baseline = y + BODY;
            if (labels[i]) drawLine(pdf, labels[i], left, baseline, { bold: true, width: labelWidth });
            if (colons[i]) drawLine(pdf, colons[i], left + labelWidth, baseline, { bold: true, width: colonWidth });
            if (values[i]) drawLine(pdf, values[i], left + labelWidth + colonWidth, baseline, { width: valueWidth });
            y += LINE;
        }
        y += 0.75;
    }
    y += (4 + 28) * 0.75;

    for (const paragraph of model.paragraphs) {
        setFont(pdf);
        const lines = wrap(pdf, paragraph, width, 34 * 0.75);
        if (lines.length * LINE <= bottom - MARGIN.top) ensure(lines.length * LINE);
        lines.forEach((line, index) => {
            ensure(LINE);
            drawLine(pdf, line, left, y + BODY, { width, justify: index < lines.length - 1 });
            y += LINE;
        });
        y += 8 * 0.75;
    }

    const columnWidth = width / 2;
    const signatureGap = 8;
    setFont(pdf);
    const signNames = model.signatures.map(sign => wrap(pdf, sign.name, columnWidth - signatureGap));
    const namesHeight = Math.max(...signNames.map(lines => lines.length)) * LINE;
    const marksHeight = Math.max(...model.signatures.map(sign => sign.marks.length)) * BODY * 1.15;
    const signHeight = LINE * 2 + namesHeight + 20 * 0.75 + marksHeight;
    // Never separate the headings, names or blank stamp/signature area.
    // For pathological values longer than a full A4 page, fail explicitly
    // instead of providing a corrupt/incomplete official document.
    ensure(signHeight + 28 * 0.75);
    y += 28 * 0.75;
    for (let column = 0; column < model.signatures.length; column++) {
        const sign = model.signatures[column];
        const x = left + column * columnWidth;
        drawLine(pdf, { text: sign.heading }, x, y + BODY, { bold: true, width: columnWidth, align: 'center' });
        signNames[column].forEach((line, i) => {
            drawLine(pdf, line, x, y + 2 * LINE + i * LINE + BODY, { width: columnWidth, align: 'center' });
        });
        sign.marks.forEach((mark, i) => {
            drawLine(pdf, { text: mark }, x, y + 2 * LINE + namesHeight + 20 * 0.75 + i * BODY * 1.15 + BODY, { width: columnWidth, gray: 155 });
        });
    }
    return pdf;
}

export async function createTutanakPdfRenderer({ regularUrl, boldUrl }) {
    const [normal, bold] = await Promise.all([getFont(regularUrl), getFont(boldUrl)]);
    return html => {
        const pdf = renderTutanakPdf(parseTutanakTemplate(html), { normal, bold });
        const blob = pdf.output('blob');
        if (!blob || blob.size < 100) throw new Error('PDF çıktısı boş.');
        return blob;
    };
}
