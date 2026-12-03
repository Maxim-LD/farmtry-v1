import type { ReactNode } from 'react';

type BadgeTone = 'green' | 'gold' | 'neutral' | 'red' | 'blue';

const toneClasses: Record<BadgeTone, string> = {
  green: 'bg-brand-light text-brand-primary border-brand-leaf/30',
  gold: 'bg-amber-50 text-amber-800 border-brand-gold/40',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  blue: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Always displays the backend publicId (e.g., AGG-OO-0842, BUY-LG-0021)
 * instead of raw MongoDB ObjectIds, per FRONTEND_HANDOFF_GUIDE.md.
 */
export function PublicIdBadge({ publicId }: { publicId?: string | null }) {
  if (!publicId) return null;
  return (
    <Badge tone="green" className="font-mono tracking-tight">
      ID: {publicId}
    </Badge>
  );
}
