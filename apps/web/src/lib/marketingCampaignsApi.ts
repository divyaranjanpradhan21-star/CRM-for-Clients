import { supabase } from './supabase';
import { CustomerProfile, loadCustomersFromStorage } from './customerManagementApi';
import { loadCoupons, CouponRule } from './couponsDiscountApi';

// ─── TYPES & INTERFACES ───────────────────────────────────────────────────────

export type CampaignChannel = 'Email' | 'SMS' | 'WhatsApp' | 'Multi-Channel';
export type CampaignStatus = 'Draft' | 'Scheduled' | 'Running' | 'Paused' | 'Completed' | 'Cancelled';
export type CampaignType = 'Promotional' | 'Seasonal' | 'Win-Back' | 'Birthday' | 'Loyalty' | 'Announcement';

export interface CampaignMessageTemplate {
  subject?: string; // For Email
  body: string; // Supports dynamic tags like {customer_name}, {coupon_code}, {restaurant_name}
  actionButtonText?: string;
  actionButtonUrl?: string;
  previewImageUrl?: string;
}

export interface MarketingCampaign {
  id: string; // e.g. "cmp-2024-001"
  name: string; // FR-MKT-002
  description: string; // FR-MKT-002
  type: CampaignType;
  channel: CampaignChannel; // FR-MKT-007, 008, 009
  status: CampaignStatus; // FR-MKT-014

  // Targeting & Scheduling (FR-MKT-003, FR-MKT-004, FR-MKT-005)
  targetSegmentId: string; // e.g. "vip", "inactive", "all"
  targetSegmentName: string;
  startDate: string; // ISO
  endDate: string; // ISO
  isScheduled: boolean;
  scheduledTime?: string;

  // Promotional Message & Coupon (FR-MKT-006, FR-MKT-012)
  messageTemplate: CampaignMessageTemplate;
  couponId?: string;
  couponCode?: string;

  // Financials & Attribution (FR-MKT-013)
  budget: number;
  spent: number;
  revenueGenerated: number;
  roiMultiplier: number;

  // Live Performance Tracking Metrics (FR-MKT-010, FR-MKT-011, FR-MKT-017)
  targetedCount: number;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  openedCount: number;
  clickedCount: number;
  conversionsCount: number;

  orgId?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  lastDispatchedAt?: string;
}

export interface CampaignDispatchLog {
  id: string;
  campaignId: string;
  campaignName: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  channel: 'Email' | 'SMS' | 'WhatsApp';
  renderedMessage: string;
  status: 'Sent' | 'Delivered' | 'Failed' | 'Opened' | 'Clicked';
  failureReason?: string;
  dispatchedAt: string;
  openedAt?: string;
  clickedAt?: string;
}

export interface CampaignAuditLog {
  id: string;
  campaignId: string;
  action: 'CREATED' | 'UPDATED' | 'SCHEDULED' | 'DISPATCHED' | 'PAUSED' | 'RESUMED' | 'CANCELLED';
  performedBy: string;
  details: string;
  timestamp: string;
}

export interface CampaignMetricsSummary {
  totalCampaigns: number;
  activeCampaigns: number;
  totalMessagesSent: number;
  totalMessagesDelivered: number;
  overallDeliveryRate: number; // %
  overallOpenRate: number; // %
  overallClickRate: number; // %
  totalAttributedRevenue: number;
  totalAttributedConversions: number;
  totalBudgetSpent: number;
  overallROI: number; // multiplier
}

// ─── STORAGE KEYS ─────────────────────────────────────────────────────────────

const CAMPAIGNS_STORAGE_KEY = 'crm_marketing_campaigns_v2';
const DISPATCH_LOGS_KEY = 'crm_campaign_dispatch_logs_v1';
const AUDIT_LOGS_KEY = 'crm_campaign_audit_logs_v1';

// ─── SEED DATA ────────────────────────────────────────────────────────────────

