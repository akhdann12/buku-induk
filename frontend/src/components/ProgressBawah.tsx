"use client";

/** Bilah progres tetap di paling bawah layar, dipakai saat menyimpan data dalam jumlah besar. */
export default function ProgressBawah({ judul, selesai, total }: { judul: string; selesai: number; total: number }) {
  const persen = total > 0 ? Math.min(100, Math.round((selesai / total) * 100)) : 0;
  return (
    <div className="fixed bottom-0 inset-x-0 z-[80] bg-white border-t border-gray-300 shadow-[0_-4px_16px_rgba(0,0,0,0.12)]" role="status" aria-live="polite">
      <div className="max-w-3xl mx-auto px-6 py-3">
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <i className="fa-solid fa-spinner animate-spin text-[#1e3a8a]" /> {judul}
          </p>
          <p className="text-sm font-semibold text-gray-700">
            {selesai} / {total} <span className="text-[#1e3a8a]">({persen}%)</span>
          </p>
        </div>
        <div className="h-2.5 w-full bg-gray-200 rounded-full overflow-hidden">
          <div className="h-full bg-[#1e3a8a] rounded-full transition-all duration-300" style={{ width: `${persen}%` }} />
        </div>
      </div>
    </div>
  );
}
