// Dipakai untuk mencocokkan baris import (Dapodik / Nilai) ke data siswa yang sudah ada,
// meski penulisan nama sedikit beda format (spasi ganda, huruf besar/kecil, gelar, dst).

export function normalizeName(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // hilangkan diakritik
    .replace(/[^a-z0-9\s]/g, "") // hilangkan tanda baca
    .replace(/\s+/g, " ")
    .trim();
}

// Levenshtein distance sederhana, cukup untuk nama siswa (pendek)
export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return dp[n];
}

// skor 0..1, 1 = identik
export function similarity(a: string, b: string): number {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const dist = levenshtein(na, nb);
  const maxLen = Math.max(na.length, nb.length);
  return 1 - dist / maxLen;
}

export interface MatchCandidate {
  id: string;
  nama: string;
  nisn?: string;
}

export interface MatchResult {
  match: MatchCandidate | null;
  score: number;
  method: "nisn" | "nama_exact" | "nama_mirip" | "tidak_ditemukan";
}

// Ambang batas kemiripan nama supaya bisa dianggap "cocok otomatis"
export const AMBANG_KEMIRIPAN_NAMA = 0.82;

export function cariKandidatTerbaik(
  targetNama: string,
  targetNisn: string | undefined,
  daftar: MatchCandidate[]
): MatchResult {
  if (targetNisn) {
    const byNisn = daftar.find((d) => d.nisn && d.nisn.trim() === targetNisn.trim());
    if (byNisn) return { match: byNisn, score: 1, method: "nisn" };
  }

  let best: MatchCandidate | null = null;
  let bestScore = 0;
  for (const cand of daftar) {
    const score = similarity(targetNama, cand.nama);
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  if (best && bestScore === 1) return { match: best, score: 1, method: "nama_exact" };
  if (best && bestScore >= AMBANG_KEMIRIPAN_NAMA) {
    return { match: best, score: bestScore, method: "nama_mirip" };
  }
  return { match: null, score: bestScore, method: "tidak_ditemukan" };
}