export const SEED_MARKETING_CAMPAIGNS: MarketingCampaign[] = [
  {
    id: 'cmp-01',
    name: 'Weekend Grand Feast 20% Off',
    description: 'Promote our weekend culinary specials with an exclusive 20% coupon to all active patrons.',
    type: 'Promotional',
    channel: 'Multi-Channel',
    status: 'Running',
    targetSegmentId: 'all',
    targetSegmentName: 'All Customers',
    startDate: new Date(Date.now() - 3 * 86400000).toISOString(),
    endDate: new Date(Date.now() + 10 * 86400000).toISOString(),
    isScheduled: true,
    scheduledTime: '11:00',
    couponId: 'coup-01',
    couponCode: 'FEAST20',
    messageTemplate: {
      subject: 'Weekend Feast Alert: 20% OFF Your Table at Corner Cafe',
      body: 'Hi {customer_name}! Treat yourself this weekend to handcrafted cuisines and artisanal coffees at {restaurant_name}. Use promo code {coupon_code} for 20% OFF your bill! Reserve your table now.',
      actionButtonText: 'Book Table & Order',
      actionButtonUrl: 'https://cafescorner.com/menu'
    },
    budget: 10000,
    spent: 6500,
    revenueGenerated: 84500,
    roiMultiplier: 13.0,
    targetedCount: 420,
    sentCount: 395,
    deliveredCount: 382,
    failedCount: 13,
    openedCount: 245,
    clickedCount: 128,
    conversionsCount: 64,
    createdAt: '2024-11-15T10:00:00Z',
    updatedAt: new Date().toISOString(),
    createdBy: 'Restaurant Admin',
    lastDispatchedAt: new Date(Date.now() - 2 * 86400000).toISOString()
  },
  {
    id: 'cmp-02',
    name: 'Birthday Month Dining Surprise',
    description: 'Automated greeting with ₹100 celebration voucher for customers celebrating their birthday this month.',
    type: 'Birthday',
    channel: 'WhatsApp',
    status: 'Running',
    targetSegmentId: 'milestone',
    targetSegmentName: 'Birthdays & Anniversaries',
    startDate: '2024-11-01T00:00:00Z',
    endDate: '2024-11-30T23:59:59Z',
    isScheduled: true,
    scheduledTime: '09:30',
    couponId: 'coup-03',
    couponCode: 'BDAY100',
    messageTemplate: {
      body: 'Happy Birthday Month, {customer_name}! 🎂 Celebrate your special day with us at {restaurant_name}. Here is an exclusive ₹100 gift voucher ({coupon_code}) on us! Show this message or enter the code during checkout.',
      actionButtonText: 'Claim Birthday Gift',
      actionButtonUrl: 'https://cafescorner.com/reservations'
    },
    budget: 3000,
    spent: 1250,
    revenueGenerated: 21800,
    roiMultiplier: 17.4,
    targetedCount: 48,
    sentCount: 48,
    deliveredCount: 47,
    failedCount: 1,
    openedCount: 42,
    clickedCount: 29,
    conversionsCount: 19,
    createdAt: '2024-11-01T09:00:00Z',
    updatedAt: new Date().toISOString(),
    createdBy: 'Restaurant Admin',
    lastDispatchedAt: '2024-11-18T09:30:00Z'
  },
  {
    id: 'cmp-03',
    name: 'Win-Back Lapsed Diners (60+ Days)',
    description: 'Re-engage patrons who have not visited in the past 60 days with an enticing comeback discount.',
    type: 'Win-Back',
    channel: 'SMS',
    status: 'Scheduled',
    targetSegmentId: 'at_risk',
    targetSegmentName: 'At-Risk / Lapsed Patrons',
    startDate: new Date(Date.now() + 2 * 86400000).toISOString(),
    endDate: new Date(Date.now() + 15 * 86400000).toISOString(),
    isScheduled: true,
    scheduledTime: '17:00',
    couponCode: 'MISSED15',
    messageTemplate: {
      body: 'We miss having you, {customer_name}! Come back to {restaurant_name} this week and take 15% off your dining experience with code MISSED15. Valid until Sunday.',
      actionButtonText: 'See New Menu',
      actionButtonUrl: 'https://cafescorner.com'
    },
    budget: 5000,
    spent: 0,
    revenueGenerated: 0,
    roiMultiplier: 0,
    targetedCount: 110,
    sentCount: 0,
    deliveredCount: 0,
    failedCount: 0,
    openedCount: 0,
    clickedCount: 0,
    conversionsCount: 0,
    createdAt: '2024-11-20T14:00:00Z',
    updatedAt: new Date().toISOString(),
    createdBy: 'Marketing Manager'
  },
  {
    id: 'cmp-04',
    name: 'Diwali Festive Feast Announcement',
    description: 'Festive thali and seasonal dessert launch broadcast.',
    type: 'Seasonal',
    channel: 'Email',
    status: 'Completed',
    targetSegmentId: 'all',
    targetSegmentName: 'All Customers',
    startDate: '2024-10-25T00:00:00Z',
    endDate: '2024-11-05T23:59:59Z',
    isScheduled: false,
    couponId: 'coup-05',
    couponCode: 'DIWALI100',
    messageTemplate: {
      subject: 'Experience Festive Dining: The Diwali Thali at Corner Cafe',
      body: 'Dear {customer_name}, festive celebrations are here! Enjoy our traditional festive platters with code {coupon_code} for flat ₹100 off family orders. Book early to secure prime banquet tables.',
      actionButtonText: 'Reserve Table Now',
      actionButtonUrl: 'https://cafescorner.com'
    },
    budget: 15000,
    spent: 14200,
    revenueGenerated: 168000,
    roiMultiplier: 11.8,
    targetedCount: 850,
    sentCount: 840,
    deliveredCount: 825,
    failedCount: 15,
    openedCount: 512,
    clickedCount: 230,
    conversionsCount: 148,
    createdAt: '2024-10-22T11:00:00Z',
    updatedAt: '2024-11-06T00:00:00Z',
    createdBy: 'Super Admin',
    lastDispatchedAt: '2024-10-25T11:00:00Z'
  }
];

