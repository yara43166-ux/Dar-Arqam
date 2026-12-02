interface StudentCodeBadgeProps {
  code?: string | null;
  size?: 'xs' | 'sm';
  className?: string;
}

export function StudentCodeBadge({
  code,
  size = 'xs',
  className = '',
}: StudentCodeBadgeProps) {
  const trimmed = code?.trim();
  if (!trimmed) {
    return null;
  }

  const sizeClasses =
    size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-1.5 py-0.5 text-[11px]';

  return (
    <span
      dir="ltr"
      title={`كود الطالب: ${trimmed}`}
      className={`inline-flex items-center rounded-md border border-[#E5DEC9] bg-[#FCF8EE] font-mono font-extrabold text-[#07552F] leading-none shrink-0 ${sizeClasses} ${className}`}
    >
      {trimmed}
    </span>
  );
}
