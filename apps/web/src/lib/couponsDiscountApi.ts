import { supabase } from './supabase';
import { CustomerProfile } from './customerManagementApi';

// ─── TYPES & INTERFACES ───────────────────────────────────────────────────────

export type DiscountType = 'Percentage' | 'Fixed';
export type CouponStatus = 'Active' | 'Inactive' | 'Expired' | 'Depleted';
export type OfferTrigger = 'Standard' | 'FirstOrder' | 'Birthday' | 'Anniversary';

export interface CouponRule {
  id: string; // e.g. "coup-101"
  code: string; // e.g. "FEAST20", "WELCOME50"
  title: string; // e.g. "Weekend Feast 20% Off"
  description: string;
  discountType: DiscountType;
  discountValue: number; // e.g. 20 (for 20%) or 100 (for ₹100)
  minOrderValue: number; // e.g. 500 (₹500 minimum subtotal)
  maxDiscountLimit?: number; // e.g. 250 (max ₹250 discount for percentage coupons)
  
  // Validity Period (FR-COU-006)
  startDate: string; // ISO string
  endDate: string; // ISO string
  
  // Redemption Limits (FR-COU-007)
  maxTotalRedemptions: number; // e.g. 500 total uses (0 = unlimited)
  maxPerCustomerRedemptions: number; // e.g. 1 per customer
  totalRedemptionsCount: number; // current tally
  
  // Targeting & Restrictions (FR-COU-008, FR-COU-009)
  targetSegmentId?: string; // e.g. "vip", "new", or "all"
  targetSegmentName?: string;
  allowedBranches: string[]; // e.g. ["Downtown Flagship #01", "All Outlets"]
  
  // Specific Trigger Rules (FR-COU-010, FR-COU-011)
  triggerType: OfferTrigger;
  isFirstOrderOnly: boolean;
  isBirthdayOnly: boolean;
  isAnniversaryOnly: boolean;

  // Campaign Association (FR-MKT-012)
  campaignId?: string;
  campaignTitle?: string;

