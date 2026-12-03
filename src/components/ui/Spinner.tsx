import { Loader2 } from 'lucide-react';

export function Spinner({
  size = 'md',
  label,
}: {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}) {
  const sizeClass = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-8 w-8' : 'h-6 w-6';
  return (
    <div className="inline-flex flex-col items-center gap-2 text-brand-primary">
      <Loader2 className={`${sizeClass} animate-spin`} />
      {label && <span className="text-sm font-medium text-slate-600">{label}</span>}
    </div>
  );
}
