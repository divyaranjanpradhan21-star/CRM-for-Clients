import React, { useState, useEffect, useMemo } from 'react';
import {
  Tag, Search, Filter, Plus, Download, RefreshCw, AlertTriangle,
  CheckCircle2, Clock, ShieldCheck, ChevronRight, History, Sparkles,
  DollarSign, Users, Gift, TrendingUp, Settings, ArrowUpRight,
  X, Check, Lock, Percent, Calendar, Store, HelpCircle, Eye,
  BarChart2, Award, Zap, FileSpreadsheet
} from 'lucide-react';
import {
  CouponRule, CouponRedemptionRecord, CouponMetrics, DiscountType,
  CouponStatus, OfferTrigger, loadCoupons, saveCoupons, loadCouponRedemptions,
  generateCouponCode, createCoupon, updateCoupon, toggleCouponStatus,
  deleteCoupon, validateCoupon, getCouponMetrics, exportCouponsCSV
} from '../../lib/couponsDiscountApi';
import { loadCampaigns } from '../../lib/marketingCampaignsApi';

interface CouponsDiscountViewProps {
  orgId?: string;
  userRole?: string;
}

const TRIGGER_LABELS: Record<OfferTrigger, { label: string; badge: string }> = {
  Standard: { label: 'General Promo', badge: 'bg-stone-100 text-stone-700 border-stone-200' },
  FirstOrder: { label: 'First Order Only', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  Birthday: { label: 'Birthday Special', badge: 'bg-pink-50 text-pink-700 border-pink-200' },
  Anniversary: { label: 'Anniversary Gift', badge: 'bg-purple-50 text-purple-700 border-purple-200' }
};

const STATUS_BADGES: Record<CouponStatus, { bg: string; text: string; border: string }> = {
  Active: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  Inactive: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  Expired: { bg: 'bg-stone-100', text: 'text-stone-600', border: 'border-stone-200' },
  Depleted: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' }
};

export const CouponsDiscountView: React.FC<CouponsDiscountViewProps> = ({ orgId, userRole = 'RESTAURANT_ADMIN' }) => {
  const isStaff = userRole?.toUpperCase() === 'STAFF';
  const isAdmin = userRole?.toUpperCase() === 'RESTAURANT_ADMIN' || userRole?.toUpperCase() === 'SUPER_ADMIN' || userRole?.toUpperCase() === 'ADMIN';

  // Navigation tab
  const [activeTab, setActiveTab] = useState<'catalog' | 'redemptions' | 'analytics'>('catalog');

  // Core Data
  const [coupons, setCoupons] = useState<CouponRule[]>([]);
  const [redemptions, setRedemptions] = useState<CouponRedemptionRecord[]>([]);
  const [metrics, setMetrics] = useState<CouponMetrics | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | CouponStatus>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | DiscountType>('All');
  const [triggerFilter, setTriggerFilter] = useState<'All' | OfferTrigger>('All');

  // Create / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<CouponRule | null>(null);

  // Form State
  const [formCode, setFormCode] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formType, setFormType] = useState<DiscountType>('Percentage');
  const [formValue, setFormValue] = useState<number>(10);
  const [formMinOrder, setFormMinOrder] = useState<number>(200);
  const [formMaxLimit, setFormMaxLimit] = useState<number | undefined>(100);
  const [formStartDate, setFormStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [formEndDate, setFormEndDate] = useState(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [formMaxTotal, setFormMaxTotal] = useState<number>(500);
  const [formMaxPerCust, setFormMaxPerCust] = useState<number>(1);
  const [formSegment, setFormSegment] = useState<string>('all');
  const [formBranches, setFormBranches] = useState<string>('All Outlets');
  const [formTrigger, setFormTrigger] = useState<OfferTrigger>('Standard');
  const [formCampaignId, setFormCampaignId] = useState<string>('');

  // Simulator / Validator Modal
  const [isValidatorOpen, setIsValidatorOpen] = useState(false);
  const [valCode, setValCode] = useState('');
  const [valSubtotal, setValSubtotal] = useState<number>(600);
  const [valBranch, setValBranch] = useState('Downtown Flagship #01');
  const [valIsFirst, setValIsFirst] = useState(false);
  const [valResult, setValResult] = useState<{ isValid: boolean; discountAmount: number; finalAmount: number; message: string } | null>(null);

  // Notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const refreshData = () => {
    const loadedCoupons = loadCoupons();
    const loadedReds = loadCouponRedemptions();
    setCoupons(loadedCoupons);
    setRedemptions(loadedReds);
    setMetrics(getCouponMetrics());
  };

  useEffect(() => {
    refreshData();
  }, []);

  // Filtered Coupons
  const filteredCoupons = useMemo(() => {
    return coupons.filter(c => {
      const matchSearch =
        c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = statusFilter === 'All' || c.status === statusFilter;
      const matchType = typeFilter === 'All' || c.discountType === typeFilter;
      const matchTrigger = triggerFilter === 'All' || c.triggerType === triggerFilter;
      return matchSearch && matchStatus && matchType && matchTrigger;
    });
  }, [coupons, searchQuery, statusFilter, typeFilter, triggerFilter]);

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingCoupon(null);
    setFormCode(generateCouponCode('PROMO'));
    setFormTitle('');
    setFormDesc('');
    setFormType('Percentage');
    setFormValue(15);
    setFormMinOrder(300);
    setFormMaxLimit(150);
    setFormStartDate(new Date().toISOString().slice(0, 10));
    setFormEndDate(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
    setFormMaxTotal(200);
    setFormMaxPerCust(1);
    setFormSegment('all');
    setFormBranches('All Outlets');
    setFormTrigger('Standard');
    setFormCampaignId('');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (c: CouponRule) => {
    setEditingCoupon(c);
    setFormCode(c.code);
    setFormTitle(c.title);
    setFormDesc(c.description);
    setFormType(c.discountType);
    setFormValue(c.discountValue);
    setFormMinOrder(c.minOrderValue);
    setFormMaxLimit(c.maxDiscountLimit);
    setFormStartDate(c.startDate.slice(0, 10));
    setFormEndDate(c.endDate.slice(0, 10));
    setFormMaxTotal(c.maxTotalRedemptions);
    setFormMaxPerCust(c.maxPerCustomerRedemptions);
    setFormSegment(c.targetSegmentId || 'all');
    setFormBranches(c.allowedBranches.join(', '));
    setFormTrigger(c.triggerType);
    setFormCampaignId(c.campaignId || '');
    setIsModalOpen(true);
  };

  // Submit Create or Edit
  const handleSaveCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCode.trim()) {
      alert('Coupon code is required');
      return;
    }
    if (!formTitle.trim()) {
      alert('Title is required');
      return;
    }

    const branchesList = formBranches.split(',').map(b => b.trim()).filter(Boolean);

    try {
      if (editingCoupon) {
        updateCoupon(editingCoupon.id, {
          code: formCode.toUpperCase().trim(),
          title: formTitle.trim(),
          description: formDesc.trim(),
          discountType: formType,
          discountValue: Number(formValue),
          minOrderValue: Number(formMinOrder),
          maxDiscountLimit: formType === 'Percentage' && formMaxLimit ? Number(formMaxLimit) : undefined,
          startDate: new Date(formStartDate).toISOString(),
          endDate: new Date(formEndDate + 'T23:59:59').toISOString(),
          maxTotalRedemptions: Number(formMaxTotal),
          maxPerCustomerRedemptions: Number(formMaxPerCust),
          targetSegmentId: formSegment,
          allowedBranches: branchesList.length > 0 ? branchesList : ['All Outlets'],
          triggerType: formTrigger,
          isFirstOrderOnly: formTrigger === 'FirstOrder',
          isBirthdayOnly: formTrigger === 'Birthday',
          isAnniversaryOnly: formTrigger === 'Anniversary',
          campaignId: formCampaignId || undefined
        });
        showToast(`Coupon ${formCode.toUpperCase()} updated successfully!`);
      } else {
        createCoupon({
          code: formCode.toUpperCase().trim(),
          title: formTitle.trim(),
          description: formDesc.trim(),
          discountType: formType,
          discountValue: Number(formValue),
          minOrderValue: Number(formMinOrder),
          maxDiscountLimit: formType === 'Percentage' && formMaxLimit ? Number(formMaxLimit) : undefined,
          startDate: new Date(formStartDate).toISOString(),
          endDate: new Date(formEndDate + 'T23:59:59').toISOString(),
          maxTotalRedemptions: Number(formMaxTotal),
          maxPerCustomerRedemptions: Number(formMaxPerCust),
          targetSegmentId: formSegment,
          allowedBranches: branchesList.length > 0 ? branchesList : ['All Outlets'],
          triggerType: formTrigger,
          isFirstOrderOnly: formTrigger === 'FirstOrder',
          isBirthdayOnly: formTrigger === 'Birthday',
          isAnniversaryOnly: formTrigger === 'Anniversary',
          campaignId: formCampaignId || undefined,
          status: 'Active',
          createdBy: 'Admin'
        });
        showToast(`Coupon ${formCode.toUpperCase()} created successfully!`);
      }
      setIsModalOpen(false);
      refreshData();
    } catch (err: any) {
      alert(err.message || 'Error saving coupon');
    }
  };

  // Toggle Active/Inactive
  const handleToggleStatus = (c: CouponRule) => {
    const nextStatus: CouponStatus = c.status === 'Active' ? 'Inactive' : 'Active';
    toggleCouponStatus(c.id, nextStatus);
    showToast(`Coupon ${c.code} marked as ${nextStatus}`);
    refreshData();
  };

  // Delete Coupon
  const handleDeleteCoupon = (c: CouponRule) => {
    if (confirm(`Are you sure you want to delete coupon ${c.code}? This will not affect historical redemptions.`)) {
      deleteCoupon(c.id);
      showToast(`Coupon ${c.code} deleted`);
      refreshData();
    }
  };

  // Run Test Validation
  const handleTestValidate = () => {
    if (!valCode.trim()) return;
    const res = validateCoupon({
      couponCode: valCode.toUpperCase().trim(),
      orderSubtotal: Number(valSubtotal),
      branchName: valBranch,
      customerOrderCount: valIsFirst ? 0 : 5
    });
    setValResult(res);
  };

  // Download CSV
  const handleDownloadCSV = () => {
    const csv = exportCouponsCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `coupons_catalog_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fadeIn font-sans text-[#1F313D]">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-[#1F313D] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 z-50 border border-stone-700 animate-slideUp">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-[#FAF7F2] via-[#FAF7F2] to-[#EFE9DF] p-6 rounded-[24px] border border-[#EFE9DF] shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#79415A] text-white flex items-center justify-center shadow-md shadow-[#79415A]/20">
            <Tag className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold font-serif text-[#1F313D]">Coupons & Discounts</h1>
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-[#79415A]/10 text-[#79415A] border border-[#79415A]/20">
                PROMOTIONS
              </span>
            </div>
            <p className="text-sm text-stone-600 mt-1">
              Configure promo codes, percentage/fixed discounts, minimum order thresholds, and redemption rules.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setIsValidatorOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-xl hover:bg-stone-50 transition shadow-sm"
          >
            <Zap className="w-4 h-4 text-amber-600" />
            Validate Code
          </button>

          <button
            onClick={handleDownloadCSV}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-xl hover:bg-stone-50 transition shadow-sm"
          >
            <Download className="w-4 h-4 text-stone-500" />
            Export CSV
          </button>

          {isAdmin && (
            <button
              onClick={handleOpenCreate}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#79415A] rounded-xl hover:bg-[#633348] transition shadow-md shadow-[#79415A]/25"
            >
              <Plus className="w-4 h-4" />
              New Coupon
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards (FR-COU-014) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Total Coupons</span>
            <Tag className="w-4 h-4 text-[#79415A]" />
          </div>
          <div className="text-2xl font-bold font-serif text-[#1F313D]">
            {metrics?.totalCoupons || 0}
          </div>
          <div className="text-[11px] text-stone-500 mt-1">Configured rules</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Active Codes</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-serif text-emerald-700">
            {metrics?.activeCoupons || 0}
          </div>
          <div className="text-[11px] text-emerald-600 mt-1">Ready for redemption</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Redemptions</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold font-serif text-blue-700">
            {metrics?.totalRedemptions || 0}
          </div>
          <div className="text-[11px] text-stone-500 mt-1">Orders discounted</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Discounts Given</span>
            <Percent className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold font-serif text-[#1F313D]">
            ₹{(metrics?.totalDiscountAmountGiven || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-1">Total customer savings</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Sales Driven</span>
            <DollarSign className="w-4 h-4 text-[#79415A]" />
          </div>
          <div className="text-2xl font-bold font-serif text-[#79415A]">
            ₹{(metrics?.totalSalesGenerated || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-1">Attributed gross billings</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Top Coupon</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-lg font-bold font-mono text-[#1F313D] truncate">
            {metrics?.popularCoupons?.[0]?.code || 'FEAST20'}
          </div>
          <div className="text-[11px] text-stone-500 mt-1">
            {metrics?.popularCoupons?.[0]?.count || 0} times applied
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center justify-between border-b border-stone-200">
        <div className="flex items-center gap-6">
          <button
            onClick={() => setActiveTab('catalog')}
            className={`pb-3 text-sm font-semibold transition relative ${
              activeTab === 'catalog'
                ? 'text-[#79415A] border-b-2 border-[#79415A]'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Coupons Catalog ({coupons.length})
          </button>
          <button
            onClick={() => setActiveTab('redemptions')}
            className={`pb-3 text-sm font-semibold transition relative ${
              activeTab === 'redemptions'
                ? 'text-[#79415A] border-b-2 border-[#79415A]'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Redemption History ({redemptions.length})
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`pb-3 text-sm font-semibold transition relative ${
              activeTab === 'analytics'
                ? 'text-[#79415A] border-b-2 border-[#79415A]'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Performance & Analytics
          </button>
        </div>
        <button
          onClick={refreshData}
          className="p-1.5 text-stone-500 hover:text-stone-800 transition rounded-lg hover:bg-stone-100"
          title="Refresh Data"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* TAB 1: CATALOG */}
      {activeTab === 'catalog' && (
        <div className="space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-stone-200">
            <div className="flex items-center gap-3 flex-1 min-w-[260px]">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  placeholder="Search code, title, or conditions..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A] transition"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as any)}
                className="px-3 py-2 text-xs border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Expired">Expired</option>
                <option value="Depleted">Depleted</option>
              </select>

              <select
                value={typeFilter}
                onChange={e => setTypeFilter(e.target.value as any)}
                className="px-3 py-2 text-xs border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
              >
                <option value="All">All Types</option>
                <option value="Percentage">Percentage (%)</option>
                <option value="Fixed">Fixed Amount (₹)</option>
              </select>

              <select
                value={triggerFilter}
                onChange={e => setTriggerFilter(e.target.value as any)}
                className="px-3 py-2 text-xs border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
              >
                <option value="All">All Triggers</option>
                <option value="Standard">General Promo</option>
                <option value="FirstOrder">First Order</option>
                <option value="Birthday">Birthday</option>
                <option value="Anniversary">Anniversary</option>
              </select>
            </div>
          </div>

          {/* Coupons Table */}
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4">Coupon Code</th>
                    <th className="py-3 px-4">Discount</th>
                    <th className="py-3 px-4">Min Order / Cap</th>
                    <th className="py-3 px-4">Trigger & Segment</th>
                    <th className="py-3 px-4">Usage / Limit</th>
                    <th className="py-3 px-4">Validity</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredCoupons.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-stone-400">
                        No coupons found matching your search and filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredCoupons.map(c => {
                      const statusStyle = STATUS_BADGES[c.status] || STATUS_BADGES.Active;
                      const triggerStyle = TRIGGER_LABELS[c.triggerType] || TRIGGER_LABELS.Standard;
                      const isExpired = new Date(c.endDate) < new Date();

                      return (
                        <tr key={c.id} className="hover:bg-stone-50/70 transition">
                          <td className="py-3.5 px-4 font-mono font-bold text-[#1F313D]">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-[#79415A]/10 text-[#79415A] border border-[#79415A]/20">
                                {c.code}
                              </span>
                            </div>
                            <div className="text-[11px] font-sans font-medium text-stone-600 mt-1 line-clamp-1">
                              {c.title}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-stone-900">
                              {c.discountType === 'Percentage' ? `${c.discountValue}% OFF` : `₹${c.discountValue} FLAT`}
                            </span>
                            <div className="text-[10px] text-stone-500 mt-0.5">
                              {c.discountType === 'Percentage' && c.maxDiscountLimit
                                ? `Max: ₹${c.maxDiscountLimit}`
                                : 'No cap'}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div>Min: ₹{c.minOrderValue}</div>
                            <div className="text-[10px] text-stone-500">
                              Per cust: {c.maxPerCustomerRedemptions}x
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border ${triggerStyle.badge}`}>
                              {triggerStyle.label}
                            </span>
                            <div className="text-[10px] text-stone-500 mt-0.5 capitalize">
                              Segment: {c.targetSegmentId || 'All'}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-medium text-stone-800">
                              {c.totalRedemptionsCount} / {c.maxTotalRedemptions === 0 ? '∞' : c.maxTotalRedemptions}
                            </div>
                            {c.maxTotalRedemptions > 0 && (
                              <div className="w-20 bg-stone-100 rounded-full h-1.5 mt-1 overflow-hidden">
                                <div
                                  className="bg-[#79415A] h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, (c.totalRedemptionsCount / c.maxTotalRedemptions) * 100)}%`
                                  }}
                                />
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-stone-600">
                            <div>{new Date(c.startDate).toLocaleDateString()}</div>
                            <div className={`text-[10px] ${isExpired ? 'text-rose-600 font-semibold' : 'text-stone-500'}`}>
                              to {new Date(c.endDate).toLocaleDateString()}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}>
                              {c.status}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setValCode(c.code);
                                  setIsValidatorOpen(true);
                                }}
                                title="Test Validation"
                                className="p-1 text-stone-400 hover:text-amber-600 transition"
                              >
                                <Zap className="w-4 h-4" />
                              </button>

                              {isAdmin && (
                                <>
                                  <button
                                    onClick={() => handleToggleStatus(c)}
                                    title={c.status === 'Active' ? 'Deactivate' : 'Activate'}
                                    className={`p-1 transition ${
                                      c.status === 'Active'
                                        ? 'text-stone-400 hover:text-amber-600'
                                        : 'text-stone-400 hover:text-emerald-600'
                                    }`}
                                  >
                                    <Clock className="w-4 h-4" />
                                  </button>

                                  <button
                                    onClick={() => handleOpenEdit(c)}
                                    title="Edit Coupon"
                                    className="p-1 text-stone-400 hover:text-[#79415A] transition"
                                  >
                                    <Settings className="w-4 h-4" />
                                  </button>

                                  <button
                                    onClick={() => handleDeleteCoupon(c)}
                                    title="Delete Coupon"
                                    className="p-1 text-stone-400 hover:text-rose-600 transition"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REDEMPTION HISTORY (FR-COU-013) */}
      {activeTab === 'redemptions' && (
        <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-stone-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1F313D]">Recent Coupon Redemptions</h2>
              <p className="text-xs text-stone-500">
                Track full audit history of each discount applied during checkout.
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 bg-stone-100 rounded-lg text-stone-700">
              {redemptions.length} Total Redemptions
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Redemption ID</th>
                  <th className="py-3 px-4">Coupon Code</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Order / Invoice #</th>
                  <th className="py-3 px-4">Subtotal</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Final Paid</th>
                  <th className="py-3 px-4">Outlet</th>
                  <th className="py-3 px-4">Date & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {redemptions.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-stone-400">
                      No redemptions recorded yet. Apply coupons in Order or Billing POS to populate.
                    </td>
                  </tr>
                ) : (
                  redemptions.map(r => (
                    <tr key={r.id} className="hover:bg-stone-50/70 transition">
                      <td className="py-3 px-4 font-mono font-medium text-stone-600">{r.id}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 font-mono font-bold text-xs bg-[#79415A]/10 text-[#79415A] rounded">
                          {r.couponCode}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-stone-900">{r.customerName}</div>
                        <div className="text-[10px] text-stone-500">{r.customerPhone}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-stone-700">
                        {r.orderNumber || r.invoiceNumber || 'POS-Direct'}
                      </td>
                      <td className="py-3 px-4">₹{r.orderSubtotal}</td>
                      <td className="py-3 px-4 font-semibold text-emerald-600">-₹{r.discountAmount}</td>
                      <td className="py-3 px-4 font-bold text-stone-900">₹{r.finalOrderTotal}</td>
                      <td className="py-3 px-4 text-stone-600">{r.branchName}</td>
                      <td className="py-3 px-4 text-stone-500">
                        {new Date(r.redeemedAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PERFORMANCE ANALYTICS (FR-COU-014) */}
      {activeTab === 'analytics' && metrics && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Top Performing Coupons Table */}
            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#1F313D] flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  Top Performing Coupons
                </h3>
                <span className="text-xs text-stone-500">Ranked by redemption count</span>
              </div>

              <div className="space-y-3">
                {metrics.popularCoupons.map((p, idx) => (
                  <div
                    key={p.code}
                    className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-200"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg bg-[#79415A] text-white flex items-center justify-center font-bold text-xs">
                        #{idx + 1}
                      </div>
                      <div>
                        <div className="font-mono font-bold text-sm text-[#1F313D]">{p.code}</div>
                        <div className="text-xs text-stone-500">{p.title}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-emerald-700">{p.count} Used</div>
                      <div className="text-xs text-stone-500">₹{p.totalSales.toLocaleString()} Sales</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Campaign & ROI Insight */}
            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-[#1F313D] flex items-center gap-2 mb-4">
                  <TrendingUp className="w-5 h-5 text-emerald-600" />
                  Discount Conversion Summary
                </h3>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
                    <div className="text-xs font-medium text-emerald-800">Avg Discount / Order</div>
                    <div className="text-2xl font-bold font-serif text-emerald-900 mt-1">
                      ₹{Math.round(metrics.averageDiscountPerRedemption || 0)}
                    </div>
                  </div>
                  <div className="p-4 bg-purple-50 rounded-xl border border-purple-200">
                    <div className="text-xs font-medium text-purple-800">Sales-to-Discount Ratio</div>
                    <div className="text-2xl font-bold font-serif text-purple-900 mt-1">
                      {metrics.totalDiscountAmountGiven > 0
                        ? (metrics.totalSalesGenerated / metrics.totalDiscountAmountGiven).toFixed(1) + 'x'
                        : 'N/A'}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-stone-600 leading-relaxed">
                  Coupons drive consistent customer acquisition and basket size upgrades. With an average redemption discount of ₹{Math.round(metrics.averageDiscountPerRedemption || 0)}, the restaurant delivers healthy margins while keeping patrons engaged.
                </p>
              </div>

              <div className="pt-4 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                <span>Data updated in real time</span>
                <button
                  onClick={handleDownloadCSV}
                  className="text-[#79415A] hover:underline font-semibold"
                >
                  Download Full Analytical Export →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT COUPON MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-white w-full max-w-2xl rounded-[24px] border border-stone-200 shadow-2xl p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#79415A]/10 text-[#79415A] flex items-center justify-center">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold font-serif text-[#1F313D]">
                    {editingCoupon ? 'Edit Coupon Rule' : 'Create New Coupon'}
                  </h2>
                  <p className="text-xs text-stone-500">
                    Configure promotional rules, threshold limits, and branches.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCoupon} className="space-y-4 text-xs">
              {/* Row 1: Code & Title */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-stone-700">Coupon Code *</label>
                    <button
                      type="button"
                      onClick={() => setFormCode(generateCouponCode('PROMO'))}
                      className="text-[10px] text-[#79415A] hover:underline font-semibold"
                    >
                      Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={formCode}
                    onChange={e => setFormCode(e.target.value.toUpperCase())}
                    placeholder="e.g. FEAST25"
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl font-mono uppercase font-bold focus:outline-none focus:border-[#79415A]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="font-semibold text-stone-700 block mb-1">Title / Promotion Name *</label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={e => setFormTitle(e.target.value)}
                    placeholder="e.g. Weekend Delight 20% Off"
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="font-semibold text-stone-700 block mb-1">Description</label>
                <input
                  type="text"
                  value={formDesc}
                  onChange={e => setFormDesc(e.target.value)}
                  placeholder="Applies on Dine-in orders over ₹500"
                  className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                />
              </div>

              {/* Row 2: Discount Type, Value, Min Order, Max Cap */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Type</label>
                  <select
                    value={formType}
                    onChange={e => setFormType(e.target.value as DiscountType)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
                  >
                    <option value="Percentage">Percentage (%)</option>
                    <option value="Fixed">Fixed Amount (₹)</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Value {formType === 'Percentage' ? '(%)' : '(₹)'} *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formValue}
                    onChange={e => setFormValue(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Min Order (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formMinOrder}
                    onChange={e => setFormMinOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Max Cap (₹)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={formType === 'Fixed'}
                    placeholder={formType === 'Fixed' ? 'N/A' : 'No limit'}
                    value={formMaxLimit || ''}
                    onChange={e => setFormMaxLimit(e.target.value ? Number(e.target.value) : undefined)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A] disabled:bg-stone-50 disabled:text-stone-400"
                  />
                </div>
              </div>

              {/* Row 3: Start & End Date */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={formStartDate}
                    onChange={e => setFormStartDate(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">End Date</label>
                  <input
                    type="date"
                    required
                    value={formEndDate}
                    onChange={e => setFormEndDate(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>
              </div>

              {/* Row 4: Redemption Limits */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Total Redemptions (0 = unlimited)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formMaxTotal}
                    onChange={e => setFormMaxTotal(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Per-Customer Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formMaxPerCust}
                    onChange={e => setFormMaxPerCust(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>
              </div>

              {/* Row 5: Trigger Type & Target Segment */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Offer Trigger</label>
                  <select
                    value={formTrigger}
                    onChange={e => setFormTrigger(e.target.value as OfferTrigger)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
                  >
                    <option value="Standard">Standard Promo</option>
                    <option value="FirstOrder">First Order Only</option>
                    <option value="Birthday">Birthday Month Only</option>
                    <option value="Anniversary">Anniversary Only</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Target Segment</label>
                  <select
                    value={formSegment}
                    onChange={e => setFormSegment(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
                  >
                    <option value="all">All Customers</option>
                    <option value="vip">VIP / High Spenders</option>
                    <option value="new">First Time Diners</option>
                    <option value="at_risk">Win-Back / Inactive (60+ days)</option>
                    <option value="milestone">Birthday / Anniversary Milestone</option>
                  </select>
                </div>
              </div>

              {/* Row 6: Allowed Branches */}
              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Allowed Branches (comma separated)
                </label>
                <input
                  type="text"
                  value={formBranches}
                  onChange={e => setFormBranches(e.target.value)}
                  placeholder="All Outlets or Downtown Flagship #01, Uptown Bistro"
                  className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 hover:bg-stone-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#79415A] text-white rounded-xl hover:bg-[#633348] font-semibold shadow-md shadow-[#79415A]/25"
                >
                  {editingCoupon ? 'Update Coupon' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VALIDATOR / SIMULATOR TOOL MODAL (FR-COU-012) */}
      {isValidatorOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white w-full max-w-lg rounded-[24px] border border-stone-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-serif text-[#1F313D]">
                    Coupon Validation Engine
                  </h3>
                  <p className="text-xs text-stone-500">
                    Live verification against thresholds, branches, and expiry.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsValidatorOpen(false);
                  setValResult(null);
                }}
                className="p-1 text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-stone-700 block mb-1">Coupon Code</label>
                <input
                  type="text"
                  value={valCode}
                  onChange={e => setValCode(e.target.value.toUpperCase())}
                  placeholder="e.g. FEAST20"
                  className="w-full px-3 py-2 border border-stone-200 rounded-xl font-mono uppercase font-bold focus:outline-none focus:border-[#79415A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Subtotal (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={valSubtotal}
                    onChange={e => setValSubtotal(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Outlet Branch</label>
                  <input
                    type="text"
                    value={valBranch}
                    onChange={e => setValBranch(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isFirst"
                  checked={valIsFirst}
                  onChange={e => setValIsFirst(e.target.checked)}
                  className="w-4 h-4 text-[#79415A] rounded border-stone-300 focus:ring-[#79415A]"
                />
                <label htmlFor="isFirst" className="text-stone-700 font-medium">
                  First-Time Diner Order
                </label>
              </div>

              <button
                type="button"
                onClick={handleTestValidate}
                className="w-full py-2.5 bg-[#79415A] text-white font-semibold rounded-xl hover:bg-[#633348] transition shadow-md shadow-[#79415A]/20"
              >
                Validate Coupon
              </button>

              {/* Validation Result Card */}
              {valResult && (
                <div
                  className={`p-4 rounded-xl border mt-3 ${
                    valResult.isValid
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm mb-1">
                    {valResult.isValid ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-rose-600" />
                    )}
                    {valResult.isValid ? 'Valid & Applicable' : 'Coupon Rejected'}
                  </div>
                  <div className="text-xs mb-2">{valResult.message}</div>
                  {valResult.isValid && (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-emerald-200/60 font-semibold">
                      <div>Discount: ₹{valResult.discountAmount}</div>
                      <div>Final Payable: ₹{valResult.finalAmount}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
