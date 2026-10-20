"use client";

function Dot({ show }: { show: boolean }) {
  if (!show) return null;
  return <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" title="Kolom ini masih kosong" />;
}

interface BaseProps {
  label: string;
  value: string | null | undefined;
  onChange: (v: string) => void;
  kosong?: boolean;
  placeholder?: string;
  type?: string;
}

export function TextField({ label, value, onChange, kosong, placeholder, type = "text" }: BaseProps) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-600 flex items-center gap-1.5 mb-1">
        {label} <Dot show={!!kosong} />
      </label>
      <input
        type={type}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full text-sm border border-gray-300 rounded-md px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
      />
    </div>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  kosong,
}: BaseProps & { options: string[] }) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-600 flex items-center gap-1.5 mb-1">
        {label} <Dot show={!!kosong} />
      </label>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="w-full text-sm border border-gray-300 rounded-md px-3 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
      >
        <option value="">— Pilih —</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

export function TextAreaField({ label, value, onChange, kosong }: BaseProps) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-600 flex items-center gap-1.5 mb-1">
        {label} <Dot show={!!kosong} />
      </label>
      <textarea
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="w-full text-sm border border-gray-300 rounded-md px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
      />
    </div>
  );
}

export function SectionCard({
  id,
  title,
  description,
  disorot,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  disorot?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={`bg-white rounded-lg border shadow-sm p-6 scroll-mt-20 transition-colors ${
        disorot ? "border-blue-300 ring-1 ring-blue-100" : "border-gray-200"
      }`}
    >
      <div className="flex items-center gap-2">
        <h3 className="font-bold text-gray-800">{title}</h3>
        {disorot && (
          <span className="text-[9px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded-full uppercase tracking-wide">
            Ada perubahan
          </span>
        )}
      </div>
      {description && <p className="text-xs text-gray-500 mt-0.5 mb-4">{description}</p>}
      <div className={description ? "" : "mt-4"}>{children}</div>
    </section>
  );
}
