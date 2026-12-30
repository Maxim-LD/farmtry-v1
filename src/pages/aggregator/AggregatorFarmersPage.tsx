import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Edit3,
  MapPin,
  Phone,
  Plus,
  Search,
  Sprout,
} from 'lucide-react';
import { AggregatorKycLock, useAggregatorKyc } from '@/components/aggregator/AggregatorKycLock';
import { Badge, PublicIdBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import {
  getStoredFarmers,
  mergeFarmersWithLogs,
  saveOnboardedFarmer,
  type StoredFarmerRecord,
} from '@/lib/aggregatorFarmersStore';
import { ApiClientError, api } from '@/lib/api';
import { formatDate, normalizeNigerianPhone } from '@/lib/format';
import type {
  AggregatorDashboardData,
  AggregatorFarmerItem,
  AggregatorFarmersResponse,
  AggregatorLog,
  AggregatorLogsResponse,
  CreateAggregatorLogPayload,
  OnboardFarmerPayload,
  OnboardFarmerResponse,
  UpdateFarmerPayload,
} from '@/types/api';

const CROP_OPTIONS = ['Maize', 'Tomatoes', 'Cassava', 'Pepper', 'Rice', 'Yam', 'Waste'];

const LANGUAGE_OPTIONS = [
  { label: 'English', value: 'en' },
  { label: 'Yoruba', value: 'yo' },
  { label: 'Hausa', value: 'ha' },
  { label: 'Igbo', value: 'ig' },
];

const DEFAULT_PRODUCE_PHOTO_URL =
  'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=80';
const DEFAULT_WASTE_PHOTO_URL =
  'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=800&q=80';

function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || 'FM';
}

