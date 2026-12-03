# FarmTry Web (`farmtry-web`)

Web platform for **FarmTry** — connecting smallholder farmers, field aggregators, corporate offtakers, retail consumers, and operations administrators across **Fresh Produce** (`100% Cash`) and **Agro-Waste** (`70% Cash / 30% Agri-Wallet Voucher`) agricultural supply pipelines.

---

## Portals & Key Features

### 1. Public Marketplace & Consumer Experience
- **Routes**: `/`, `/marketplace`, `/marketplace/:id`, `/cart`, `/wishlist`, `/checkout`, `/orders`
- Live marketplace search, category quick-chips, `Fresh Produce` vs `Farm Waste` pipeline filtering, and `+` listing counters ([MarketplaceHomePage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/marketplace/MarketplaceHomePage.tsx)).
- Cart, wishlist, and escrow checkout ([CheckoutPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/marketplace/CheckoutPage.tsx)) with **5% Platform Service & Escrow Fee** calculation and instant payment recording (`POST /buyer/orders` + `POST /buyer/orders/:id/pay`).
- Consumer order tracking and delivery confirmation ([ConsumerOrdersPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/marketplace/ConsumerOrdersPage.tsx)) supporting direct receipt confirmation, live camera QR scanning, or QR ticket image upload.

### 2. Unified Web Authentication
- **Routes**: `/get-started`, `/login`, `/verify-otp`, `/account-verified`, `/forgot-password`, `/reset-password`
- Cookie-backed session hydration and automatic refresh-token rotation handled centrally in [api.ts](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/lib/api.ts) and [AuthContext.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/context/AuthContext.tsx).
- Role-guarded routes via [ProtectedRoute.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/components/auth/ProtectedRoute.tsx).

### 3. Corporate Buyer Portal (`BUYER`)
- **Routes**: `/buyer`, `/buyer/listings`, `/buyer/listings/:id`, `/buyer/matches`, `/buyer/qr-scanner`, `/buyer/orders`, `/buyer/profile`
- Collapsible sidebar layout ([BuyerLayout.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/components/buyer/BuyerLayout.tsx)) with persistent desktop toggle and mobile navigation drawer/bar.
- Direct batch ordering and escrow settlement on [BuyerListingDetailPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/buyer/BuyerListingDetailPage.tsx) and [OrderPaymentModal.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/components/orders/OrderPaymentModal.tsx) (Bank Transfer, Corporate Card, USSD).
- Automated supply matching ([BuyerMatchesPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/buyer/BuyerMatchesPage.tsx)) with real-time synchronized `kg` stock, partial/full batch acceptance, and linked invoice payment prompts.
- Cross-browser QR delivery verification terminal ([BuyerQrScannerPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/buyer/BuyerQrScannerPage.tsx) & [QrCodeScannerBox.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/components/qr/QrCodeScannerBox.tsx)) using `jsQR` for live camera scanning, QR image uploads, and manual ticket entry.
- Order history, GRN modal, CSV export, delivery confirmation, and dispute filing ([BuyerOrdersPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/buyer/BuyerOrdersPage.tsx)).

### 4. Field Aggregator Portal (`AGGREGATOR`)
- **Routes**: `/aggregator/welcome`, `/aggregator`, `/aggregator/verifications`, `/aggregator/verifications/new`, `/aggregator/farmers`, `/aggregator/matches`, `/aggregator/earnings`, `/aggregator/profile`
- Responsive collapsible desktop sidebar + mobile slide-over drawer and bottom bar ([AggregatorLayout.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/components/aggregator/AggregatorLayout.tsx)).
- 4-step harvest & agro-waste intake wizard ([AggregatorNewLogPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/aggregator/AggregatorNewLogPage.tsx)) with GPS capture, optional farmer/farm name capture, and offline-resilient `clientLogId`.
- Real ISO scannable QR dispatch tickets (`qrcode`) with one-click PNG download ([QrTicketModal.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/components/aggregator/QrTicketModal.tsx)).
- Farmer onboarding & progressive profile completion ([AggregatorFarmersPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/aggregator/AggregatorFarmersPage.tsx)) — phone-only intake farmers flagged with `Needs Details` can be updated via `PATCH /aggregator/farmers/:id`.
- Escrow-aligned commission dashboard ([AggregatorEarningsPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/aggregator/AggregatorEarningsPage.tsx)) distinguishing `Pending Commission` (in escrow) from settled `Total Earnings`.

