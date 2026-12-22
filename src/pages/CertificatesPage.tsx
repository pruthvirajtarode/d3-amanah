import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, Download, ExternalLink, Mail, MessageCircle, Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { AdminLayout } from '../components/Layout';
import { useAmanah } from '../context/AmanahContext';
import type { CertificateRecord } from '../types/amanah';

export const CertificatesPage: React.FC = () => {
  const { state, activeTenant, issueCertificateForOrder, markCertificateDispatched } = useAmanah();
  const tenantId = activeTenant?.id || 'tenant-sg-001';

  const tenantCerts = useMemo(
    () => state.certificates.filter((c) => c.tenant_id === tenantId),
    [state.certificates, tenantId]
  );

  const ordersWithoutCert = useMemo(() => {
    const certRefs = new Set(tenantCerts.map((c) => c.order_ref));
    return state.orders.filter((o) => o.tenant_id === tenantId && !certRefs.has(o.order_ref));
  }, [state.orders, tenantCerts, tenantId]);

  const [selectedCert, setSelectedCert] = useState<CertificateRecord | null>(tenantCerts[0] || null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [dispatchNotice, setDispatchNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedCert && tenantCerts.length > 0) {
      setSelectedCert(tenantCerts[0]);
    }
  }, [tenantCerts, selectedCert]);

  useEffect(() => {
    if (!selectedCert) return;
    const verifyFullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/verify/${selectedCert.verification_code}`
        : selectedCert.qr_verify_url;

    QRCode.toDataURL(verifyFullUrl, { width: 180, margin: 1, color: { dark: '#0D113E', light: '#FFFFFF' } })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [selectedCert]);

  const handleDownloadPdf = (cert: CertificateRecord) => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const primary = activeTenant?.primary_color || '#0D113E';
    doc.setFillColor(primary);
    doc.rect(0, 0, 297, 28, 'F');
    doc.setTextColor('#FFFFFF');
    doc.setFontSize(18);
    doc.text(activeTenant?.brand_name || 'D3 Amanah', 15, 17);
    doc.setFontSize(10);
    doc.text('OFFICIAL DIGITAL CERTIFICATE OF COMPLETION', 282, 17, { align: 'right' });

    doc.setTextColor('#0D113E');
    doc.setFontSize(26);
    doc.text(
      cert.service_type === 'aqiqah' ? 'Certificate of Aqiqah' : 'Certificate of Qurban 1448H',
      148.5,
      58,
      { align: 'center' }
    );

    doc.setFontSize(12);
    doc.text('This certifies that the sacred rite has been fulfilled on behalf of:', 148.5, 76, {
      align: 'center',
    });

    doc.setFontSize(22);
    doc.text(cert.beneficiary_name, 148.5, 94, { align: 'center' });

    doc.setFontSize(11);
    doc.text(`Programme: ${cert.programme_name}`, 148.5, 114, { align: 'center' });
    doc.text(
      `Country: ${cert.country}   |   Animal Tag: ${cert.animal_code}   |   Slaughter Date: ${cert.slaughter_date}`,
      148.5,
      124,
      { align: 'center' }
    );
    doc.text(
      `Order Ref: ${cert.order_ref}   |   Verification Code: ${cert.verification_code}`,
      148.5,
      134,
      { align: 'center' }
    );

    if (qrDataUrl) {
      doc.addImage(qrDataUrl, 'PNG', 131, 144, 35, 35);
    }
    doc.setFontSize(9);
    doc.text(`Scan QR or visit /verify/${cert.verification_code}`, 148.5, 186, { align: 'center' });
    doc.save(`${cert.certificate_ref}.pdf`);
  };

  const handleDispatch = (cert: CertificateRecord, channel: 'dispatched_whatsapp' | 'dispatched_email') => {
    markCertificateDispatched(cert.id, channel);
    setSelectedCert({ ...cert, status: channel });
    setDispatchNotice(
      channel === 'dispatched_whatsapp'
        ? `Certificate ${cert.certificate_ref} dispatched via WhatsApp Business to participant.`
        : `Certificate ${cert.certificate_ref} dispatched via Email.`
    );
    setTimeout(() => setDispatchNotice(null), 4000);
  };

  return (
    <AdminLayout
      title="Instant QR Digital Certificates"
      subtitle="Dynamically white-labelled certificates with scannable public verification codes"
    >
      {dispatchNotice && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4" />
          <span>{dispatchNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left List & Issue Queue */}
        <div className="xl:col-span-5 space-y-5 no-print">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
            <h2 className="font-heading font-bold text-base text-[#0D113E] mb-3">
              Issued Certificates ({tenantCerts.length})
            </h2>
            <div className="space-y-2.5">
              {tenantCerts.map((cert) => (
                <button
                  key={cert.id}
                  type="button"
                  onClick={() => setSelectedCert(cert)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                    selectedCert?.id === cert.id
                      ? 'border-[#0D113E] bg-[#F4F6FB]'
                      : 'border-[#E2E8F0] hover:bg-[#F4F6FB]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code text-xs font-bold text-[#0D113E]">
                      {cert.certificate_ref}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700">
                      {cert.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-800 mt-1">
                    {cert.beneficiary_name}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono-code mt-0.5">
                    {cert.order_ref} | {cert.verification_code}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {ordersWithoutCert.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5">
              <h3 className="font-heading font-bold text-sm text-[#0D113E] mb-3">
                Ready to Issue ({ordersWithoutCert.length})
              </h3>
              <div className="space-y-2">
                {ordersWithoutCert.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3 rounded-xl bg-[#F4F6FB] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-code text-xs font-bold text-[#0D113E]">
                        {ord.order_ref}
                      </div>
                      <div className="text-xs text-slate-600 truncate">{ord.participant_name}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const created = issueCertificateForOrder(ord.id);
                        if (created) setSelectedCert(created);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#F5C518] text-[#0D113E] text-xs font-bold shrink-0"
                    >
                      Issue QR Cert
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right White-Label Certificate Canvas */}
        <div className="xl:col-span-7">
          {selectedCert ? (
            <div className="space-y-4">
              <div
                className="bg-white rounded-2xl border-4 shadow-elevated overflow-hidden"
                style={{ borderColor: activeTenant?.primary_color || '#0D113E' }}
              >
                <div
                  className="px-6 py-5 text-white flex items-center justify-between gap-4"
                  style={{ backgroundColor: activeTenant?.primary_color || '#0D113E' }}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        !activeTenant?.logo_url || activeTenant.logo_url === '/d3-logo.png'
                          ? '/d3-amanah-logo.png'
                          : activeTenant.logo_url
                      }
                      alt={activeTenant?.brand_name}
                      className="h-11 w-auto max-w-[165px] rounded-xl bg-white px-2.5 py-1.5 object-contain shadow-xs"
                    />
                    <div>
                      <div className="font-heading font-bold text-base">
                        {activeTenant?.brand_name || 'D3 Amanah'}
                      </div>
                      <div className="text-[11px] text-white/75">
                        Verified Qurban & Aqiqah Operations Cloud
                      </div>
                    </div>
                  </div>
                  <Award
                    className="w-8 h-8 shrink-0"
                    style={{ color: activeTenant?.accent_color || '#F5C518' }}
                  />
                </div>

                <div className="p-6 sm:p-10 text-center relative">
                  <div className="text-xs uppercase tracking-[0.25em] font-semibold text-slate-500 mb-2">
                    Official Digital Certificate
                  </div>
                  <h2 className="font-cert text-3xl sm:text-4xl font-bold text-[#0D113E] mb-4">
                    {selectedCert.service_type === 'aqiqah'
                      ? 'Certificate of Aqiqah Fulfilment'
                      : 'Certificate of Qurban 1448H'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mb-3">
                    This certifies that the sacred sacrifice has been performed in accordance with
                    Shariah guidelines on behalf of
                  </p>
                  <div
                    className="font-cert text-2xl sm:text-3xl font-bold py-2 px-4 inline-block border-b-2 mb-6"
                    style={{
                      color: activeTenant?.primary_color || '#0D113E',
                      borderColor: activeTenant?.accent_color || '#F5C518',
                    }}
                  >
                    {selectedCert.beneficiary_name}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left bg-[#F4F6FB] rounded-xl p-4 mb-6 text-xs">
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase font-bold">Programme</div>
                      <div className="font-semibold text-[#0D113E]">{selectedCert.programme_name}</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase font-bold">Location</div>
                      <div className="font-semibold text-[#0D113E]">{selectedCert.country}</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase font-bold">Animal Tag</div>
                      <div className="font-mono-code font-bold text-[#0D113E]">
                        {selectedCert.animal_code}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase font-bold">Slaughter Date</div>
                      <div className="font-semibold text-[#0D113E]">{selectedCert.slaughter_date}</div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[#E2E8F0]">
                    <div className="text-left text-xs">
                      <div className="text-slate-400">Verification Code</div>
                      <div className="font-mono-code font-bold text-sm text-[#0D113E]">
                        {selectedCert.verification_code}
                      </div>
                      <Link
                        to={`/verify/${selectedCert.verification_code}`}
                        className="inline-flex items-center gap-1 text-[#2563EB] hover:underline mt-1 font-semibold no-print"
                      >
                        <span>Open Public Verification Page</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                    {qrDataUrl && (
                      <div className="p-2 bg-white border border-[#E2E8F0] rounded-xl shadow-xs">
                        <img
                          src={qrDataUrl}
                          alt={`QR Verification ${selectedCert.verification_code}`}
                          className="w-24 h-24"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 no-print">
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(selectedCert)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0D113E] text-white text-xs font-bold"
                >
                  <Download className="w-4 h-4 text-[#F5C518]" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0D113E] text-xs font-bold"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDispatch(selectedCert, 'dispatched_whatsapp')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send via WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDispatch(selectedCert, 'dispatched_email')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F5C518] text-[#0D113E] text-xs font-bold"
                >
                  <Mail className="w-4 h-4" />
                  <span>Send via Email</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-sm text-slate-500">
              Select or issue a certificate to preview.
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};
