import type { Tingkat } from "./templateMapel";

/** Susunan mapel template yang pernah dibuat untuk satu angkatan + tingkat + jurusan + semester. */
export interface TemplateTersimpan {
  angkatan: number;
  tingkat: Tingkat;
  jurusan: string;
  semester: number;
  mapel: string[];
  diperbarui?: string;
}

export type PetaTemplate = Record<string, TemplateTersimpan>;

export const kunciTemplate = (angkatan: number, tingkat: Tingkat, jurusan: string, semester: number) =>
  `${angkatan}|${tingkat}|${jurusan.trim().toUpperCase()}|${semester}`;

const sama = (a: string[], b: string[]) => a.length === b.length && a.every((m, i) => m === b[i]);

/**
 * Rekomendasi = template kelas LAIN di tingkat yang sama (mis. XII TKJ memakai XII RPL).
 * Tingkat lain tidak pernah direkomendasikan: kelas XI TKJ baru dapat rekomendasi setelah ada template kelas XI lain.
 * Urutan: angkatan & semester sama -> semester sama -> angkatan sama -> sisanya (terbaru dulu). Susunan identik digabung.
 */
export function rekomendasiTemplate(
  semua: PetaTemplate,
  ctx: { angkatan: number; tingkat: Tingkat; jurusan: string; semester: number }
): TemplateTersimpan[] {
  const kunciSendiri = kunciTemplate(ctx.angkatan, ctx.tingkat, ctx.jurusan, ctx.semester);
  const skor = (t: TemplateTersimpan) => (t.semester === ctx.semester ? 2 : 0) + (t.angkatan === ctx.angkatan ? 1 : 0);
  const kandidat = Object.entries(semua)
    .filter(([k, t]) => k !== kunciSendiri && t.tingkat === ctx.tingkat && t.mapel.length > 0)
    .map(([, t]) => t)
    .sort((a, b) => skor(b) - skor(a) || (b.diperbarui ?? "").localeCompare(a.diperbarui ?? ""));
  const hasil: TemplateTersimpan[] = [];
  for (const t of kandidat) if (!hasil.some((h) => sama(h.mapel, t.mapel))) hasil.push(t);
  return hasil.slice(0, 4);
}
