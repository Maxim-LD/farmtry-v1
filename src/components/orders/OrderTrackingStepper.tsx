import { Check, Clock, MapPin, PackageCheck, Truck, Warehouse, XCircle } from 'lucide-react';
import { formatDateTime } from '@/lib/format';
import type { OrderTrackingEvent } from '@/types/api';

export const ORDER_TRACKING_STAGES = [
  { key: 'confirmed', label: 'Order Confirmed', icon: Check },
  { key: 'processing', label: 'Order Processed', icon: PackageCheck },
  { key: 'arrived_at_warehouse', label: 'Arrived at Warehouse', icon: Warehouse },
  { key: 'dispatched', label: 'Order Dispatched', icon: Truck },
  { key: 'in_transit', label: 'Order In Transit', icon: MapPin },
  { key: 'delivered', label: 'Order Delivered', icon: Check },
] as const;

export function formatOrderStatusLabel(status: string): string {
  const found = ORDER_TRACKING_STAGES.find((s) => s.key === status.toLowerCase());
  if (found) return found.label;
  return status.replace(/_/g, ' ');
}

interface OrderTrackingStepperProps {
  status: string;
  trackingHistory?: OrderTrackingEvent[];
  compact?: boolean;
}

export function OrderTrackingStepper({
  status,
  trackingHistory,
  compact = false,
}: OrderTrackingStepperProps) {
  const normalizedStatus = status.toLowerCase();
  const isCancelled = normalizedStatus === 'cancelled';
  const currentIdx = ORDER_TRACKING_STAGES.findIndex((s) => s.key === normalizedStatus);

  const eventMap = new Map<string, OrderTrackingEvent>();
  if (trackingHistory) {
    for (const evt of trackingHistory) {
      eventMap.set(evt.status.toLowerCase(), evt);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
          Delivery Progress
        </p>
        {isCancelled ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
            <XCircle className="h-3.5 w-3.5" />
            Order Cancelled
          </span>
        ) : normalizedStatus === 'pending' ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
            <Clock className="h-3.5 w-3.5" />
            Awaiting Confirmation
          </span>
        ) : (
          <span className="text-[11px] font-semibold text-brand-primary">
            Stage {Math.max(1, currentIdx + 1)} of {ORDER_TRACKING_STAGES.length}
          </span>
        )}
      </div>

      {!isCancelled && (
        <div
          className={`grid gap-2.5 ${
            compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
          }`}
        >
          {ORDER_TRACKING_STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const isCompleted = currentIdx >= idx;
            const isCurrent = currentIdx === idx;
            const matchedEvent = eventMap.get(stage.key);

            return (
              <div
                key={stage.key}
                className={`relative flex min-w-0 flex-col justify-between rounded-lg border p-2.5 transition-colors ${
                  isCurrent
                    ? 'border-brand-primary bg-white shadow-2xs ring-1 ring-brand-primary/20'
                    : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : 'border-slate-200/70 bg-white/70 opacity-70'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isCompleted
                        ? 'bg-brand-primary text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 break-words text-[11px] font-semibold leading-tight text-slate-800">
                    {stage.label}
                  </span>
                </div>
                {matchedEvent?.timestamp && !compact && (
                  <p className="mt-1.5 text-[10px] text-slate-500">
                    {formatDateTime(matchedEvent.timestamp)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {trackingHistory && trackingHistory.length > 0 && (
        <div className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Tracking Updates
          </p>
          <div className="space-y-1.5">
            {[...trackingHistory].reverse().map((evt, index) => (
              <div
                key={`${evt.status}-${evt.timestamp}-${index}`}
                className="flex flex-wrap items-start justify-between gap-2 text-[11px] text-slate-600"
              >
                <div>
                  <span className="font-semibold text-slate-900">
                    {evt.label || formatOrderStatusLabel(evt.status)}
                  </span>
                  {evt.location && (
                    <span className="text-slate-500"> &bull; {evt.location}</span>
                  )}
                  {evt.note && <p className="text-[11px] text-slate-500">{evt.note}</p>}
                </div>
                <span className="shrink-0 text-[10px] text-slate-400">
                  {formatDateTime(evt.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
