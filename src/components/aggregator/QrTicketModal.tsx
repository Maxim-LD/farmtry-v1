import { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Download, QrCode } from 'lucide-react';
import QRCode from 'qrcode';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { formatDateTime, formatWeightKg } from '@/lib/format';
import type { AggregatorLog } from '@/types/api';

interface QrTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  log: AggregatorLog | null;
}

export function QrTicketModal({ isOpen, onClose, log }: QrTicketModalProps) {
  const { showToast } = useToast();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState(false);

  const qrValue = log ? log.qrPayload || log.id : '';

  useEffect(() => {
    if (!isOpen || !qrValue) return;
    let active = true;
    setQrError(false);

    QRCode.toDataURL(qrValue, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F2A1A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrError(true);
      });

    return () => {
      active = false;
    };
  }, [isOpen, qrValue]);

  if (!log) return null;

  const isWaste = log.pipeline.trim().toLowerCase() === 'waste';

  const handleCopy = () => {
    navigator.clipboard?.writeText(qrValue);
    showToast('QR ticket code copied for buyer or driver verification.', 'success');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Dispatch & Collection QR Ticket"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-leaf/30 bg-brand-light px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#164225]">
            <QrCode className="h-4 w-4" />
            <span>Share with Buyer / Driver for Delivery Scan</span>
          </div>
          <Badge tone={isWaste ? 'gold' : 'green'}>
            {isWaste ? 'Agro-Waste' : 'Fresh Produce'}
          </Badge>
        </div>

        {/* Scannable ISO QR Code */}
        <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-5">
          {qrDataUrl && !qrError ? (
            <img
              src={qrDataUrl}
              alt={`Scannable QR Ticket ${qrValue}`}
              className="h-48 w-48 rounded-lg border border-slate-100 bg-white p-1.5"
            />
          ) : (
            <div className="flex h-48 w-48 items-center justify-center rounded-lg border border-slate-100 bg-slate-50 text-xs text-slate-400">
              {qrError ? 'Could not generate QR preview' : 'Generating QR code...'}
            </div>
          )}

          <div className="mt-4 w-full rounded-xl bg-slate-50 px-3 py-2.5 text-center">
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Collection Ticket Code
            </p>
            <p className="mt-0.5 break-all font-mono text-xs font-bold text-[#164225]">{qrValue}</p>
          </div>
        </div>

        {/* Batch Summary */}
        <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
          <div>
            <dt className="text-slate-400">Commodity</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">{log.category}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Net Weight</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">
              {formatWeightKg(log.weightKg)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">Farmer Phone</dt>
            <dd className="mt-0.5 font-medium text-slate-800">{log.farmerPhone}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Condition / Status</dt>
            <dd className="mt-0.5 font-medium capitalize text-slate-800">
              {log.condition} • {log.status}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-slate-400">Logged At</dt>
            <dd className="mt-0.5 font-medium text-slate-800">{formatDateTime(log.createdAt)}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap justify-end gap-2">
          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download={`farmtry-qr-${qrValue.slice(0, 8)}.png`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download QR</span>
            </a>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            leftIcon={<Copy className="h-3.5 w-3.5" />}
          >
            Copy Code
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={onClose}
            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
          >
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
