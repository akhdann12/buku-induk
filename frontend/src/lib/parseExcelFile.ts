import * as XLSX from "xlsx";

export interface ParsedSheet {
  headers: string[];
  rows: Record<string, unknown>[];
  sheetName: string;
}

export async function parseExcelFile(file: File): Promise<ParsedSheet> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: "" });
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  return { headers, rows, sheetName };
}

/** Baca sheet pertama apa adanya sebagai baris-baris mentah (tanpa menganggap baris pertama sebagai header). */
export async function bacaBarisMentah(file: File): Promise<unknown[][]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: "" });
}

/** Ambil ID spreadsheet (dan gid tab, kalau ada) dari link Google Sheets. */
export function bacaLinkGoogleSheets(url: string): { id: string; gid: string | null } | null {
  const m = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (!m) return null;
  const gid = url.match(/[?&#]gid=(\d+)/)?.[1] ?? null;
  return { id: m[1], gid };
}

/**
 * Baca Google Spreadsheet lewat link. Spreadsheet harus dibagikan dengan akses
 * "Siapa saja yang memiliki link" (minimal Pelihat). Kalau browser/Google menolak
 * (akses privat atau diblokir CORS), lempar error dan operator diminta mengunduh sebagai .xlsx.
 */
export async function parseGoogleSheets(url: string): Promise<ParsedSheet> {
  const info = bacaLinkGoogleSheets(url.trim());
  if (!info) throw new Error("LINK_TIDAK_VALID");
  const endpoint =
    `https://docs.google.com/spreadsheets/d/${info.id}/gviz/tq?tqx=out:csv` + (info.gid ? `&gid=${info.gid}` : "");
  const res = await fetch(endpoint);
  if (!res.ok) throw new Error("AKSES_DITOLAK");
  const csv = await res.text();
  // Halaman login Google dikembalikan sebagai HTML kalau spreadsheet masih privat.
  if (csv.trimStart().startsWith("<")) throw new Error("AKSES_DITOLAK");
  const workbook = XLSX.read(csv, { type: "string", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], { defval: "" });
  return { headers: rows.length > 0 ? Object.keys(rows[0]) : [], rows, sheetName: "Google Sheets" };
}

/** Unduh file .xlsx berisi header kolom saja, dipakai untuk template import nilai. */
export function unduhTemplateExcel(namaFile: string, headers: string[], contohBaris?: Record<string, string>[]) {
  const data = contohBaris && contohBaris.length > 0 ? contohBaris : [Object.fromEntries(headers.map((h) => [h, ""]))];
  const worksheet = XLSX.utils.json_to_sheet(data, { header: headers });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Template");
  XLSX.writeFile(workbook, namaFile);
}

export interface SheetExcel {
  nama: string;
  headers: string[];
  rows: Record<string, string | number>[];
  /** lebar kolom (karakter), opsional */
  lebar?: number[];
}

/** Unduh .xlsx dengan beberapa sheet. Sheet pertama = yang dibaca importer, jadi taruh data utama di urutan pertama. */
export function unduhExcelBanyakSheet(namaFile: string, sheets: SheetExcel[]) {
  const workbook = XLSX.utils.book_new();
  for (const s of sheets) {
    const data = s.rows.length > 0 ? s.rows : [Object.fromEntries(s.headers.map((h) => [h, ""]))];
    const ws = XLSX.utils.json_to_sheet(data, { header: s.headers });
    ws["!cols"] = s.headers.map((h, i) => ({ wch: s.lebar?.[i] ?? Math.max(10, Math.min(34, h.length + 4)) }));
    XLSX.utils.book_append_sheet(workbook, ws, s.nama.replace(/[\\/?*[\]:]/g, "-").slice(0, 31));
  }
  XLSX.writeFile(workbook, namaFile);
}
