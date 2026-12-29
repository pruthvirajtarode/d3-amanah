import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import fs from 'node:fs';
import path from 'node:path';
import { SEED_STATE } from '../data/seedData';
import {
  buildInstallmentSchedule,
  calculateCustomerGrowthMetrics,
  SUPER_ADMIN_FINANCE_SCOPE,
  calculateLivePnL,
  getScopedCustomCostBuckets,
  calculateOrderTotal,
  calculateProgrammeUnitEconomics,
  detectParticipantConflict,
  enforceQuotaAndAllocateShare,
  getEffectiveTenantMrr,
  needsSingaporeAddress,
  processInboundWebhook,
} from '../lib/domainEngine';
import {
  clearRateLimit,
  computeHmacSha256,
  getRateLimitState,
  hashPasswordSalted,
  recordFailedLogin,
  verifySaltedPassword,
} from '../lib/security';
import { AmanahProvider, useAmanah } from '../context/AmanahContext';
import { AppRoutes } from '../App';

function collectProjectFiles(dir: string, results: string[] = []): string[] {
  const skipDirs = new Set(['node_modules', 'dist', '.git', '.vite']);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectProjectFiles(full, results);
    } else if (/\.(ts|tsx|js|jsx|css|html|sql|json|webmanifest|xml|txt)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('D3 Amanah Automated Quality, Security & Domain Suite', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('1. Enforces ZERO AI hyphens (no U+2014 em-dash or U+2013 en-dash) across the entire codebase', () => {
    const root = process.cwd();
    const files = collectProjectFiles(root);
    const offenders: string[] = [];
    for (const file of files) {
      if (file.endsWith('package-lock.json')) continue;
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('\u2014') || content.includes('\u2013')) {
        offenders.push(path.relative(root, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('2. Enforces zero-overselling quota cap and automatic 1/7 cattle share pooling', () => {
    const idCowProg = SEED_STATE.programmes.find((p) => p.id === 'prog-sg-id-cow')!;
    // Try requesting more than remaining (70 - 56 = 14)
    const oversell = enforceQuotaAndAllocateShare({
      programme: idCowProg,
      existingPools: SEED_STATE.sharePools,
      quantity: 15,
      orderRef: 'AMN-TEST-OVER',
      participantName: 'Test Oversell',
      beneficiaryNames: Array(15).fill('Beneficiary'),
    });
    expect(oversell.ok).toBe(false);
    expect(oversell.error).toMatch(/Zero-Overselling Guard/i);

    // Allocate 3 shares into POOL-ID-002 (currently 5/7): 2 fill POOL-ID-002 to 7/7, 1 spills into a new pool
    const valid = enforceQuotaAndAllocateShare({
      programme: idCowProg,
      existingPools: SEED_STATE.sharePools,
      quantity: 3,
      orderRef: 'AMN-TEST-POOL',
      participantName: 'Haji Razak',
      beneficiaryNames: ['Name 1', 'Name 2', 'Name 3'],
    });
    expect(valid.ok).toBe(true);
    expect(valid.updatedProgramme?.shares_sold).toBe(59);

    const pool2 = valid.updatedPools?.find((p) => p.pool_code === 'POOL-ID-002');
    expect(pool2?.slots.length).toBe(7);
    expect(pool2?.status).toBe('full_ready');

    const pool3 = valid.updatedPools?.find((p) => p.pool_code === 'POOL-ID-003');
    expect(pool3?.slots.length).toBe(1);
    expect(pool3?.slots[0].beneficiary_name).toBe('Name 3');
  });

  it('3. Enforces conditional Singapore delivery address only when SG portion is selected', () => {
    expect(needsSingaporeAddress('overseas_100')).toBe(false);
    expect(needsSingaporeAddress('sg_one_third')).toBe(true);
    expect(needsSingaporeAddress('sg_two_thirds')).toBe(true);
    expect(needsSingaporeAddress('sg_full')).toBe(true);
  });

  it('4. Raises High-Priority Exception on Order-Unique Participant Name Conflict without auto-merging', () => {
    const conflict = detectParticipantConflict({
      tenantOrders: SEED_STATE.orders,
      tenantId: 'tenant-sg-001',
      incomingOrderRef: 'AMN-SG-9999',
      participantName: 'Different Name bin Salleh',
      email: 'ahmad.zaki@example.sg',
      phone: '+65 9123 4567',
    });
    expect(conflict).not.toBeNull();
    expect(conflict?.severity).toBe('high');
    expect(conflict?.type).toBe('participant_name_conflict');

    // Same name should NOT raise a conflict
    const noConflict = detectParticipantConflict({
      tenantOrders: SEED_STATE.orders,
      tenantId: 'tenant-sg-001',
      incomingOrderRef: 'AMN-SG-9998',
      participantName: 'Ahmad Zaki bin Salleh',
      email: 'ahmad.zaki@example.sg',
      phone: '+65 9123 4567',
    });
    expect(noConflict).toBeNull();
  });

  it('5. Computes upfront discount and exact 2-part / 3-part instalment schedules', () => {
    const prog = SEED_STATE.programmes.find((p) => p.id === 'prog-sg-id-cow')!;
    expect(calculateOrderTotal(prog, 2, 'full')).toBe(560); // 280 * 2 upfront discount
    expect(calculateOrderTotal(prog, 1, '3_part')).toBe(295);

    const schedule3 = buildInstallmentSchedule(295, '3_part', '2026-12-16');
    expect(schedule3).toHaveLength(3);
    const sum3 = Number(schedule3.reduce((s, i) => s + i.amount, 0).toFixed(2));
    expect(sum3).toBe(295);

    const schedule2 = buildInstallmentSchedule(390, '2_part', '2026-12-16');
    expect(schedule2).toHaveLength(2);
    expect(schedule2[0].amount + schedule2[1].amount).toBe(390);
  });

  it('6. Verifies HMAC-SHA256 webhooks, timestamp replay protection, dry_run mode, and idempotency', async () => {
    const secret = 'test_webhook_secret_key';
    const tenantProgrammes = SEED_STATE.programmes.filter((p) => p.tenant_id === 'tenant-sg-001');
    const tenantOrders = SEED_STATE.orders.filter((o) => o.tenant_id === 'tenant-sg-001');
    const nowSec = Math.floor(Date.now() / 1000);

    const rawBody = JSON.stringify({
      event_type: 'order.verified',
      order_ref: 'AMN-SG-2704',
      programme_uuid: 'prog-sg-au-sheep',
      dry_run: true,
    });

    const validSig = `sha256=${await computeHmacSha256(secret, `${nowSec}.${rawBody}`)}`;

    // Dry-run valid
    const dryRes = await processInboundWebhook({
      secret,
      timestamp: String(nowSec),
      signatureHeader: validSig,
      rawBody,
      tenantProgrammes,
      existingOrders: tenantOrders,
    });
    expect(dryRes.ok).toBe(true);
    expect(dryRes.status).toBe(200);
    expect(dryRes.dryRun).toBe(true);

    // Invalid signature rejected with 401
    const badSigRes = await processInboundWebhook({
      secret,
      timestamp: String(nowSec),
      signatureHeader: 'sha256=0000deadbeef',
      rawBody,
      tenantProgrammes,
      existingOrders: tenantOrders,
    });
    expect(badSigRes.ok).toBe(false);
    expect(badSigRes.status).toBe(401);

    // Replay attack (10 minutes old) rejected with 401
    const oldTs = String(nowSec - 600);
    const oldSig = `sha256=${await computeHmacSha256(secret, `${oldTs}.${rawBody}`)}`;
    const replayRes = await processInboundWebhook({
      secret,
      timestamp: oldTs,
      signatureHeader: oldSig,
      rawBody,
      tenantProgrammes,
      existingOrders: tenantOrders,
    });
    expect(replayRes.ok).toBe(false);
    expect(replayRes.status).toBe(401);

    // Live idempotent hit on existing order_ref
    const liveBody = JSON.stringify({
      event_type: 'order.verified',
      order_ref: 'AMN-SG-2704',
      programme_uuid: 'prog-sg-au-sheep',
      dry_run: false,
    });
    const liveSig = `sha256=${await computeHmacSha256(secret, `${nowSec}.${liveBody}`)}`;
    const liveRes = await processInboundWebhook({
      secret,
      timestamp: String(nowSec),
      signatureHeader: liveSig,
      rawBody: liveBody,
      tenantProgrammes,
      existingOrders: tenantOrders,
    });
    expect(liveRes.ok).toBe(true);
    expect(liveRes.idempotentHit).toBe(true);
  });

  it('7. Verifies salted SHA-256 hashing, rate limiting lockout, and zero plaintext passwords in client source', async () => {
    const hash = await hashPasswordSalted('MySecurePass#99', 'salt123');
    expect(await verifySaltedPassword('MySecurePass#99', 'salt123', hash)).toBe(true);
    expect(await verifySaltedPassword('WrongPass', 'salt123', hash)).toBe(false);

    // Rate limit lockout after 5 attempts
    const id = 'bruteforce@example.sg';
    clearRateLimit(id);
    for (let i = 0; i < 5; i++) {
      recordFailedLogin(id);
    }
    const locked = getRateLimitState(id);
    expect(locked.attempts).toBe(5);
    expect(locked.lockedUntil).not.toBeNull();

    // Ensure seedData.ts contains no plaintext password fields
    const seedFile = fs.readFileSync(path.join(process.cwd(), 'src/data/seedData.ts'), 'utf8');
    expect(seedFile).not.toContain('D3Amanah#2027!');
    expect(seedFile).not.toContain('AmanahSG#2027!');
    expect(seedFile).not.toContain('FarmPWA#2027!');
  });

  it('8. Supports Multi-Tenant isolation, Farm PWA batch slaughter, and clean Sign Out', async () => {
    const Harness = () => {
      const ctx = useAmanah();
      return (
        <div>
          <div data-testid="role">{ctx.session?.role || 'none'}</div>
          <div data-testid="tenant">{ctx.activeTenant?.slug || 'none'}</div>
          <div data-testid="pool-status">
            {ctx.state.sharePools.find((p) => p.id === 'pool-sg-id-001')?.status}
          </div>
          <button onClick={() => ctx.loginDemoRole('usr-my-admin-01')}>Login MY</button>
          <button onClick={() => ctx.loginDemoRole('usr-sg-farm-01')}>Login Farm</button>
          <button onClick={() => ctx.confirmPoolBatchSlaughter('pool-sg-id-001', '2027-05-17')}>
            Batch Slaughter
          </button>
          <button onClick={() => ctx.signOut()}>Sign Out</button>
        </div>
      );
    };

    render(
      <AmanahProvider>
        <Harness />
      </AmanahProvider>
    );

    // Login as second SG agency admin -> tenant isolates to al-falah-sg
    fireEvent.click(screen.getByText('Login MY'));
    expect(screen.getByTestId('role').textContent).toBe('agency_admin');
    expect(screen.getByTestId('tenant').textContent).toBe('al-falah-sg');

    // Login as SG Farm Partner and trigger 7-share batch slaughter
    fireEvent.click(screen.getByText('Login Farm'));
    expect(screen.getByTestId('role').textContent).toBe('farm_partner');
    fireEvent.click(screen.getByText('Batch Slaughter'));
    expect(screen.getByTestId('pool-status').textContent).toBe('slaughtered');

    // Sign out clears session & storage cleanly
    fireEvent.click(screen.getByText('Sign Out'));
    expect(screen.getByTestId('role').textContent).toBe('none');
    expect(sessionStorage.getItem('d3_amanah_auth_session_v1')).toBeNull();
    expect(localStorage.getItem('d3_amanah_auth_session_v1')).toBeNull();
  });

  it('9. Protects /super-admin and /admin routes when unauthenticated and renders Login modes', async () => {
    render(
      <AmanahProvider>
        <MemoryRouter initialEntries={['/super-admin']}>
          <AppRoutes />
        </MemoryRouter>
      </AmanahProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Agency & D3 Admin Sign In/i)).toBeInTheDocument();
    });
  });

  it('10. Verifies SEO metadata, JSON-LD, PWA manifest/SW, robots.txt, sitemap.xml, and Vercel security headers', () => {
    const root = process.cwd();
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    expect(indexHtml).toContain('property="og:title"');
    expect(indexHtml).toContain('name="twitter:card"');
    expect(indexHtml).toContain('application/ld+json');
    expect(indexHtml).toContain('SoftwareApplication');
    expect(indexHtml).toContain('site.webmanifest');
    expect(indexHtml).toContain('/d3-amanah-favicon.png');
    expect(indexHtml).toContain('/d3-amanah-logo.png');

    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/site.webmanifest'), 'utf8'));
    expect(manifest.short_name).toBe('D3 Amanah');
    expect(manifest.display).toBe('standalone');

    const sw = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');
    expect(sw).toContain('caches.open');

    const robots = fs.readFileSync(path.join(root, 'public/robots.txt'), 'utf8');
    expect(robots).toContain('Sitemap:');

    const sitemap = fs.readFileSync(path.join(root, 'public/sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<urlset');

    const vercelConfig = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
    const headerKeys = vercelConfig.headers[0].headers.map((h: { key: string }) => h.key);
    expect(headerKeys).toContain('Content-Security-Policy');
    expect(headerKeys).toContain('Strict-Transport-Security');
    expect(headerKeys).toContain('X-Frame-Options');
    expect(headerKeys).toContain('X-Content-Type-Options');
  });

  it('11. Supports GHL-style SaaS Mode feature toggles and 1-click tier preset switching per sub-account', () => {
    const SaasHarness = () => {
      const ctx = useAmanah();
      const myTenant = ctx.state.tenants.find((t) => t.id === 'tenant-my-002')!;
      return (
        <div>
          <div data-testid="tier">{myTenant.plan_tier}</div>
          <div data-testid="mrr">{myTenant.monthly_fee_sgd}</div>
          <div data-testid="webhooks">{String(myTenant.enabled_features.hmac_webhooks)}</div>
          <button onClick={() => ctx.toggleTenantFeature('tenant-my-002', 'hmac_webhooks')}>
            Toggle Webhooks
          </button>
          <button onClick={() => ctx.applyTierPresetToTenant('tenant-my-002', 'Enterprise')}>
            Upgrade Enterprise
          </button>
          <button onClick={() => ctx.applyTierPresetToTenant('tenant-my-002', 'Starter')}>
            Downgrade Starter
          </button>
        </div>
      );
    };

    render(
      <AmanahProvider>
        <SaasHarness />
      </AmanahProvider>
    );

    expect(screen.getByTestId('tier').textContent).toBe('Growth');
    expect(screen.getByTestId('mrr').textContent).toBe('349');
    expect(screen.getByTestId('webhooks').textContent).toBe('false');

    // Toggle individual feature ON
    fireEvent.click(screen.getByText('Toggle Webhooks'));
    expect(screen.getByTestId('webhooks').textContent).toBe('true');

    // Apply Enterprise tier preset
    fireEvent.click(screen.getByText('Upgrade Enterprise'));
    expect(screen.getByTestId('tier').textContent).toBe('Enterprise');
    expect(screen.getByTestId('mrr').textContent).toBe('699');
    expect(screen.getByTestId('webhooks').textContent).toBe('true');

    // Apply Starter tier preset
    fireEvent.click(screen.getByText('Downgrade Starter'));
    expect(screen.getByTestId('tier').textContent).toBe('Starter');
    expect(screen.getByTestId('mrr').textContent).toBe('149');
    expect(screen.getByTestId('webhooks').textContent).toBe('false');
  });

  it('12. Computes Live P&L (Cash vs Accrued), Unit Economics, Net New CAC/LTV, and Super Admin Account Discounts', () => {
    const sgOrders = SEED_STATE.orders.filter((o) => o.tenant_id === 'tenant-sg-001');
    const sgProgrammes = SEED_STATE.programmes.filter((p) => p.tenant_id === 'tenant-sg-001');
    const sgExpenses = (SEED_STATE.expenses || []).filter((e) => e.tenant_id === 'tenant-sg-001');

    const cashPnL = calculateLivePnL(sgOrders, sgExpenses, sgProgrammes, 'cash');
    const accruedPnL = calculateLivePnL(sgOrders, sgExpenses, sgProgrammes, 'accrued');

    expect(accruedPnL.pendingPayables).toBeGreaterThan(0);
    expect(accruedPnL.totalCogs).toBeGreaterThan(cashPnL.totalCogs);
    expect(accruedPnL.grossProfit).toBe(accruedPnL.grossRevenue - accruedPnL.totalCogs);
    expect(accruedPnL.netProfit).toBe(accruedPnL.grossProfit - accruedPnL.totalOpex);

    const unitRows = calculateProgrammeUnitEconomics(sgOrders, sgExpenses, sgProgrammes, 'accrued');
    expect(unitRows.length).toBe(sgProgrammes.length);

    const growth = calculateCustomerGrowthMetrics(
      sgOrders,
      sgExpenses,
      sgProgrammes,
      accruedPnL.grossMarginPct
    );
    expect(growth.marketingSpend).toBeGreaterThan(0);
    expect(growth.blendedCac).toBeGreaterThan(0);
    expect(growth.netNewCac).toBeGreaterThan(0);
    expect(growth.ltvCacRatio).toBeGreaterThan(0);

    const discounted = getEffectiveTenantMrr({ monthly_fee_sgd: 349, monthly_discount_pct: 20 });
    expect(discounted.listMrr).toBe(349);
    expect(discounted.discountAmount).toBe(70);
    expect(discounted.netMrr).toBe(279);
  });

  it('13. Supports Master Workflow Library toggles, editable Pricing Matrix, Others support category, and permanent sub-account deletion', () => {
    const SyncUpHarness = () => {
      const ctx = useAmanah();
      const target = ctx.state.tenants.find((t) => t.id === 'tenant-my-002');
      const myOrdersCount = ctx.state.orders.filter((o) => o.tenant_id === 'tenant-my-002').length;
      return (
        <div>
          <div data-testid="tenant-exists">{String(Boolean(target))}</div>
          <div data-testid="my-orders">{myOrdersCount}</div>
          <div data-testid="wf-count">{(target?.active_workflow_ids || []).length}</div>
          <div data-testid="growth-price">
            {ctx.state.pricingConfig?.Growth?.monthly_sgd ?? 349}
          </div>
          <div data-testid="ticket-cat">
            {ctx.state.supportTickets?.[0]?.custom_category || ''}
          </div>
          <button onClick={() => ctx.toggleTenantWorkflow('tenant-my-002', 'wf-booking-confirmed')}>
            Toggle WF
          </button>
          <button onClick={() => ctx.updatePricingConfig('Growth', { monthly_sgd: 399 })}>
            Edit Price
          </button>
          <button
            onClick={() =>
              ctx.createSupportTicket({
                tenant_id: 'tenant-sg-001',
                tenant_name: 'D3 Amanah Demo Agency (SG)',
                category: 'others',
                custom_category: 'Custom ERP Sync',
                subject: 'Need Xero webhook',
                details: 'Sync monthly ledger',
              })
            }
          >
            Add Others Ticket
          </button>
          <button onClick={() => ctx.deleteTenant('tenant-my-002')}>Delete Tenant</button>
        </div>
      );
    };

    render(
      <AmanahProvider>
        <SyncUpHarness />
      </AmanahProvider>
    );

    expect(screen.getByTestId('tenant-exists').textContent).toBe('true');
    expect(screen.getByTestId('wf-count').textContent).toBe('0');

    fireEvent.click(screen.getByText('Toggle WF'));
    expect(screen.getByTestId('wf-count').textContent).toBe('1');

    fireEvent.click(screen.getByText('Edit Price'));
    expect(screen.getByTestId('growth-price').textContent).toBe('399');

    fireEvent.click(screen.getByText('Add Others Ticket'));
    expect(screen.getByTestId('ticket-cat').textContent).toBe('Custom ERP Sync');

    fireEvent.click(screen.getByText('Delete Tenant'));
    expect(screen.getByTestId('tenant-exists').textContent).toBe('false');
    expect(screen.getByTestId('my-orders').textContent).toBe('0');
  });

  it('14. Super Admin custom cost buckets integrate into Live P&L COGS and OpEx cleanly', () => {
    const sgOrders = SEED_STATE.orders.filter((o) => o.tenant_id === 'tenant-sg-001');
    const sgProgrammes = SEED_STATE.programmes.filter((p) => p.tenant_id === 'tenant-sg-001');
    const baseExpenses = (SEED_STATE.expenses || []).filter((e) => e.tenant_id === 'tenant-sg-001');

    const customBuckets = [
      {
        id: 'custom_salaries_test',
        label: 'Salaries & Payroll',
        shortLabel: 'Salaries',
        color: '#6366F1',
        isCogs: false,
        created_at: '2026-12-29T00:00:00Z',
      },
      {
        id: 'custom_halal_cert_test',
        label: 'Halal Cert Fee',
        shortLabel: 'Halal Cert',
        color: '#0EA5E9',
        isCogs: true,
        created_at: '2026-12-29T00:00:00Z',
      },
    ];

    const extendedExpenses = [
      ...baseExpenses,
      {
        id: 'exp-custom-sal',
        tenant_id: 'tenant-sg-001',
        date: '2026-12-29',
        category: 'custom_salaries_test',
        description: 'SEPT SALARY',
        vendor: 'Pruthviraj Tarode',
        amount: 300,
        currency: 'SGD' as const,
        payment_status: 'paid' as const,
        created_at: '2026-12-29T00:00:00Z',
      },
      {
        id: 'exp-custom-cert',
        tenant_id: 'tenant-sg-001',
        date: '2026-12-29',
        category: 'custom_halal_cert_test',
        description: 'Export halal cert',
        vendor: 'MUIS Partner',
        amount: 120,
        currency: 'SGD' as const,
        payment_status: 'paid' as const,
        created_at: '2026-12-29T00:00:00Z',
      },
    ];

    const basePnL = calculateLivePnL(sgOrders, baseExpenses, sgProgrammes, 'accrued', []);
    const customPnL = calculateLivePnL(
      sgOrders,
      extendedExpenses,
      sgProgrammes,
      'accrued',
      customBuckets
    );

    expect(customPnL.customCogsByCategory.custom_halal_cert_test).toBe(120);
    expect(customPnL.customOpexByCategory.custom_salaries_test).toBe(300);
    expect(customPnL.totalCogs).toBe(basePnL.totalCogs + 120);
    expect(customPnL.totalOpex).toBe(basePnL.totalOpex + 300);
    expect(customPnL.netProfit).toBe(basePnL.netProfit - 420);

    const BucketHarness: React.FC = () => {
      const ctx = useAmanah();
      const buckets = ctx.state.customCostBuckets || [];
      return (
        <div>
          <div data-testid="bucket-count">{buckets.length}</div>
          <div data-testid="bucket-label">{buckets[0]?.label || ''}</div>
          <button
            onClick={() =>
              ctx.addCustomCostBucket({
                label: 'Salaries & Payroll',
                shortLabel: 'Salaries',
                color: '#6366F1',
                isCogs: false,
              })
            }
          >
            Add Bucket
          </button>
          <button
            onClick={() => {
              if (buckets[0]) {
                ctx.updateCustomCostBucket(buckets[0].id, { label: 'Staff Salaries' });
              }
            }}
          >
            Rename Bucket
          </button>
          <button
            onClick={() => {
              if (buckets[0]) ctx.deleteCustomCostBucket(buckets[0].id);
            }}
          >
            Delete Bucket
          </button>
        </div>
      );
    };

    render(
      <AmanahProvider>
        <BucketHarness />
      </AmanahProvider>
    );

    expect(screen.getByTestId('bucket-count').textContent).toBe('0');
    fireEvent.click(screen.getByText('Add Bucket'));
    expect(screen.getByTestId('bucket-count').textContent).toBe('1');
    expect(screen.getByTestId('bucket-label').textContent).toBe('Salaries & Payroll');

    fireEvent.click(screen.getByText('Rename Bucket'));
    expect(screen.getByTestId('bucket-label').textContent).toBe('Staff Salaries');

    fireEvent.click(screen.getByText('Delete Bucket'));
    expect(screen.getByTestId('bucket-count').textContent).toBe('0');
  });

  it('15. Strictly isolates Super Admin custom cost buckets from Agency sub-accounts', () => {
    const mixedBuckets = [
      {
        id: 'legacy_aigms',
        label: 'AIGMS PROJECT',
        shortLabel: 'AIGMS',
        color: '#6366F1',
        isCogs: false,
        created_at: '2026-12-29T00:00:00Z',
      },
      {
        id: 'super_payroll',
        tenant_id: SUPER_ADMIN_FINANCE_SCOPE,
        label: 'D3 Payroll',
        shortLabel: 'D3 Payroll',
        color: '#0EA5E9',
        isCogs: false,
        created_at: '2026-12-29T00:00:00Z',
      },
      {
        id: 'sg_custom',
        tenant_id: 'tenant-sg-001',
        label: 'SG Mosque Fees',
        shortLabel: 'Mosque Fees',
        color: '#14B8A6',
        isCogs: false,
        created_at: '2026-12-29T00:00:00Z',
      },
    ];

    const superView = getScopedCustomCostBuckets(mixedBuckets, SUPER_ADMIN_FINANCE_SCOPE);
    const sgView = getScopedCustomCostBuckets(mixedBuckets, 'tenant-sg-001');
    const myView = getScopedCustomCostBuckets(mixedBuckets, 'tenant-my-002');

    expect(superView.map((b) => b.id)).toEqual(['legacy_aigms', 'super_payroll']);
    expect(sgView.map((b) => b.id)).toEqual(['sg_custom']);
    expect(myView).toEqual([]);
  });

  it('16. Demo access gate verifies salted SHA-256 PIN without storing plaintext code', async () => {
    const loginSource = fs.readFileSync(
      path.join(process.cwd(), 'src/pages/LoginPage.tsx'),
      'utf8'
    );
    expect(loginSource).not.toContain("'1029'");
    expect(loginSource).not.toContain('"1029"');

    const demoHash = '056e78b180be37a95f8062263762ea25d76ddaf1ca037d3ae647a2c8e10de18a';
    expect(await verifySaltedPassword('1029', 'd3demo2026', demoHash)).toBe(true);
    expect(await verifySaltedPassword('9999', 'd3demo2026', demoHash)).toBe(false);
    expect(await verifySaltedPassword('0000', 'd3demo2026', demoHash)).toBe(false);
  });
});
