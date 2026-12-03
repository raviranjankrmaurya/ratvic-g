export function SectionHeader({
  eyebrow,
  title,
  description,
  rightSlot,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-[#26313B] pb-6 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">{eyebrow}</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#E8EDF2] sm:text-3xl">
          {title}
        </h2>
        {description && (
          <p className="mt-2 text-sm leading-relaxed text-[#94A3B8] sm:text-base">{description}</p>
        )}
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}
