import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAmanah } from '../context/AmanahContext';

export const VerifyCertificatePage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const { state } = useAmanah();

  const cert = state.certificates.find(
    (c) => c.verification_code.toUpperCase() === (code || '').toUpperCase()
  );
  const tenant = cert ? state.tenants.find((t) => t.id === cert.tenant_id) : null;

  return (
    <div className="min-h-screen bg-[#F4F6FB] flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-2xl border border-[#E2E8F0] shadow-elevated overflow-hidden">
        <div
          className="px-6 py-5 text-white flex items-center justify-between"
          style={{ backgroundColor: tenant?.primary_color || '#0D113E' }}
        >
          <div className="flex items-center gap-3">
            <img
              src={
                !tenant?.logo_url || tenant.logo_url === '/d3-logo.png'
                  ? '/d3-amanah-logo.png'
                  : tenant.logo_url
              }
              alt={tenant?.brand_name || 'D3 Amanah'}
              className="h-10 w-auto max-w-[155px] rounded-xl bg-white px-2.5 py-1.5 object-contain shadow-xs"
            />
            <div>
              <div className="font-heading font-bold text-base">
                {tenant?.brand_name || 'D3 Amanah Verification'}
              </div>
              <div className="text-[11px] text-white/75">Public QR Authenticity Registry</div>
            </div>
          </div>
          <Award className="w-7 h-7 text-[#F5C518]" />
        </div>

        <div className="p-6 sm:p-8">
          {cert ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                <ShieldCheck className="w-7 h-7 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-heading font-bold text-sm text-emerald-800">
                    Authentic Certificate Verified
                  </div>
                  <div className="text-xs text-emerald-700">
                    Code <span className="font-mono-code font-bold">{cert.verification_code}</span>{' '}
                    is officially registered in D3 Amanah Cloud.
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between py-2 border-b border-[#E2E8F0]">
                  <span className="text-slate-500">Beneficiary Name</span>
                  <span className="font-bold text-[#0D113E] text-right">{cert.beneficiary_name}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#E2E8F0]">
                  <span className="text-slate-500">Programme</span>
                  <span className="font-semibold text-[#0D113E] text-right">{cert.programme_name}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#E2E8F0]">
                  <span className="text-slate-500">Country / Location</span>
                  <span className="font-semibold text-[#0D113E]">{cert.country}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#E2E8F0]">
                  <span className="text-slate-500">Animal Tag</span>
                  <span className="font-mono-code font-bold text-[#0D113E]">{cert.animal_code}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#E2E8F0]">
                  <span className="text-slate-500">Order Reference</span>
                  <span className="font-mono-code font-semibold text-[#0D113E]">{cert.order_ref}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">Slaughter Date</span>
                  <span className="font-semibold text-[#0D113E]">{cert.slaughter_date}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#E2E8F0] text-xs">
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  Issued {new Date(cert.issued_at).toLocaleDateString()}
                </span>
                <Link to="/login?mode=participant" className="font-bold text-[#2563EB] hover:underline">
                  Participant Portal Sign In
                </Link>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 space-y-3">
              <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
              <h2 className="font-heading font-bold text-lg text-[#0D113E]">
                Certificate Code Not Found
              </h2>
              <p className="text-xs text-slate-600">
                Verification code <span className="font-mono-code font-bold">{code}</span> does not
                match any active record. Please check the QR code or contact the issuing agency.
              </p>
              <Link
                to="/login"
                className="inline-block mt-2 px-4 py-2 rounded-xl bg-[#0D113E] text-white text-xs font-bold"
              >
                Return to D3 Amanah
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