  status: CouponStatus;
  orgId?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface CouponRedemptionRecord {
  id: string; // e.g. "RED-2024-001"
  couponId: string;
  couponCode: string;
  orderId?: string;
  orderNumber?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  orderSubtotal: number;
  discountAmount: number;
  finalOrderTotal: number;
  branchName: string;
  campaignId?: string;
  redeemedAt: string;
  performer: string;
}

export interface CouponValidationResult {
  isValid: boolean;
  coupon?: CouponRule;
  discountAmount: number;
  finalAmount: number;
  message: string;
}

export interface CouponMetrics {
  totalCoupons: number;
  activeCoupons: number;
  totalRedemptions: number;
  totalDiscountAmountGiven: number;
  totalSalesGenerated: number;
  averageDiscountPerRedemption: number;
  popularCoupons: { code: string; title: string; count: number; totalSales: number }[];
}

// ─── STORAGE KEYS ─────────────────────────────────────────────────────────────

const COUPONS_STORAGE_KEY = 'crm_coupons_v1';
const REDEMPTIONS_STORAGE_KEY = 'crm_coupon_redemptions_v1';

// ─── SEED DATA ────────────────────────────────────────────────────────────────

export const SEED_COUPONS: CouponRule[] = [
  {
    id: 'coup-01',
    code: 'FEAST20',
    title: 'Weekend Feast 20% Off',
    description: 'Get 20% off on all Dine-in & Takeaway orders above ₹500. Maximum discount ₹250.',
    discountType: 'Percentage',
    discountValue: 20,
    minOrderValue: 500,
    maxDiscountLimit: 250,
    startDate: new Date(Date.now() - 5 * 86400000).toISOString(),
    endDate: new Date(Date.now() + 25 * 86400000).toISOString(),
    maxTotalRedemptions: 500,
    maxPerCustomerRedemptions: 2,
    totalRedemptionsCount: 84,
    targetSegmentId: 'all',
    targetSegmentName: 'All Customers',
    allowedBranches: ['All Outlets'],
    triggerType: 'Standard',
    isFirstOrderOnly: false,
    isBirthdayOnly: false,
    isAnniversaryOnly: false,
    status: 'Active',
    createdAt: '2024-11-01T10:00:00Z',
    updatedAt: new Date().toISOString(),
    createdBy: 'Restaurant Admin'
  },
  {
    id: 'coup-02',
    code: 'WELCOME50',
    title: 'First-Time Diner Flat ₹50 Off',
    description: 'Special welcome offer for new patrons on minimum order of ₹250.',
    discountType: 'Fixed',
    discountValue: 50,
    minOrderValue: 250,
    startDate: '2024-01-01T00:00:00Z',
    endDate: '2025-12-31T23:59:59Z',
    maxTotalRedemptions: 1000,
    maxPerCustomerRedemptions: 1,
    totalRedemptionsCount: 142,
    targetSegmentId: 'new',
    targetSegmentName: 'First-Time Diners',
    allowedBranches: ['All Outlets'],
    triggerType: 'FirstOrder',
    isFirstOrderOnly: true,
    isBirthdayOnly: false,
    isAnniversaryOnly: false,
    status: 'Active',
    createdAt: '2024-01-01T10:00:00Z',
    updatedAt: new Date().toISOString(),
    createdBy: 'Restaurant Admin'
  },
  {
    id: 'coup-03',
    code: 'BDAY100',
    title: 'Birthday Celebration ₹100 Voucher',
    description: 'Happy Birthday treat! Enjoy ₹100 off on any meal above ₹400.',
    discountType: 'Fixed',
    discountValue: 100,
    minOrderValue: 400,
    startDate: '2024-01-01T00:00:00Z',
    endDate: '2025-12-31T23:59:59Z',
    maxTotalRedemptions: 500,
    maxPerCustomerRedemptions: 1,
    totalRedemptionsCount: 38,
    targetSegmentId: 'milestone',
    targetSegmentName: 'Birthdays & Anniversaries',
    allowedBranches: ['All Outlets'],
    triggerType: 'Birthday',
    isFirstOrderOnly: false,
    isBirthdayOnly: true,
    isAnniversaryOnly: false,
    status: 'Active',
    createdAt: '2024-01-01T10:00:00Z',
    updatedAt: new Date().toISOString(),
    createdBy: 'Restaurant Admin'
  },
  {
    id: 'coup-04',
    code: 'VIPCLUB15',
    title: 'VIP Connoisseur 15% Exclusive',
    description: 'Exclusive 15% discount for our top loyalty tier members. Up to ₹400 off.',
    discountType: 'Percentage',
    discountValue: 15,
    minOrderValue: 600,
    maxDiscountLimit: 400,
    startDate: new Date(Date.now() - 10 * 86400000).toISOString(),
    endDate: new Date(Date.now() + 40 * 86400000).toISOString(),
    maxTotalRedemptions: 200,
    maxPerCustomerRedemptions: 5,
    totalRedemptionsCount: 29,
    targetSegmentId: 'vip',
    targetSegmentName: 'VIP High-Spenders',
    allowedBranches: ['Downtown Flagship #01', 'Waterfront Terrace #03'],
    triggerType: 'Standard',
    isFirstOrderOnly: false,
    isBirthdayOnly: false,
    isAnniversaryOnly: false,
    status: 'Active',
    createdAt: '2024-11-10T11:00:00Z',
    updatedAt: new Date().toISOString(),
    createdBy: 'Super Admin'
  },
  {
    id: 'coup-05',
    code: 'DIWALI100',
    title: 'Diwali Festive Delight',
    description: 'Flat ₹100 off on festive family dining above ₹800. Expired festival special.',
    discountType: 'Fixed',
    discountValue: 100,
    minOrderValue: 800,
    startDate: '2024-10-25T00:00:00Z',
    endDate: '2024-11-05T23:59:59Z',
    maxTotalRedemptions: 300,
    maxPerCustomerRedemptions: 1,
    totalRedemptionsCount: 215,
    targetSegmentId: 'all',
    targetSegmentName: 'All Customers',
    allowedBranches: ['All Outlets'],
    triggerType: 'Standard',
    isFirstOrderOnly: false,
    isBirthdayOnly: false,
    isAnniversaryOnly: false,
    status: 'Expired',
    createdAt: '2024-10-20T10:00:00Z',
    updatedAt: '2024-11-06T00:00:00Z',
    createdBy: 'Restaurant Admin'
  }
];

export const SEED_REDEMPTIONS: CouponRedemptionRecord[] = [
  {
    id: 'RED-2024-001',
    couponId: 'coup-01',
    couponCode: 'FEAST20',
    orderId: 'ORD-2024-001',
    orderNumber: 'ORD-2024-001',
    invoiceId: 'INV-2024-001',
    invoiceNumber: 'INV-2024-001',
    customerId: 'CUST-10491',
    customerName: 'Aarav Sharma',
    customerPhone: '+91 98201 12345',
    orderSubtotal: 850,
    discountAmount: 170,
    finalOrderTotal: 722.5,
    branchName: 'Downtown Flagship #01',
    redeemedAt: '2024-11-20T14:30:00Z',
    performer: 'Cashier 01'
  },
  {
    id: 'RED-2024-002',
    couponId: 'coup-02',
    couponCode: 'WELCOME50',
    orderId: 'ORD-2024-002',
    orderNumber: 'ORD-2024-002',
    invoiceId: 'INV-2024-002',
    invoiceNumber: 'INV-2024-002',
    customerId: 'CUST-10494',
    customerName: 'Neha Verma',
    customerPhone: '+91 98204 45678',
    orderSubtotal: 420,
    discountAmount: 50,
    finalOrderTotal: 388.5,
    branchName: 'Uptown Promenade #02',
    redeemedAt: '2024-11-21T18:45:00Z',
    performer: 'POS System'
  },
  {
    id: 'RED-2024-003',
    couponId: 'coup-03',
    couponCode: 'BDAY100',
    orderId: 'ORD-2024-003',
    orderNumber: 'ORD-2024-003',
    invoiceId: 'INV-2024-003',
    invoiceNumber: 'INV-2024-003',
    customerId: 'CUST-10492',
    customerName: 'Priya Patel',
    customerPhone: '+91 98202 23456',
    orderSubtotal: 650,
    discountAmount: 100,
    finalOrderTotal: 577.5,
    branchName: 'Downtown Flagship #01',
    redeemedAt: '2024-11-22T20:15:00Z',
    performer: 'Manager Pooja'
  }
];

// ─── STORAGE ACCESSORS ────────────────────────────────────────────────────────

export function loadCoupons(): CouponRule[] {
  try {
    const raw = localStorage.getItem(COUPONS_STORAGE_KEY);
    if (raw) {
      const parsed: CouponRule[] = JSON.parse(raw);
      // Auto-update expired status based on current time
      const now = new Date().toISOString();
      return parsed.map(c => {
        if (c.status === 'Active' && c.endDate < now) {
          return { ...c, status: 'Expired' };
        }
        if (c.status === 'Active' && c.maxTotalRedemptions > 0 && c.totalRedemptionsCount >= c.maxTotalRedemptions) {
          return { ...c, status: 'Depleted' };
        }
        return c;
      });
    }
  } catch {}
  localStorage.setItem(COUPONS_STORAGE_KEY, JSON.stringify(SEED_COUPONS));
  return SEED_COUPONS;
}

export function saveCoupons(coupons: CouponRule[]): void {
  localStorage.setItem(COUPONS_STORAGE_KEY, JSON.stringify(coupons));
  // Background Supabase sync
  try {
    supabase.from('crm_coupons').upsert(
      coupons.map(c => ({
        id: c.id,
        code: c.code,
        title: c.title,
        discount_type: c.discountType,
        discount_value: c.discountValue,
        min_order_value: c.minOrderValue,
        status: c.status,
        config: c,
        updated_at: new Date().toISOString()
      }))
    ).then();
  } catch {}
}

export function loadCouponRedemptions(): CouponRedemptionRecord[] {
  try {
    const raw = localStorage.getItem(REDEMPTIONS_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  localStorage.setItem(REDEMPTIONS_STORAGE_KEY, JSON.stringify(SEED_REDEMPTIONS));
  return SEED_REDEMPTIONS;
}

export function saveCouponRedemptions(redemptions: CouponRedemptionRecord[]): void {
  localStorage.setItem(REDEMPTIONS_STORAGE_KEY, JSON.stringify(redemptions));
}

// ─── UNIQUE CODE GENERATOR (FR-COU-002) ───────────────────────────────────────

export function generateCouponCode(prefix = 'CAFE'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 4; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${prefix.toUpperCase()}-${rand}`;
}

// ─── CRUD OPERATIONS (FR-COU-001, FR-COU-003, FR-COU-004, FR-COU-005, FR-COU-006) ───

export function createCoupon(coupon: Omit<CouponRule, 'id' | 'createdAt' | 'updatedAt' | 'totalRedemptionsCount'>): CouponRule {
  const coupons = loadCoupons();
  const cleanCode = coupon.code.trim().toUpperCase();

  // Prevent duplicate coupon codes
  if (coupons.some(c => c.code.toUpperCase() === cleanCode)) {
    throw new Error(`Coupon code '${cleanCode}' already exists. Please choose a unique code.`);
  }

  const newCoupon: CouponRule = {
    ...coupon,
    id: `coup-${Date.now()}`,
    code: cleanCode,
    totalRedemptionsCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  coupons.unshift(newCoupon);
  saveCoupons(coupons);
  return newCoupon;
}

export function updateCoupon(id: string, updates: Partial<CouponRule>): CouponRule {
  const coupons = loadCoupons();
  const idx = coupons.findIndex(c => c.id === id);
  if (idx === -1) throw new Error('Coupon not found');

  if (updates.code) {
    const cleanCode = updates.code.trim().toUpperCase();
    if (coupons.some(c => c.id !== id && c.code.toUpperCase() === cleanCode)) {
      throw new Error(`Coupon code '${cleanCode}' is already in use by another coupon.`);
    }
    updates.code = cleanCode;
  }

  const updated: CouponRule = {
    ...coupons[idx],
    ...updates,
    updatedAt: new Date().toISOString()
  };

  coupons[idx] = updated;
  saveCoupons(coupons);
  return updated;
}

export function toggleCouponStatus(id: string, newStatus: CouponStatus): CouponRule {
  return updateCoupon(id, { status: newStatus });
}

export function deleteCoupon(id: string): void {
  const coupons = loadCoupons();
  const filtered = coupons.filter(c => c.id !== id);
  saveCoupons(filtered);
}

// ─── COUPON VALIDATION ENGINE (FR-COU-012) ────────────────────────────────────

export function validateCoupon(params: {
  couponCode: string;
  orderSubtotal: number;
  customerId?: string;
  customerProfile?: CustomerProfile | null;
  customerOrderCount?: number;
  branchName?: string;
}): CouponValidationResult {
  const code = params.couponCode.trim().toUpperCase();
  const coupons = loadCoupons();
  const coupon = coupons.find(c => c.code.toUpperCase() === code);

  if (!coupon) {
    return {
      isValid: false,
      discountAmount: 0,
      finalAmount: params.orderSubtotal,
      message: `Coupon code '${code}' is invalid or does not exist.`
    };
  }

  const now = new Date().toISOString();

  // 1. Check Active Status
  if (coupon.status !== 'Active') {
    return {
      isValid: false,
      coupon,
      discountAmount: 0,
      finalAmount: params.orderSubtotal,
      message: `Coupon '${code}' is currently ${coupon.status.toLowerCase()}.`
    };
  }

  // 2. Check Date Range (FR-COU-006)
  if (coupon.startDate && coupon.startDate > now) {
    return {
      isValid: false,
      coupon,
      discountAmount: 0,
      finalAmount: params.orderSubtotal,
      message: `Coupon '${code}' is not active yet (starts on ${new Date(coupon.startDate).toLocaleDateString()}).`
    };
  }
  if (coupon.endDate && coupon.endDate < now) {
    return {
      isValid: false,
      coupon,
      discountAmount: 0,
      finalAmount: params.orderSubtotal,
      message: `Coupon '${code}' expired on ${new Date(coupon.endDate).toLocaleDateString()}.`
    };
  }

  // 3. Check Minimum Order Value (FR-COU-005)
  if (params.orderSubtotal < coupon.minOrderValue) {
    return {
      isValid: false,
      coupon,
      discountAmount: 0,
      finalAmount: params.orderSubtotal,
      message: `Minimum order value of ₹${coupon.minOrderValue} required for coupon '${code}'. Current subtotal: ₹${params.orderSubtotal.toFixed(2)}.`
    };
  }

  // 4. Check Global Redemption Limit (FR-COU-007)
  if (coupon.maxTotalRedemptions > 0 && coupon.totalRedemptionsCount >= coupon.maxTotalRedemptions) {
    return {
      isValid: false,
      coupon,
      discountAmount: 0,
      finalAmount: params.orderSubtotal,
      message: `Coupon '${code}' has reached its maximum total redemption limit.`
    };
  }

  // 5. Check Per-Customer Redemption Limit (FR-COU-007)
  const redemptions = loadCouponRedemptions();
  if (params.customerId && coupon.maxPerCustomerRedemptions > 0) {
    const customerUses = redemptions.filter(
      r => r.couponId === coupon.id && r.customerId === params.customerId
    ).length;

    if (customerUses >= coupon.maxPerCustomerRedemptions) {
      return {
        isValid: false,
        coupon,
        discountAmount: 0,
        finalAmount: params.orderSubtotal,
        message: `You have already redeemed coupon '${code}' the maximum allowed (${coupon.maxPerCustomerRedemptions} time${coupon.maxPerCustomerRedemptions > 1 ? 's' : ''}).`
      };
    }
  }

  // 6. Check Branch Restriction (FR-COU-009)
  if (params.branchName && coupon.allowedBranches && coupon.allowedBranches.length > 0) {
    const isAllowed = coupon.allowedBranches.includes('All Outlets') || coupon.allowedBranches.includes(params.branchName);
    if (!isAllowed) {
      return {
        isValid: false,
        coupon,
        discountAmount: 0,
        finalAmount: params.orderSubtotal,
        message: `Coupon '${code}' is valid only at: ${coupon.allowedBranches.join(', ')}.`
      };
    }
  }

  // 7. Check First-Order Rule (FR-COU-010)
  if (coupon.isFirstOrderOnly) {
    const orderCount = params.customerOrderCount ?? (params.customerProfile?.orders?.length || 0);
    if (orderCount > 0) {
      return {
        isValid: false,
        coupon,
        discountAmount: 0,
        finalAmount: params.orderSubtotal,
        message: `Coupon '${code}' is strictly valid for first-time customer orders only.`
      };
    }
  }

  // 8. Check Birthday & Anniversary Rules (FR-COU-011)
  if (coupon.isBirthdayOnly && params.customerProfile?.dateOfBirth) {
    const dob = new Date(params.customerProfile.dateOfBirth);
    const today = new Date();
    const isBirthdayMonth = dob.getMonth() === today.getMonth();
    if (!isBirthdayMonth) {
      return {
        isValid: false,
        coupon,
        discountAmount: 0,
        finalAmount: params.orderSubtotal,
        message: `Birthday coupon '${code}' can only be redeemed during your birthday month.`
      };
    }
  }

  // Calculate Discount Amount (FR-COU-003, FR-COU-004)
  let calculatedDiscount = 0;
  if (coupon.discountType === 'Percentage') {
    calculatedDiscount = (params.orderSubtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscountLimit && coupon.maxDiscountLimit > 0) {
      calculatedDiscount = Math.min(calculatedDiscount, coupon.maxDiscountLimit);
    }
  } else {
    calculatedDiscount = Math.min(coupon.discountValue, params.orderSubtotal);
  }

  calculatedDiscount = parseFloat(calculatedDiscount.toFixed(2));
  const finalAmount = parseFloat(Math.max(0, params.orderSubtotal - calculatedDiscount).toFixed(2));

  return {
    isValid: true,
    coupon,
    discountAmount: calculatedDiscount,
    finalAmount,
    message: `Coupon '${code}' applied successfully: ₹${calculatedDiscount.toFixed(2)} discount!`
  };
}

// ─── COUPON REDEMPTION WORKFLOW (FR-COU-013) ──────────────────────────────────

export function recordCouponRedemption(params: {
  couponCode: string;
  orderId?: string;
  orderNumber?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  orderSubtotal: number;
  discountAmount: number;
  finalOrderTotal: number;
  branchName: string;
  campaignId?: string;
  performer?: string;
}): CouponRedemptionRecord {
  const coupons = loadCoupons();
  const coupon = coupons.find(c => c.code.toUpperCase() === params.couponCode.trim().toUpperCase());

  if (!coupon) {
    throw new Error(`Coupon '${params.couponCode}' not found`);
  }

  // Increment coupon usage count
  coupon.totalRedemptionsCount = (coupon.totalRedemptionsCount || 0) + 1;
  if (coupon.maxTotalRedemptions > 0 && coupon.totalRedemptionsCount >= coupon.maxTotalRedemptions) {
    coupon.status = 'Depleted';
  }
  saveCoupons(coupons);

  // Record redemption entry
  const redemptions = loadCouponRedemptions();
  const newRecord: CouponRedemptionRecord = {
    id: `RED-${new Date().getFullYear()}-${String(redemptions.length + 1).padStart(4, '0')}`,
    couponId: coupon.id,
    couponCode: coupon.code,
    orderId: params.orderId,
    orderNumber: params.orderNumber,
    invoiceId: params.invoiceId,
    invoiceNumber: params.invoiceNumber,
    customerId: params.customerId,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
    orderSubtotal: params.orderSubtotal,
    discountAmount: params.discountAmount,
    finalOrderTotal: params.finalOrderTotal,
    branchName: params.branchName,
    campaignId: params.campaignId || coupon.campaignId,
    redeemedAt: new Date().toISOString(),
    performer: params.performer || 'Cashier'
  };

  redemptions.unshift(newRecord);
  saveCouponRedemptions(redemptions);

  return newRecord;
}

// ─── COUPON METRICS & REPORTING (FR-COU-014) ──────────────────────────────────

export function getCouponMetrics(): CouponMetrics {
  const coupons = loadCoupons();
  const redemptions = loadCouponRedemptions();

  const totalCoupons = coupons.length;
  const activeCoupons = coupons.filter(c => c.status === 'Active').length;
  const totalRedemptions = redemptions.length;
  const totalDiscountAmountGiven = redemptions.reduce((sum, r) => sum + r.discountAmount, 0);
  const totalSalesGenerated = redemptions.reduce((sum, r) => sum + r.finalOrderTotal, 0);
  const averageDiscountPerRedemption = totalRedemptions > 0
    ? parseFloat((totalDiscountAmountGiven / totalRedemptions).toFixed(2))
    : 0;

  // Aggregate by coupon code
  const codeMap = new Map<string, { code: string; title: string; count: number; totalSales: number }>();
  for (const r of redemptions) {
    const existing = codeMap.get(r.couponCode) || {
      code: r.couponCode,
      title: coupons.find(c => c.code === r.couponCode)?.title || r.couponCode,
      count: 0,
      totalSales: 0
    };
    existing.count += 1;
    existing.totalSales += r.finalOrderTotal;
    codeMap.set(r.couponCode, existing);
  }

  const popularCoupons = Array.from(codeMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    totalCoupons,
    activeCoupons,
    totalRedemptions,
    totalDiscountAmountGiven: parseFloat(totalDiscountAmountGiven.toFixed(2)),
    totalSalesGenerated: parseFloat(totalSalesGenerated.toFixed(2)),
    averageDiscountPerRedemption,
    popularCoupons
  };
}

export function exportCouponsCSV(): string {
  const coupons = loadCoupons();
  const headers = ['Code', 'Title', 'Discount Type', 'Value', 'Min Order', 'Max Cap', 'Start Date', 'End Date', 'Used', 'Max Limit', 'Status'];
  const rows = coupons.map(c => [
    c.code,
    `"${c.title}"`,
    c.discountType,
    c.discountType === 'Percentage' ? `${c.discountValue}%` : `₹${c.discountValue}`,
    c.minOrderValue,
    c.maxDiscountLimit || 'No Cap',
    new Date(c.startDate).toLocaleDateString(),
    new Date(c.endDate).toLocaleDateString(),
    c.totalRedemptionsCount,
    c.maxTotalRedemptions || 'Unlimited',
    c.status
  ]);
  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}
