import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { ToastProvider } from '@/components/ui/Toast';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { GetStartedPage } from '@/pages/auth/GetStartedPage';
import { AggregatorJoinPage } from '@/pages/auth/AggregatorJoinPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { VerifyOtpPage } from '@/pages/auth/VerifyOtpPage';
import { AccountVerifiedPage } from '@/pages/auth/AccountVerifiedPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { MarketplaceHomePage } from '@/pages/marketplace/MarketplaceHomePage';
import { ProductDetailPage } from '@/pages/marketplace/ProductDetailPage';
import { CartPage } from '@/pages/marketplace/CartPage';
import { WishlistPage } from '@/pages/marketplace/WishlistPage';
import { CheckoutPage } from '@/pages/marketplace/CheckoutPage';
import { ConsumerOrdersPage } from '@/pages/marketplace/ConsumerOrdersPage';
import { BuyerLayout } from '@/components/buyer/BuyerLayout';
import { BuyerDashboardPage } from '@/pages/buyer/BuyerDashboardPage';
import { BuyerListingsPage } from '@/pages/buyer/BuyerListingsPage';
import { BuyerListingDetailPage } from '@/pages/buyer/BuyerListingDetailPage';
import { BuyerMatchesPage } from '@/pages/buyer/BuyerMatchesPage';
import { BuyerEnquiriesPage } from '@/pages/buyer/BuyerEnquiriesPage';
import { BuyerQrScannerPage } from '@/pages/buyer/BuyerQrScannerPage';
import { BuyerOrdersPage } from '@/pages/buyer/BuyerOrdersPage';
import { BuyerProfilePage } from '@/pages/buyer/BuyerProfilePage';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminFarmersPage } from '@/pages/admin/AdminFarmersPage';
import { AdminVerificationsPage } from '@/pages/admin/AdminVerificationsPage';
import { AdminInvitesPage } from '@/pages/admin/AdminInvitesPage';
import { AdminPromotionsPage } from '@/pages/admin/AdminPromotionsPage';
import { AdminTransactionsPage } from '@/pages/admin/AdminTransactionsPage';
import { AdminMatchesPage } from '@/pages/admin/AdminMatchesPage';
import { AdminDisputesPage } from '@/pages/admin/AdminDisputesPage';
import { AdminReportsPage } from '@/pages/admin/AdminReportsPage';
import { AggregatorLayout } from '@/components/aggregator/AggregatorLayout';
import { AggregatorWelcomePage } from '@/pages/aggregator/AggregatorWelcomePage';
import { AggregatorHomePage } from '@/pages/aggregator/AggregatorHomePage';
import { AggregatorVerificationsPage } from '@/pages/aggregator/AggregatorVerificationsPage';
import { AggregatorNewLogPage } from '@/pages/aggregator/AggregatorNewLogPage';
import { AggregatorMatchesPage } from '@/pages/aggregator/AggregatorMatchesPage';
import { AggregatorEnquiriesPage } from '@/pages/aggregator/AggregatorEnquiriesPage';
import { AggregatorPromotionsPage } from '@/pages/aggregator/AggregatorPromotionsPage';
import { AggregatorEarningsPage } from '@/pages/aggregator/AggregatorEarningsPage';
import { AggregatorFarmersPage } from '@/pages/aggregator/AggregatorFarmersPage';
import { AggregatorProfilePage } from '@/pages/aggregator/AggregatorProfilePage';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <Routes>
              {/* Phase 3A: Public Marketplace & Guest Cart / Wishlist */}
              <Route path="/" element={<MarketplaceHomePage />} />
              <Route path="/marketplace" element={<MarketplaceHomePage />} />
              <Route path="/marketplace/:id" element={<ProductDetailPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/wishlist" element={<WishlistPage />} />

              {/* Phase 2: Unified Web Authentication */}
              <Route path="/get-started" element={<GetStartedPage />} />
              <Route path="/aggregator/join" element={<AggregatorJoinPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/verify-otp" element={<VerifyOtpPage />} />
              <Route path="/account-verified" element={<AccountVerifiedPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route element={<ProtectedRoute allowedRoles={['BUYER', 'CONSUMER']} />}>
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/orders" element={<ConsumerOrdersPage />} />
              </Route>

            {/* Phase 4: Corporate Buyer Portal */}
            <Route element={<ProtectedRoute allowedRoles={['BUYER']} />}>
              <Route path="/buyer" element={<BuyerLayout />}>
                <Route index element={<BuyerDashboardPage />} />
                <Route path="listings" element={<BuyerListingsPage />} />
                <Route path="listings/:id" element={<BuyerListingDetailPage />} />
                <Route path="matches" element={<BuyerMatchesPage />} />
                <Route path="enquiries" element={<BuyerEnquiriesPage />} />
                <Route path="qr-scanner" element={<BuyerQrScannerPage />} />
                <Route path="orders" element={<BuyerOrdersPage />} />
                <Route path="profile" element={<BuyerProfilePage />} />
              </Route>
            </Route>

            {/* Phases 5 & 6: Admin Portal */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={['ADMIN', 'SUPER_ADMIN', 'ROOT']}
                  loginPath="/admin/login"
                />
              }
            >
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="farmers" element={<AdminFarmersPage />} />
                <Route path="verifications" element={<AdminVerificationsPage />} />
                <Route path="invites" element={<AdminInvitesPage />} />
                <Route path="promotions" element={<AdminPromotionsPage />} />
                <Route path="transactions" element={<AdminTransactionsPage />} />
                <Route path="matches" element={<AdminMatchesPage />} />
                <Route path="disputes" element={<AdminDisputesPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Route>
            </Route>

            {/* Phase 7: Field Aggregator Portal */}
            <Route path="/aggregator/welcome" element={<AggregatorWelcomePage />} />
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={['AGGREGATOR']}
                  loginPath="/aggregator/welcome"
                />
              }
            >
              <Route path="/aggregator" element={<AggregatorLayout />}>
                <Route index element={<AggregatorHomePage />} />
                <Route path="verifications" element={<AggregatorVerificationsPage />} />
                <Route path="verifications/new" element={<AggregatorNewLogPage />} />
                <Route path="matches" element={<AggregatorMatchesPage />} />
                <Route path="enquiries" element={<AggregatorEnquiriesPage />} />
                <Route path="promotions" element={<AggregatorPromotionsPage />} />
                <Route path="earnings" element={<AggregatorEarningsPage />} />
                <Route path="farmers" element={<AggregatorFarmersPage />} />
                <Route path="profile" element={<AggregatorProfilePage />} />
                <Route path="*" element={<Navigate to="/aggregator" replace />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
