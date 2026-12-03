import { normalizeNigerianPhone } from '@/lib/format';
import type { AggregatorLog } from '@/types/api';

export interface StoredFarmerRecord {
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

function getStorageKey(userId?: string | null): string {
  return `farmtry_aggregator_farmers_${userId || 'default'}`;
}

export function getStoredFarmers(userId?: string | null): StoredFarmerRecord[] {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredFarmerRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveOnboardedFarmer(
  userId: string | undefined | null,
  record: StoredFarmerRecord,
): void {
  const existing = getStoredFarmers(userId);
  const normalizedPhone = normalizeNigerianPhone(record.phone);
  const filtered = existing.filter(
    (item) => normalizeNigerianPhone(item.phone) !== normalizedPhone,
  );
  const next = [{ ...record, phone: normalizedPhone }, ...filtered];
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(next));
  } catch {
    // Ignore quota errors in restricted storage modes
  }
}

export function mergeFarmersWithLogs(
  stored: StoredFarmerRecord[],
  logs: AggregatorLog[],
  defaultZone = 'Nigeria',
): StoredFarmerRecord[] {
  const map = new Map<string, StoredFarmerRecord>();

  for (const farmer of stored) {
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
