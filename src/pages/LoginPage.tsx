import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  ShieldCheck,
  Smartphone,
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
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F4F6FB]">
      {/* Left Executive Brand Panel */}
      <div className="lg:col-span-5 bg-[#0D113E] text-white p-6 sm:p-10 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <div
          className="absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, #E93A7D 0%, transparent 70%)' }}
        />
        <div
          className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, #F5C518 0%, transparent 70%)' }}
        />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-8">
            <img
              src="/d3-logo.png"
              alt="Daredevil Digital D3 Amanah"
              className="w-12 h-12 rounded-xl bg-white/10 p-1.5 object-contain"
            />
            <div>
              <div className="font-heading font-extrabold text-xl tracking-tight">D3 Amanah</div>
              <div className="text-xs text-white/70">by Daredevil Digital (Singapore)</div>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#F5C518] text-xs font-semibold mb-4">
            <ShieldCheck className="w-3.5 h-3.5" />
            Qurban 1448H & Year-Round Aqiqah SaaS
          </span>

          <h1 className="font-heading font-extrabold text-3xl sm:text-4xl leading-tight mb-4">
            Multi-Tenant Qurban & Aqiqah Operations Cloud
          </h1>

          <p className="text-sm text-white/75 leading-relaxed mb-8">
            Built in Singapore for mosques, Islamic agencies, and charitable organisations across
            Singapore and Malaysia. Zero overselling, automatic 1/7 cattle share pooling, PayNow
            reconciliation, Farm Partner PWA, and instant QR certificates.
          </p>

          <div className="space-y-3 text-sm">
            {[
              'Hard quota caps & automatic 7-slot cow share pooling',
              'Singapore cold-chain delivery zone dispatch & PayNow UEN ledger',
              'White-label storefronts, HMAC webhooks & PDPA audit trails',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-white/85">
                <CheckCircle2 className="w-4 h-4 text-[#F5C518] shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 pt-8 mt-8 border-t border-white/10">
          <div className="text-xs text-white/60 mb-3 font-medium">Live Public Storefront Previews</div>
          <div className="flex flex-wrap gap-2">
            {state.tenants.map((t) => (
              <Link
                key={t.id}
                to={`/book/${t.slug}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
              >
                <span>{t.brand_name}</span>
                <ExternalLink className="w-3 h-3 text-[#F5C518]" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="lg:col-span-7 p-5 sm:p-8 lg:p-12 flex items-center justify-center">
        <div className="w-full max-w-xl">
          {/* 3 Access Modes Switcher */}
          <div className="grid grid-cols-3 gap-2 p-1.5 bg-white rounded-2xl border border-[#E2E8F0] shadow-card mb-6">
            <button
              type="button"
              onClick={() => switchMode('admin')}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-semibold transition-all ${
                mode === 'admin'
                  ? 'bg-[#0D113E] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-[#F4F6FB]'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Agency / D3</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('farm')}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-semibold transition-all ${
                mode === 'farm'
                  ? 'bg-[#0D113E] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-[#F4F6FB]'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>Farm PWA</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('participant')}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-semibold transition-all ${
                mode === 'participant'
                  ? 'bg-[#0D113E] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-[#F4F6FB]'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>Participant</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="font-heading font-bold text-2xl text-[#0D113E]">
                {mode === 'admin' && 'Agency & D3 Admin Sign In'}
                {mode === 'farm' && 'Farm Partner PWA Sign In'}
                {mode === 'participant' && 'Participant Self-Service Portal'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {mode === 'admin' &&
                  'Authenticated via salted SHA-256 verification with 5-attempt lockout protection.'}
                {mode === 'farm' &&
                  'Routes directly to the mobile-first Farm Partner PWA scoped to your assigned location.'}
                {mode === 'participant' &&
                  'Strictly isolated per order. Check livestock progress, delivery slot, and QR certificate.'}
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            {mode !== 'participant' ? (
              <form onSubmit={handleStaffSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      mode === 'farm' ? 'farm.indonesia@d3amanah.sg' : 'ops@d3amanah.sg'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D113E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D113E]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl font-semibold text-sm bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] flex items-center justify-center gap-2 transition-colors shadow-sm"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{loading ? 'Verifying...' : mode === 'farm' ? 'Sign In to Farm PWA' : 'Sign In to Workspace'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleParticipantSubmit} className="space-y-4">
                <div className="flex gap-2 p-1 bg-[#F4F6FB] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setLookupType('ref')}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold ${
                      lookupType === 'ref' ? 'bg-white text-[#0D113E] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Quick Order Reference
                  </button>
                  <button
                    type="button"
                    onClick={() => setLookupType('details')}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold ${
                      lookupType === 'details' ? 'bg-white text-[#0D113E] shadow-xs' : 'text-slate-600'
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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] font-mono-code text-sm focus:outline-none focus:ring-2 focus:ring-[#0D113E]"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Exact Order Name
                      </label>
                      <input
                        type="text"
                        required
                        value={orderName}
                        onChange={(e) => setOrderName(e.target.value)}
                        placeholder="Ahmad Zaki bin Salleh"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D113E]"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Contact Number
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+65 9123 4567"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D113E]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={participantEmail}
                          onChange={(e) => setParticipantEmail(e.target.value)}
                          placeholder="ahmad.zaki@example.sg"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D113E]"
                        />
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  className="w-full py-3 px-4 rounded-xl font-semibold text-sm bg-[#F5C518] hover:bg-[#EAB308] text-[#0D113E] flex items-center justify-center gap-2 transition-colors shadow-sm"
                >
                  <span>Access My Qurban / Aqiqah Order</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* Interactive Demo Walkthrough Launcher (Zero plaintext passwords stored) */}
            <div className="mt-7 pt-6 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Interactive Demo Walkthrough
                </span>
                <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold">
                  1-Click Role Preview
                </span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDemoLaunch('usr-super-01')}
                  className="text-left p-3 rounded-xl border border-[#E2E8F0] hover:border-[#0D113E] hover:bg-[#F4F6FB] transition-colors"
                >
                  <div className="text-xs font-bold text-[#0D113E]">D3 Super Admin</div>
                  <div className="text-[11px] text-slate-500">Manage SaaS Agencies & White-Label</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoLaunch('usr-sg-admin-01')}
                  className="text-left p-3 rounded-xl border border-[#E2E8F0] hover:border-[#0D113E] hover:bg-[#F4F6FB] transition-colors"
                >
                  <div className="text-xs font-bold text-[#0D113E]">Agency Admin (SG)</div>
                  <div className="text-[11px] text-slate-500">D3 Amanah Demo Agency (SGD)</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoLaunch('usr-my-admin-01')}
                  className="text-left p-3 rounded-xl border border-[#E2E8F0] hover:border-[#0D113E] hover:bg-[#F4F6FB] transition-colors"
                >
                  <div className="text-xs font-bold text-[#0D113E]">Agency Admin (MY)</div>
                  <div className="text-[11px] text-slate-500">Nurul Iman Qurban (MYR)</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoLaunch('usr-sg-farm-01')}
                  className="text-left p-3 rounded-xl border border-[#E2E8F0] hover:border-[#0D113E] hover:bg-[#F4F6FB] transition-colors"
                >
                  <div className="text-xs font-bold text-[#0D113E]">Farm Partner PWA</div>
                  <div className="text-[11px] text-slate-500">East Java & Australia Field App</div>
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleDemoParticipant('AMN-SG-2701')}
                className="mt-2.5 w-full text-left p-3 rounded-xl border border-[#E2E8F0] hover:border-[#0D113E] hover:bg-[#F4F6FB] transition-colors flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-bold text-[#0D113E]">Participant Self-Service Portal</div>
                  <div className="text-[11px] text-slate-500">Order AMN-SG-2701 (Ahmad Zaki bin Salleh)</div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#0D113E]" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
