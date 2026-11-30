import React, { useState, useEffect, useMemo } from 'react';
import {
  Megaphone, Search, Filter, Plus, Download, RefreshCw, AlertTriangle,
  CheckCircle2, Clock, ShieldCheck, ChevronRight, History, Sparkles,
  DollarSign, Users, Gift, TrendingUp, Settings, ArrowUpRight,
  X, Check, Lock, Percent, Calendar, Store, HelpCircle, Eye,
  BarChart2, Award, Zap, FileSpreadsheet, Mail, MessageSquare,
  Smartphone, Share2, Play, Pause, XCircle, Send, CheckCircle,
  Copy, ExternalLink, Radio
} from 'lucide-react';
import {
  MarketingCampaign, CampaignDispatchLog, CampaignAuditLog,
  CampaignMetricsSummary, CampaignChannel, CampaignStatus, CampaignType,
  loadCampaigns, saveCampaigns, loadDispatchLogs, loadCampaignAuditLogs,
  createCampaign, updateCampaign, setCampaignStatus, deleteCampaign,
  dispatchCampaign, getCampaignMetricsSummary, exportCampaignsCSV,
  renderCampaignMessage, filterCustomersByConsent
} from '../../lib/marketingCampaignsApi';
import { loadCoupons, CouponRule } from '../../lib/couponsDiscountApi';
import { loadCustomersFromStorage } from '../../lib/customerManagementApi';

interface MarketingCampaignsViewProps {
  orgId?: string;
  userRole?: string;
}

const CHANNEL_ICONS: Record<CampaignChannel, React.ElementType> = {
  Email: Mail,
  SMS: Smartphone,
  WhatsApp: MessageSquare,
  'Multi-Channel': Share2
};