export function AggregatorFarmersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { kycStatus, isKycApproved, isCheckingKyc } = useAggregatorKyc();

  const [mode, setMode] = useState<'list' | 'wizard'>(() =>
    searchParams.get('add') === '1' ? 'wizard' : 'list',
  );
  const [wizardStep, setWizardStep] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);

  // List state
  const [farmers, setFarmers] = useState<StoredFarmerRecord[]>([]);
  const [aggregatorZone, setAggregatorZone] = useState('Oyo');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'verified' | 'log-derived'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedFarmer, setSelectedFarmer] = useState<StoredFarmerRecord | null>(null);
  const [isEditingFarmer, setIsEditingFarmer] = useState(false);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editFarmName, setEditFarmName] = useState('');
  const [editFarmLocation, setEditFarmLocation] = useState('');
  const [editZone, setEditZone] = useState('');
  const [editLanguage, setEditLanguage] = useState('en');
  const [editCropsText, setEditCropsText] = useState('');
  const [isSavingFarmerEdit, setIsSavingFarmerEdit] = useState(false);

  // Wizard state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [farmName, setFarmName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [farmLocation, setFarmLocation] = useState('');
  const [zone, setZone] = useState('');
  const [farmSizeHectares, setFarmSizeHectares] = useState('');
  const [primaryCrops, setPrimaryCrops] = useState<string[]>(['Maize', 'Cassava']);

  // Step 4 optional produce/waste log
  const [initialPipeline, setInitialPipeline] = useState<'fresh-produce' | 'waste'>('fresh-produce');
  const [initialWeightKg, setInitialWeightKg] = useState('');
  const [initialCondition, setInitialCondition] = useState<'good' | 'fair' | 'damaged'>('good');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdFarmer, setCreatedFarmer] = useState<OnboardFarmerResponse | null>(null);

  const loadDirectory = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dashRes, logsRes, farmersRes] = await Promise.allSettled([
        api.get<AggregatorDashboardData>('/aggregator/dashboard'),
        api.get<AggregatorLogsResponse>('/aggregator/logs?limit=50'),
        api.get<AggregatorFarmersResponse>('/aggregator/farmers'),
      ]);

      const resolvedZone =
        dashRes.status === 'fulfilled' ? dashRes.value.data.profile.zone || 'Nigeria' : 'Nigeria';
      setAggregatorZone(resolvedZone);
      setZone((prev) => prev || resolvedZone);

      const stored = getStoredFarmers(user?.id);
      const backendFarmers: StoredFarmerRecord[] =
        farmersRes.status === 'fulfilled'
          ? (farmersRes.value.data.farmers ?? []).map((bf) => ({
              farmerId: bf.farmerId,
              publicId: bf.publicId,
              firstName: bf.firstName,
              lastName: bf.lastName,
              phone: bf.phone,
              farmName: bf.farmName,
              farmLocation: bf.farmLocation,
              zone: bf.zone,
              primaryCrops: bf.primaryCrops ?? [],
              preferredLanguage: bf.preferredLanguage || 'en',
              status: 'verified',
              createdAt: bf.createdAt,
            }))
          : [];
      const logs = logsRes.status === 'fulfilled' ? (logsRes.value.data.logs ?? []) : [];
      setFarmers(mergeFarmersWithLogs([...backendFarmers, ...stored], logs, resolvedZone));
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const filteredFarmers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return farmers.filter((f) => {
      if (sourceFilter !== 'all' && f.status !== sourceFilter) return false;
      if (!q) return true;
      return (
        `${f.firstName} ${f.lastName}`.toLowerCase().includes(q) ||
        f.phone.toLowerCase().includes(q) ||
        f.farmLocation.toLowerCase().includes(q) ||
        f.primaryCrops.some((c) => c.toLowerCase().includes(q)) ||
        (f.publicId ?? '').toLowerCase().includes(q)
      );
    });
  }, [farmers, searchQuery, sourceFilter]);

  const openWizard = () => {
    setMode('wizard');
    setWizardStep(0);
    setFullName('');
    setPhone('');
    setFarmName('');
    setPreferredLanguage('en');
    setFarmLocation('');
    setZone(aggregatorZone);
    setFarmSizeHectares('');
    setPrimaryCrops(['Maize', 'Cassava']);
    setInitialWeightKg('');
    setCreatedFarmer(null);
  };

  const closeWizard = () => {
    setMode('list');
    if (searchParams.has('add')) {
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
    }
    void loadDirectory();
  };

  const openFarmerDetails = (farmer: StoredFarmerRecord) => {
    setSelectedFarmer(farmer);
    setIsEditingFarmer(false);
    setEditFirstName(farmer.firstName === 'Farmer' || farmer.firstName === 'Farm Partner' ? '' : farmer.firstName);
    setEditLastName(farmer.firstName === 'Farmer' || farmer.firstName === 'Farm Partner' ? '' : farmer.lastName);
    setEditFarmName(farmer.farmName ?? '');
    setEditFarmLocation(farmer.farmLocation ?? '');
    setEditZone(farmer.zone ?? aggregatorZone);
    setEditLanguage(farmer.preferredLanguage || 'en');
    setEditCropsText((farmer.primaryCrops ?? []).join(', '));
  };

  const handleSaveFarmerEdit = async () => {
    if (!selectedFarmer) return;
    if (!editFirstName.trim() || !editLastName.trim()) {
      showToast('Enter both first name and last name for the farmer.', 'error');
      return;
    }

    const payload: UpdateFarmerPayload = {
      firstName: editFirstName.trim(),
      lastName: editLastName.trim(),
      farmName: editFarmName.trim(),
      ...(editFarmLocation.trim() ? { farmLocation: editFarmLocation.trim() } : {}),
      ...(editZone.trim() ? { zone: editZone.trim() } : {}),
      preferredLanguage: editLanguage,
      primaryCrops: editCropsText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
    };

    setIsSavingFarmerEdit(true);
    try {
      const res = await api.patch<AggregatorFarmerItem>(
        `/aggregator/farmers/${selectedFarmer.farmerId}`,
        payload,
      );
      const updated = res.data;
      const mergedRecord: StoredFarmerRecord = {
        farmerId: updated.farmerId || selectedFarmer.farmerId,
        publicId: updated.publicId ?? selectedFarmer.publicId,
        firstName: updated.firstName,
        lastName: updated.lastName,
        phone: updated.phone || selectedFarmer.phone,
        farmName: updated.farmName,
        farmLocation: updated.farmLocation,
        zone: updated.zone,
        primaryCrops: updated.primaryCrops ?? [],
        preferredLanguage: updated.preferredLanguage || 'en',
        status: 'verified',
        createdAt: updated.createdAt ?? selectedFarmer.createdAt,
      };
      saveOnboardedFarmer(user?.id, mergedRecord);
      setSelectedFarmer(mergedRecord);
      setIsEditingFarmer(false);
      showToast('Farmer details updated successfully.', 'success');
      await loadDirectory();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to update farmer details.',
        'error',
      );
    } finally {
      setIsSavingFarmerEdit(false);
    }
  };

  const toggleCrop = (crop: string) => {
    setPrimaryCrops((prev) =>
      prev.includes(crop) ? prev.filter((item) => item !== crop) : [...prev, crop],
    );
  };

  const validateStep1 = (): boolean => {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length < 1) {
      showToast("Enter the farmer's full name.", 'error');
      return false;
    }
    const cleanPhone = normalizeNigerianPhone(phone);
    if (!/^(?:\+234|234|0)[789][01]\d{8}$/.test(cleanPhone)) {
      showToast('Enter a valid Nigerian phone number (e.g. 08031234567).', 'error');
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    if (farmLocation.trim().length < 3) {
      showToast('Enter a farm address / location (at least 3 characters).', 'error');
      return false;
    }
    return true;
  };

  const submitOnboarding = async (withInitialLog: boolean) => {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    const firstName = parts[0] || 'Farmer';
    const lastName = parts.slice(1).join(' ') || 'Partner';
    const normalizedPhone = normalizeNigerianPhone(phone);
    const parsedHectares = farmSizeHectares.trim() ? Number(farmSizeHectares) : undefined;

    if (withInitialLog) {
      const parsedWeight = Number(initialWeightKg);
      if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
        showToast('Enter a valid initial produce/waste quantity in kg, or tap Skip to register.', 'error');
        return;
      }
    }

    const payload: OnboardFarmerPayload = {
      firstName,
      lastName,
      phone: normalizedPhone,
      farmLocation: farmLocation.trim(),
      ...(farmName.trim() ? { farmName: farmName.trim() } : {}),
      ...(zone.trim() ? { zone: zone.trim() } : {}),
      ...(parsedHectares !== undefined && parsedHectares >= 0
        ? { farmSizeHectares: parsedHectares }
        : {}),
      primaryCrops,
      preferredLanguage,
    };

    setIsSubmitting(true);
    try {
      const res = await api.post<OnboardFarmerResponse>('/aggregator/farmers', payload);
      const farmerResp = res.data;

      saveOnboardedFarmer(user?.id, {
        farmerId: farmerResp.farmerId,
        publicId: farmerResp.publicId,
        firstName: farmerResp.firstName,
        lastName: farmerResp.lastName,
        phone: farmerResp.phone,
        farmName: farmName.trim() || undefined,
        farmLocation: farmLocation.trim(),
        zone: farmerResp.zone,
        primaryCrops,
        preferredLanguage: farmerResp.preferredLanguage,
        status: 'verified',
        createdAt: new Date().toISOString(),
      });

      if (withInitialLog) {
        const logPayload: CreateAggregatorLogPayload = {
          farmerPhone: normalizedPhone,
          pipeline: initialPipeline,
          category: primaryCrops[0] || (initialPipeline === 'waste' ? 'Cassava Peels' : 'Tomatoes'),
          weightKg: Number(initialWeightKg),
          condition: initialCondition,
          latitude: 7.426,
          longitude: 3.9056,
          photoUrl:
            initialPipeline === 'waste' ? DEFAULT_WASTE_PHOTO_URL : DEFAULT_PRODUCE_PHOTO_URL,
          harvestedAt: new Date().toISOString(),
        };
        await api.post<AggregatorLog>('/aggregator/logs', logPayload);
        showToast('Farmer onboarded and initial harvest batch logged!', 'success');
      } else {
        showToast(farmerResp.message || 'Farmer registered successfully!', 'success');
      }

      setCreatedFarmer(farmerResp);
      setWizardStep(5);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to register farmer.',
        'error',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isCheckingKyc && !isKycApproved) {
    return <AggregatorKycLock kycStatus={kycStatus} actionLabel="farmer onboarding and management" />;
  }

  if (mode === 'wizard') {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        {wizardStep < 5 && (
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => (wizardStep === 0 ? closeWizard() : setWizardStep((s) => (s - 1) as 0 | 1 | 2 | 3))}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-brand-primary cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <span className="text-xs font-semibold tracking-wider text-brand-primary uppercase">
              {wizardStep === 0 ? 'Add New Farmer' : `Step ${wizardStep} of 4`}
            </span>
            {wizardStep === 4 ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void submitOnboarding(false)}
                className="text-xs font-semibold text-brand-leaf hover:underline cursor-pointer"
              >
                Skip to register
              </button>
            ) : (
              <span className="w-16" />
            )}
          </div>
        )}

        {wizardStep >= 1 && wizardStep <= 4 && (
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((num) => (
              <div
                key={num}
                className={`h-1.5 rounded-full ${
                  wizardStep >= num ? 'bg-brand-primary' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
        )}

        {/* Intro Step (Add Farmer.png) */}
        {wizardStep === 0 && (
          <Card className="space-y-5 p-6 text-center">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-brand-primary">
              <Sprout className="h-12 w-12" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold text-slate-900">Add New Farmer</h1>
              <p className="mt-2 text-sm text-slate-600">
                Register a farmer on FarmTry so they can receive SMS receipts, dual-wallet payouts,
                and verified buyer matches.
              </p>
            </div>
            <ul className="space-y-2.5 text-left text-sm text-slate-700">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-brand-leaf" />
                Enable direct B2B &amp; retail market access
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-brand-leaf" />
                Receive SMS wallet &amp; voucher receipts
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-brand-leaf" />
                Secure verified settlements
              </li>
            </ul>
            <Button
              variant="primary"
              fullWidth
              onClick={() => setWizardStep(1)}
              className="h-12 rounded-2xl bg-brand-primary"
            >
              Get Started
            </Button>
          </Card>
        )}

        {/* Step 1: Farmer Info */}
        {wizardStep === 1 && (
          <Card className="space-y-4 p-6">
            <div>
              <h2 className="font-heading text-xl font-bold text-brand-primary">Farmer Information</h2>
              <p className="text-xs text-slate-500">Provide farmer contact details to begin.</p>
            </div>

            <Input
              label="Full Name"
              placeholder="e.g. Bello Ibrahim"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <Input
              label="Phone Number"
              type="tel"
              placeholder="08031234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
            <Input
              label="Farm or Cooperative Name (optional)"
              placeholder="e.g. Bello Family Farms"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
            />

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700">Preferred SMS Language</p>
              <div className="grid grid-cols-2 gap-2.5">
                {LANGUAGE_OPTIONS.map((lang) => {
                  const active = preferredLanguage === lang.value;
                  return (
                    <label
                      key={lang.value}
                      className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold cursor-pointer ${
                        active
                          ? 'border-brand-primary bg-brand-light text-brand-primary'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="farmer-lang"
                        value={lang.value}
                        checked={active}
                        onChange={() => setPreferredLanguage(lang.value)}
                        className="accent-brand-primary"
                      />
                      {lang.label}
                    </label>
                  );
                })}
              </div>
            </div>

            <Button
              variant="primary"
              fullWidth
              onClick={() => validateStep1() && setWizardStep(2)}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="h-12 rounded-2xl bg-brand-primary"
            >
              Next Step
            </Button>
          </Card>
        )}

        {/* Step 2: Farmer Location */}
        {wizardStep === 2 && (
          <Card className="space-y-4 p-6">
            <div>
              <h2 className="font-heading text-xl font-bold text-brand-primary">Farmer Location</h2>
              <p className="text-xs text-slate-500">Record farm address and aggregation zone.</p>
            </div>

            <Input
              label="Farm Address"
              placeholder="e.g. Iseyin Road, Oke Ogun"
              value={farmLocation}
              onChange={(e) => setFarmLocation(e.target.value)}
              required
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="State / L.G.A Zone"
                placeholder="e.g. Oyo / Oke Ogun"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
              />
              <Input
                label="Farm Size (Hectares, optional)"
                type="number"
                min={0}
                step="0.5"
                placeholder="e.g. 3.5"
                value={farmSizeHectares}
                onChange={(e) => setFarmSizeHectares(e.target.value)}
              />
            </div>

            <Button
              variant="primary"
              fullWidth
              onClick={() => validateStep2() && setWizardStep(3)}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="h-12 rounded-2xl bg-brand-primary"
            >
              Next Step
            </Button>
          </Card>
        )}

        {/* Step 3: Select Crops Grown */}
        {wizardStep === 3 && (
          <Card className="space-y-5 p-6">
            <div>
              <h2 className="font-heading text-xl font-bold text-brand-primary">Select Crops Grown</h2>
              <p className="text-xs text-slate-500">Choose primary produce or waste streams.</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {CROP_OPTIONS.map((crop) => {
                const selected = primaryCrops.includes(crop);
                return (
                  <button
                    key={crop}
                    type="button"
                    onClick={() => toggleCrop(crop)}
                    className={`relative flex flex-col items-center justify-center rounded-2xl border p-4 text-sm font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'border-brand-primary bg-brand-light text-brand-primary'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {selected && (
                      <span className="absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-leaf text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                    <Sprout className="mb-1.5 h-5 w-5" />
                    <span>{crop}</span>
                  </button>
                );
              })}
            </div>

            <Button
              variant="primary"
              fullWidth
              onClick={() => setWizardStep(4)}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="h-12 rounded-2xl bg-brand-primary"
            >
              Continue
            </Button>
          </Card>
        )}

        {/* Step 4: Verify Farm Produce (with Skip to register) */}
        {wizardStep === 4 && (
          <Card className="space-y-4 p-6">
            <div>
              <h2 className="font-heading text-xl font-bold text-brand-primary">
                Verify Initial Produce (Optional)
              </h2>
              <p className="text-xs text-slate-500">
                Log an opening harvest batch now, or tap &quot;Skip to register&quot; above to
                finish registration first.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="init-pipeline" className="block text-sm font-medium text-slate-700">
                Pipeline Type
              </label>
              <select
                id="init-pipeline"
                value={initialPipeline}
                onChange={(e) =>
                  setInitialPipeline(e.target.value as 'fresh-produce' | 'waste')
                }
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
              >
                <option value="fresh-produce">Fresh Produce</option>
                <option value="waste">Agri-Waste</option>
              </select>
            </div>

            <Input
              label="Quantity (kg)"
              type="number"
              min={1}
              placeholder="e.g. 50"
              value={initialWeightKg}
              onChange={(e) => setInitialWeightKg(e.target.value)}
            />

            <div className="space-y-1.5">
              <p className="text-sm font-medium text-slate-700">Quality Grade</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { label: 'Grade A', value: 'good' },
                    { label: 'Grade B', value: 'fair' },
                    { label: 'Grade C', value: 'damaged' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => setInitialCondition(g.value)}
                    className={`rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                      initialCondition === g.value
                        ? 'border-brand-primary bg-brand-primary text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <Button
                variant="primary"
                fullWidth
                isLoading={isSubmitting}
                onClick={() => void submitOnboarding(true)}
                className="h-12 rounded-2xl bg-brand-primary"
              >
                Complete Registration &amp; Log Batch
              </Button>
              <Button
                variant="outline"
                fullWidth
                disabled={isSubmitting}
                onClick={() => void submitOnboarding(false)}
              >
                Skip Batch &amp; Register Farmer
              </Button>
            </div>
          </Card>
        )}

        {/* Step 5: Registration Completed! */}
        {wizardStep === 5 && createdFarmer && (
          <Card className="space-y-5 p-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-leaf text-white">
              <CheckCircle2 className="h-9 w-9" />
            </div>

            <div>
              <h2 className="font-heading text-2xl font-bold text-brand-primary">
                Registration Completed!
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {createdFarmer.firstName} {createdFarmer.lastName} is now active in your zone.
              </p>
              <div className="mt-3 flex justify-center">
                <PublicIdBadge publicId={createdFarmer.publicId} />
              </div>
            </div>

            <div className="space-y-2.5">
              <Button
                variant="primary"
                fullWidth
                onClick={() =>
                  navigate(
                    `/aggregator/verifications/new?farmerPhone=${encodeURIComponent(
                      createdFarmer.phone,
                    )}`,
                  )
                }
                className="h-11 bg-brand-primary"
              >
                Log Produce or Waste for Farmer
              </Button>
              <Button variant="outline" fullWidth onClick={closeWizard}>
                Back to Farmers Directory
              </Button>
            </div>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-brand-primary">Farmers</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage farmers you&apos;ve registered and growers seen in your field intake logs.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={openWizard}
          leftIcon={<Plus className="h-4 w-4" />}
          className="bg-brand-primary"
        >
          Add Farmer
        </Button>
      </div>

      {/* Search & Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, phone, location, or crop..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { label: 'All Farmers', value: 'all' },
              { label: 'Onboarded', value: 'verified' },
              { label: 'From Logs', value: 'log-derived' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.value}
              type="button"
              onClick={() => setSourceFilter(pill.value)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                sourceFilter === pill.value
                  ? 'bg-brand-primary text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex min-h-[220px] items-center justify-center">
          <Spinner size="md" label="Loading enrolled farmers..." />
        </div>
      ) : filteredFarmers.length === 0 ? (
        <Card className="p-8 text-center">
          <Sprout className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-800">No farmers in directory yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Tap &quot;Add Farmer&quot; to onboard smallholder farmers into FarmTry SMS &amp;
            dual-wallet settlements.
          </p>
          <Button variant="primary" size="sm" onClick={openWizard} className="mt-4 bg-brand-primary">
            Add First Farmer
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredFarmers.map((f) => {
            const isIncomplete = f.firstName === 'Farmer' || f.firstName === 'Farm Partner' || !f.farmName;
            return (
              <button
                key={f.farmerId}
                type="button"
                onClick={() => openFarmerDetails(f)}
                className="flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-shadow hover:shadow-md cursor-pointer"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-brand-primary">
                    {getInitials(f.firstName, f.lastName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-heading text-sm font-bold text-slate-900">
                        {f.firstName} {f.lastName}
                      </p>
                      <Badge tone={f.status === 'verified' ? 'green' : 'neutral'}>
                        {f.status === 'verified' ? 'Verified' : 'Logged'}
                      </Badge>
                      {isIncomplete && <Badge tone="gold">Needs Details</Badge>}
                      <PublicIdBadge publicId={f.publicId} />
                    </div>

                    {f.farmName && (
                      <p className="mt-0.5 text-xs font-semibold text-brand-primary">{f.farmName}</p>
                    )}

                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {f.farmLocation || f.zone} • {f.phone}
                    </p>

                    {f.primaryCrops.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {f.primaryCrops.map((crop) => (
                          <span
                            key={crop}
                            className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {crop}
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="mt-2 text-[11px] text-slate-400">
                      Registered: {formatDate(f.createdAt)}
                    </p>
                  </div>
                </div>

                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            );
          })}
        </div>
      )}

      {/* Farmer Details & Edit Modal */}
      <Modal
        isOpen={Boolean(selectedFarmer)}
        onClose={() => {
          setSelectedFarmer(null);
          setIsEditingFarmer(false);
        }}
        title={isEditingFarmer ? 'Update Farmer & Farm Details' : 'Farmer Details'}
        maxWidthClass="max-w-md"
      >
        {selectedFarmer && (
          <div className="space-y-4 text-sm">
            {isEditingFarmer ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="First Name"
                    value={editFirstName}
                    onChange={(e) => setEditFirstName(e.target.value)}
                    placeholder="e.g. Bello"
                    required
                  />
                  <Input
                    label="Last Name"
                    value={editLastName}
                    onChange={(e) => setEditLastName(e.target.value)}
                    placeholder="e.g. Ibrahim"
                    required
                  />
                </div>
                <Input
                  label="Farm / Cooperative Name"
                  value={editFarmName}
                  onChange={(e) => setEditFarmName(e.target.value)}
                  placeholder="e.g. Bello Family Farms"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Farm Address"
                    value={editFarmLocation}
                    onChange={(e) => setEditFarmLocation(e.target.value)}
                    placeholder="e.g. Iseyin Road"
                  />
                  <Input
                    label="State / Zone"
                    value={editZone}
                    onChange={(e) => setEditZone(e.target.value)}
                    placeholder="e.g. Oyo"
                  />
                </div>
                <Input
                  label="Primary Crops (comma-separated)"
                  value={editCropsText}
                  onChange={(e) => setEditCropsText(e.target.value)}
                  placeholder="e.g. Maize, Cassava, Tomatoes"
                />
                <div className="space-y-1">
                  <label htmlFor="edit-farmer-lang" className="block text-xs font-semibold text-slate-700">
                    Preferred SMS Language
                  </label>
                  <select
                    id="edit-farmer-lang"
                    value={editLanguage}
                    onChange={(e) => setEditLanguage(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900"
                  >
                    {LANGUAGE_OPTIONS.map((lang) => (
                      <option key={lang.value} value={lang.value}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditingFarmer(false)}
                    disabled={isSavingFarmerEdit}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={isSavingFarmerEdit}
                    onClick={() => void handleSaveFarmerEdit()}
                    className="bg-brand-primary"
                  >
                    Save Farmer Profile
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-[#F9FAF6] p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-primary text-sm font-bold text-white">
                      {getInitials(selectedFarmer.firstName, selectedFarmer.lastName)}
                    </div>
                    <div>
                      <p className="font-heading text-base font-bold text-slate-900">
                        {selectedFarmer.firstName} {selectedFarmer.lastName}
                      </p>
                      {selectedFarmer.farmName && (
                        <p className="text-xs font-semibold text-brand-primary">
                          {selectedFarmer.farmName}
                        </p>
                      )}
                      <p className="flex items-center gap-1.5 text-xs text-slate-600">
                        <Phone className="h-3 w-3" /> {selectedFarmer.phone}
                      </p>
                      <p className="flex items-center gap-1.5 text-xs text-slate-500">
                        <MapPin className="h-3 w-3" /> {selectedFarmer.farmLocation || selectedFarmer.zone}
                      </p>
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-xs">
                  <div>
                    <dt className="text-slate-400">Primary Crops</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {selectedFarmer.primaryCrops.length > 0
                        ? selectedFarmer.primaryCrops.join(', ')
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Language</dt>
                    <dd className="mt-0.5 font-semibold uppercase text-slate-900">
                      {selectedFarmer.preferredLanguage}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-400">Onboarded / First Logged</dt>
                    <dd className="mt-0.5 font-medium text-slate-800">
                      {formatDate(selectedFarmer.createdAt)}
                    </dd>
                  </div>
                </dl>

                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    variant="outline"
                    onClick={() => setIsEditingFarmer(true)}
                    leftIcon={<Edit3 className="h-4 w-4" />}
                    className="h-11"
                  >
                    Edit Details
                  </Button>
                  <Link
                    to={`/aggregator/verifications/new?farmerPhone=${encodeURIComponent(
                      selectedFarmer.phone,
                    )}`}
                    className="block"
                  >
                    <Button variant="primary" fullWidth className="h-11 bg-brand-primary">
                      Log Batch
                    </Button>
                  </Link>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
