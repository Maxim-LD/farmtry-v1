import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/auth/BrandLogo';

export function MarketplaceFooter() {
  return (
    <footer className="bg-[#0b2014] text-emerald-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white">
                <BrandLogo size="sm" />
              </span>
              <span className="font-sans text-xl font-bold text-white">Farmtry</span>
            </Link>
            <p className="text-xs leading-relaxed text-emerald-200/80">
              We help businesses buy verified farm goods, turn organic agricultural waste into
              value, and settle payments securely across growing farming areas.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/60 px-3 py-1 text-[11px] font-medium text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>CAC Accredited</span>
            </div>
          </div>

          {/* Enterprise */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300/80">
              ENTERPRISE
            </h3>
            <ul className="space-y-2 text-xs text-emerald-100/80">
              <li>
                <Link to="/buyer" className="hover:text-white">
                  Corporate Buyer Suite
                </Link>
              </li>
              {/* <li>
                <Link to="/aggregator" className="hover:text-white">
                  Aggregator Hub
                </Link>
              </li> */}
              <li>
                <Link to="/?pipeline=waste" className="hover:text-white">
                  Agri Waste Exchange
                </Link>
              </li>
              <li>
                <Link to="/get-started" className="hover:text-white">
                  Create Account
                </Link>
              </li>
            </ul>
          </div>

          {/* Governance & Trust */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300/80">
              GOVERNANCE &amp; TRUST
            </h3>
            <ul className="space-y-2 text-xs text-emerald-100/80">
              <li>FIRS &amp; CAC Verification</li>
              <li>Quality Grading Standards</li>
              <li>Master Service Agreement</li>
              <li>Data Protection Policy</li>
            </ul>
          </div>

          {/* Support & Desk */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300/80">
              SUPPORT &amp; DESK
            </h3>
            <ul className="space-y-2 text-xs text-emerald-100/80">
              <li>Direct Support: +234 809 409 1115</li>
              <li>Email: farmtrytech@gmail.com</li>
              {/* <li>
                <Link to="/admin/login" className="hover:text-white">
                  Admin Portal
                </Link>
              </li> */}
              <li>Official Hours: 08:00 – 22:00 WAT</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-[11px] text-emerald-200/70 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} Farmtry Agrisystems Limited. All rights reserved.</p>
          <p>
            CAC Registered &bull; NAFDAC Quality Traceability Compliant &bull; Secured by Farmtry
            Guarantee
          </p>
        </div>
      </div>
    </footer>
  );
}
