import { useMemo, useState, type ChangeEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  LocateFixed,
  QrCode,
  Upload,
} from 'lucide-react';
import { AggregatorKycLock, useAggregatorKyc } from '@/components/aggregator/AggregatorKycLock';
import { QrTicketModal } from '@/components/aggregator/QrTicketModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { getStoredFarmers } from '@/lib/aggregatorFarmersStore';
import { ApiClientError, api } from '@/lib/api';
import { formatWeightKg, normalizeNigerianPhone } from '@/lib/format';
import type { AggregatorLog, CreateAggregatorLogPayload } from '@/types/api';

const PRODUCE_CATEGORIES = [
  'Tomatoes',
  'Leafy Greens',
  'Yam Tubers',
  'Yellow Maize',
  'Cassava Roots',
  'Habanero Peppers',
  'Watermelon',
];

const WASTE_CATEGORIES = [
  'Cassava Peels',
  'Maize Husks',
  'Rice Husk',
  'Cocoa Pods',
  'Palm Kernel Shells',
];

const VERIFIED_PHOTO_PRESETS = [
  {
    label: 'Fresh Tomatoes',
    url: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=80',
  },
  {
    label: 'Leafy Greens',
    url: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
  },
  {
    label: 'Maize & Grains',
    url: 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=800&q=80',
  },
  {
    label: 'Agro-Waste / Peels',
    url: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=800&q=80',
  },
];

