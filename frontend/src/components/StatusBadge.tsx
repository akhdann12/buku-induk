import { StatusSiswa } from "@/types/siswa";

const STYLE: Record<StatusSiswa, { label: string; className: string }> = {
  aktif: { label: "Aktif", className: "bg-green-100 text-green-700 border-green-200" },
  lulus: { label: "Lulus", className: "bg-blue-100 text-blue-700 border-blue-200" },
  pindah: { label: "Pindah", className: "bg-purple-100 text-purple-700 border-purple-200" },
  putus_sekolah: { label: "Putus Sekolah", className: "bg-red-100 text-red-700 border-red-200" },
  dikeluarkan: { label: "Dikeluarkan", className: "bg-rose-100 text-rose-800 border-rose-300" },
};

export default function StatusBadge({ status }: { status: StatusSiswa }) {
  const s = STYLE[status];
  return (
    <span className={`inline-block border px-2 py-0.5 rounded text-[10px] font-semibold ${s.className}`}>
      {s.label}
    </span>
  );
}

export function FieldLabel({
  label,
  kosong,
  required,
}: {
  label: string;
  kosong: boolean;
  required?: boolean;
}) {
  return (
    <label className="text-xs font-medium text-gray-600 flex items-center gap-1.5 mb-1">
      {label}
      {required && kosong && (
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Kolom ini masih kosong" />
      )}
    </label>
  );
}
