import { useState, type ChangeEvent } from 'react';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { ApiClientError, api } from '@/lib/api';
import { resolveMediaUrl } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';

export interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: 'kyc' | 'logs' | 'listings' | 'general';
  allowPdf?: boolean;
  captureEnvironment?: boolean;
  helperText?: string;
}

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export function ImageUploadField({
  label,
  value,
  onChange,
  folder,
  allowPdf = false,
  captureEnvironment = false,
  helperText,
}: ImageUploadFieldProps) {
  const { showToast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedName, setUploadedName] = useState('');

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_BYTES) {
      showToast('File size must be 5 MB or less.', 'error');
      return;
    }

    const allowedTypes = allowPdf
      ? ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']
      : ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

    if (file.type && !allowedTypes.includes(file.type.toLowerCase())) {
      showToast(
        allowPdf
          ? 'Please upload a JPG, PNG, WEBP image or PDF document.'
          : 'Please upload a JPG, PNG, or WEBP image.',
        'error',
      );
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('folder', folder);
      formData.append('file', file);

      const res = await api.post<{ url: string }>('/uploads/media', formData);
      if (res.data?.url) {
        onChange(res.data.url);
        setUploadedName(file.name);
        showToast('File uploaded successfully.', 'success');
      }
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to upload file. Please try again.',
        'error',
      );
    } finally {
      setIsUploading(false);
    }
  };

  const resolvedPreview = resolveMediaUrl(value);
  const isPdf = Boolean(value && value.toLowerCase().endsWith('.pdf'));

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-slate-700 sm:text-sm">{label}</label>

      <label
        className={`flex cursor-pointer items-center justify-between rounded-xl border border-dashed px-4 py-3 text-xs font-semibold transition-colors ${
          isUploading
            ? 'border-slate-300 bg-slate-50 text-slate-500 cursor-wait'
            : 'border-brand-primary/40 bg-brand-light text-brand-primary hover:bg-emerald-50'
        }`}
      >
        <span className="flex items-center gap-2 truncate pr-3">
          {isUploading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          ) : (
            <Upload className="h-4 w-4 shrink-0" />
          )}
          <span className="truncate">
            {isUploading
              ? 'Uploading securely...'
              : uploadedName || (value ? 'Replace uploaded file' : `Choose ${allowPdf ? 'JPG, PNG, WEBP, or PDF' : 'JPG, PNG, or WEBP'} (max 5 MB)`)}
          </span>
        </span>
        <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-primary shadow-2xs">
          Browse
        </span>
        <input
          type="file"
          accept={allowPdf ? 'image/jpeg,image/png,image/webp,application/pdf' : 'image/jpeg,image/png,image/webp'}
          capture={captureEnvironment ? 'environment' : undefined}
          disabled={isUploading}
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
      </label>

      {resolvedPreview && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2.5">
          <div className="flex min-w-0 items-center gap-3">
            {isPdf ? (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-700">
                <FileText className="h-5 w-5" />
              </div>
            ) : (
              <img
                src={resolvedPreview}
                alt={label}
                className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
              />
            )}
            <div className="min-w-0 text-xs">
              <p className="truncate font-semibold text-slate-800">
                {uploadedName || 'Uploaded file ready'}
              </p>
              <a
                href={resolvedPreview}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-medium text-brand-primary hover:underline"
              >
                Preview in new tab
              </a>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onChange('');
              setUploadedName('');
            }}
            aria-label="Remove uploaded file"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}

      {helperText && <p className="text-[11px] text-slate-500">{helperText}</p>}
    </div>
  );
}