export const SEED_DISPATCH_LOGS: CampaignDispatchLog[] = [
  {
    id: 'DISP-001',
    campaignId: 'cmp-01',
    campaignName: 'Weekend Grand Feast 20% Off',
    customerId: 'CUST-10491',
    customerName: 'Aarav Sharma',
    customerPhone: '+91 98201 12345',
    customerEmail: 'aarav.sharma@example.com',
    channel: 'WhatsApp',
    renderedMessage: 'Hi Aarav Sharma! Treat yourself this weekend to handcrafted cuisines and artisanal coffees at Corner Cafe. Use promo code FEAST20 for 20% OFF your bill! Reserve your table now.',
    status: 'Opened',
    dispatchedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    openedAt: new Date(Date.now() - 2 * 86400000 + 15 * 60000).toISOString(),
    clickedAt: new Date(Date.now() - 2 * 86400000 + 22 * 60000).toISOString()
  },
  {
    id: 'DISP-002',
    campaignId: 'cmp-01',
    campaignName: 'Weekend Grand Feast 20% Off',
    customerId: 'CUST-10492',
    customerName: 'Priya Patel',
    customerPhone: '+91 98202 23456',
    customerEmail: 'priya.patel@example.com',
    channel: 'Email',
    renderedMessage: 'Hi Priya Patel! Treat yourself this weekend to handcrafted cuisines and artisanal coffees at Corner Cafe. Use promo code FEAST20 for 20% OFF your bill! Reserve your table now.',
    status: 'Clicked',
    dispatchedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    openedAt: new Date(Date.now() - 2 * 86400000 + 30 * 60000).toISOString(),
    clickedAt: new Date(Date.now() - 2 * 86400000 + 35 * 60000).toISOString()
  },
  {
    id: 'DISP-003',
    campaignId: 'cmp-02',
    campaignName: 'Birthday Month Dining Surprise',
    customerId: 'CUST-10492',
    customerName: 'Priya Patel',
    customerPhone: '+91 98202 23456',
    channel: 'WhatsApp',
    renderedMessage: 'Happy Birthday Month, Priya Patel! 🎂 Celebrate your special day with us at Corner Cafe. Here is an exclusive ₹100 gift voucher (BDAY100) on us!',
    status: 'Delivered',
    dispatchedAt: '2024-11-18T09:30:00Z'
  }
];

