interface BrandMarkProps {
  tone?: 'lime' | 'red' | 'mono';
  size?: 'sm' | 'md';
}

export function BrandMark({ tone = 'lime', size = 'md' }: BrandMarkProps) {
  const colorClass =
    tone === 'red'
      ? 'text-[var(--red)]'
      : tone === 'mono'
      ? 'text-[var(--fg)]'
      : 'text-[var(--lime)]';
  const dimClass = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`${dimClass} ${colorClass} shrink-0`}
      fill="none"
    >
      <path
        d="M12 2V22M2 12H22M4.93 4.93L19.07 19.07M19.07 4.93L4.93 19.07"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
