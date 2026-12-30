export type UserRole =
  | 'FARMER'
  | 'AGGREGATOR'
  | 'BUYER'
  | 'CONSUMER'
  | 'DEALER'
  | 'ADMIN'
  | 'SUPER_ADMIN'
  | 'ROOT';

export type BackendUserRole =
  | 'root'
  | 'super-admin'
  | 'admin'
  | 'farmer'
  | 'aggregator'
  | 'dealer'
  | 'buyer'
  | 'consumer';

export type UserStatus = 'pending' | 'active' | 'suspended' | 'rejected' | string;
export type KycStatus = 'pending' | 'approved' | 'rejected' | 'not_submitted' | string;
export type PipelineType = 'fresh-produce' | 'waste';

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  timestamp: string;
  data: T;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  timestamp: string;
  error: {
    code:
      | 'BAD_REQUEST'
      | 'UNAUTHORIZED'
      | 'FORBIDDEN'
      | 'NOT_FOUND'
      | 'CONFLICT'
      | 'VALIDATION_ERROR'
      | 'INTERNAL_SERVER_ERROR'
      | string;
    path?: string;
    details?: ApiErrorDetail[];
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SessionUser {
  id: string;
  publicId: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface LoginResponseData {
  user: SessionUser;
  sessionId: string;
  tokens?: {
    accessToken: string;
    refreshToken: string;
  };
}

export interface Listing {
  id: string;
  _id?: string;
  title: string;
  description: string;
  category: string;
  pipeline: PipelineType | string;
  unit: string;
  pricePerUnit: number;
  currency: string;
  quantityAvailable: number;
  minOrderQuantity: number;
  locationZone: string;
  photoUrls: string[];
  certificates: string[];
  status: string;
  availabilityDate?: string;
  priceNegotiable?: boolean;
  isSponsored?: boolean;
  isFeatured?: boolean;
  promotionPriority?: number;
  promotionExpiresAt?: string;
  sourceLogId?: string;
  aggregatorId?: string;
  latitude?: number;
  longitude?: number;
  condition?: string;
  moistureLevelPercent?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ListingsResponse {
  listings: Listing[];
  total: number;
  page: number;
  limit: number;
}

export interface CartItem {
  listingId: string;
  title: string;
  category: string;
  unit: string;
  pricePerUnit: number;
  quantity: number;
  totalPrice: number;
  quantityAvailable: number;
  photoUrl?: string;
}

export interface CartData {
  items: CartItem[];
  totalItems: number;
  totalAmount: number;
  currency: string;
}

export interface WishlistItem {
  id: string;
  title: string;
  category: string;
  unit: string;
  pricePerUnit: number;
  quantityAvailable: number;
  locationZone: string;
  photoUrls: string[];
  status: string;
}

export interface WishlistData {
  items: WishlistItem[];
  total: number;
}

export type CommissionPayer = 'supplier' | 'buyer' | 'split';

export interface OrderTrackingEvent {
  status: string;
  label: string;
  location?: string;
  note?: string;
  timestamp: string;
}

export interface Order {
  id: string;
  _id?: string;
  orderNumber?: string;
  buyerId?: string;
  status: string;
  paymentStatus?: string;
  paymentMethod?: 'bank_transfer' | 'card' | 'ussd' | string;
  paymentReference?: string;
  paidAt?: string;
  commissionReleasedAt?: string;
  subtotalAmount?: number;
  platformFeePercent?: number;
  platformFeeAmount?: number;
  commissionPayer?: CommissionPayer | string;
  supplierNetAmount?: number;
  totalAmount: number;
  currency?: string;
  deliveryAddress?: string;
  deliveryNotes?: string;
  qrVerifiedAt?: string;
  matchId?: string;
  trackingHistory?: OrderTrackingEvent[];
  items: Array<{
    listingId: string;
    title: string;
    unit: string;
    unitPrice: number;
    quantity: number;
    totalPrice: number;
  }>;
  createdAt: string;
  updatedAt?: string;
}

export interface SupplyMatch {
  id: string;
  _id?: string;
  logId: string;
  buyerId: string;
  aggregatorId: string;
  pipeline: PipelineType | string;
  category: string;
  zone: string;
  quantityKg: number;
  urgencyTier?: string;
  status: string;
  scheduledPickupAt?: string;
  rejectionReason?: string;
  reassignedFromBuyerId?: string;
  orderId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AcceptMatchResponse extends SupplyMatch {
  order?: Order;
}

export type OrganizationType =
  | 'factory'
  | 'restaurant'
  | 'processor'
  | 'exporter'
  | 'retailer'
  | 'other';

export interface BuyerProfile {
  id: string;
  publicId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  organizationName: string;
  organizationType: OrganizationType | string;
  contactPerson: string;
  address: string;
  zone: string;
  businessRegNumber: string;
}

export interface BuyerDashboardData {
  profile: BuyerProfile;
  stats: {
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    totalSpent: number;
    cartItemCount: number;
    savedItemCount: number;
  };
  recentOrders: Order[];
}

export interface BuyerOrdersResponse {
  orders: Order[];
  total: number;
  page: number;
  limit: number;
}

export interface BuyerMatchesResponse {
  matches: SupplyMatch[];
  total: number;
  page: number;
  limit: number;
}

export interface VerifyQrResponse {
  logId: string;
  qrPayload: string;
  collectionStatus: string;
  collectedAt: string;
  pipeline: string;
  category: string;
  weightKg: number;
  orderId?: string;
  orderStatus?: string;
  paymentStatus?: string;
  message: string;
}

export interface AggregatorLog {
  id: string;
  _id?: string;
  clientLogId?: string;
  farmerPhone: string;
  pipeline: PipelineType | string;
  category: string;
  weightKg: number;
  condition: string;
  moistureLevelPercent?: number;
  latitude?: number;
  longitude?: number;
  photoUrl?: string;
  harvestedAt?: string;
  status: string;
  collectionStatus?: string;
  urgencyTier?: string;
  qrPayload?: string;
  commissionEarned?: number;
  createdAt: string;
}

export interface Dispute {
  id: string;
  _id?: string;
  logId?: string;
  orderId?: string;
  reason: string;
  contactPhone: string;
  notes?: string;
  status: string;
  refundStatus?: string;
  refundAmount?: number;
  caseHistory?: Array<{
    action: string;
    note?: string;
    actorId?: string;
    timestamp: string;
  }>;
  createdAt: string;
}

// ─── Admin Portal DTOs (Phase 5) ─────────────────────────────────────────────

export interface AdminDashboardData {
  users?: {
    total: number;
    newSignupsLast7d: number;
    activeLoginsLast24h: number;
  };
  listings: {
    active: number;
    outOfStock: number;
    total: number;
  };
  orders: {
    pending: number;
    processing: number;
    delivered: number;
    total: number;
  };
  queues: {
    pendingAggregatorKyc: number;
    pendingDealerKyc: number;
    pendingBuyerKyc: number;
    pendingIntakeLogs: number;
    openDisputes: number;
  };
}

export interface AdminAnalyticsData {
  users: {
    totalFarmers: number;
    totalAggregators: number;
    totalBuyers: number;
    totalDealers: number;
    totalConsumers: number;
    newSignupsToday?: number;
    newSignupsLast7d?: number;
    newSignupsLast30d?: number;
    dau: number;
    mau: number;
  };
  supply: {
    produceListings: number;
    wasteListings: number;
    verifiedProduceKg: number;
    recoveredWasteKg: number;
  };
  financials: {
    gmv?: number;
    totalOrderRevenue: number;
    platformRevenue?: number;
    sponsoredRevenue?: number;
    averageOrderValue?: number;
    takeRatePercent?: number;
    pendingAggregatorCommissions?: number;
    paidOrdersCount: number;
    voucherRedemptionTotal: number;
    avgFarmerEarnings: number;
    avgAggregatorEarnings: number;
  };
  efficiency?: {
    orderCancellationRatePercent: number;
    disputeRatePercent: number;
    repeatBuyerRatePercent: number;
  };
  activation?: {
    activatedSuppliers: number;
    activatedAggregators: number;
    activatedBuyers: number;
  };
  geographicBreakdown: Array<{
    zone: string;
    logsCount: number;
    totalKg: number;
  }>;
}

export interface AdminUserItem {
  id: string;
  publicId?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  role: string;
  status: UserStatus;
  farmName?: string;
  farmLocation?: string;
  zone?: string;
  primaryCrops?: string[];
  walletBalance?: number;
  pendingBalance?: number;
  lastLoginAt?: string;
  createdAt: string;
}

export interface AdminUsersResponse {
  users: AdminUserItem[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminUserActionResponse {
  id: string;
  status?: string;
  role?: string;
  auditRef: string;
  message: string;
}

export interface AdminIntakeLogItem {
  id: string;
  aggregatorId: string;
  farmerPhone: string;
  pipeline: string;
  category: string;
  weightKg: number;
  condition: string;
  latitude?: number;
  longitude?: number;
  photoUrl?: string;
  harvestedAt?: string;
  status: 'pending' | 'verified' | 'rejected' | string;
  urgencyTier?: string;
  qrPayload?: string;
  createdAt: string;
}

export interface AdminIntakeLogsResponse {
  logs: AdminIntakeLogItem[];
  total: number;
  page: number;
  limit: number;
}

export interface VerifyIntakeLogPayload {
  amount?: number;
  ratePerKg?: number;
  expiresInDays?: number;
  publishToMarketplace?: boolean;
  pricePerUnit?: number;
  unit?: 'kg' | 'ton' | 'bag' | 'crate' | 'unit';
  listingTitle?: string;
  listingDescription?: string;
}

export interface VerifyIntakeLogResponse {
  id: string;
  status: string;
  voucherCode?: string;
  voucherAmount: number;
  cashWalletCredited: number;
  agriWalletCredited: number;
  commissionEarned: number;
  listingId?: string;
  currency: string;
  farmerWalletCredited: boolean;
  auditRef: string;
  message: string;
}

export interface RejectActionResponse {
  id: string;
  status?: string;
  kycStatus?: string;
  auditRef: string;
  message: string;
}

export interface AggregatorKycItem {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  zone?: string;
  kycStatus: string;
  governmentIdType?: string;
  governmentIdNumber?: string;
  governmentIdPhotoUrl?: string;
  guarantorPhone?: string;
  submittedAt: string;
}

export interface BuyerKycItem {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  zone?: string;
  kycStatus: string;
  organizationName?: string;
  organizationType?: string;
  contactPerson?: string;
  address?: string;
  businessRegNumber?: string;
  submittedAt: string;
}

export interface DealerKycItem {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  zone?: string;
  kycStatus: string;
  businessName?: string;
  shopAddress?: string;
  submittedAt: string;
}

export interface KycQueueResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface AuditLogItem {
  id: string;
  adminId: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface AuditLogsResponse {
  logs: AuditLogItem[];
  total: number;
  page: number;
  limit: number;
}

// ─── Admin Portal DTOs (Phase 6) ─────────────────────────────────────────────

export interface AdminOrderItem {
  id: string;
  orderNumber: string;
  buyerId: string;
  subtotalAmount?: number;
  platformFeeAmount?: number;
  commissionPayer?: CommissionPayer | string;
  supplierNetAmount?: number;
  totalAmount: number;
  currency: string;
  status: string;
  paymentStatus: string;
  paymentMethod?: string;
  deliveryAddress?: string;
  qrVerifiedAt?: string;
  commissionReleasedAt?: string;
  escrowReleasedAt?: string;
  trackingHistory?: OrderTrackingEvent[];
  createdAt: string;
}

export interface UpdateOrderStatusPayload {
  status: string;
  location?: string;
  note?: string;
}

export interface UpdateOrderStatusResponse {
  id: string;
  orderNumber: string;
  status: string;
  trackingHistory: OrderTrackingEvent[];
  auditRef: string;
  message: string;
}

export interface AdminOrdersResponse {
  orders: AdminOrderItem[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminMatchMetrics {
  totalMatches: number;
  acceptedOrCompleted: number;
  failedOrRejected: number;
  successRatePercent: number;
}

export interface AdminMatchItem {
  id: string;
  logId: string;
  buyerId: string;
  aggregatorId: string;
  pipeline: string;
  category: string;
  zone: string;
  quantityKg: number;
  urgencyTier: string;
  status: 'pending' | 'accepted' | 'rejected' | 'completed' | 'failed' | string;
  scheduledPickupAt?: string;
  rejectionReason?: string;
  reassignedFromBuyerId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminMatchesResponse {
  metrics: AdminMatchMetrics;
  matches: AdminMatchItem[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminAutoMatchResponse {
  logId: string;
  matchesCount: number;
  matches: AdminMatchItem[];
}

export interface AdminDisputeCaseEntry {
  actorId?: string;
  actorRole: string;
  action: string;
  notes?: string;
  createdAt: string;
}

export interface AdminDisputeItem {
  id: string;
  aggregatorId?: string;
  logId?: string;
  buyerId?: string;
  orderId?: string;
  raisedByRole: string;
  reason: string;
  reportedWeightKg?: number;
  notes?: string;
  contactPhone: string;
  status: 'open' | 'under_review' | 'resolved' | 'dismissed' | string;
  refundStatus: 'none' | 'pending' | 'refunded' | string;
  refundAmount?: number;
  caseHistory: AdminDisputeCaseEntry[];
  createdAt: string;
}

export interface AdminDisputesResponse {
  disputes: AdminDisputeItem[];
  total: number;
  page: number;
  limit: number;
}

export interface DisputeActionResponse {
  id: string;
  status: string;
  refundStatus?: string;
  refundAmount?: number;
  auditRef: string;
  message: string;
}

// ─── Field Aggregator Portal DTOs (Phase 7) ──────────────────────────────────

export interface AggregatorProfile {
  id: string;
  publicId?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  zone: string;
  kycStatus: KycStatus;
  commissionRatePercent: number;
}

export interface AggregatorDashboardStats {
  totalLogs: number;
  pendingLogs: number;
  verifiedLogs: number;
  totalWeightKg: number;
  openDisputes: number;
  totalEarnings: number;
  pendingCommission: number;
}

export interface AggregatorDashboardData {
  profile: AggregatorProfile;
  stats: AggregatorDashboardStats;
  recentLogs: AggregatorLog[];
}

export interface AggregatorStatusData {
  kycStatus: KycStatus;
  referenceNumber: string;
  expectedReviewWindow: string;
  rejectionReason?: string;
  reviewSteps: Array<{ label: string; done: boolean }>;
}

export interface SubmitAggregatorKycResponse {
  kycStatus: KycStatus;
  referenceNumber: string;
  expectedReviewWindow: string;
  message: string;
}

export interface AggregatorLogsResponse {
  logs: AggregatorLog[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateAggregatorLogPayload {
  farmerPhone: string;
  farmerName?: string;
  farmName?: string;
  pipeline: 'fresh-produce' | 'waste';
  category: string;
  weightKg: number;
  condition: 'good' | 'fair' | 'damaged';
  moistureLevelPercent?: number;
  clientLogId?: string;
  latitude: number;
  longitude: number;
  photoUrl: string;
  harvestedAt: string;
}

export interface CreateAggregatorDisputePayload {
  logId: string;
  reason: string;
  reportedWeightKg?: number;
  notes?: string;
  contactPhone: string;
}

export interface AggregatorDisputeResponse {
  disputeId: string;
  logId: string;
  reason: string;
  status: string;
  createdAt: string;
  message: string;
}

export interface AggregatorEarningsData {
  commissionRatePercent: number;
  totalEarnings: number;
  pendingCommission: number;
  completedTransactions: number;
  monthlyBreakdown: Array<{
    month: string;
    earnings: number;
    logsCount: number;
    totalWeight: number;
  }>;
  recentPayouts: Array<{
    logId: string;
    category: string;
    pipeline: string;
    weightKg: number;
    commissionEarned: number;
    verifiedAt: string;
  }>;
}

export interface OnboardFarmerPayload {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  farmName?: string;
  farmLocation: string;
  zone?: string;
  farmSizeHectares?: number;
  primaryCrops?: string[];
  cooperativeName?: string;
  preferredLanguage?: string;
}

export interface OnboardFarmerResponse {
  userId: string;
  publicId?: string;
  farmerId: string;
  firstName: string;
  lastName: string;
  phone: string;
  zone: string;
  preferredLanguage: string;
  message: string;
}

export interface AggregatorMatchItem {
  id: string;
  logId: string;
  buyerId: string;
  aggregatorId: string;
  pipeline: string;
  category: string;
  zone: string;
  quantityKg: number;
  urgencyTier: string;
  status: 'pending' | 'accepted' | 'rejected' | 'completed' | 'failed' | string;
  scheduledPickupAt?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt?: string;
  buyer?: {
    id?: string;
    organizationName?: string;
    organizationType?: string;
    contactPerson?: string;
    zone?: string;
  };
}

export interface AggregatorMatchesResponse {
  matches: AggregatorMatchItem[];
  total: number;
  page: number;
  limit: number;
}

export interface AggregatorFarmerItem {
  farmerId: string;
  userId: string;
  publicId?: string;
  firstName: string;
  lastName: string;
  phone: string;
  farmName?: string;
  farmLocation: string;
  zone: string;
  farmSizeHectares?: number;
  primaryCrops: string[];
  preferredLanguage: string;
  status: UserStatus;
  createdAt: string;
}

export interface UpdateFarmerPayload {
  firstName?: string;
  lastName?: string;
  farmName?: string;
  farmLocation?: string;
  zone?: string;
  farmSizeHectares?: number;
  primaryCrops?: string[];
  preferredLanguage?: string;
}

export interface AggregatorFarmersResponse {
  farmers: AggregatorFarmerItem[];
  total: number;
}

// ─── BRD Alignment DTOs (Invites, Enquiries, Promotions) ──────────────────────

export type InviteStatus = 'pending' | 'used' | 'revoked' | 'expired';

export interface AggregatorInviteItem {
  id: string;
  code: string;
  email?: string;
  zone?: string;
  status: InviteStatus | string;
  expiresAt: string;
  usedBy?: string;
  usedAt?: string;
  createdAt: string;
}

export interface AggregatorInvitesResponse {
  invites: AggregatorInviteItem[];
  total: number;
  page?: number;
  limit?: number;
}

export type EnquiryStatus = 'open' | 'quoted' | 'accepted' | 'rejected' | 'cancelled';

export interface EnquiryItem {
  id: string;
  buyerId: string;
  listingId: string;
  aggregatorId?: string;
  requestedQuantity: number;
  proposedPricePerUnit?: number;
  buyerMessage?: string;
  agreedQuantity?: number;
  agreedPricePerUnit?: number;
  supplierResponse?: string;
  deliveryAddress: string;
  collectionDate?: string;
  status: EnquiryStatus | string;
  orderId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface EnquiriesResponse {
  enquiries: EnquiryItem[];
  total: number;
}

export type PromotionType = 'sponsored_listing' | 'featured_product' | 'promotional_campaign';
export type PromotionStatus = 'pending' | 'active' | 'expired' | 'rejected';

export interface PromotionCampaignItem {
  id: string;
  listingId: string;
  aggregatorId: string;
  type: PromotionType | string;
  priority: number;
  amountPaid: number;
  currency: string;
  durationDays: number;
  startsAt?: string;
  endsAt?: string;
  status: PromotionStatus | string;
  rejectionReason?: string;
  impressions: number;
  clicks: number;
  createdAt: string;
  updatedAt?: string;
}

export interface PromotionsResponse {
  campaigns: PromotionCampaignItem[];
  total: number;
}
