import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  ExternalLink,
  Lock,
  LogIn,
  Mail,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';

type AccessMode = 'admin' | 'farm' | 'participant';

const PLATFORM_PILLS = [
  'Qurban 1448H',
  'Aqiqah',
  '1/7 Share Pooling',
  'PayNow Ledger',
  'Farm PWA',
  'QR Certificates',
];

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
      {/* Left Brand Showcase Panel (~55% width, Centered Executive Composition) */}
      <div className="lg:col-span-6 xl:col-span-7 min-w-0 bg-gradient-to-br from-[#090C2B] via-[#0D113E] to-[#151B54] text-white px-6 py-12 sm:px-12 flex flex-col items-center justify-center relative overflow-hidden">
        {/* Soft Warm Gold Center Halo */}
        <div
          className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, #F5C518 0%, transparent 70%)' }}
        />

        <div className="relative z-10 max-w-lg w-full text-center flex flex-col items-center">
          {/* Centerpiece Crisp White D3 Logo */}
          <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-3xl bg-white p-4 shadow-2xl ring-4 ring-white/15 flex items-center justify-center mb-7">
            <img
              src="/d3-logo.png"
              alt="Daredevil Digital D3 Amanah"
              className="w-full h-full object-contain"
            />
          </div>

          <h1 className="font-cert text-4xl sm:text-5xl font-bold tracking-tight text-white mb-2">
            D3 Amanah
          </h1>

          <p className="font-cert italic text-lg sm:text-xl text-[#F5C518] mb-5">
            Multi-Tenant Qurban & Aqiqah Operations Cloud
          </p>

          <div className="w-16 h-0.5 rounded-full bg-gradient-to-r from-transparent via-[#F5C518] to-transparent mb-5" />

          <p className="text-sm text-white/75 leading-relaxed max-w-md mb-7">
            A complete platform built in Singapore by Daredevil Digital to manage Qurban 1448H
            registrations, 1/7 share pooling, payments, deliveries, and QR digital certificates.
          </p>

          {/* Clean Centered Feature Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-md mb-8">
            {PLATFORM_PILLS.map((pill) => (
              <span
                key={pill}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white/[0.06] border border-[#F5C518]/30 text-[#F5C518]/95"
              >
                {pill}
              </span>
            ))}
          </div>

          {/* Subtle Storefront Preview Links */}
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-white/65">
            {state.tenants.map((t) => (
              <Link
                key={t.id}
                to={`/book/${t.slug}`}
                className="inline-flex items-center gap-1.5 hover:text-[#F5C518] transition-colors font-medium"
              >
                <span>{t.brand_name}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Right Executive Floating Auth Surface */}
      <div className="lg:col-span-6 xl:col-span-5 min-w-0 bg-gradient-to-b from-[#F4F6FB] to-[#EBF0F9] px-4 py-8 sm:px-8 lg:px-10 flex flex-col items-center justify-center relative">
        <div className="w-full max-w-[440px] min-w-0 fade-up">
          {/* Elevated Executive Card with Signature D3 Top Accent Strip */}
          <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-2xl overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#0D113E] via-[#E93A7D] to-[#F5C518]" />

            <div className="p-6 sm:p-8">
              {/* Brand Header Lockup */}
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-10 rounded-xl bg-white border border-[#E2E8F0] shadow-xs p-1 flex items-center justify-center shrink-0">
                    <img
                      src="/d3-logo.png"
                      alt="D3 Amanah"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <div className="font-heading font-extrabold text-sm text-[#0D113E] tracking-tight leading-tight">
                      D3 Amanah
                    </div>
                    <div className="text-[11px] font-semibold text-amber-600 tracking-wide">
                      Operations SaaS
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#F4F6FB] border border-[#E2E8F0] text-[10px] font-bold uppercase tracking-widest text-[#0D113E]">
                  1448H
                </span>
              </div>

              {/* Refined Typography Heading */}
              <div className="mb-5">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#2563EB] mb-1">
                  {mode === 'admin' && 'Workspace Access'}
                  {mode === 'farm' && 'Field Operations'}
                  {mode === 'participant' && 'Order Lookup'}
                </div>
                <h2 className="font-heading font-extrabold text-[24px] sm:text-[26px] text-[#0D113E] tracking-[-0.025em] leading-tight">
                  {mode === 'admin' && 'Agency & D3 Admin Sign In'}
                  {mode === 'farm' && 'Farm Partner Sign In'}
                  {mode === 'participant' && 'Participant Portal'}
                </h2>
                <p className="text-[13px] text-slate-500 mt-1 leading-relaxed">
                  {mode === 'admin' && 'Enter your credentials to access the operations cloud.'}
                  {mode === 'farm' && 'Sign in to launch the mobile-first Farm Partner PWA.'}
                  {mode === 'participant' && 'Track your Qurban / Aqiqah status and QR certificate.'}
                </p>
              </div>

              {/* Polished 3-Mode Pill Switcher */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F4F6FB] border border-[#E2E8F0] mb-5">
                <button
                  type="button"
                  onClick={() => switchMode('admin')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[11px] font-bold tracking-tight transition-all ${
                    mode === 'admin'
                      ? 'bg-[#0D113E] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0D113E]'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Agency</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('farm')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[11px] font-bold tracking-tight transition-all ${
                    mode === 'farm'
                      ? 'bg-[#0D113E] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0D113E]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Farm PWA</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('participant')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[11px] font-bold tracking-tight transition-all ${
                    mode === 'participant'
                      ? 'bg-[#0D113E] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0D113E]'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Participant</span>
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {error}
                </div>
              )}

              {mode !== 'participant' ? (
                <form onSubmit={handleStaffSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold tracking-wide text-slate-700 mb-1.5">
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
                        className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-medium text-[#0D113E] placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:border-[#0D113E] focus:ring-4 focus:ring-[#0D113E]/10 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold tracking-wide text-slate-700 mb-1.5">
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
                        className="w-full h-11 pl-10 pr-10 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-medium text-[#0D113E] placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:border-[#0D113E] focus:ring-4 focus:ring-[#0D113E]/10 transition-all"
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
                    className="w-full h-11 px-4 rounded-xl font-heading font-bold text-sm tracking-tight bg-gradient-to-r from-[#F5C518] to-[#EAB308] hover:brightness-95 text-[#0D113E] flex items-center justify-center gap-2 transition-all shadow-md shadow-[#F5C518]/25 hover:-translate-y-0.5"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{loading ? 'Signing in...' : 'Sign In to Workspace'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleParticipantSubmit} className="space-y-3.5">
                  <div className="flex gap-1.5 p-1 bg-[#F4F6FB] rounded-xl border border-[#E2E8F0]">
                    <button
                      type="button"
                      onClick={() => setLookupType('ref')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        lookupType === 'ref' ? 'bg-white text-[#0D113E] shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      Order Reference
                    </button>
                    <button
                      type="button"
                      onClick={() => setLookupType('details')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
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
                      <label className="block text-xs font-semibold tracking-wide text-slate-700 mb-1.5">
                        Order Reference
                      </label>
                      <input
                        type="text"
                        required
                        value={orderRef}
                        onChange={(e) => setOrderRef(e.target.value)}
                        placeholder="e.g. AMN-SG-2701"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] font-mono-code text-sm font-semibold text-[#0D113E] focus:bg-white focus:outline-none focus:border-[#0D113E] focus:ring-4 focus:ring-[#0D113E]/10"
                      />
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        required
                        value={orderName}
                        onChange={(e) => setOrderName(e.target.value)}
                        placeholder="Exact Order Name"
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                      />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Contact Number (+65 ...)"
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                      />
                      <input
                        type="email"
                        required
                        value={participantEmail}
                        onChange={(e) => setParticipantEmail(e.target.value)}
                        placeholder="Email Address"
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                      />
                    </>
                  )}

                  <button
                    type="submit"
                    className="w-full h-11 px-4 rounded-xl font-heading font-bold text-sm tracking-tight bg-gradient-to-r from-[#F5C518] to-[#EAB308] hover:brightness-95 text-[#0D113E] flex items-center justify-center gap-2 transition-all shadow-md shadow-[#F5C518]/25"
                  >
                    <span>Access Participant Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}

              {/* Quick Demo Role Pills */}
              <div className="mt-6 pt-5 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Quick Demo Walkthrough
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    1-Click
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'D3 Super Admin', dot: '#0D113E', onClick: () => handleDemoLaunch('usr-super-01') },
                    { label: 'Agency Admin (SG)', dot: '#2563EB', onClick: () => handleDemoLaunch('usr-sg-admin-01') },
                    { label: 'Agency Admin (MY)', dot: '#E93A7D', onClick: () => handleDemoLaunch('usr-my-admin-01') },
                    { label: 'Farm PWA', dot: '#10B981', onClick: () => handleDemoLaunch('usr-sg-farm-01') },
                    { label: 'Participant', dot: '#F5C518', onClick: () => handleDemoParticipant('AMN-SG-2701') },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white hover:border-[#0D113E] hover:shadow-xs text-[11px] font-semibold text-[#0D113E] transition-all"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.dot }}
                      />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Link & Attribution */}
          <div className="mt-5 text-center space-y-1.5">
            {mode !== 'participant' && (
              <div className="text-xs text-slate-600">
                Are you a participant?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('participant')}
                  className="font-bold text-[#0D113E] hover:text-[#2563EB] underline underline-offset-2"
                >
                  Access the portal
                </button>
              </div>
            )}
            <div className="text-[11px] text-slate-400 font-medium">
              Built by Daredevil Digital (D3) · D3 Amanah Cloud
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
