import writeXlsxFile, { type Row } from 'write-excel-file/browser';
import type { AggregatorLog } from '@/types/api';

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

export function exportRowsToExcel(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
  sheetName = 'Report',
): void {
  const headerRow: Row = headers.map((h) => ({
    value: h,
    fontWeight: 'bold',
  }));

  const dataRows: Row[] = rows.map((row) =>
    row.map((cell) => {
      if (typeof cell === 'number' && Number.isFinite(cell)) {
        return { type: Number, value: cell };
      }
      if (typeof cell === 'boolean') {
        return { type: Boolean, value: cell };
      }
      return { type: String, value: cell === null || cell === undefined ? '' : String(cell) };
    }),
  );

  const columns = headers.map((header, colIdx) => {
    const maxLen = rows.reduce((acc, row) => {
      const val = row[colIdx];
      return Math.max(acc, String(val ?? '').length);
    }, header.length);
    return { width: Math.min(48, Math.max(12, maxLen + 3)) };
  });

  const targetFilename = filename.replace(/\.csv$/i, '.xlsx');
  const finalName = targetFilename.endsWith('.xlsx') ? targetFilename : `${targetFilename}.xlsx`;
  void writeXlsxFile([headerRow, ...dataRows], {
    columns,
    sheet: sheetName,
  }).toFile(finalName);
}

export interface FarmerDirectoryRecord {
  farmerId: string;
  publicId?: string;
  firstName: string;
  lastName: string;
  phone: string;
  farmName?: string;
  farmLocation: string;
  zone: string;
  primaryCrops: string[];
  preferredLanguage: string;
  status: 'verified' | 'log-derived';
  createdAt: string;
}

export function mergeFarmersWithLogs(
  farmers: FarmerDirectoryRecord[],
  logs: AggregatorLog[],
  defaultZone = 'Nigeria',
): FarmerDirectoryRecord[] {
  const map = new Map<string, FarmerDirectoryRecord>();

  for (const farmer of farmers) {
    const key = normalizeNigerianPhone(farmer.phone);
    map.set(key, { ...farmer, phone: key });
  }

  for (const log of logs) {
    const key = normalizeNigerianPhone(log.farmerPhone);
    if (!key) continue;

    const existing = map.get(key);
    if (existing) {
      if (log.category && !existing.primaryCrops.includes(log.category)) {
        existing.primaryCrops = [...existing.primaryCrops, log.category];
      }
      continue;
    }

    map.set(key, {
      farmerId: `log-${key}`,
      firstName: 'Farm Partner',
      lastName: key.slice(-4),
      phone: key,
      farmLocation: defaultZone,
      zone: defaultZone,
      primaryCrops: log.category ? [log.category] : [],
      preferredLanguage: 'en',
      status: 'log-derived',
      createdAt: log.createdAt,
    });
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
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
