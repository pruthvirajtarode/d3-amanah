import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';

type AccessMode = 'admin' | 'farm' | 'participant';

export const LoginPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = (searchParams.get('mode') as AccessMode) || 'admin';
  const [mode, setMode] = useState<AccessMode>(
    ['admin', 'farm', 'participant'].includes(initialMode) ? initialMode : 'admin'
  );

  const { loginWithCredentials, loginDemoRole, loginParticipant, state } = useAmanah();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [orderRef, setOrderRef] = useState('');
  const [orderName, setOrderName] = useState('');
  const [phone, setPhone] = useState('');
  const [participantEmail, setParticipantEmail] = useState('');
  const [lookupType, setLookupType] = useState<'ref' | 'details'>('ref');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const paramMode = searchParams.get('mode') as AccessMode | null;
    if (paramMode && ['admin', 'farm', 'participant'].includes(paramMode)) {
      setMode(paramMode);
    }
  }, [searchParams]);

  const switchMode = (nextMode: AccessMode) => {
    setMode(nextMode);
    setError(null);
    if (nextMode === 'admin') {
      setSearchParams({});
    } else {
      setSearchParams({ mode: nextMode });
    }
  };

  const routeByRole = (role?: string) => {
    if (role === 'd3_super_admin') navigate('/super-admin', { replace: true });
    else if (role === 'farm_partner') navigate('/farm', { replace: true });
    else if (role === 'participant') navigate('/portal', { replace: true });
    else navigate('/admin', { replace: true });
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await loginWithCredentials(email, password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Unable to sign in.');
      return;
    }
    if (mode === 'farm' && res.role === 'farm_partner') {
      navigate('/farm', { replace: true });
      return;
    }
    routeByRole(res.role);
  };

  const handleParticipantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res =
      lookupType === 'ref'
        ? loginParticipant({ orderRef })
        : loginParticipant({ orderName, phone, email: participantEmail });
    if (!res.ok) {
      setError(res.error || 'Order not found.');
      return;
    }
    navigate('/portal', { replace: true });
  };

  const handleDemoLaunch = (profileId: string) => {
    setError(null);
    const res = loginDemoRole(profileId);
    if (res.ok) {
      routeByRole(res.role);
    }
  };

  const handleDemoParticipant = (ref: string) => {
    const res = loginParticipant({ orderRef: ref });
    if (res.ok) {
      navigate('/portal', { replace: true });
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden grid lg:grid-cols-12 bg-[#F4F6FB]">
      {/* Left Executive Brand Panel */}
      <div className="lg:col-span-5 min-w-0 bg-gradient-to-br from-[#0D113E] via-[#11164D] to-[#151B54] text-white px-5 py-7 sm:px-10 lg:px-10 lg:py-9 flex flex-col justify-between relative overflow-hidden">
        {/* Ambient Brand Glows */}
        <div
          className="absolute -top-28 -right-28 w-80 h-80 rounded-full opacity-25 blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, #E93A7D 0%, transparent 70%)' }}
        />
        <div
          className="absolute -bottom-28 -left-24 w-80 h-80 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, #F5C518 0%, transparent 70%)' }}
        />

        {/* Top: Crisp Brand Lockup & Hero */}
        <div className="relative z-10 space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-12 rounded-2xl overflow-hidden shadow-lg ring-2 ring-white/25 shrink-0 bg-white p-1 flex items-center justify-center">
              <img
                src="/d3-logo.png"
                alt="Daredevil Digital D3 Amanah"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="font-heading font-extrabold text-xl tracking-tight text-white leading-tight">
                D3 Amanah
              </div>
              <div className="text-xs text-white/70 font-medium">
                by Daredevil Digital (Singapore)
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#F5C518] text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Qurban 1448H & Year-Round Aqiqah SaaS</span>
          </div>

          <div>
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl xl:text-[34px] leading-[1.15] tracking-tight text-white mb-3">
              Multi-Tenant Qurban & Aqiqah Operations Cloud
            </h1>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              Built in Singapore for mosques, Islamic agencies, and charities across Singapore and
              Malaysia. Zero overselling, automatic 1/7 cattle share pooling, PayNow reconciliation,
              Farm Partner PWA, and instant QR certificates.
            </p>
          </div>

          {/* Key Capabilities */}
          <div className="space-y-2.5 text-xs sm:text-sm pt-1">
            {[
              'Hard quota caps & automatic 7-slot cow share pooling',
              'Singapore cold-chain delivery zone dispatch & PayNow UEN ledger',
              'White-label storefronts, HMAC webhooks & PDPA audit trails',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-white/90">
                <CheckCircle2 className="w-4 h-4 text-[#F5C518] shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* Executive Metrics Strip (Eliminates dead whitespace & adds visual depth) */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <div className="rounded-xl bg-white/[0.07] border border-white/10 p-3">
              <div className="font-heading font-extrabold text-base text-[#F5C518]">100%</div>
              <div className="text-[11px] text-white/70 leading-tight mt-0.5">Zero Overselling</div>
            </div>
            <div className="rounded-xl bg-white/[0.07] border border-white/10 p-3">
              <div className="font-heading font-extrabold text-base text-white">1/7 Pool</div>
              <div className="text-[11px] text-white/70 leading-tight mt-0.5">Auto Cow Batching</div>
            </div>
            <div className="rounded-xl bg-white/[0.07] border border-white/10 p-3">
              <div className="font-heading font-extrabold text-base text-emerald-400">SG / MY</div>
              <div className="text-[11px] text-white/70 leading-tight mt-0.5">SGD & MYR Ready</div>
            </div>
          </div>
        </div>

        {/* Bottom: Live Public Storefront Previews */}
        <div className="relative z-10 pt-5 mt-6 border-t border-white/15">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-white/60 mb-2.5 font-semibold">
            <Globe className="w-3.5 h-3.5 text-[#F5C518]" />
            <span>Live Public Storefront Previews</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {state.tenants.map((t) => (
              <Link
                key={t.id}
                to={`/book/${t.slug}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-medium text-white transition-colors"
              >
                <span>{t.brand_name}</span>
                <ExternalLink className="w-3 h-3 text-[#F5C518]" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Right Executive Sign-In Panel */}
      <div className="lg:col-span-7 min-w-0 px-3.5 py-6 sm:px-8 lg:px-10 lg:py-8 flex items-center justify-center">
        <div className="w-full max-w-[540px] min-w-0">
          {/* Unified Elevated Auth Card */}
          <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-elevated overflow-hidden">
            {/* Integrated Top Mode Switcher Bar */}
            <div className="bg-[#F8FAFC] border-b border-[#E2E8F0] p-1.5 sm:p-2">
              <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
                <button
                  type="button"
                  onClick={() => switchMode('admin')}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2 sm:py-2.5 px-1 sm:px-2.5 rounded-2xl text-[11px] sm:text-xs font-bold transition-all min-w-0 ${
                    mode === 'admin'
                      ? 'bg-[#0D113E] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white hover:text-[#0D113E]'
                  }`}
                >
                  <Building2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">Agency / D3</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('farm')}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2 sm:py-2.5 px-1 sm:px-2.5 rounded-2xl text-[11px] sm:text-xs font-bold transition-all min-w-0 ${
                    mode === 'farm'
                      ? 'bg-[#0D113E] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white hover:text-[#0D113E]'
                  }`}
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span className="truncate">Farm PWA</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('participant')}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2 sm:py-2.5 px-1 sm:px-2.5 rounded-2xl text-[11px] sm:text-xs font-bold transition-all min-w-0 ${
                    mode === 'participant'
                      ? 'bg-[#0D113E] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white hover:text-[#0D113E]'
                  }`}
                >
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span className="truncate">Participant</span>
                </button>
              </div>
            </div>

            {/* Card Body */}
            <div className="p-5 sm:p-7">
              <div className="mb-5">
                <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-[#0D113E] tracking-tight">
                  {mode === 'admin' && 'Agency & D3 Admin Sign In'}
                  {mode === 'farm' && 'Farm Partner PWA Sign In'}
                  {mode === 'participant' && 'Participant Self-Service Portal'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {mode === 'admin' &&
                    'Authenticated via salted SHA-256 verification with 5-attempt lockout protection.'}
                  {mode === 'farm' &&
                    'Routes directly to the mobile-first Farm Partner PWA scoped to your assigned location.'}
                  {mode === 'participant' &&
                    'Strictly isolated per order. Check livestock progress, delivery slot, and QR certificate.'}
                </p>
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {error}
                </div>
              )}

              {mode !== 'participant' ? (
                <form onSubmit={handleStaffSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Work Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={
                          mode === 'farm' ? 'farm.indonesia@d3amanah.sg' : 'ops@d3amanah.sg'
                        }
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0D113E] placeholder:text-slate-400 focus:outline-none focus:border-[#0D113E] focus:ring-2 focus:ring-[#0D113E]/15 transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0D113E] placeholder:text-slate-400 focus:outline-none focus:border-[#0D113E] focus:ring-2 focus:ring-[#0D113E]/15 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0D113E] p-1"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-xl font-heading font-bold text-sm bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] flex items-center justify-center gap-2 transition-all shadow-sm hover:shadow"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {loading
                        ? 'Verifying...'
                        : mode === 'farm'
                        ? 'Sign In to Farm PWA'
                        : 'Sign In to Workspace'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleParticipantSubmit} className="space-y-3.5">
                  <div className="flex gap-1.5 p-1 bg-[#F4F6FB] rounded-xl border border-[#E2E8F0]">
                    <button
                      type="button"
                      onClick={() => setLookupType('ref')}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                        lookupType === 'ref'
                          ? 'bg-white text-[#0D113E] shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Quick Order Reference
                    </button>
                    <button
                      type="button"
                      onClick={() => setLookupType('details')}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                        lookupType === 'details'
                          ? 'bg-white text-[#0D113E] shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Name + Phone + Email
                    </button>
                  </div>

                  {lookupType === 'ref' ? (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Order Reference
                      </label>
                      <input
                        type="text"
                        required
                        value={orderRef}
                        onChange={(e) => setOrderRef(e.target.value)}
                        placeholder="e.g. AMN-SG-2701 or AMN-SG-2703"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] font-mono-code text-sm focus:outline-none focus:border-[#0D113E] focus:ring-2 focus:ring-[#0D113E]/15"
                      />
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Exact Order Name
                        </label>
                        <input
                          type="text"
                          required
                          value={orderName}
                          onChange={(e) => setOrderName(e.target.value)}
                          placeholder="Ahmad Zaki bin Salleh"
                          className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0D113E]"
                        />
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Contact Number
                          </label>
                          <input
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+65 9123 4567"
                            className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0D113E]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Email Address
                          </label>
                          <input
                            type="email"
                            required
                            value={participantEmail}
                            onChange={(e) => setParticipantEmail(e.target.value)}
                            placeholder="ahmad.zaki@example.sg"
                            className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0D113E]"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3 px-4 rounded-xl font-heading font-bold text-sm bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] flex items-center justify-center gap-2 transition-all shadow-sm"
                  >
                    <span>Access My Qurban / Aqiqah Order</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}

              {/* Interactive Demo Walkthrough Launcher (Zero plaintext passwords stored) */}
              <div className="mt-5 pt-5 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <Sparkles className="w-3.5 h-3.5 text-[#E93A7D]" />
                    Interactive Demo Walkthrough
                  </span>
                  <span className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-full font-bold">
                    1-Click Role Preview
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDemoLaunch('usr-super-01')}
                    className="group text-left p-2.5 rounded-xl border border-[#E2E8F0] hover:border-[#0D113E] hover:bg-[#F8FAFC] transition-all flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#0D113E] text-[#F5C518] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0D113E] group-hover:text-[#2563EB] truncate">
                        D3 Super Admin
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        SaaS Agencies & White-Label
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDemoLaunch('usr-sg-admin-01')}
                    className="group text-left p-2.5 rounded-xl border border-[#E2E8F0] hover:border-[#0D113E] hover:bg-[#F8FAFC] transition-all flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0D113E] group-hover:text-[#2563EB] truncate">
                        Agency Admin (SG)
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        D3 Amanah Demo (SGD)
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDemoLaunch('usr-my-admin-01')}
                    className="group text-left p-2.5 rounded-xl border border-[#E2E8F0] hover:border-[#0D113E] hover:bg-[#F8FAFC] transition-all flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#E93A7D]/10 text-[#E93A7D] flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0D113E] group-hover:text-[#2563EB] truncate">
                        Agency Admin (MY)
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Nurul Iman Qurban (MYR)
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDemoLaunch('usr-sg-farm-01')}
                    className="group text-left p-2.5 rounded-xl border border-[#E2E8F0] hover:border-[#0D113E] hover:bg-[#F8FAFC] transition-all flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0D113E] group-hover:text-[#2563EB] truncate">
                        Farm Partner PWA
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        East Java & Australia Field
                      </div>
                    </div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleDemoParticipant('AMN-SG-2701')}
                  className="mt-2 w-full group text-left p-2.5 rounded-xl border border-[#E2E8F0] hover:border-[#0D113E] hover:bg-[#F8FAFC] transition-all flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#F5C518]/20 text-[#0D113E] flex items-center justify-center shrink-0">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0D113E] group-hover:text-[#2563EB] truncate">
                        Participant Self-Service Portal
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Order AMN-SG-2701 (Ahmad Zaki bin Salleh)
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0D113E] group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
