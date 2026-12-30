export const DEFAULT_PLATFORM_FEE_PERCENT = 5;

export function calculatePlatformFee(
  subtotal: number,
  ratePercent: number = DEFAULT_PLATFORM_FEE_PERCENT,
): number {
  if (!Number.isFinite(subtotal) || subtotal <= 0 || !Number.isFinite(ratePercent) || ratePercent <= 0) {
    return 0;
  }
  return Math.round((subtotal * ratePercent) / 100);
}

export function formatNgn(amount: number | undefined | null): string {
  const safeValue = typeof amount === 'number' && !Number.isNaN(amount) ? amount : 0;
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(safeValue);
}

export function formatWeightKg(weightKg: number | undefined | null): string {
  const safeValue = typeof weightKg === 'number' && !Number.isNaN(weightKg) ? weightKg : 0;
  return `${new Intl.NumberFormat('en-NG', { maximumFractionDigits: 1 }).format(safeValue)} kg`;
}

export function formatDate(isoString: string | undefined | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDateTime(isoString: string | undefined | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getDisplayName(user: {
  firstName?: string;
  lastName?: string;
  email?: string;
  publicId?: string;
} | null): string {
  if (!user) return 'Guest';
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return full || user.email || user.publicId || 'User';
}

export function normalizeNigerianPhone(raw: string): string {
  const cleaned = raw.replace(/[\s()-]/g, '').trim();
  if (!cleaned) return '';
  if (/^[789][01]\d{8}$/.test(cleaned)) {
    return `0${cleaned}`;
  }
  return cleaned;
}

export function formatShortRef(prefix: string, rawId?: string | null): string {
  if (!rawId) return '—';
  const clean = rawId.trim();
  if (!clean) return '—';
  return `${prefix}-${clean.slice(-6).toUpperCase()}`;
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

export function resolveMediaUrl(rawUrl?: string | null): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  if (/^(https?:|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  const apiBase =
    (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ||
    'http://localhost:5001/api/v1';
  const origin = apiBase.replace(/\/api\/v\d+\/?$/i, '').replace(/\/+$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${origin}${path}`;
}