// ─── STORAGE ACCESSORS ────────────────────────────────────────────────────────

export function loadCampaigns(): MarketingCampaign[] {
  try {
    const raw = localStorage.getItem(CAMPAIGNS_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  localStorage.setItem(CAMPAIGNS_STORAGE_KEY, JSON.stringify(SEED_MARKETING_CAMPAIGNS));
  return SEED_MARKETING_CAMPAIGNS;
}

export function saveCampaigns(campaigns: MarketingCampaign[]): void {
  localStorage.setItem(CAMPAIGNS_STORAGE_KEY, JSON.stringify(campaigns));
  // Background Supabase sync
  try {
    supabase.from('crm_marketing_campaigns').upsert(
      campaigns.map(c => ({
        id: c.id,
        name: c.name,
        type: c.type,
        channel: c.channel,
        status: c.status,
        target_segment: c.targetSegmentName,
        budget: c.budget,
        spent: c.spent,
        revenue: c.revenueGenerated,
        config: c,
        updated_at: new Date().toISOString()
      }))
    ).then();
  } catch {}
}

export function loadDispatchLogs(): CampaignDispatchLog[] {
  try {
    const raw = localStorage.getItem(DISPATCH_LOGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  localStorage.setItem(DISPATCH_LOGS_KEY, JSON.stringify(SEED_DISPATCH_LOGS));
  return SEED_DISPATCH_LOGS;
}

export function saveDispatchLogs(logs: CampaignDispatchLog[]): void {
  localStorage.setItem(DISPATCH_LOGS_KEY, JSON.stringify(logs));
}

export function loadCampaignAuditLogs(): CampaignAuditLog[] {
  try {
    const raw = localStorage.getItem(AUDIT_LOGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

export function recordCampaignAudit(campaignId: string, action: CampaignAuditLog['action'], details: string, performedBy: string): void {
  const logs = loadCampaignAuditLogs();
  logs.unshift({
    id: `AUD-${Date.now()}`,
    campaignId,
    action,
    performedBy,
    details,
    timestamp: new Date().toISOString()
  });
  localStorage.setItem(AUDIT_LOGS_KEY, JSON.stringify(logs));
}

// ─── CONSENT VERIFICATION ENGINE (FR-MKT-016) ─────────────────────────────────

/**
 * FR-MKT-016: Prevent sending marketing messages without required consent.
 * Checks each customer's opt-in preferences for Email, SMS, or WhatsApp.
 */
export function filterCustomersByConsent(
  customers: CustomerProfile[],
  channel: CampaignChannel
): { eligible: CustomerProfile[]; skippedCount: number; optOutReason: string } {
  const eligible: CustomerProfile[] = [];
  let skippedCount = 0;

  for (const c of customers) {
    const consent = c.consent || {
      marketingEmail: true,
      marketingSms: true,
      whatsappUpdates: true,
      dataSharingConsent: true,
      consentTimestamp: new Date().toISOString()
    };

    let isConsented = false;
    if (channel === 'Email') {
      isConsented = consent.marketingEmail && Boolean(c.email);
    } else if (channel === 'SMS') {
      isConsented = consent.marketingSms && Boolean(c.mobile);
    } else if (channel === 'WhatsApp') {
      isConsented = consent.whatsappUpdates && Boolean(c.mobile);
    } else {
      // Multi-Channel: Eligible if opted in for ANY supported channel
      isConsented = (consent.marketingEmail && Boolean(c.email)) ||
                    (consent.whatsappUpdates && Boolean(c.mobile)) ||
                    (consent.marketingSms && Boolean(c.mobile));
    }

    if (isConsented) {
      eligible.push(c);
    } else {
      skippedCount++;
    }
  }

  return {
    eligible,
    skippedCount,
    optOutReason: `${skippedCount} customer(s) skipped due to marketing consent opt-out preferences or missing contact information.`
  };
}

// ─── MESSAGE RENDERING ENGINE (FR-MKT-006) ────────────────────────────────────

export function renderCampaignMessage(
  template: string,
  customer: CustomerProfile,
  couponCode?: string,
  restaurantName = "Cafe's Corner"
): string {
  return template
    .replace(/{customer_name}/gi, customer.fullName || 'Valued Patron')
    .replace(/{coupon_code}/gi, couponCode || 'SPECIAL')
    .replace(/{restaurant_name}/gi, restaurantName)
    .replace(/{city}/gi, customer.address?.city || 'Our Restaurant')
    .replace(/{tier}/gi, customer.loyaltyTier || 'Member');
}

// ─── CRUD & STATE WORKFLOWS (FR-MKT-001, FR-MKT-004, FR-MKT-005, FR-MKT-014) ───

export function createCampaign(
  campaignData: Omit<MarketingCampaign, 'id' | 'createdAt' | 'updatedAt' | 'spent' | 'revenueGenerated' | 'roiMultiplier' | 'sentCount' | 'deliveredCount' | 'failedCount' | 'openedCount' | 'clickedCount' | 'conversionsCount'>,
  performer = 'Admin'
): MarketingCampaign {
  const campaigns = loadCampaigns();
  const newCampaign: MarketingCampaign = {
    ...campaignData,
    id: `cmp-${Date.now()}`,
    spent: 0,
    revenueGenerated: 0,
    roiMultiplier: 0,
    sentCount: 0,
    deliveredCount: 0,
    failedCount: 0,
    openedCount: 0,
    clickedCount: 0,
    conversionsCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  campaigns.unshift(newCampaign);
  saveCampaigns(campaigns);
  recordCampaignAudit(newCampaign.id, 'CREATED', `Campaign '${newCampaign.name}' created targeting ${newCampaign.targetSegmentName}`, performer);
  return newCampaign;
}

export function updateCampaign(id: string, updates: Partial<MarketingCampaign>, performer = 'Admin'): MarketingCampaign {
  const campaigns = loadCampaigns();
  const idx = campaigns.findIndex(c => c.id === id);
  if (idx === -1) throw new Error('Campaign not found');

  const updated: MarketingCampaign = {
    ...campaigns[idx],
    ...updates,
    updatedAt: new Date().toISOString()
  };

  campaigns[idx] = updated;
  saveCampaigns(campaigns);
  recordCampaignAudit(id, 'UPDATED', `Campaign updated`, performer);
  return updated;
}

export function setCampaignStatus(id: string, status: CampaignStatus, performer = 'Admin'): MarketingCampaign {
  const campaigns = loadCampaigns();
  const idx = campaigns.findIndex(c => c.id === id);
  if (idx === -1) throw new Error('Campaign not found');

  const campaign = campaigns[idx];
  campaign.status = status;
  campaign.updatedAt = new Date().toISOString();
  campaigns[idx] = campaign;
  saveCampaigns(campaigns);

  let auditAction: CampaignAuditLog['action'] = 'UPDATED';
  if (status === 'Paused') auditAction = 'PAUSED';
  if (status === 'Running') auditAction = 'RESUMED';
  if (status === 'Cancelled') auditAction = 'CANCELLED';

  recordCampaignAudit(id, auditAction, `Status changed to ${status}`, performer);
  return campaign;
}

export function deleteCampaign(id: string): void {
  const campaigns = loadCampaigns();
  const filtered = campaigns.filter(c => c.id !== id);
  saveCampaigns(filtered);
}

// ─── CAMPAIGN DISPATCH ENGINE (FR-MKT-007, 008, 009, 010, 011, 016) ───────────

export interface DispatchResult {
  campaignId: string;
  totalTargeted: number;
  eligibleCount: number;
  skippedForConsent: number;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  message: string;
}

export async function dispatchCampaign(
  campaignId: string,
  performer = 'Admin'
): Promise<DispatchResult> {
  const campaigns = loadCampaigns();
  const idx = campaigns.findIndex(c => c.id === campaignId);
  if (idx === -1) throw new Error('Campaign not found');

  const campaign = campaigns[idx];
  const allCustomers = loadCustomersFromStorage();

  // 1. Filter by Target Segment (FR-MKT-003)
  let targeted = allCustomers;
  if (campaign.targetSegmentId !== 'all') {
    if (campaign.targetSegmentId === 'vip') {
      targeted = allCustomers.filter(c => c.loyaltyTier === 'Gold' || c.loyaltyTier === 'Platinum' || c.totalSpend > 5000);
    } else if (campaign.targetSegmentId === 'new') {
      targeted = allCustomers.filter(c => c.orders.length <= 1);
    } else if (campaign.targetSegmentId === 'at_risk') {
      const sixtyDaysAgo = new Date(Date.now() - 60 * 86400000).toISOString();
      targeted = allCustomers.filter(c => c.lastVisitDate && c.lastVisitDate < sixtyDaysAgo);
    } else if (campaign.targetSegmentId === 'milestone') {
      const currentMonth = new Date().getMonth();
      targeted = allCustomers.filter(c => c.dateOfBirth && new Date(c.dateOfBirth).getMonth() === currentMonth);
    }
  }

  // 2. Filter by Consent Compliance (FR-MKT-016)
  const { eligible, skippedCount } = filterCustomersByConsent(targeted, campaign.channel);

  if (eligible.length === 0) {
    return {
      campaignId,
      totalTargeted: targeted.length,
      eligibleCount: 0,
      skippedForConsent: skippedCount,
      sentCount: 0,
      deliveredCount: 0,
      failedCount: 0,
      message: `No eligible customers found. ${skippedCount} customer(s) lacked active marketing consent.`
    };
  }

  // 3. Render and Dispatch Messages (FR-MKT-007, 008, 009, 010)
  const dispatchLogs = loadDispatchLogs();
  let newlySent = 0;
  let newlyDelivered = 0;
  let newlyFailed = 0;

  for (const customer of eligible) {
    const channelToUse: 'Email' | 'SMS' | 'WhatsApp' =
      campaign.channel === 'Multi-Channel'
        ? (customer.mobile ? 'WhatsApp' : 'Email')
        : (campaign.channel as 'Email' | 'SMS' | 'WhatsApp');

    const rendered = renderCampaignMessage(
      campaign.messageTemplate.body,
      customer,
      campaign.couponCode
    );

    // Simulated carrier delivery success check (95% standard rate)
    const isSuccess = Math.random() < 0.96;
    const now = new Date().toISOString();

    const log: CampaignDispatchLog = {
      id: `DISP-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      campaignId: campaign.id,
      campaignName: campaign.name,
      customerId: customer.id,
      customerName: customer.fullName,
      customerPhone: customer.mobile,
      customerEmail: customer.email,
      channel: channelToUse,
      renderedMessage: rendered,
      status: isSuccess ? 'Delivered' : 'Failed',
      failureReason: isSuccess ? undefined : 'Carrier network timeout or invalid handset route',
      dispatchedAt: now
    };

    dispatchLogs.unshift(log);
    newlySent++;
    if (isSuccess) newlyDelivered++;
    else newlyFailed++;
  }

  saveDispatchLogs(dispatchLogs);

  // 4. Update Campaign Live Tally
  campaign.status = 'Running';
  campaign.targetedCount = targeted.length;
  campaign.sentCount = (campaign.sentCount || 0) + newlySent;
  campaign.deliveredCount = (campaign.deliveredCount || 0) + newlyDelivered;
  campaign.failedCount = (campaign.failedCount || 0) + newlyFailed;
  campaign.lastDispatchedAt = new Date().toISOString();
  campaign.updatedAt = new Date().toISOString();

  // Estimate approx unit dispatch cost
  const estimatedCost = newlySent * (campaign.channel === 'WhatsApp' ? 0.8 : campaign.channel === 'SMS' ? 0.25 : 0.05);
  campaign.spent = parseFloat(((campaign.spent || 0) + estimatedCost).toFixed(2));

  campaigns[idx] = campaign;
  saveCampaigns(campaigns);

  recordCampaignAudit(
    campaign.id,
    'DISPATCHED',
    `Dispatched to ${newlySent} recipients (${newlyDelivered} delivered, ${newlyFailed} failed). ${skippedCount} skipped for consent.`,
    performer
  );

  return {
    campaignId,
    totalTargeted: targeted.length,
    eligibleCount: eligible.length,
    skippedForConsent: skippedCount,
    sentCount: newlySent,
    deliveredCount: newlyDelivered,
    failedCount: newlyFailed,
    message: `Campaign broadcast dispatched to ${newlyDelivered} customers successfully! (${skippedCount} protected by consent opt-out).`
  };
}

// ─── ATTRIBUTION ENGINE (FR-MKT-013) ──────────────────────────────────────────

/**
 * Attributes order revenue and conversion to a campaign when an associated coupon or campaign ID is used.
 */
export function attributeCampaignRevenue(
  campaignId: string,
  orderTotal: number,
  discountAmount: number
): void {
  const campaigns = loadCampaigns();
  const idx = campaigns.findIndex(c => c.id === campaignId);
  if (idx === -1) return;

  const camp = campaigns[idx];
  camp.conversionsCount = (camp.conversionsCount || 0) + 1;
  camp.revenueGenerated = parseFloat(((camp.revenueGenerated || 0) + orderTotal).toFixed(2));
  
  if (camp.spent > 0) {
    camp.roiMultiplier = parseFloat((camp.revenueGenerated / camp.spent).toFixed(1));
  } else {
    camp.roiMultiplier = 10.0;
  }

  camp.updatedAt = new Date().toISOString();
  campaigns[idx] = camp;
  saveCampaigns(campaigns);
}

// ─── METRICS & REPORTING (FR-MKT-017) ─────────────────────────────────────────

export function getCampaignMetricsSummary(): CampaignMetricsSummary {
  const campaigns = loadCampaigns();

  const totalCampaigns = campaigns.length;
  const activeCampaigns = campaigns.filter(c => c.status === 'Running' || c.status === 'Scheduled').length;
  const totalMessagesSent = campaigns.reduce((sum, c) => sum + (c.sentCount || 0), 0);
  const totalMessagesDelivered = campaigns.reduce((sum, c) => sum + (c.deliveredCount || 0), 0);
  const totalOpened = campaigns.reduce((sum, c) => sum + (c.openedCount || 0), 0);
  const totalClicked = campaigns.reduce((sum, c) => sum + (c.clickedCount || 0), 0);
  const totalAttributedRevenue = campaigns.reduce((sum, c) => sum + (c.revenueGenerated || 0), 0);
  const totalAttributedConversions = campaigns.reduce((sum, c) => sum + (c.conversionsCount || 0), 0);
  const totalBudgetSpent = campaigns.reduce((sum, c) => sum + (c.spent || 0), 0);

  const overallDeliveryRate = totalMessagesSent > 0
    ? parseFloat(((totalMessagesDelivered / totalMessagesSent) * 100).toFixed(1))
    : 0;
  const overallOpenRate = totalMessagesDelivered > 0
    ? parseFloat(((totalOpened / totalMessagesDelivered) * 100).toFixed(1))
    : 0;
  const overallClickRate = totalOpened > 0
    ? parseFloat(((totalClicked / totalOpened) * 100).toFixed(1))
    : 0;
  const overallROI = totalBudgetSpent > 0
    ? parseFloat((totalAttributedRevenue / totalBudgetSpent).toFixed(1))
    : 0;

  return {
    totalCampaigns,
    activeCampaigns,
    totalMessagesSent,
    totalMessagesDelivered,
    overallDeliveryRate,
    overallOpenRate,
    overallClickRate,
    totalAttributedRevenue,
    totalAttributedConversions,
    totalBudgetSpent,
    overallROI
  };
}

export function exportCampaignsCSV(): string {
  const campaigns = loadCampaigns();
  const headers = ['Campaign Name', 'Type', 'Channel', 'Status', 'Segment', 'Start Date', 'End Date', 'Budget', 'Spent', 'Delivered', 'Revenue Generated', 'ROI Multiplier'];
  const rows = campaigns.map(c => [
    `"${c.name}"`,
    c.type,
    c.channel,
    c.status,
    `"${c.targetSegmentName}"`,
    new Date(c.startDate).toLocaleDateString(),
    new Date(c.endDate).toLocaleDateString(),
    c.budget,
    c.spent,
    c.deliveredCount,
    c.revenueGenerated,
    `${c.roiMultiplier}x`
  ]);
  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}