function createClientLogId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `log-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getTodayIsoLocal(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export function AggregatorNewLogPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { kycStatus, isKycApproved, isCheckingKyc } = useAggregatorKyc();

  const storedFarmers = useMemo(() => getStoredFarmers(user?.id), [user?.id]);

  const initialPipeline = searchParams.get('pipeline') === 'waste' ? 'waste' : 'fresh-produce';

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [clientLogId, setClientLogId] = useState<string>(() => createClientLogId());

  // Step 1: Batch Details
  const [pipeline, setPipeline] = useState<'fresh-produce' | 'waste'>(initialPipeline);
  const [farmerPhone, setFarmerPhone] = useState(
    () => searchParams.get('farmerPhone') || storedFarmers[0]?.phone || '',
  );
  const [farmerName, setFarmerName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [category, setCategory] = useState(
    initialPipeline === 'waste' ? WASTE_CATEGORIES[0] : PRODUCE_CATEGORIES[0],
  );
  const [weightKg, setWeightKg] = useState('');
  const [condition, setCondition] = useState<'good' | 'fair' | 'damaged'>('good');
  const [moistureLevel, setMoistureLevel] = useState('');
  const [harvestedAt, setHarvestedAt] = useState(() => getTodayIsoLocal());

  // Step 2: Photo & GPS
  const [photoUrl, setPhotoUrl] = useState(
    initialPipeline === 'waste' ? VERIFIED_PHOTO_PRESETS[3].url : VERIFIED_PHOTO_PRESETS[0].url,
  );
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [latitude, setLatitude] = useState('7.3775');
  const [longitude, setLongitude] = useState('3.9470');
  const [gpsStatus, setGpsStatus] = useState<'default' | 'capturing' | 'captured'>('default');

  // Step 3: Confirmation & Submit
  const [confirmed, setConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdLog, setCreatedLog] = useState<AggregatorLog | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const categoryOptions = pipeline === 'waste' ? WASTE_CATEGORIES : PRODUCE_CATEGORIES;

  const handlePipelineChange = (next: 'fresh-produce' | 'waste') => {
    setPipeline(next);
    setCategory(next === 'waste' ? WASTE_CATEGORIES[0] : PRODUCE_CATEGORIES[0]);
    if (next === 'waste') setPhotoUrl(VERIFIED_PHOTO_PRESETS[3].url);
    else setPhotoUrl(VERIFIED_PHOTO_PRESETS[0].url);
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      showToast('Browser geolocation unavailable; using hub default GPS coordinates.', 'info');
      return;
    }
    setGpsStatus('capturing');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(4));
        setLongitude(pos.coords.longitude.toFixed(4));
        setGpsStatus('captured');
        showToast('Live GPS coordinates captured.', 'success');
      },
      () => {
        setGpsStatus('default');
        showToast('Could not access GPS sensor; retained editable coordinates.', 'info');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleLocalFilePreview = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLocalPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const validateStep1 = (): boolean => {
    const phone = normalizeNigerianPhone(farmerPhone);
    if (!/^(?:\+234|234|0)[789][01]\d{8}$/.test(phone)) {
      showToast('Enter a valid Nigerian farmer phone number (e.g. 08031234567).', 'error');
      return false;
    }
    if (category.trim().length < 2) {
      showToast('Select or enter a valid crop or waste category.', 'error');
      return false;
    }
    const parsedWeight = Number(weightKg);
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      showToast('Quantity in kg must be greater than zero.', 'error');
      return false;
    }
    if (moistureLevel.trim()) {
      const m = Number(moistureLevel);
      if (!Number.isFinite(m) || m < 0 || m > 100) {
        showToast('Moisture level must be between 0% and 100%.', 'error');
        return false;
      }
    }
    const parsedDate = new Date(harvestedAt);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() > Date.now() + 60_000) {
      showToast('Harvested date/time cannot be in the future.', 'error');
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    try {
      const parsed = new URL(photoUrl.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Protocol must be http or https');
      }
    } catch {
      showToast('Provide a valid http(s):// Photo URL or pick a preset batch photo.', 'error');
      return false;
    }
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      showToast('Latitude must be between -90 and 90.', 'error');
      return false;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      showToast('Longitude must be between -180 and 180.', 'error');
      return false;
    }
    return true;
  };

  const handleSubmitLog = async () => {
    if (!confirmed) {
      showToast('Please confirm all intake details are accurate before submitting.', 'error');
      return;
    }

    const payload: CreateAggregatorLogPayload = {
      farmerPhone: normalizeNigerianPhone(farmerPhone),
      ...(farmerName.trim() ? { farmerName: farmerName.trim() } : {}),
      ...(farmName.trim() ? { farmName: farmName.trim() } : {}),
      pipeline,
      category: category.trim(),
      weightKg: Number(weightKg),
      condition,
      ...(moistureLevel.trim() ? { moistureLevelPercent: Number(moistureLevel) } : {}),
      clientLogId,
      latitude: Number(latitude),
      longitude: Number(longitude),
      photoUrl: photoUrl.trim(),
      harvestedAt: new Date(harvestedAt).toISOString(),
    };

    setIsSubmitting(true);
    try {
      const res = await api.post<AggregatorLog>('/aggregator/logs', payload);
      setCreatedLog(res.data);
      setStep(4);
      showToast('Field intake verified & logged successfully!', 'success');
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to submit intake log.',
        'error',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForAnother = () => {
    setStep(1);
    setClientLogId(createClientLogId());
    setWeightKg('');
    setConfirmed(false);
    setCreatedLog(null);
    setLocalPreview(null);
    setHarvestedAt(getTodayIsoLocal());
  };

  if (!isCheckingKyc && !isKycApproved) {
    return <AggregatorKycLock kycStatus={kycStatus} actionLabel="harvest or waste logging" />;
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      {/* Header + Back */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => (step > 1 && step < 4 ? setStep((s) => (s - 1) as 1 | 2 | 3) : navigate(-1))}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1E4D2B] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <h1 className="font-heading text-lg font-bold text-[#1E4D2B]">
          {step === 1
            ? pipeline === 'waste'
              ? 'Log Waste'
              : 'Verify Fresh Produce'
            : step === 2
              ? 'Verify Photo & GPS'
              : 'Review & Submit'}
        </h1>

        <span className="text-xs font-semibold text-slate-400">Step {step} of 4</span>
      </div>

      {/* 4-Step Progress Bar matching Figma */}
      <div className="flex items-center justify-between px-4">
        {[1, 2, 3, 4].map((num, idx) => {
          const isDone = step > num || (step === 4 && num === 4);
          const isCurrent = step === num && step < 4;
          return (
            <div key={num} className="flex flex-1 items-center last:flex-none">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                  isDone || isCurrent
                    ? 'bg-[#1E4D2B] text-white'
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                {isDone ? <Check className="h-4 w-4" /> : num}
              </div>
              {idx < 3 && (
                <div
                  className={`mx-2 h-0.5 flex-1 ${step > num ? 'bg-[#1E4D2B]' : 'bg-slate-200'}`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* STEP 1: DETAILS */}
      {step === 1 && (
        <Card className="space-y-5 p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handlePipelineChange('fresh-produce')}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                pipeline === 'fresh-produce' ? 'bg-[#1E4D2B] text-white' : 'text-slate-600'
              }`}
            >
              Fresh Produce (100% Cash)
            </button>
            <button
              type="button"
              onClick={() => handlePipelineChange('waste')}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                pipeline === 'waste' ? 'bg-[#1E4D2B] text-white' : 'text-slate-600'
              }`}
            >
              Agro-Waste (70/30 Split)
            </button>
          </div>

          {storedFarmers.length > 0 && (
            <div className="space-y-1.5">
              <label htmlFor="quick-farmer" className="block text-xs font-semibold text-slate-700">
                Quick-Fill Enrolled Farmer (optional)
              </label>
              <select
                id="quick-farmer"
                value={farmerPhone}
                onChange={(e) => setFarmerPhone(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#1E4D2B] focus:outline-none"
              >
                <option value="">-- Enter phone manually below --</option>
                {storedFarmers.map((f) => (
                  <option key={f.farmerId} value={f.phone}>
                    {f.firstName} {f.lastName} ({f.phone})
                  </option>
                ))}
              </select>
            </div>
          )}

          <Input
            label="Farmer Phone Number"
            type="tel"
            placeholder="08031234567"
            value={farmerPhone}
            onChange={(e) => setFarmerPhone(e.target.value)}
            required
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Farmer Full Name (optional)"
              placeholder="e.g. Bello Ibrahim"
              value={farmerName}
              onChange={(e) => setFarmerName(e.target.value)}
            />
            <Input
              label="Farm / Cooperative Name (optional)"
              placeholder="e.g. Bello Family Farms"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="crop-select" className="block text-sm font-medium text-slate-700">
              {pipeline === 'waste' ? 'Waste Type' : 'Crop Type'}
            </label>
            <select
              id="crop-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#1E4D2B] focus:outline-none"
            >
              {categoryOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Quantity (kg)"
              type="number"
              min={0.5}
              step="0.5"
              placeholder="e.g. 80"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              required
            />
            <Input
              label="Moisture Level % (optional)"
              type="number"
              min={0}
              max={100}
              placeholder="e.g. 12"
              value={moistureLevel}
              onChange={(e) => setMoistureLevel(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-sm font-medium text-slate-700">Quality Grade</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { label: 'Grade A', sub: 'Good', value: 'good' },
                  { label: 'Grade B', sub: 'Fair', value: 'fair' },
                  { label: 'Grade C', sub: 'Damaged', value: 'damaged' },
                ] as const
              ).map((grade) => {
                const active = condition === grade.value;
                return (
                  <button
                    key={grade.value}
                    type="button"
                    onClick={() => setCondition(grade.value)}
                    className={`rounded-xl border px-3 py-2.5 text-center transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1E4D2B] bg-[#1E4D2B] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-bold">{grade.label}</p>
                    <p className={`text-[10px] ${active ? 'text-emerald-200' : 'text-slate-400'}`}>
                      {grade.sub}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            label="Harvested Date & Time"
            type="datetime-local"
            value={harvestedAt}
            onChange={(e) => setHarvestedAt(e.target.value)}
            required
          />

          <Button
            variant="primary"
            fullWidth
            onClick={() => validateStep1() && setStep(2)}
            rightIcon={<ArrowRight className="h-4 w-4" />}
            className="h-12 rounded-full bg-[#1E4D2B]"
          >
            Next
          </Button>
        </Card>
      )}

      {/* STEP 2: PHOTOS & GPS */}
      {step === 2 && (
        <Card className="space-y-5 p-5 sm:p-6">
          <div>
            <h2 className="font-heading text-base font-bold text-slate-900">
              Capture Batch Photo &amp; GPS
            </h2>
            <p className="text-xs text-slate-500">
              Ensure good lighting and attach a verified batch photo URL for audit compliance.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            <img
              src={localPreview || photoUrl}
              alt={category}
              className="h-52 w-full object-cover"
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700">Field Photo Presets (valid URI)</p>
            <div className="flex flex-wrap gap-1.5">
              {VERIFIED_PHOTO_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setLocalPreview(null);
                    setPhotoUrl(preset.url);
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                    photoUrl === preset.url
                      ? 'border-[#1E4D2B] bg-[#F2F8F3] text-[#1E4D2B]'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#1E4D2B]/40 bg-[#F2F8F3] px-3.5 py-2 text-xs font-semibold text-[#1E4D2B] cursor-pointer">
              <Camera className="h-4 w-4" />
              Preview Camera / Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleLocalFilePreview}
                className="hidden"
              />
            </label>
            <span className="text-[11px] text-slate-400">
              Submitted URI below is stored on the intake ledger.
            </span>
          </div>

          <Input
            label="Photo URL (http/https)"
            type="url"
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            required
          />

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">Field GPS Coordinates</span>
              <Button
                variant="outline"
                size="sm"
                isLoading={gpsStatus === 'capturing'}
                onClick={handleCaptureGps}
                leftIcon={<LocateFixed className="h-3.5 w-3.5" />}
              >
                Capture GPS
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Latitude"
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
              />
              <Input
                label="Longitude"
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
              />
            </div>
          </div>

          <Button
            variant="primary"
            fullWidth
            onClick={() => validateStep2() && setStep(3)}
            rightIcon={<ArrowRight className="h-4 w-4" />}
            className="h-12 rounded-full bg-[#1E4D2B]"
          >
            Next
          </Button>
        </Card>
      )}

      {/* STEP 3: REVIEW & SUBMIT */}
      {step === 3 && (
        <Card className="space-y-5 p-5 sm:p-6">
          <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-4 text-sm">
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Farmer Phone</dt>
              <dd className="font-semibold text-slate-900">{normalizeNigerianPhone(farmerPhone)}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Pipeline</dt>
              <dd>
                <Badge tone={pipeline === 'waste' ? 'gold' : 'green'}>
                  {pipeline === 'waste' ? 'Agro-Waste (70/30)' : 'Fresh Produce (100% Cash)'}
                </Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Crop / Waste</dt>
              <dd className="font-semibold text-slate-900">{category}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Quantity</dt>
              <dd className="font-bold text-[#1E4D2B]">{formatWeightKg(Number(weightKg))}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Quality Grade</dt>
              <dd className="font-semibold capitalize text-slate-900">{condition}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Location GPS</dt>
              <dd className="text-xs font-medium text-slate-700">
                {latitude}, {longitude}
              </dd>
            </div>
          </dl>

          <div className="flex items-center gap-3">
            <img
              src={localPreview || photoUrl}
              alt={category}
              className="h-20 w-24 rounded-xl border border-slate-200 object-cover"
            />
            <p className="text-xs text-slate-500">
              Upon submission, this log enters the Admin verification queue and generates an instant
              traceability QR ticket.
            </p>
          </div>

          <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#1E4D2B]"
            />
            <span>
              <strong className="block text-slate-900">I confirm all details are correct</strong>
              <span className="text-slate-500">
                This verified intake record will be logged for admin settlement and buyer matching.
              </span>
            </span>
          </label>

          <Button
            variant="primary"
            fullWidth
            isLoading={isSubmitting}
            onClick={handleSubmitLog}
            rightIcon={<Upload className="h-4 w-4" />}
            className="h-12 rounded-full bg-[#1E4D2B]"
          >
            Submit Verification
          </Button>
        </Card>
      )}

      {/* STEP 4: SUBMISSION SUCCESSFUL */}
      {step === 4 && createdLog && (
        <Card className="space-y-5 p-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#63AF32] text-white shadow-md">
            <CheckCircle2 className="h-9 w-9" />
          </div>

          <div>
            <h2 className="font-heading text-2xl font-bold text-[#1E4D2B]">
              Submission Successful!
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              The batch has been logged for verification and QR traceability. Share the generated QR
              ticket during buyer/driver handover.
            </p>
          </div>

          <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-[#F9FAF6] px-4 text-xs text-left">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Commodity</dt>
              <dd className="font-semibold text-slate-900">{createdLog.category}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Quantity</dt>
              <dd className="font-semibold text-slate-900">
                {formatWeightKg(createdLog.weightKg)}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Farmer Phone</dt>
              <dd className="font-semibold text-slate-900">{createdLog.farmerPhone}</dd>
            </div>
          </dl>

          <div className="space-y-2.5">
            <Button
              variant="gold"
              fullWidth
              onClick={() => setQrModalOpen(true)}
              leftIcon={<QrCode className="h-4 w-4" />}
            >
              View &amp; Share QR Ticket
            </Button>
            <Link to="/aggregator" className="block">
              <Button variant="primary" fullWidth className="bg-[#1E4D2B]">
                Go to Home
              </Button>
            </Link>
            <Button variant="outline" fullWidth onClick={resetForAnother}>
              Verify Another Listing
            </Button>
          </div>

          <QrTicketModal
            isOpen={qrModalOpen}
            onClose={() => setQrModalOpen(false)}
            log={createdLog}
          />
        </Card>
      )}
    </div>
  );
}