### 5. Admin Console (`ADMIN`, `SUPER_ADMIN`, `ROOT`)
- **Routes**: `/admin/login`, `/admin`, `/admin/users`, `/admin/farmers`, `/admin/verifications`, `/admin/transactions`, `/admin/matches`, `/admin/disputes`, `/admin/reports`
- Collapsible sidebar layout ([AdminLayout.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/components/admin/AdminLayout.tsx)).
- Platform KPIs tracking **Platform Service Revenue (5%)** and **Active Escrow Held** ([AdminDashboardPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/admin/AdminDashboardPage.tsx), [AdminTransactionsPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/admin/AdminTransactionsPage.tsx), [AdminReportsPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/admin/AdminReportsPage.tsx)).
- Intake verification & KYC queues ([AdminVerificationsPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/admin/AdminVerificationsPage.tsx)), user role management, farmer profile editing ([AdminFarmersPage.tsx](file:///c:/Users/user/Desktop/Hacks/Junction/farmtry-web/src/pages/admin/AdminFarmersPage.tsx)), match reassignment, dispute resolution, and CSV report/audit exports.

---

## Tech Stack

- **Framework**: React 19, TypeScript 5.8, Vite 6
- **Routing**: React Router DOM v7
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **Icons & QR**: `lucide-react`, `qrcode`, `jsqr`

---

## Project Structure

```text
farmtry-web/
├── .env.example          # Sample API base URL config
├── package.json
├── vite.config.ts
└── src/
    ├── assets/           # Product & category images
    ├── components/
    │   ├── admin/        # AdminLayout
    │   ├── aggregator/   # AggregatorLayout, QrTicketModal
    │   ├── auth/         # BrandLogo, ProtectedRoute
    │   ├── buyer/        # BuyerLayout
    │   ├── marketplace/  # MarketplaceHeader, MarketplaceFooter
    │   ├── orders/       # OrderPaymentModal
    │   ├── qr/           # QrCodeScannerBox (camera + image upload)
    │   └── ui/           # Badge, Button, Card, Input, Modal, Spinner, Toast
    ├── context/          # AuthContext, CartContext
    ├── lib/              # api.ts (soft error sanitization), format.ts, aggregatorFarmersStore.ts
    ├── pages/
    │   ├── admin/        # Dashboard, Users, Farmers, Verifications, Transactions, Matches, Disputes, Reports
    │   ├── aggregator/   # Welcome, Home, Verifications, NewLog, Farmers, Matches, Earnings, Profile
    │   ├── auth/         # GetStarted, Login, VerifyOtp, AccountVerified, ForgotPassword, ResetPassword
    │   ├── buyer/        # Dashboard, Listings, ListingDetail, Matches, QrScanner, Orders, Profile
    │   └── marketplace/  # MarketplaceHome, ProductDetail, Cart, Wishlist, Checkout, ConsumerOrders
    └── types/            # api.ts DTO definitions
```

---

## Local Setup & Scripts

### Prerequisites
- Node.js v18+ (v20+ recommended)
- Running instance of the local backend API (`famtry-core-engine`, default `http://localhost:5001/api/v1`)

### Environment Configuration
Create `.env.local` in `farmtry-web/` (do not commit secrets):

```env
VITE_API_BASE_URL=http://localhost:5001/api/v1
```

### Commands

```bash
# Install dependencies
npm install

# Start Vite development server
npm run dev

# Type-check without emitting build files
npm run typecheck

# Type-check and build production bundle into dist/
npm run build

# Preview production build locally
npm run preview
```

---

## End-to-End Platform Flow

1. **Field Intake**: An Aggregator logs produce or agro-waste (even with just a farmer's phone number) and receives an ISO scannable QR dispatch ticket.
2. **Verification & Listing**: Admin verifies the batch, locking the farmer payout (`100% Cash` or `70/30 Split`) and aggregator `3.5%` commission in escrow while publishing the `kg` stock to both the Public Marketplace and Corporate Buyer Matches.
3. **Unified Stock Sync**: Retail consumer cart checkouts and corporate buyer match acceptances deduct from the exact same `kg` balance atomically so batches cannot be oversold.
4. **Escrow Payment & Delivery Verification**: Buyers settle orders (`+5%` platform fee) into escrow, then confirm delivery via the QR scanner (camera, QR PNG upload, or code) or direct receipt—releasing farmer wallets, agri-vouchers, and aggregator commissions proportionally per `kg` delivered.