const CHANNEL_BADGES: Record<CampaignChannel, { bg: string; text: string; border: string }> = {
  Email: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  SMS: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  WhatsApp: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  'Multi-Channel': { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' }
};

const STATUS_BADGES: Record<CampaignStatus, { bg: string; text: string; border: string }> = {
  Draft: { bg: 'bg-stone-100', text: 'text-stone-700', border: 'border-stone-200' },
  Scheduled: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  Running: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  Paused: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  Completed: { bg: 'bg-stone-100', text: 'text-stone-600', border: 'border-stone-200' },
  Cancelled: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' }
};

export const MarketingCampaignsView: React.FC<MarketingCampaignsViewProps> = ({ orgId, userRole = 'RESTAURANT_ADMIN' }) => {
  const isStaff = userRole?.toUpperCase() === 'STAFF';
  const isAdmin = userRole?.toUpperCase() === 'RESTAURANT_ADMIN' || userRole?.toUpperCase() === 'SUPER_ADMIN' || userRole?.toUpperCase() === 'ADMIN';

  // Navigation tab
  const [activeTab, setActiveTab] = useState<'campaigns' | 'dispatch_logs' | 'audit_logs' | 'reports'>('campaigns');

  // Core Data
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [dispatchLogs, setDispatchLogs] = useState<CampaignDispatchLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<CampaignAuditLog[]>([]);
  const [metrics, setMetrics] = useState<CampaignMetricsSummary | null>(null);
  const [coupons, setCoupons] = useState<CouponRule[]>([]);

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | CampaignStatus>('All');
  const [channelFilter, setChannelFilter] = useState<'All' | CampaignChannel>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | CampaignType>('All');

  // Create / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<MarketingCampaign | null>(null);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formType, setFormType] = useState<CampaignType>('Promotional');
  const [formChannel, setFormChannel] = useState<CampaignChannel>('Email');
  const [formSegment, setFormSegment] = useState<string>('all');
  const [formSegmentName, setFormSegmentName] = useState<string>('All Patrons');
  const [formStartDate, setFormStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [formEndDate, setFormEndDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [formIsScheduled, setFormIsScheduled] = useState(false);
  const [formScheduledTime, setFormScheduledTime] = useState('18:00');
  const [formBudget, setFormBudget] = useState<number>(5000);
  const [formCouponId, setFormCouponId] = useState<string>('');
  const [formSubject, setFormSubject] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formButtonText, setFormButtonText] = useState('Claim Offer');
  const [formButtonUrl, setFormButtonUrl] = useState('https://cornercafe.com/menu');

  // Dispatch Modal State (FR-MKT-007, 008, 009, 016)
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [dispatchTargetCampaign, setDispatchTargetCampaign] = useState<MarketingCampaign | null>(null);
  const [isDispatching, setIsDispatching] = useState(false);
  const [dispatchConsentSummary, setDispatchConsentSummary] = useState<{ eligible: number; skipped: number } | null>(null);

  // Detail Drawer State
  const [selectedCampaign, setSelectedCampaign] = useState<MarketingCampaign | null>(null);

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const refreshData = () => {
    const loadedCamps = loadCampaigns();
    const loadedLogs = loadDispatchLogs();
    const loadedAudits = loadCampaignAuditLogs();
    const loadedCoups = loadCoupons();
    setCampaigns(loadedCamps);
    setDispatchLogs(loadedLogs);
    setAuditLogs(loadedAudits);
    setMetrics(getCampaignMetricsSummary());
    setCoupons(loadedCoups.filter(c => c.status === 'Active'));
  };

  useEffect(() => {
    refreshData();
  }, []);

  // Filtered campaigns
  const filteredCampaigns = useMemo(() => {
    return campaigns.filter(c => {
      const matchSearch =
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.targetSegmentName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = statusFilter === 'All' || c.status === statusFilter;
      const matchChannel = channelFilter === 'All' || c.channel === channelFilter;
      const matchType = typeFilter === 'All' || c.type === typeFilter;
      return matchSearch && matchStatus && matchChannel && matchType;
    });
  }, [campaigns, searchQuery, statusFilter, channelFilter, typeFilter]);

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingCampaign(null);
    setFormName('');
    setFormDesc('');
    setFormType('Promotional');
    setFormChannel('WhatsApp');
    setFormSegment('all');
    setFormSegmentName('All Patrons');
    setFormStartDate(new Date().toISOString().slice(0, 10));
    setFormEndDate(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
    setFormIsScheduled(false);
    setFormScheduledTime('18:00');
    setFormBudget(5000);
    setFormCouponId('');
    setFormSubject('Special Invitation from {restaurant_name}');
    setFormBody('Hello {customer_name}! Indulge in culinary delights at {restaurant_name}. Use promo code {coupon_code} to enjoy special savings on your next visit!');
    setFormButtonText('View Menu & Reserve');
    setFormButtonUrl('https://cornercafe.com');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (c: MarketingCampaign) => {
    setEditingCampaign(c);
    setFormName(c.name);
    setFormDesc(c.description);
    setFormType(c.type);
    setFormChannel(c.channel);
    setFormSegment(c.targetSegmentId);
    setFormSegmentName(c.targetSegmentName);
    setFormStartDate(c.startDate.slice(0, 10));
    setFormEndDate(c.endDate.slice(0, 10));
    setFormIsScheduled(c.isScheduled);
    setFormScheduledTime(c.scheduledTime || '18:00');
    setFormBudget(c.budget);
    setFormCouponId(c.couponId || '');
    setFormSubject(c.messageTemplate?.subject || '');
    setFormBody(c.messageTemplate?.body || '');
    setFormButtonText(c.messageTemplate?.actionButtonText || 'Claim Offer');
    setFormButtonUrl(c.messageTemplate?.actionButtonUrl || 'https://cornercafe.com');
    setIsModalOpen(true);
  };

  // Save Campaign (Create or Update)
  const handleSaveCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert('Campaign name is required');
      return;
    }

    const selectedCoupon = coupons.find(cp => cp.id === formCouponId);

    try {
      if (editingCampaign) {
        updateCampaign(editingCampaign.id, {
          name: formName.trim(),
          description: formDesc.trim(),
          type: formType,
          channel: formChannel,
          targetSegmentId: formSegment,
          targetSegmentName: formSegmentName,
          startDate: new Date(formStartDate).toISOString(),
          endDate: new Date(formEndDate + 'T23:59:59').toISOString(),
          isScheduled: formIsScheduled,
          scheduledTime: formIsScheduled ? formScheduledTime : undefined,
          budget: Number(formBudget),
          couponId: selectedCoupon?.id,
          couponCode: selectedCoupon?.code,
          messageTemplate: {
            subject: formChannel === 'Email' || formChannel === 'Multi-Channel' ? formSubject : undefined,
            body: formBody,
            actionButtonText: formButtonText,
            actionButtonUrl: formButtonUrl
          }
        });
        showToast(`Campaign '${formName}' updated successfully!`);
      } else {
        createCampaign({
          name: formName.trim(),
          description: formDesc.trim(),
          type: formType,
          channel: formChannel,
          status: formIsScheduled ? 'Scheduled' : 'Draft',
          targetSegmentId: formSegment,
          targetSegmentName: formSegmentName,
          startDate: new Date(formStartDate).toISOString(),
          endDate: new Date(formEndDate + 'T23:59:59').toISOString(),
          isScheduled: formIsScheduled,
          scheduledTime: formIsScheduled ? formScheduledTime : undefined,
          budget: Number(formBudget),
          couponId: selectedCoupon?.id,
          couponCode: selectedCoupon?.code,
          targetedCount: 0,
          messageTemplate: {
            subject: formChannel === 'Email' || formChannel === 'Multi-Channel' ? formSubject : undefined,
            body: formBody,
            actionButtonText: formButtonText,
            actionButtonUrl: formButtonUrl
          },
          createdBy: 'Admin'
        });
        showToast(`Campaign '${formName}' created successfully!`);
      }
      setIsModalOpen(false);
      refreshData();
    } catch (err: any) {
      alert(err.message || 'Error saving campaign');
    }
  };

  // Status Toggles (FR-MKT-014)
  const handleSetStatus = (c: MarketingCampaign, nextStatus: CampaignStatus) => {
    try {
      setCampaignStatus(c.id, nextStatus);
      showToast(`Campaign status updated to ${nextStatus}`);
      refreshData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Delete Campaign
  const handleDeleteCampaign = (c: MarketingCampaign) => {
    if (confirm(`Are you sure you want to delete campaign '${c.name}'?`)) {
      deleteCampaign(c.id);
      showToast(`Campaign deleted`);
      refreshData();
    }
  };

  // Pre-dispatch Consent Check (FR-MKT-016)
  const handleOpenDispatchModal = (c: MarketingCampaign) => {
    setDispatchTargetCampaign(c);
    const allCustomers = loadCustomersFromStorage();
    let targeted = allCustomers;
    if (c.targetSegmentId === 'vip') {
      targeted = allCustomers.filter(cust => cust.loyaltyTier === 'Gold' || cust.loyaltyTier === 'Platinum' || cust.totalSpend > 5000);
    } else if (c.targetSegmentId === 'new') {
      targeted = allCustomers.filter(cust => cust.orders.length <= 1);
    } else if (c.targetSegmentId === 'at_risk') {
      const sixtyDaysAgo = new Date(Date.now() - 60 * 86400000).toISOString();
      targeted = allCustomers.filter(cust => cust.lastVisitDate && cust.lastVisitDate < sixtyDaysAgo);
    } else if (c.targetSegmentId === 'milestone') {
      const currentMonth = new Date().getMonth();
      targeted = allCustomers.filter(cust => cust.dateOfBirth && new Date(cust.dateOfBirth).getMonth() === currentMonth);
    }
    const { eligible, skippedCount } = filterCustomersByConsent(targeted, c.channel);
    setDispatchConsentSummary({ eligible: eligible.length, skipped: skippedCount });
    setIsDispatchModalOpen(true);
  };

  // Execute Dispatch Action (FR-MKT-007, 008, 009)
  const handleExecuteDispatch = async () => {
    if (!dispatchTargetCampaign) return;
    setIsDispatching(true);
    try {
      const result = await dispatchCampaign(dispatchTargetCampaign.id, 'Admin');
      setIsDispatchModalOpen(false);
      showToast(`Dispatched! ${result.deliveredCount} delivered, ${result.skippedForConsent} protected by consent.`);
      refreshData();
    } catch (err: any) {
      alert(err.message || 'Error dispatching campaign');
    } finally {
      setIsDispatching(false);
    }
  };

  // Download CSV
  const handleDownloadCSV = () => {
    const csv = exportCampaignsCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `marketing_campaigns_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fadeIn font-sans text-[#1F313D]">
      {/* Toast Notification */}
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
            <Megaphone className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold font-serif text-[#1F313D]">Marketing Campaigns</h1>
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-[#79415A]/10 text-[#79415A] border border-[#79415A]/20">
                OMNICHANNEL
              </span>
            </div>
            <p className="text-sm text-stone-600 mt-1">
              Engage customers through targeted Email, SMS, and WhatsApp broadcasts with full attribution and consent verification.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
              New Campaign
            </button>
          )}
        </div>
      </div>

      {/* 8 KPI Cards (FR-MKT-010, 011, 013, 017) */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">Campaigns</div>
          <div className="text-xl font-bold font-serif text-[#1F313D] mt-1">
            {metrics?.totalCampaigns || 0}
          </div>
          <div className="text-[10px] text-stone-500 mt-0.5">{metrics?.activeCampaigns || 0} active</div>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">Sent</div>
          <div className="text-xl font-bold font-serif text-blue-700 mt-1">
            {metrics?.totalMessagesSent?.toLocaleString() || 0}
          </div>
          <div className="text-[10px] text-stone-500 mt-0.5">Dispatches</div>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">Delivered</div>
          <div className="text-xl font-bold font-serif text-emerald-700 mt-1">
            {metrics?.totalMessagesDelivered?.toLocaleString() || 0}
          </div>
          <div className="text-[10px] text-emerald-600 mt-0.5">{metrics?.overallDeliveryRate || 0}% rate</div>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">Open Rate</div>
          <div className="text-xl font-bold font-serif text-indigo-700 mt-1">
            {metrics?.overallOpenRate || 0}%
          </div>
          <div className="text-[10px] text-stone-500 mt-0.5">Verified opens</div>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">Clicks</div>
          <div className="text-xl font-bold font-serif text-purple-700 mt-1">
            {metrics?.overallClickRate || 0}%
          </div>
          <div className="text-[10px] text-stone-500 mt-0.5">CTR metric</div>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">Conversions</div>
          <div className="text-xl font-bold font-serif text-amber-700 mt-1">
            {metrics?.totalAttributedConversions || 0}
          </div>
          <div className="text-[10px] text-stone-500 mt-0.5">Diners converted</div>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">Revenue</div>
          <div className="text-xl font-bold font-serif text-[#79415A] mt-1 truncate">
            ₹{(metrics?.totalAttributedRevenue || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-[#79415A] mt-0.5">Attributed sales</div>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">ROI Multiplier</div>
          <div className="text-xl font-bold font-serif text-emerald-800 mt-1">
            {metrics?.overallROI || 0}x
          </div>
          <div className="text-[10px] text-emerald-600 mt-0.5">Return on spend</div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center justify-between border-b border-stone-200">
        <div className="flex items-center gap-6">
          <button
            onClick={() => setActiveTab('campaigns')}
            className={`pb-3 text-sm font-semibold transition relative ${
              activeTab === 'campaigns'
                ? 'text-[#79415A] border-b-2 border-[#79415A]'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Campaigns Catalog ({campaigns.length})
          </button>
          <button
            onClick={() => setActiveTab('dispatch_logs')}
            className={`pb-3 text-sm font-semibold transition relative ${
              activeTab === 'dispatch_logs'
                ? 'text-[#79415A] border-b-2 border-[#79415A]'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Live Carrier Logs ({dispatchLogs.length})
          </button>
          <button
            onClick={() => setActiveTab('audit_logs')}
            className={`pb-3 text-sm font-semibold transition relative ${
              activeTab === 'audit_logs'
                ? 'text-[#79415A] border-b-2 border-[#79415A]'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Audit History ({auditLogs.length})
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`pb-3 text-sm font-semibold transition relative ${
              activeTab === 'reports'
                ? 'text-[#79415A] border-b-2 border-[#79415A]'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Channel Performance & Attribution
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

      {/* TAB 1: CAMPAIGNS CATALOG */}
      {activeTab === 'campaigns' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-stone-200">
            <div className="flex items-center gap-3 flex-1 min-w-[260px]">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  placeholder="Search campaign name, audience, or message..."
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
                <option value="Running">Running</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Paused">Paused</option>
                <option value="Draft">Draft</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>

              <select
                value={channelFilter}
                onChange={e => setChannelFilter(e.target.value as any)}
                className="px-3 py-2 text-xs border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
              >
                <option value="All">All Channels</option>
                <option value="Email">Email</option>
                <option value="SMS">SMS</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Multi-Channel">Multi-Channel</option>
              </select>

              <select
                value={typeFilter}
                onChange={e => setTypeFilter(e.target.value as any)}
                className="px-3 py-2 text-xs border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
              >
                <option value="All">All Types</option>
                <option value="Promotional">Promotional</option>
                <option value="Seasonal">Seasonal</option>
                <option value="Win-Back">Win-Back</option>
                <option value="Birthday">Birthday</option>
                <option value="Loyalty">Loyalty</option>
              </select>
            </div>
          </div>

          {/* Campaigns Grid / Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredCampaigns.length === 0 ? (
              <div className="col-span-full py-12 text-center text-stone-400 bg-white rounded-2xl border border-stone-200">
                No marketing campaigns found matching criteria. Click 'New Campaign' to start one.
              </div>
            ) : (
              filteredCampaigns.map(c => {
                const ChannelIcon = CHANNEL_ICONS[c.channel] || Share2;
                const channelStyle = CHANNEL_BADGES[c.channel] || CHANNEL_BADGES.Email;
                const statusStyle = STATUS_BADGES[c.status] || STATUS_BADGES.Draft;

                return (
                  <div
                    key={c.id}
                    className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4"
                  >
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between mb-2.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border ${channelStyle.bg} ${channelStyle.text} ${channelStyle.border}`}>
                          <ChannelIcon className="w-3.5 h-3.5" />
                          {c.channel}
                        </span>

                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}>
                          {c.status}
                        </span>
                      </div>

                      {/* Title & Description */}
                      <h3 className="font-serif font-bold text-base text-[#1F313D] line-clamp-1">
                        {c.name}
                      </h3>
                      <p className="text-xs text-stone-500 mt-1 line-clamp-2 leading-relaxed">
                        {c.description}
                      </p>

                      {/* Target Segment & Coupon Pill */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-3">
                        <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 text-[10px] font-medium">
                          Audience: {c.targetSegmentName}
                        </span>
                        {c.couponCode && (
                          <span className="px-2 py-0.5 rounded-md bg-[#79415A]/10 text-[#79415A] text-[10px] font-mono font-bold border border-[#79415A]/20">
                            {c.couponCode}
                          </span>
                        )}
                      </div>

                      {/* Performance Bar */}
                      <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-stone-100 text-center text-xs">
                        <div className="bg-stone-50 p-2 rounded-xl">
                          <div className="text-stone-400 text-[10px] uppercase font-semibold">Delivered</div>
                          <div className="font-bold text-stone-800 mt-0.5">{c.deliveredCount}</div>
                        </div>
                        <div className="bg-stone-50 p-2 rounded-xl">
                          <div className="text-stone-400 text-[10px] uppercase font-semibold">Conversions</div>
                          <div className="font-bold text-emerald-700 mt-0.5">{c.conversionsCount}</div>
                        </div>
                        <div className="bg-stone-50 p-2 rounded-xl">
                          <div className="text-stone-400 text-[10px] uppercase font-semibold">Revenue</div>
                          <div className="font-bold text-[#79415A] mt-0.5">₹{c.revenueGenerated.toLocaleString()}</div>
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                      <button
                        onClick={() => setSelectedCampaign(c)}
                        className="text-xs font-semibold text-stone-600 hover:text-[#79415A] flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" /> Details
                      </button>

                      <div className="flex items-center gap-1.5">
                        {isAdmin && (
                          <>
                            {/* Dispatch button */}
                            {c.status !== 'Completed' && c.status !== 'Cancelled' && (
                              <button
                                onClick={() => handleOpenDispatchModal(c)}
                                className="px-3 py-1.5 bg-[#79415A] text-white rounded-xl text-xs font-medium hover:bg-[#633348] transition flex items-center gap-1 shadow-sm"
                                title="Dispatch via Carrier Integrations"
                              >
                                <Send className="w-3 h-3" /> Dispatch
                              </button>
                            )}

                            {/* Pause / Resume */}
                            {c.status === 'Running' ? (
                              <button
                                onClick={() => handleSetStatus(c, 'Paused')}
                                className="p-1.5 text-stone-400 hover:text-amber-600 rounded-lg hover:bg-stone-100"
                                title="Pause Campaign"
                              >
                                <Pause className="w-4 h-4" />
                              </button>
                            ) : c.status === 'Paused' ? (
                              <button
                                onClick={() => handleSetStatus(c, 'Running')}
                                className="p-1.5 text-stone-400 hover:text-emerald-600 rounded-lg hover:bg-stone-100"
                                title="Resume Campaign"
                              >
                                <Play className="w-4 h-4" />
                              </button>
                            ) : null}

                            {/* Edit */}
                            <button
                              onClick={() => handleOpenEdit(c)}
                              className="p-1.5 text-stone-400 hover:text-[#79415A] rounded-lg hover:bg-stone-100"
                              title="Edit Campaign"
                            >
                              <Settings className="w-4 h-4" />
                            </button>

                            {/* Delete */}
                            <button
                              onClick={() => handleDeleteCampaign(c)}
                              className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-stone-100"
                              title="Delete Campaign"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DISPATCH LOGS (FR-MKT-010, 011) */}
      {activeTab === 'dispatch_logs' && (
        <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-stone-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1F313D]">Omnichannel Message Delivery Logs</h2>
              <p className="text-xs text-stone-500">
                Live carrier statuses across Email, SMS, and WhatsApp integrations.
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 bg-stone-100 rounded-lg text-stone-700">
              {dispatchLogs.length} Delivery Records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Log ID</th>
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Rendered Message Preview</th>
                  <th className="py-3 px-4">Carrier Status</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {dispatchLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-stone-400">
                      No dispatch logs recorded yet. Dispatch a campaign to view transmission logs.
                    </td>
                  </tr>
                ) : (
                  dispatchLogs.map(l => (
                    <tr key={l.id} className="hover:bg-stone-50/70 transition">
                      <td className="py-3 px-4 font-mono text-stone-600">{l.id}</td>
                      <td className="py-3 px-4 font-medium text-stone-900">{l.campaignName}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-stone-900">{l.customerName}</div>
                        <div className="text-[10px] text-stone-500">{l.customerPhone || l.customerEmail}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-stone-100 text-stone-800">
                          {l.channel}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-xs text-stone-600 truncate" title={l.renderedMessage}>
                        {l.renderedMessage}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            l.status === 'Delivered' || l.status === 'Opened' || l.status === 'Clicked'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : l.status === 'Sent'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-stone-500">
                        {new Date(l.dispatchedAt).toLocaleString([], {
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

      {/* TAB 3: AUDIT HISTORY (FR-MKT-015) */}
      {activeTab === 'audit_logs' && (
        <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-stone-200">
            <h2 className="text-sm font-bold text-[#1F313D]">Campaign Audit History</h2>
            <p className="text-xs text-stone-500">
              Complete historical trail of campaign creation, status changes, dispatches, and edits.
            </p>
          </div>

          <div className="divide-y divide-stone-100 text-xs">
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-stone-400">No audit records found.</div>
            ) : (
              auditLogs.map(a => (
                <div key={a.id} className="p-4 flex items-center justify-between hover:bg-stone-50/60 transition">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-stone-100 flex items-center justify-center text-stone-600 font-bold">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-stone-900">{a.details}</div>
                      <div className="text-[10px] text-stone-500">Action: {a.action} • Operator: {a.performedBy}</div>
                    </div>
                  </div>
                  <div className="text-stone-400 text-[11px]">
                    {new Date(a.timestamp).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PERFORMANCE REPORTS (FR-MKT-017) */}
      {activeTab === 'reports' && metrics && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <h3 className="font-bold text-sm text-[#1F313D] mb-3 flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-600" /> Email Channel Summary
              </h3>
              <p className="text-xs text-stone-500 mb-4">
                Rich newsletters and birthday specials. High ROI on structured offers.
              </p>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-stone-100">
                  <span className="text-stone-500">Avg Delivery Rate</span>
                  <span className="font-semibold text-emerald-600">97.8%</span>
                </div>
                <div className="flex justify-between py-1 border-b border-stone-100">
                  <span className="text-stone-500">Avg Open Rate</span>
                  <span className="font-semibold text-stone-900">32.4%</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-stone-500">Conversion Rate</span>
                  <span className="font-semibold text-stone-900">4.2%</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <h3 className="font-bold text-sm text-[#1F313D] mb-3 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600" /> WhatsApp Channel Summary
              </h3>
              <p className="text-xs text-stone-500 mb-4">
                Instant engagement and weekend prompts. Highest open rate among all channels.
              </p>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-stone-100">
                  <span className="text-stone-500">Avg Delivery Rate</span>
                  <span className="font-semibold text-emerald-600">99.1%</span>
                </div>
                <div className="flex justify-between py-1 border-b border-stone-100">
                  <span className="text-stone-500">Avg Open Rate</span>
                  <span className="font-semibold text-stone-900">84.5%</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-stone-500">Conversion Rate</span>
                  <span className="font-semibold text-stone-900">11.8%</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <h3 className="font-bold text-sm text-[#1F313D] mb-3 flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-amber-600" /> SMS Channel Summary
              </h3>
              <p className="text-xs text-stone-500 mb-4">
                Quick flash discount codes with deep linking directly to table reservations.
              </p>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-stone-100">
                  <span className="text-stone-500">Avg Delivery Rate</span>
                  <span className="font-semibold text-emerald-600">96.5%</span>
                </div>
                <div className="flex justify-between py-1 border-b border-stone-100">
                  <span className="text-stone-500">Avg Click-Through</span>
                  <span className="font-semibold text-stone-900">14.1%</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-stone-500">Conversion Rate</span>
                  <span className="font-semibold text-stone-900">6.9%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT CAMPAIGN MODAL (FR-MKT-001 TO 006) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-white w-full max-w-3xl rounded-[24px] border border-stone-200 shadow-2xl p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#79415A]/10 text-[#79415A] flex items-center justify-center">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold font-serif text-[#1F313D]">
                    {editingCampaign ? 'Edit Marketing Campaign' : 'Create Marketing Campaign'}
                  </h2>
                  <p className="text-xs text-stone-500">
                    Configure campaign parameters, targeting audience, and dynamic message copy.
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

            <form onSubmit={handleSaveCampaign} className="space-y-4 text-xs">
              {/* Row 1: Name & Type */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="font-semibold text-stone-700 block mb-1">Campaign Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={e => setFormName(e.target.value)}
                    placeholder="e.g. Weekend Delight 20% Off"
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Campaign Type</label>
                  <select
                    value={formType}
                    onChange={e => setFormType(e.target.value as CampaignType)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
                  >
                    <option value="Promotional">Promotional</option>
                    <option value="Seasonal">Seasonal</option>
                    <option value="Win-Back">Win-Back</option>
                    <option value="Birthday">Birthday</option>
                    <option value="Loyalty">Loyalty</option>
                    <option value="Announcement">Announcement</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="font-semibold text-stone-700 block mb-1">Description</label>
                <input
                  type="text"
                  value={formDesc}
                  onChange={e => setFormDesc(e.target.value)}
                  placeholder="Targeting patrons who haven't visited in 30 days"
                  className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                />
              </div>

              {/* Row 2: Channel & Target Segment */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Delivery Channel *</label>
                  <select
                    value={formChannel}
                    onChange={e => setFormChannel(e.target.value as CampaignChannel)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
                  >
                    <option value="Email">Email</option>
                    <option value="SMS">SMS</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Multi-Channel">Multi-Channel</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Target Customer Segment *</label>
                  <select
                    value={formSegment}
                    onChange={e => {
                      setFormSegment(e.target.value);
                      const nameMap: Record<string, string> = {
                        all: 'All Patrons',
                        vip: 'VIP & High Spenders',
                        new: 'First-Time Diners',
                        at_risk: 'At-Risk / Inactive 60+ Days',
                        milestone: 'Birthdays This Month'
                      };
                      setFormSegmentName(nameMap[e.target.value] || 'Custom Segment');
                    }}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
                  >
                    <option value="all">All Patrons</option>
                    <option value="vip">VIP & High Spenders</option>
                    <option value="new">First-Time Diners</option>
                    <option value="at_risk">At-Risk / Inactive 60+ Days</option>
                    <option value="milestone">Birthdays This Month</option>
                  </select>
                </div>
              </div>

              {/* Row 3: Attached Coupon & Budget */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Attach Coupon / Discount Code (Optional)
                  </label>
                  <select
                    value={formCouponId}
                    onChange={e => setFormCouponId(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl bg-white focus:outline-none focus:border-[#79415A]"
                  >
                    <option value="">No Coupon Attached</option>
                    {coupons.map(cp => (
                      <option key={cp.id} value={cp.id}>
                        {cp.code} — {cp.title} ({cp.discountType === 'Percentage' ? `${cp.discountValue}%` : `₹${cp.discountValue}`})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Budget Allocation (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formBudget}
                    onChange={e => setFormBudget(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>
              </div>

              {/* Row 4: Dates & Scheduling */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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

                <div className="flex flex-col justify-end">
                  <div className="flex items-center gap-2 mb-2">
                    <input
                      type="checkbox"
                      id="isSched"
                      checked={formIsScheduled}
                      onChange={e => setFormIsScheduled(e.target.checked)}
                      className="w-4 h-4 text-[#79415A] rounded border-stone-300 focus:ring-[#79415A]"
                    />
                    <label htmlFor="isSched" className="text-stone-700 font-semibold">
                      Schedule For Specific Time
                    </label>
                  </div>
                  {formIsScheduled && (
                    <input
                      type="time"
                      value={formScheduledTime}
                      onChange={e => setFormScheduledTime(e.target.value)}
                      className="w-full px-3 py-1.5 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                    />
                  )}
                </div>
              </div>

              {/* Email Subject (if email or multichannel) */}
              {(formChannel === 'Email' || formChannel === 'Multi-Channel') && (
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">Email Subject Line</label>
                  <input
                    type="text"
                    value={formSubject}
                    onChange={e => setFormSubject(e.target.value)}
                    placeholder="e.g. You have a special gift waiting at {restaurant_name}"
                    className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                  />
                </div>
              )}

              {/* Message Copy with Variable Tags */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-stone-700">Message Copy (Template)</label>
                  <div className="flex items-center gap-1.5 text-[10px] text-stone-500">
                    <span>Tags:</span>
                    <button
                      type="button"
                      onClick={() => setFormBody(b => b + ' {customer_name}')}
                      className="px-1.5 py-0.5 bg-stone-100 hover:bg-stone-200 rounded text-stone-700 font-mono"
                    >
                      {'{customer_name}'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormBody(b => b + ' {coupon_code}')}
                      className="px-1.5 py-0.5 bg-stone-100 hover:bg-stone-200 rounded text-stone-700 font-mono"
                    >
                      {'{coupon_code}'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormBody(b => b + ' {restaurant_name}')}
                      className="px-1.5 py-0.5 bg-stone-100 hover:bg-stone-200 rounded text-stone-700 font-mono"
                    >
                      {'{restaurant_name}'}
                    </button>
                  </div>
                </div>
                <textarea
                  rows={3}
                  required
                  value={formBody}
                  onChange={e => setFormBody(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:border-[#79415A]"
                />
              </div>

              {/* Live Preview Panel (FR-MKT-006) */}
              <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                <div className="text-[10px] uppercase font-bold text-stone-400 mb-1.5 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" /> Live Rendered Message Preview
                </div>
                <div className="text-xs text-stone-800 bg-white p-3 rounded-lg border border-stone-100 shadow-sm leading-relaxed">
                  {renderCampaignMessage(
                    formBody || 'No message composed yet.',
                    { fullName: 'Ananya Sharma', mobile: '+91 98765 43210' } as any,
                    coupons.find(cp => cp.id === formCouponId)?.code || 'FEAST20'
                  )}
                </div>
              </div>

              {/* Actions */}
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
                  {editingCampaign ? 'Update Campaign' : 'Save Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DISPATCH CONFIRMATION & CONSENT MODAL (FR-MKT-007, 008, 009, 016) */}
      {isDispatchModalOpen && dispatchTargetCampaign && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white w-full max-w-md rounded-[24px] border border-stone-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#79415A]/10 text-[#79415A] flex items-center justify-center">
                  <Send className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-serif text-[#1F313D]">
                    Confirm Broadcast Dispatch
                  </h3>
                  <p className="text-xs text-stone-500">
                    Consent-checked carrier transmission engine.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsDispatchModalOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-1.5">
                <div className="font-semibold text-stone-900">{dispatchTargetCampaign.name}</div>
                <div className="text-stone-500">Channel: <strong className="text-stone-700">{dispatchTargetCampaign.channel}</strong></div>
                <div className="text-stone-500">Audience: <strong className="text-stone-700">{dispatchTargetCampaign.targetSegmentName}</strong></div>
              </div>

              {/* Consent Gate Summary (FR-MKT-016) */}
              <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-900 space-y-1">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Consent Compliance Verified
                </div>
                <p className="text-[11px] leading-relaxed">
                  <strong>{dispatchConsentSummary?.eligible || 0}</strong> patrons have granted active marketing opt-in and will receive this message.
                </p>
                {dispatchConsentSummary && dispatchConsentSummary.skipped > 0 && (
                  <p className="text-[10px] text-amber-700 pt-1 border-t border-emerald-200/60">
                    Note: <strong>{dispatchConsentSummary.skipped}</strong> patrons were excluded per privacy compliance / opt-out preferences.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDispatchModalOpen(false)}
                  disabled={isDispatching}
                  className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 hover:bg-stone-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteDispatch}
                  disabled={isDispatching}
                  className="px-5 py-2 bg-[#79415A] text-white rounded-xl hover:bg-[#633348] font-semibold shadow-md shadow-[#79415A]/25 flex items-center gap-2 disabled:opacity-50"
                >
                  {isDispatching ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Dispatching...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      Send Broadcast Now
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CAMPAIGN DETAIL DRAWER */}
      {selectedCampaign && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white w-full max-w-lg rounded-[24px] border border-stone-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-base font-bold font-serif text-[#1F313D]">
                Campaign Performance Deep Dive
              </h3>
              <button
                onClick={() => setSelectedCampaign(null)}
                className="p-1 text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="text-sm font-bold text-stone-900">{selectedCampaign.name}</div>
                <div className="text-stone-500">{selectedCampaign.description}</div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3 bg-stone-50 rounded-xl">
                  <div className="text-stone-400 text-[10px] uppercase font-bold">Channel & Type</div>
                  <div className="font-semibold text-stone-800 mt-0.5">{selectedCampaign.channel} • {selectedCampaign.type}</div>
                </div>
                <div className="p-3 bg-stone-50 rounded-xl">
                  <div className="text-stone-400 text-[10px] uppercase font-bold">Audience Segment</div>
                  <div className="font-semibold text-stone-800 mt-0.5">{selectedCampaign.targetSegmentName}</div>
                </div>
                <div className="p-3 bg-stone-50 rounded-xl">
                  <div className="text-stone-400 text-[10px] uppercase font-bold">Messages Delivered</div>
                  <div className="font-semibold text-emerald-700 mt-0.5">{selectedCampaign.deliveredCount}</div>
                </div>
                <div className="p-3 bg-stone-50 rounded-xl">
                  <div className="text-stone-400 text-[10px] uppercase font-bold">Attributed Revenue</div>
                  <div className="font-semibold text-[#79415A] mt-0.5">₹{selectedCampaign.revenueGenerated.toLocaleString()}</div>
                </div>
              </div>

              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                <div className="text-[10px] font-bold text-stone-400 uppercase mb-1">Message Template</div>
                <div className="text-stone-800 italic">"{selectedCampaign.messageTemplate.body}"</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
