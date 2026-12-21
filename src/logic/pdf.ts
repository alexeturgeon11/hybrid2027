/**
 * PDF de la liste d'épicerie (BUG-OF-001, `1.2.4-rc.2`) — généré localement, sans dépendance ni réseau.
 * Écrivain PDF 1.4 minimal : polices standard Helvetica et Helvetica-Bold (encodage WinAnsi, accents français),
 * texte et cases à cocher dessinées, A4 portrait, pagination. Le fichier reste en ASCII (octets > 127 en octal),
 * ce qui rend les décalages de la table xref exacts. Aucune image, aucune police intégrée : fichier léger, lisible partout.
 */
import type { GroceryList, NutritionPlanRecord } from '../types';
import { GROCERY_CATEGORIES, GROCERY_CATEGORY_LABELS } from '../types';
import { formatDayShort } from './dates';

/* ------------------------------ Encodage et métriques ------------------------------ */

// Largeurs AFM (pour 1000) des caractères 32 à 126.
const W_REG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const W_BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
// Caractères hors ASCII de WinAnsi (code, largeur normale, largeur grasse).
const EXTRA: Record<string, [number, number, number]> = {
  'œ': [0x9c, 944, 944], 'Œ': [0x8c, 1000, 1000], '’': [0x92, 222, 278], '‘': [0x91, 222, 278], '“': [0x93, 333, 500], '”': [0x94, 333, 500],
  '–': [0x96, 556, 556], '—': [0x97, 1000, 1000], '…': [0x85, 1000, 1000], '•': [0x95, 350, 350], '€': [0x80, 556, 556],
  '«': [0xab, 556, 556], '»': [0xbb, 556, 556], '½': [0xbd, 834, 834], '¼': [0xbc, 834, 834], '¾': [0xbe, 834, 834], '°': [0xb0, 400, 400],
  '×': [0xd7, 584, 584], '\u00a0': [0xa0, 278, 278], '\u202f': [0xa0, 278, 278], 'é': [0xe9, 556, 556], 'É': [0xc9, 667, 667],
};
const SUBST: Record<string, string> = { '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '→': '->', '✓': 'x', '≈': '~', '\t': ' ' };

/** Texte → octets WinAnsi (accents latins compris) ; caractère inconnu → sa lettre de base, sinon « ? ». */
function encode(text: string): number[] {
  const out: number[] = [];
  for (const ch0 of text.replace(/[⅓⅔⅛→✓≈\t]/g, (c) => SUBST[c])) {
    const ch = ch0;
    const c = ch.codePointAt(0)!;
    if (c >= 32 && c <= 126) out.push(c);
    else if (EXTRA[ch]) out.push(EXTRA[ch][0]);
    else if (c >= 0xa0 && c <= 0xff) out.push(c); // Latin-1 = WinAnsi sur cette plage
    else { const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const b = base.codePointAt(0) ?? 63; out.push(b >= 32 && b <= 126 ? b : 63); }
  }
  return out;
}
const BYTE_WIDTH = (() => {
  const reg = new Map<number, number>(); const bold = new Map<number, number>();
  for (const [, [code, r, b]] of Object.entries(EXTRA)) { reg.set(code, r); bold.set(code, b); }
  return { reg, bold };
})();
function widthOf(text: string, size: number, bold = false): number {
  let w = 0;
  for (const b of encode(text)) {
    if (b >= 32 && b <= 126) w += (bold ? W_BOLD : W_REG)[b - 32];
    else {
      const m = (bold ? BYTE_WIDTH.bold : BYTE_WIDTH.reg).get(b);
      if (m) w += m;
      else { const base = String.fromCharCode(b).normalize('NFD').charCodeAt(0); w += base >= 32 && base <= 126 ? (bold ? W_BOLD : W_REG)[base - 32] : 556; }
    }
  }
  return (w * size) / 1000;
}
/** Chaîne PDF littérale, en ASCII pur. */
function pdfString(text: string): string {
  return '(' + encode(text).map((b) => (b === 40 || b === 41 || b === 92 ? '\\' + String.fromCharCode(b) : b < 32 || b > 126 ? '\\' + b.toString(8).padStart(3, '0') : String.fromCharCode(b))).join('') + ')';
}
/** Coupe un texte en lignes d'au plus maxW points. */
function wrap(text: string, size: number, maxW: number, bold = false): string[] {
  const words = text.split(/\s+/).filter(Boolean); const lines: string[] = []; let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (widthOf(t, size, bold) <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
    while (widthOf(cur, size, bold) > maxW && cur.length > 1) { let i = cur.length - 1; while (i > 1 && widthOf(cur.slice(0, i), size, bold) > maxW) i--; lines.push(cur.slice(0, i)); cur = cur.slice(i); }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}
/** Chaîne de métadonnées (titre) en UTF-16BE hexadécimal : accents et tirets exacts dans tous les lecteurs. */
function utf16(text: string): string {
  let h = 'FEFF';
  for (let i = 0; i < text.length; i++) h += text.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${h}>`;
}
const num = (n: number) => String(Math.round(n * 100) / 100);

/* ------------------------------ Mise en page ------------------------------ */

const PAGE_W = 595.28, PAGE_H = 841.89, M = 42;

class Pages {
  pages: string[][] = [[]];
  y = PAGE_H - M;
  get ops() { return this.pages[this.pages.length - 1]; }
  need(h: number) { if (this.y - h < M + 24) { this.pages.push([]); this.y = PAGE_H - M; } }
  text(x: number, y: number, s: string, size: number, bold = false, gray = 0) {
    this.ops.push(`${gray ? `${num(gray)} g ` : '0 g '}BT /${bold ? 'F2' : 'F1'} ${num(size)} Tf ${num(x)} ${num(y)} Td ${pdfString(s)} Tj ET`);
  }
  line(x1: number, y1: number, x2: number, y2: number, w = 0.5, gray = 0.75) { this.ops.push(`${num(gray)} G ${num(w)} w ${num(x1)} ${num(y1)} m ${num(x2)} ${num(y2)} l S`); }
  box(x: number, y: number, s: number, checked: boolean) {
    this.ops.push(`0.35 G 0.9 w ${num(x)} ${num(y)} ${num(s)} ${num(s)} re S`);
    if (checked) this.ops.push(`0.2 G 1.2 w ${num(x + 2)} ${num(y + s / 2)} m ${num(x + s / 2.4)} ${num(y + 2)} l ${num(x + s - 1.5)} ${num(y + s - 1.5)} l S`);
  }
}

export interface GroceryPdfOptions { generatedAt?: Date }

/** Construit le PDF de la liste (lignes groupées par rayon, cases cochées, repas sans ingrédients). */
export function groceryPdf(plan: NutritionPlanRecord, g: GroceryList, opts: GroceryPdfOptions = {}): Uint8Array {
  const P = new Pages(); const W = PAGE_W - 2 * M;
  const at = opts.generatedAt || new Date();
  const done = g.lines.filter((l) => l.checked).length;
  // En-tête
  for (const t of wrap(`Épicerie — ${plan.name}`, 17, W, true)) { P.text(M, P.y - 17, t, 17, true); P.y -= 21; }
  P.text(M, P.y - 10, `${formatDayShort(plan.startDate)} au ${formatDayShort(plan.endDate)} · ${g.lines.length} article${g.lines.length > 1 ? 's' : ''} · ${done} déjà disponible${done > 1 ? 's' : ''} ou acheté${done > 1 ? 's' : ''}`, 10, false, 0.35);
  P.y -= 16;
  P.text(M, P.y - 9, `Liste du ${at.toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' })} · HYBRID 2027`, 9, false, 0.45);
  P.y -= 22;
  const row = (name: string, qty: string, checked: boolean, note?: string) => {
    const qW = widthOf(qty, 11, true); const nameW = W - 22 - qW - 12;
    const lines = wrap(name, 11, Math.max(80, nameW));
    const h = lines.length * 14 + (note ? 11 : 0) + 6;
    P.need(h);
    const top = P.y;
    P.box(M, top - 12, 10, checked);
    lines.forEach((t, i) => P.text(M + 20, top - 10 - i * 14, t, 11, false, checked ? 0.5 : 0));
    P.text(M + W - qW, top - 10, qty, 11, true, checked ? 0.5 : 0);
    if (note) P.text(M + 20, top - 10 - lines.length * 14 + 1, note, 8, false, 0.45);
    P.y = top - h;
    P.line(M + 20, P.y + 2, M + W, P.y + 2, 0.4, 0.86);
  };
  for (const c of GROCERY_CATEGORIES) {
    const ls = g.lines.filter((l) => l.category === c);
    if (!ls.length) continue;
    P.need(44); P.y -= 6;
    P.text(M, P.y - 12, `${GROCERY_CATEGORY_LABELS[c]} (${ls.length})`, 12.5, true);
    P.y -= 20; P.line(M, P.y + 3, M + W, P.y + 3, 0.8, 0.55);
    for (const l of ls) {
      const qty = l.quantity === null ? 'à préciser' : `${l.display}${l.unknownQty ? ' + à préciser' : ''}`;
      row(l.name, qty, !!l.checked, l.mixedUnits ? 'unités différentes : ligne séparée' : undefined);
    }
  }
  if (g.incomplete.length) {
    P.need(44); P.y -= 6;
    P.text(M, P.y - 12, 'À prévoir vous-même (repas sans ingrédients listés)', 12.5, true);
    P.y -= 20; P.line(M, P.y + 3, M + W, P.y + 3, 0.8, 0.55);
    for (const i of g.incomplete) row(`${i.name} (${formatDayShort(i.date)})`, '', false);
  }
  // Pied de page
  const n = P.pages.length;
  P.pages.forEach((ops, i) => { const s = `HYBRID 2027 · page ${i + 1} / ${n}`; ops.push(`0.5 g BT /F1 8 Tf ${num(PAGE_W - M - widthOf(s, 8))} ${num(M - 14)} Td ${pdfString(s)} Tj ET`); });
  return assemble(P.pages, `Épicerie — ${plan.name}`, at);
}

/* ------------------------------ Assemblage ------------------------------ */

function assemble(pages: string[][], title: string, at: Date): Uint8Array {
  const objs: string[] = [];
  const add = (body: string) => { objs.push(body); return objs.length; };
  const catalog = add(''); const pagesObj = add('');
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids: number[] = [];
  for (const ops of pages) {
    const stream = ops.join('\n');
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${num(PAGE_W)} ${num(PAGE_H)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${content} 0 R >>`));
  }
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  const d = (x: number) => String(x).padStart(2, '0');
  const date = `D:${at.getUTCFullYear()}${d(at.getUTCMonth() + 1)}${d(at.getUTCDate())}${d(at.getUTCHours())}${d(at.getUTCMinutes())}${d(at.getUTCSeconds())}Z`;
  const info = add(`<< /Title ${utf16(title)} /Producer (HYBRID 2027) /CreationDate (${date}) >>`);
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((body, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}

/** Nom de fichier lisible et sûr. */
export function groceryPdfName(plan: NutritionPlanRecord): string {
  const slug = plan.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'menu';
  return `epicerie-${plan.startDate}-${slug}.pdf`;
}
