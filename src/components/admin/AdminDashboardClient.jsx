'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { SalesBriefPanel } from '@/components/admin/SalesBriefPanel';
import { EmailAutomationPanel } from '@/components/admin/EmailAutomationPanel';
import { HoldToConfirmButton } from '@/components/ui/MicroInteractions';
import { evaluateLeadPriority } from '@/lib/admin/leadPriority';
import {
  Lock,
  LogOut,
  LayoutDashboard,
  ClipboardList,
  Package,
  Settings,
  Shield,
  Search,
  Download,
  Plus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Mail,
  MessageSquare,
  ExternalLink,
} from 'lucide-react';

const STATUS_OPTIONS = [
  'new',
  'reviewing',
  'contacted',
  'qualified',
  'quotation_sent',
  'negotiation',
  'converted',
  'closed',
  'spam',
];

const SAMPLE_STATUSES = ['pending', 'in_sampling', 'sent', 'approved', 'revision_requested'];
const QUOTATION_STATUSES = ['pending', 'drafting', 'sent', 'negotiation', 'approved', 'declined'];

const IS_DEV = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_ADMIN_DEMO_PREVIEW === 'true';

const DEMO_ADMIN = {
  id: 'demo-local',
  email: 'demo@local.preview',
  full_name: 'Local Demo Preview',
  role: 'super_admin',
  isDemo: true,
};

const DEMO_ENQUIRIES = [
  {
    id: 'demo-1',
    project_reference: 'RFQ-DEMO-001',
    contact_person: 'Priya Sharma',
    company_name: 'Aura Botanicals Pvt Ltd',
    business_email: 'priya@example.com',
    phone_number: '+91 9800000001',
    product_sku: 'AR-009',
    product_name: 'Quilted Grid Puffer Volume Pouch',
    product_image: '/images/products/AR-009.png',
    product_url: '/products/ar-009-quilted-grid-puffer-volume-pouch',
    estimated_quantity: '25000',
    material_preference: 'Quilted / Lofted Puffer',
    branding_requirements: 'Metallic Foil Stamping',
    hardware_closure: 'Champagne Gold Coil Zipper & Puller',
    dimensions: '220 × 140 × 80 mm',
    technical_requirements: 'Target Deadline: 2027-01-12\nLime green exterior with cream lining.',
    enquiry_status: 'new',
    sample_approval_status: 'pending',
    quotation_status: 'pending',
    assigned_admin_name: 'Unassigned',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-2',
    project_reference: 'RFQ-DEMO-002',
    contact_person: 'Rohan Mehta',
    company_name: 'Solace Beauty Co.',
    business_email: 'rohan@example.com',
    phone_number: '+91 9800000002',
    product_sku: 'AR-002',
    product_name: 'Two-Tone Contrast Base Vanity Pouch',
    product_image: '/images/products/AR-002.png',
    product_url: '/products/ar-002-two-tone-contrast-pouch',
    estimated_quantity: '10000',
    material_preference: 'Heavyweight Cotton Canvas / Woven',
    branding_requirements: 'Blind Debossing',
    hardware_closure: 'Dyed-to-Match Nylon Coil',
    dimensions: '200 × 130 × 90 mm',
    technical_requirements: 'Flexible Q2 launch timeline.',
    enquiry_status: 'reviewing',
    sample_approval_status: 'in_sampling',
    quotation_status: 'drafting',
    assigned_admin_name: 'Local Demo Preview',
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'demo-3',
    project_reference: 'RFQ-DEMO-003',
    contact_person: 'Neha Kapoor',
    company_name: 'Maison Verve Gifting',
    business_email: 'neha@example.com',
    phone_number: '+91 9800000003',
    product_sku: 'AR-005',
    product_name: 'Cylinder Barrel Pouch',
    product_image: '/images/products/AR-005.png',
    product_url: '/products/ar-005-cylinder-barrel-pouch',
    estimated_quantity: '',
    material_preference: '',
    branding_requirements: '',
    hardware_closure: '',
    dimensions: '',
    technical_requirements: 'Interested in custom blush gifting pouches — specs pending.',
    enquiry_status: 'new',
    sample_approval_status: 'pending',
    quotation_status: 'pending',
    assigned_admin_name: 'Unassigned',
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
];

const DEMO_OVERVIEW = {
  counts: { total: 3, new: 2, reviewing: 1, contacted: 0, qualified: 0, quotation_sent: 0, converted: 0 },
  productCount: 13,
  analytics: { pageViews: 0, productViews: 0, rfqStarted: 0, rfqSubmitted: 0, topProducts: [] },
  recentAudit: [],
};

const DEMO_SETTINGS = {
  business_name: 'ARMANO',
  legal_entity_name: '[DEMO PREVIEW — NOT SAVED]',
  contact_phone: '+91 8591897469',
  contact_email: 'armanoindustries@gmail.com',
  address: 'Sion-Dharavi Industrial Facility, Mumbai, Maharashtra, India',
  operating_hours: 'Monday – Saturday, 10:00 AM – 7:00 PM IST',
  gstin: '[OWNER CONFIRMATION REQUIRED]',
  policy_status: 'Draft — Pending Legal & Owner Sign-Off',
  notifications_enabled: false,
};

export function AdminDashboardClient({ initialAdmin }) {
  const [admin, setAdmin] = useState(initialAdmin);
  const [activeTab, setActiveTab] = useState('overview');

  // Login State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Data States
  const [overview, setOverview] = useState(null);
  const [enquiries, setEnquiries] = useState([]);
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');

  const visibleEnquiries = useMemo(() => {
    const withPriority = (enquiries || []).map((row) => ({
      row,
      priority: evaluateLeadPriority(row),
    }));

    const filtered =
      priorityFilter === 'all'
        ? withPriority
        : withPriority.filter(({ priority }) => priority.level === priorityFilter);

    if (sortOrder === 'priority') {
      return [...filtered].sort(
        (a, b) =>
          b.priority.rank - a.priority.rank ||
          new Date(b.row.created_at).getTime() - new Date(a.row.created_at).getTime()
      );
    }

    return filtered;
  }, [enquiries, priorityFilter, sortOrder]);

  // Selected Manufacturing Passport Modal
  const [selectedPassport, setSelectedPassport] = useState(null);
  const [passportNotes, setPassportNotes] = useState([]);
  const [newNote, setNewNote] = useState('');
  const [savingPassport, setSavingPassport] = useState(false);

  // Smart Lead Communication States
  const [commLogs, setCommLogs] = useState([]);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailDraft, setEmailDraft] = useState('');
  const [whatsappDraft, setWhatsappDraft] = useState('');
  const [commFeedback, setCommFeedback] = useState('');
  const [sendingChannel, setSendingChannel] = useState('');
  const [confirmEmailSend, setConfirmEmailSend] = useState(false);
  const [emailConfigured, setEmailConfigured] = useState(null);
  const [lastSentFingerprint, setLastSentFingerprint] = useState('');

  // Products State
  const [dbProducts, setDbProducts] = useState([]);
  const [productsSeeded, setProductsSeeded] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProduct, setNewProduct] = useState({
    sku: '',
    title: '',
    category_slug: 'cosmetic-pouches',
    category_name: 'Cosmetic & Skincare Pouches',
    moq: 'Owner confirmation required',
    production_lead_time: 'Owner confirmation required',
    dimensions: 'Owner confirmation required',
  });

  // Settings State
  const [settings, setSettings] = useState(null);
  const [savedEmailAutomation, setSavedEmailAutomation] = useState(null);
  const [emailConfigStatus, setEmailConfigStatus] = useState(null);
  const [dataProvider, setDataProvider] = useState('none');
  const [dataLoadError, setDataLoadError] = useState('');
  const [settingsMsg, setSettingsMsg] = useState('');
  const [actionError, setActionError] = useState('');

  const loadDashboardData = useCallback(async () => {
    if (!admin) return;
    setDataLoadError('');
    try {
      const [ovRes, enqRes, prodRes, setRes] = await Promise.all([
        fetch('/api/admin/overview'),
        fetch(`/api/admin/enquiries?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(searchQ)}&sort=${sortOrder}`),
        fetch('/api/admin/products'),
        fetch('/api/admin/settings'),
      ]);

      if (ovRes.status === 401) {
        setAdmin(null);
        return;
      }

      const ovData = await ovRes.json();
      if (ovData.success) setOverview(ovData.overview);

      const enqData = await enqRes.json();
      if (!enqRes.ok || !enqData.success) {
        setEnquiries([]);
        setDataLoadError(enqData.provider === 'none' ? 'Database is not configured. Connect the selected data provider to view real enquiries.' : 'Could not load enquiries. Please retry.');
      }
      if (enqData.success) {
        setEnquiries(enqData.enquiries || []);
        if (enqData.provider) setDataProvider(enqData.provider);
      } else if (enqData.provider) {
        setDataProvider(enqData.provider);
      }

      const prodData = await prodRes.json();
      if (prodData.success) {
        setDbProducts(prodData.products || []);
        setProductsSeeded(Boolean(prodData.seeded));
      }

      const setData = await setRes.json();
      if (setData.success) {
        setSettings(setData.settings);
        if (setData.emailAutomation) setSavedEmailAutomation(setData.emailAutomation);
        if (setData.emailConfigStatus) {
          setEmailConfigStatus(setData.emailConfigStatus);
          setEmailConfigured(Boolean(setData.emailConfigStatus.ready));
        }
      }
    } catch {
      setDataLoadError('Could not load dashboard data. Please retry.');
    }
  }, [admin, statusFilter, searchQ, sortOrder]);

  useEffect(() => {
    if (!admin || admin.isDemo) return;
    let active = true;
    const timer = setTimeout(() => {
      if (active) {
        loadDashboardData();
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [admin, loadDashboardData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setLoginError(data.error || 'Authentication failed.');
      } else {
        setAdmin(data.admin);
        setPassword('');
      }
    } catch {
      setLoginError('Network error during sign-in.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleEnterDemo = () => {
    if (!IS_DEV) return;
    setAdmin(DEMO_ADMIN);
    setOverview(DEMO_OVERVIEW);
    setEnquiries(DEMO_ENQUIRIES);
    setSettings(DEMO_SETTINGS);
    setActiveTab('enquiries');
  };

  const handleLogout = async () => {
    if (!admin?.isDemo) {
      await fetch('/api/admin/logout', { method: 'POST' });
    }
    setAdmin(null);
    setOverview(null);
    setEnquiries([]);
    setSelectedPassport(null);
  };

  const openPassport = async (item) => {
    setSelectedPassport(item);
    setCommLogs([]);
    setCommFeedback('');
    setEmailSubject(`ARMANO Manufacturing Brief ${item.project_reference} — ${item.product_sku} (${item.company_name})`);
    setEmailDraft(item.email_draft || '');
    setWhatsappDraft(item.whatsapp_draft || '');

    if (admin?.isDemo) {
      setPassportNotes([]);
      setEmailConfigured(false);
      setConfirmEmailSend(false);
      setLastSentFingerprint('');
      return;
    }

    setConfirmEmailSend(false);
    setLastSentFingerprint('');
    const [detailRes, commRes] = await Promise.all([
      fetch(`/api/admin/enquiries/${item.id}`),
      fetch(`/api/admin/enquiries/${item.id}/communicate`),
    ]);
    const data = await detailRes.json().catch(() => null);
    if (data?.success) {
      setSelectedPassport(data.project);
      setPassportNotes(data.notes || []);
      setEmailDraft(data.project.email_draft || '');
      setWhatsappDraft(data.project.whatsapp_draft || '');
    }
    const commData = await commRes.json().catch(() => null);
    if (commData && typeof commData.emailConfigured === 'boolean') {
      setEmailConfigured(commData.emailConfigured);
    }
    if (commData?.success) {
      setCommLogs(commData.logs || []);
    }
  };

  const handleSendSmartLead = async (channel) => {
    if (!selectedPassport || sendingChannel) return;

    if (channel === 'whatsapp' && !selectedPassport.whatsapp_consent) {
      setCommFeedback('WhatsApp disabled: buyer did not opt in.');
      return;
    }

    if (channel === 'email') {
      const fingerprint = `${selectedPassport.id}|${emailSubject.trim()}|${emailDraft.trim()}`;
      if (fingerprint === lastSentFingerprint) {
        setCommFeedback('Duplicate send prevented: this exact email draft was already submitted.');
        setConfirmEmailSend(false);
        return;
      }
      if (admin?.isDemo) {
        setCommFeedback('Email not configured (Local Demo Preview — no real email sent).');
        setConfirmEmailSend(false);
        return;
      }
    }

    setCommFeedback('');
    setSendingChannel(channel);
    const idempotencyKey = `${selectedPassport.id}-${channel}-${Date.now()}`;
    try {
      const res = await fetch(`/api/admin/enquiries/${selectedPassport.id}/communicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel,
          subject: emailSubject,
          message_body: channel === 'email' ? emailDraft : whatsappDraft,
          idempotency_key: idempotencyKey,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!data) {
        setCommFeedback(
          res.status === 404
            ? 'Endpoint not found (/api/admin/enquiries/[id]/communicate). Restart your server and verify deployment.'
            : `Delivery failed with HTTP ${res.status}.`
        );
        return;
      }
      if (typeof data.emailConfigured === 'boolean') {
        setEmailConfigured(data.emailConfigured);
      }
      if (data.log) {
        setCommLogs((prev) => [data.log, ...prev]);
      }
      if (channel === 'whatsapp' && data.waMeUrl) {
        window.open(data.waMeUrl, '_blank', 'noopener,noreferrer');
        setCommFeedback('WhatsApp Click-to-Chat draft opened and logged.');
      } else if (res.ok && data.success) {
        setLastSentFingerprint(`${selectedPassport.id}|${emailSubject.trim()}|${emailDraft.trim()}`);
        setConfirmEmailSend(false);
        setCommFeedback('Email sent and logged successfully.');
      } else if (data.code === 'EMAIL_NOT_CONFIGURED') {
        setConfirmEmailSend(false);
        setCommFeedback('Email not configured. Set RESEND_API_KEY, RFQ_FROM_EMAIL, and ENABLE_PRODUCTION_EMAIL=true.');
      } else {
        setConfirmEmailSend(false);
        setCommFeedback(data.reason || data.error || `Message could not be dispatched (HTTP ${res.status}).`);
      }
    } catch (err) {
      setCommFeedback(`Network error while dispatching message: ${err?.message || 'connection failed'}.`);
    } finally {
      setSendingChannel('');
    }
  };

  const updatePassport = async (updates) => {
    if (!selectedPassport) return;
    setSavingPassport(true);
    setActionError('');
    try {
      const res = await fetch(`/api/admin/enquiries/${selectedPassport.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedPassport(data.project);
        loadDashboardData();
      } else {
        setActionError(data.error || 'Failed to update passport.');
      }
    } finally {
      setSavingPassport(false);
    }
  };

  const deleteSelectedPassport = async () => {
    if (!selectedPassport) return;
    setSavingPassport(true);
    setActionError('');
    try {
      const res = await fetch(`/api/admin/enquiries/${selectedPassport.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        setSelectedPassport(null);
        loadDashboardData();
      } else {
        setActionError(data.error || 'Failed to delete enquiry.');
      }
    } finally {
      setSavingPassport(false);
    }
  };

  const addInternalNote = async (e) => {
    e.preventDefault();
    if (!selectedPassport || !newNote.trim()) return;
    setActionError('');
    const res = await fetch(`/api/admin/enquiries/${selectedPassport.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note_text: newNote.trim() }),
    });
    const data = await res.json();
    if (data.success) {
      setPassportNotes((prev) => [data.note, ...prev]);
      setNewNote('');
    } else {
      setActionError(data.error || 'Failed to save internal note.');
    }
  };

  const seedProducts = async () => {
    setActionError('');
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'seed' }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      loadDashboardData();
    } else {
      setActionError(data.error || 'Failed to seed catalogue.');
    }
  };

  const saveEditedProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;
    setActionError('');
    const res = await fetch(`/api/admin/products/${editingProduct.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingProduct),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEditingProduct(null);
      loadDashboardData();
    } else {
      setActionError(data.error || 'Failed to update product.');
    }
  };

  const deleteEditedProduct = async () => {
    if (!editingProduct) return;
    setActionError('');
    const res = await fetch(`/api/admin/products/${editingProduct.id}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEditingProduct(null);
      loadDashboardData();
    } else {
      setActionError(data.error || 'Failed to delete product.');
    }
  };

  const createNewProduct = async (e) => {
    e.preventDefault();
    setActionError('');
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newProduct),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setShowAddProduct(false);
      setNewProduct({
        sku: '',
        title: '',
        category_slug: 'cosmetic-pouches',
        category_name: 'Cosmetic & Skincare Pouches',
        moq: 'Owner confirmation required',
        production_lead_time: 'Owner confirmation required',
        dimensions: 'Owner confirmation required',
      });
      loadDashboardData();
    } else {
      setActionError(data.error || 'Failed to create product.');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    setSettingsMsg('');
    setActionError('');
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setSettingsMsg('Settings saved and audited.');
    } else {
      setActionError(data.error || 'Failed to save settings.');
    }
  };

  // Unauthenticated View: Secure Sign-In Only
  if (!admin) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md bg-white border border-[#E8D5B5] rounded-sm shadow-sm p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-[#0A261D] text-[#C5A059] flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#8C6F34] block">
              Authorised Personnel Only
            </span>
            <h1 className="text-2xl font-serif text-[#0A261D]">
              ARMANO Operations Desk
            </h1>
            <p className="text-xs text-[#5A5D64]">
              Sign in with your provisioned administrator credentials.
            </p>
          </div>

          {loginError && (
            <div role="alert" className="p-3 rounded-sm bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-mono uppercase tracking-wider text-[#121316] mb-1.5">
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8C3AC] rounded-sm focus:outline-none focus:border-[#0A261D]"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-mono uppercase tracking-wider text-[#121316] mb-1.5">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8C3AC] rounded-sm focus:outline-none focus:border-[#0A261D]"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 rounded-sm bg-[#0A261D] hover:bg-[#164E3D] text-[#FBF9F5] text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {loginLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4 text-[#C5A059]" />}
              <span>{loginLoading ? 'Verifying...' : 'Sign In to Admin Desk'}</span>
            </button>
          </form>

          {IS_DEV && (
            <div className="pt-4 border-t border-[#E8D5B5]/80 space-y-2 text-center">
              <p className="text-[11px] font-mono text-[#5A5D64]">
                Local development preview (sample data only, no DB required):
              </p>
              <button
                type="button"
                onClick={handleEnterDemo}
                className="w-full py-2.5 rounded-sm border border-[#C5A059] bg-[#FBF9F5] hover:bg-[#F3EFE6] text-[#0A261D] text-xs font-mono uppercase tracking-wider font-semibold cursor-pointer transition-colors"
              >
                Open Local Demo Preview (Dev Only)
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const navigation = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'enquiries', label: 'Enquiries', icon: ClipboardList },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'settings', label: 'Business Settings', icon: Settings },
    { id: 'audit', label: 'Analytics & Audit', icon: Shield },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F4] text-[#172820] lg:flex">
      <aside className="shrink-0 bg-[#0A261D] text-[#FBF9F5] lg:w-64 lg:min-h-screen">
        <div className="lg:sticky lg:top-0 p-4 lg:p-5">
          <div className="flex items-center gap-3 pb-4 lg:pb-7">
            <div className="grid h-10 w-10 place-items-center rounded-lg border border-[#C5A059]/50 text-xl font-serif text-[#E8C785]">A</div>
            <div>
              <div className="font-serif text-xl tracking-wide">ARMANO</div>
              <div className="text-[11px] text-[#D9C5A0]">Operations workspace</div>
            </div>
          </div>
          <nav aria-label="Admin navigation" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {navigation.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-current={activeTab === id ? 'page' : undefined}
                onClick={() => setActiveTab(id)}
                className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${activeTab === id ? 'bg-white/15 text-white' : 'text-[#DBE5DF] hover:bg-white/10'}`}>
                <Icon className={`h-4 w-4 ${activeTab === id ? 'text-[#E8C785]' : 'text-[#B8C9BE]'}`} />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="border-b border-[#DCE4DE] bg-white px-4 py-4 sm:px-7 lg:px-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#586B60]">ARMANO / Workspace</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0A261D]">{navigation.find((item) => item.id === activeTab)?.label}</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-medium">{admin.full_name}</p>
                <p className="text-xs text-[#586B60]">{admin.isDemo ? 'Local preview' : admin.role}</p>
              </div>
              <button type="button" onClick={handleLogout} className="rounded-lg border border-[#DCE4DE] px-3 py-2 text-sm hover:bg-[#F4F6F4]">
                {admin.isDemo ? 'Exit preview' : 'Sign out'}
              </button>
            </div>
          </div>
        </header>
        <div className="space-y-6 p-4 sm:p-7 lg:p-9">
          {admin.isDemo && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              Local preview · Sample data only. Changes are not saved.
            </div>
          )}
          {dataLoadError && (
            <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 flex flex-wrap items-center justify-between gap-3">
              <span>{dataLoadError}</span>
              <button type="button" onClick={loadDashboardData} className="rounded-md border border-amber-400 px-3 py-1.5 font-medium">Retry</button>
            </div>
          )}

        {actionError && (
          <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-900 rounded-sm text-xs flex items-center justify-between gap-2">
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError('')} className="p-1"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Enquiries', value: overview?.enquiries?.total ?? '—' },
              { label: 'New Enquiries', value: overview?.enquiries?.new ?? '—' },
              { label: 'Contacted Leads', value: overview?.enquiries?.contacted ?? '—' },
              { label: 'Qualified Leads', value: overview?.enquiries?.qualified ?? '—' },
              { label: 'Quotations Sent', value: overview?.enquiries?.quotation_sent ?? '—' },
              { label: 'Converted Enquiries', value: overview?.enquiries?.converted ?? '—' },
              { label: 'Catalogue Products', value: overview?.catalogueProducts ?? '—' },
              { label: 'Aggregate Page Views', value: overview?.analytics?.totalPageViews ?? '—' },
            ].map((stat) => (
              <div key={stat.label} className="p-5 bg-white border border-[#E8D5B5] rounded-sm shadow-2xs">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#5A5D64] block">
                  {stat.label}
                </span>
                <span className="text-2xl sm:text-3xl font-serif text-[#0A261D] mt-2 block">
                  {stat.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'overview' && (
          <button type="button" onClick={() => setActiveTab('enquiries')} className="rounded-md bg-[#0A261D] px-4 py-2.5 text-sm font-medium text-white">
            View enquiries
          </button>
        )}

        {dataLoadError && (
          <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 flex flex-wrap items-center justify-between gap-3">
            <span>{dataLoadError}</span>
            <button type="button" onClick={loadDashboardData} className="rounded-md border border-amber-400 px-3 py-1.5 font-medium">Retry</button>
          </div>
        )}

        {/* TAB 2: ENQUIRIES & PASSPORTS */}
        {activeTab === 'enquiries' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <div className="flex flex-wrap gap-2 flex-1">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 text-[#5A5D64] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    placeholder="Search ref, company, SKU..."
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E8D5B5] rounded-sm"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-white border border-[#E8D5B5] rounded-sm font-mono uppercase"
                >
                  <option value="all">All Statuses</option>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s.replace('_', ' ')}</option>
                  ))}
                </select>
                <select
                  aria-label="Filter by lead priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-white border border-[#E8D5B5] rounded-sm font-mono uppercase"
                >
                  <option value="all">All Priorities</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Needs Details">Needs Details</option>
                </select>
                <select
                  aria-label="Sort enquiries"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="px-3 py-2 text-xs bg-white border border-[#E8D5B5] rounded-sm font-mono uppercase"
                >
                  <option value="newest">Newest First</option>
                  <option value="priority">Highest Priority</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>
              <a
                href="/api/admin/enquiries/export"
                download
                className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#0A261D] text-[#FBF9F5] text-xs font-mono uppercase tracking-wider"
              >
                <Download className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>Export CSV</span>
              </a>
            </div>

            {visibleEnquiries.length > 0 && (
              <div className="hidden overflow-x-auto rounded-xl border border-[#DCE4DE] bg-white lg:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F2F5F2] text-xs text-[#586B60]">
                    <tr>
                      {['Reference', 'Customer', 'Product', 'Quantity', 'Status', 'Priority', ''].map((label, index) => (
                        <th key={index} scope="col" className="px-4 py-3 font-medium">{label || <span className="sr-only">Action</span>}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E9E4]">
                    {visibleEnquiries.map(({ row, priority }) => (
                      <tr key={row.id} className="hover:bg-[#F8FAF8]">
                        <td className="whitespace-nowrap px-4 py-4 font-mono text-xs text-[#486354]">{row.project_reference}</td>
                        <td className="px-4 py-4">
                          <div className="font-medium text-[#0A261D]">{row.company_name || 'Company not specified'}</div>
                          <div className="mt-0.5 text-xs text-[#586B60]">{row.contact_person || 'Contact not specified'}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">{row.product_sku || '—'}</td>
                        <td className="px-4 py-4">{row.estimated_quantity || '—'}</td>
                        <td className="px-4 py-4">
                          <span className="rounded-full bg-[#EAF1EB] px-2.5 py-1 text-xs text-[#244C36]">{(row.enquiry_status || 'new').replaceAll('_', ' ')}</span>
                        </td>
                        <td className="px-4 py-4">
                          <span className={`rounded-full border px-2.5 py-1 text-xs ${priority.badgeClass}`}>{priority.level}</span>
                        </td>
                        <td className="px-4 py-4">
                          <button type="button" onClick={() => openPassport(row)} className="whitespace-nowrap rounded-md border border-[#DCE4DE] px-3 py-2 text-xs font-medium text-[#0A261D] hover:bg-[#EAF1EB]">View</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className={`grid grid-cols-1 gap-4 ${visibleEnquiries.length > 0 ? 'lg:hidden' : ''}`}>
              {visibleEnquiries.length === 0 ? (
                <div className="lg:col-span-2 xl:col-span-3 rounded-lg border border-[#E8D5B5] bg-white p-8">
                  <h3 className="font-serif text-xl text-[#0A261D]">
                    {dataLoadError ? 'Enquiries unavailable' : enquiries.length ? 'No matching enquiries' : 'No real enquiries yet'}
                  </h3>
                  <p className="mt-2 text-sm text-[#5A5D64]">
                    {dataLoadError ? 'Retry after the data source is ready.' : enquiries.length ? 'Try clearing your filters.' : 'New RFQ submissions will appear here when recorded.'}
                  </p>
                  {enquiries.length > 0 && !dataLoadError && (
                    <button type="button" onClick={() => { setSearchQ(''); setStatusFilter('all'); setPriorityFilter('all'); }} className="mt-4 text-sm font-medium text-[#0A261D] underline">Clear filters</button>
                  )}
                </div>
              ) : visibleEnquiries.map(({ row, priority }) => (
                <article key={row.id} className="rounded-xl border border-[#E8D5B5] bg-white p-5 shadow-2xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[#8C6F34]">{row.project_reference}</span>
                    <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${priority.badgeClass}`}>{priority.level}</span>
                  </div>
                  <h3 className="font-serif text-xl text-[#0A261D]">{row.company_name || 'Company not specified'}</h3>
                  <p className="text-sm text-[#5A5D64]">{row.contact_person || 'Contact not specified'}</p>
                  <div className="grid grid-cols-2 gap-3 border-y border-[#E8D5B5] py-3 text-sm">
                    <div><span className="block text-xs text-[#5A5D64]">Product</span>{row.product_sku || '—'}</div>
                    <div><span className="block text-xs text-[#5A5D64]">Quantity</span>{row.estimated_quantity || '—'}</div>
                    <div><span className="block text-xs text-[#5A5D64]">Status</span>{(row.enquiry_status || 'new').replaceAll('_', ' ')}</div>
                    <div><span className="block text-xs text-[#5A5D64]">Assigned</span>{row.assigned_admin_name || 'Unassigned'}</div>
                  </div>
                  <button type="button" onClick={() => openPassport(row)} className="w-full rounded-md bg-[#0A261D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#164E3D]">View enquiry</button>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: PRODUCTS */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#5A5D64]">
                Manage master SKUs, commercial MOQs, lead times, and publication visibility.
              </p>
              <div className="flex gap-2">
                {!productsSeeded && (
                  <button
                    type="button"
                    onClick={seedProducts}
                    className="px-4 py-2 rounded-sm border border-[#C5A059] bg-[#F3EFE6] text-xs font-mono uppercase text-[#0A261D] cursor-pointer"
                  >
                    Import Master Catalogue (AR-001 – AR-013)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAddProduct(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#0A261D] text-[#FBF9F5] text-xs font-mono uppercase cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>Add Product</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {dbProducts.map((p) => (
                <div key={p.id} className="p-4 bg-white border border-[#E8D5B5] rounded-sm space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#0A261D]">{p.sku}</span>
                    <span className={`px-2 py-0.5 rounded-xs text-[10px] font-mono uppercase ${p.is_published ? 'bg-emerald-100 text-emerald-900' : 'bg-stone-200 text-stone-700'}`}>
                      {p.is_published ? 'Published' : 'Unpublished'}
                    </span>
                  </div>
                  <h3 className="font-serif text-base text-[#0A261D]">{p.title}</h3>
                  <div className="text-[#5A5D64] space-y-0.5">
                    <div><strong>MOQ:</strong> {p.moq}</div>
                    <div><strong>Lead Time:</strong> {p.production_lead_time}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(p)}
                    className="mt-2 px-3 py-1.5 rounded-xs border border-[#E8D5B5] hover:border-[#0A261D] text-[#0A261D] font-mono text-[11px] cursor-pointer"
                  >
                    Edit Specifications
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: BUSINESS SETTINGS & EMAIL AUTOMATION */}
        {activeTab === 'settings' && (
          <div className="max-w-3xl space-y-6">
            {settings && (
              <form onSubmit={saveSettings} className="bg-white border border-[#E8D5B5] rounded-sm p-6 space-y-4 text-xs">
            <h2 className="text-xl font-serif text-[#0A261D]">Verified Business &amp; Facility Settings</h2>
            {settingsMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{settingsMsg}</span>
              </div>
            )}
            {[
              ['business_name', 'Business Name'],
              ['legal_entity_name', 'Legal Entity Name (Owner Verified)'],
              ['contact_phone', 'Factory Phone'],
              ['contact_email', 'Enquiry Email'],
              ['address', 'Facility Address'],
              ['operating_hours', 'Operating Hours'],
              ['gstin', 'GSTIN (Where Verified)'],
              ['policy_status', 'Legal Policy Approval Status'],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="block font-mono uppercase text-[10px] text-[#5A5D64] mb-1">{label}</label>
                <input
                  type="text"
                  value={settings[key] || ''}
                  onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E8D5B5] rounded-sm text-sm"
                />
              </div>
            ))}
            <label className="flex items-center gap-2 pt-2">
              <input
                type="checkbox"
                checked={Boolean(settings.notifications_enabled)}
                onChange={(e) => setSettings({ ...settings, notifications_enabled: e.target.checked })}
              />
              <span>Enable Enquiry Email Notifications (requires verified Resend domain)</span>
            </label>

            <div className="pt-4 border-t border-[#E8D5B5] space-y-3">
              <h3 className="text-base font-serif text-[#0A261D]">
                Customizable RFQ &amp; Custom Design Dropdowns (One Option Per Line)
              </h3>
              {[
                ['divisions', 'Manufacturing Divisions / Categories'],
                ['materials', 'Material Options'],
                ['branding', 'Branding Methods'],
                ['hardware', 'Hardware & Closure Options'],
                ['quantities', 'Provisional Order Quantity Tiers'],
              ].map(([fieldKey, fieldLabel]) => (
                <div key={fieldKey}>
                  <label className="block font-mono uppercase text-[10px] text-[#5A5D64] mb-1">
                    {fieldLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={(settings.rfq_dropdown_options?.[fieldKey] || []).join('\n')}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        rfq_dropdown_options: {
                          ...(settings.rfq_dropdown_options || {}),
                          [fieldKey]: e.target.value.split('\n'),
                        },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#E8D5B5] rounded-sm text-xs font-mono"
                  />
                </div>
              ))}
            </div>

            <button type="submit" className="px-6 py-2.5 rounded-sm bg-[#0A261D] text-[#FBF9F5] font-mono uppercase cursor-pointer">
              Save Business Settings
            </button>
              </form>
            )}

            <EmailAutomationPanel
              key={savedEmailAutomation ? 'loaded' : 'default'}
              emailConfigured={Boolean(emailConfigStatus?.ready ?? emailConfigured)}
              configStatus={emailConfigStatus}
              initialSettings={savedEmailAutomation}
              isDemo={Boolean(admin?.isDemo)}
              onSave={async (emailAutomation) => {
                const res = await fetch('/api/admin/settings', {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ emailAutomation }),
                });
                const data = await res.json().catch(() => null);
                if (res.ok && data?.success) {
                  setSavedEmailAutomation(data.emailAutomation || emailAutomation);
                  return true;
                }
                return false;
              }}
            />
          </div>
        )}

        {/* TAB 5: ANALYTICS & AUDIT */}
        {activeTab === 'audit' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E8D5B5] rounded-sm p-6 space-y-3">
              <h2 className="text-xl font-serif text-[#0A261D]">Aggregate Website Analytics (Zero PII)</h2>
              <p className="text-xs text-[#5A5D64]">
                Total Page Views: <strong>{overview?.analytics?.totalPageViews ?? 0}</strong> • Conversion Rate:{' '}
                <strong>{overview?.analytics?.conversionRate !== null ? `${overview?.analytics?.conversionRate}%` : 'N/A'}</strong>
              </p>
              <div className="space-y-2 pt-2">
                <h3 className="text-xs font-mono uppercase text-[#8C6F34]">Most Visited Product SKUs</h3>
                {(overview?.analytics?.topProducts || []).length === 0 ? (
                  <p className="text-xs text-[#5A5D64]">No aggregate product views recorded yet.</p>
                ) : (
                  overview.analytics.topProducts.map((tp) => (
                    <div key={tp.sku} className="flex justify-between text-xs border-b border-[#F3EFE6] py-1.5">
                      <span className="font-mono font-semibold">{tp.sku}</span>
                      <span>{tp.views} views</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-[#E8D5B5] rounded-sm p-6 space-y-3">
              <h2 className="text-xl font-serif text-[#0A261D]">Administrative Audit Events</h2>
              <div className="space-y-2 max-h-96 overflow-y-auto text-xs">
                {(overview?.recentAuditEvents || []).map((ev) => (
                  <div key={ev.id} className="p-2.5 bg-[#FBF9F5] border border-[#E8D5B5]/70 rounded-xs">
                    <div className="flex justify-between font-mono text-[10px] text-[#8C6F34]">
                      <span>{ev.action}</span>
                      <span>{new Date(ev.created_at).toLocaleString()}</span>
                    </div>
                    <div className="text-[#121316] mt-0.5">
                      {ev.admin_email || 'System'} • {ev.resource_type} {ev.resource_id ? `(${ev.resource_id})` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      </div>

      {/* MANUFACTURING PASSPORT DRAWER/MODAL */}
      {selectedPassport && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="w-full max-w-2xl bg-white h-full overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between border-b border-[#E8D5B5] pb-4">
              <div>
                <span className="text-xs font-mono text-[#8C6F34] uppercase">{selectedPassport.project_reference}</span>
                <h2 className="text-2xl font-serif text-[#0A261D]">{selectedPassport.company_name}</h2>
                <p className="text-xs text-[#5A5D64]">{selectedPassport.contact_person} • {selectedPassport.business_email} • {selectedPassport.phone_number}</p>
              </div>
              <button type="button" onClick={() => setSelectedPassport(null)} aria-label="Close enquiry details" className="p-2 text-[#5A5D64] hover:text-[#0A261D] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Linked Product Preview & Smart Lead Context */}
            <div className="flex items-center gap-4 p-4 bg-[#FBF9F5] border border-[#E8D5B5] rounded-sm">
              {selectedPassport.product_image && (
                <img
                  src={selectedPassport.product_image}
                  alt={selectedPassport.product_name}
                  className="w-16 h-16 object-contain bg-white border border-[#E8D5B5] rounded-xs p-1 shrink-0"
                />
              )}
              <div className="flex-1 min-w-0 text-xs space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-[#0A261D]">{selectedPassport.product_sku}</span>
                  <span className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase ${selectedPassport.whatsapp_consent ? 'bg-emerald-100 text-emerald-900' : 'bg-stone-200 text-stone-700'}`}>
                    {selectedPassport.whatsapp_consent ? 'WhatsApp Opt-In' : 'No WhatsApp Opt-In'}
                  </span>
                </div>
                <div className="font-serif text-sm text-[#0A261D] truncate">{selectedPassport.product_name}</div>
                {selectedPassport.product_url && (
                  <a
                    href={selectedPassport.product_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[#8C6F34] hover:underline"
                  >
                    <span>View Product Page</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#FBF9F5] p-4 border border-[#E8D5B5] rounded-sm">
              <div><strong>SKU:</strong> {selectedPassport.product_sku}</div>
              <div><strong>Quantity:</strong> {selectedPassport.estimated_quantity}</div>
              <div><strong>Material:</strong> {selectedPassport.material_preference || '—'}</div>
              <div><strong>Hardware:</strong> {selectedPassport.hardware_closure || '—'}</div>
              <div><strong>Branding:</strong> {selectedPassport.branding_requirements || '—'}</div>
              <div><strong>Dimensions:</strong> {selectedPassport.dimensions || '—'}</div>
              <div className="col-span-2"><strong>Notes:</strong> {selectedPassport.technical_requirements || 'None'}</div>
            </div>

            {Array.isArray(selectedPassport.design_files) && selectedPassport.design_files.length > 0 && (
              <div className="p-4 bg-[#F3EFE6]/60 border border-[#C5A059]/40 rounded-sm space-y-2 text-xs">
                <span className="font-mono uppercase text-[10px] text-[#8C6F34] font-semibold block">
                  Client Design Attachments ({selectedPassport.design_files.length})
                </span>
                <ul className="space-y-1.5">
                  {selectedPassport.design_files.map((file) => (
                    <li key={file.id} className="flex items-center justify-between gap-2">
                      <span className="text-[#0A261D] font-medium truncate">
                        {file.filename} ({Math.round((file.size_bytes || 0) / 1024)} KB)
                      </span>
                      <a
                        href={`/api/admin/designs/${file.id}`}
                        download={file.filename}
                        className="px-2.5 py-1 bg-[#0A261D] text-[#FBF9F5] font-mono text-[10px] uppercase rounded-xs shrink-0"
                      >
                        Download
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Deterministic Sales Brief Panel */}
            <SalesBriefPanel key={selectedPassport.id} project={selectedPassport} />

            {/* Smart Lead Auto-Drafts & Send Controls */}
            <div className="p-4 border border-[#C5A059]/50 bg-[#F3EFE6]/40 rounded-sm space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-serif text-[#0A261D]">Smart Lead Follow-Up Drafts</h3>
                {emailConfigured === false && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 font-mono text-[10px] uppercase tracking-wider font-semibold">
                    Email not configured
                  </span>
                )}
              </div>

              {commFeedback && (
                <div
                  role="status"
                  className="p-2.5 rounded-sm bg-white border border-[#E8D5B5] text-[11px] font-mono text-[#0A261D]"
                >
                  {commFeedback}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-white px-3 py-1.5 rounded-sm border border-[#E8D5B5]">
                  <span>
                    <strong className="font-mono uppercase text-[10px] text-[#5A5D64] mr-1.5">Recipient:</strong>
                    <span className="font-mono text-[#0A261D]">{selectedPassport.business_email || 'No email on file'}</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#8C6F34]">POST /api/admin/enquiries/[id]/communicate</span>
                </div>
                <label className="block font-mono uppercase text-[10px] text-[#5A5D64]">Email Subject</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => {
                    setEmailSubject(e.target.value);
                    setConfirmEmailSend(false);
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-sm text-xs"
                />
                <label className="block font-mono uppercase text-[10px] text-[#5A5D64]">Editable Email Draft</label>
                <textarea
                  rows={6}
                  value={emailDraft}
                  onChange={(e) => {
                    setEmailDraft(e.target.value);
                    setConfirmEmailSend(false);
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-sm text-xs font-sans"
                />

                {!confirmEmailSend ? (
                  <button
                    type="button"
                    disabled={sendingChannel === 'email' || !emailDraft.trim() || !selectedPassport.business_email}
                    onClick={() => setConfirmEmailSend(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#0A261D] text-[#FBF9F5] font-mono uppercase text-[11px] cursor-pointer disabled:opacity-50"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#C5A059]" />
                    <span>{sendingChannel === 'email' ? 'Sending...' : 'Send Email'}</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-sm bg-white border border-[#C5A059] space-y-2">
                    <p className="text-[11px] text-[#0A261D]">
                      Confirm sending this email to <strong>{selectedPassport.business_email}</strong>?
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <HoldToConfirmButton
                        label={sendingChannel === 'email' ? 'Sending...' : 'Hold to Confirm Send'}
                        doneLabel="Sent"
                        disabled={sendingChannel === 'email'}
                        onConfirm={() => handleSendSmartLead('email')}
                      />
                      <button
                        type="button"
                        disabled={sendingChannel === 'email'}
                        onClick={() => setConfirmEmailSend(false)}
                        className="px-3 py-1.5 rounded-sm border border-[#E8D5B5] bg-[#FBF9F5] text-[#5A5D64] font-mono uppercase text-[11px] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-3 border-t border-[#E8D5B5]">
                <label className="block font-mono uppercase text-[10px] text-[#5A5D64]">Editable WhatsApp Draft</label>
                <textarea
                  rows={3}
                  value={whatsappDraft}
                  onChange={(e) => setWhatsappDraft(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-sm text-xs font-sans"
                />
                <button
                  type="button"
                  disabled={!selectedPassport.whatsapp_consent || sendingChannel === 'whatsapp' || !whatsappDraft.trim()}
                  onClick={() => handleSendSmartLead('whatsapp')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-[#0A261D] bg-white text-[#0A261D] font-mono uppercase text-[11px] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#8C6F34]" />
                  <span>
                    {selectedPassport.whatsapp_consent
                      ? 'Open WhatsApp Draft (wa.me)'
                      : 'WhatsApp Disabled (No Buyer Opt-In)'}
                  </span>
                </button>
              </div>

              {commLogs.length > 0 && (
                <div className="pt-3 border-t border-[#E8D5B5] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono uppercase text-[10px] text-[#5A5D64] block">Communication History</span>
                    {commLogs.some((cl) => cl.channel === 'email' && (cl.status === 'failed' || cl.status === 'blocked')) && (
                      <button
                        type="button"
                        disabled={sendingChannel === 'retry' || admin?.isDemo}
                        onClick={async () => {
                          if (!selectedPassport || admin?.isDemo) return;
                          setSendingChannel('retry');
                          setCommFeedback('');
                          try {
                            const res = await fetch(`/api/admin/enquiries/${selectedPassport.id}/retry-emails`, { method: 'POST' });
                            const data = await res.json().catch(() => null);
                            if (res.ok && data?.success) {
                              setCommFeedback(`Retry complete — admin: ${data.results.admin}, buyer: ${data.results.buyer}.`);
                              const refreshRes = await fetch(`/api/admin/enquiries/${selectedPassport.id}/communicate`);
                              const refreshData = await refreshRes.json().catch(() => null);
                              if (refreshData?.success) setCommLogs(refreshData.logs || []);
                            } else {
                              setCommFeedback(data?.error || `Retry failed (HTTP ${res.status}).`);
                            }
                          } catch {
                            setCommFeedback('Network error during retry.');
                          } finally {
                            setSendingChannel('');
                          }
                        }}
                        className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-xs border border-[#C5A059] bg-white text-[#0A261D] hover:bg-[#F3EFE6] cursor-pointer disabled:opacity-50"
                      >
                        {sendingChannel === 'retry' ? 'Retrying...' : 'Retry Failed Auto-Emails'}
                      </button>
                    )}
                  </div>
                  {commLogs.map((cl) => (
                    <div key={cl.id} className="p-2 bg-white border border-[#E8D5B5]/70 rounded-xs flex justify-between text-[11px]">
                      <span>
                        <strong className="uppercase font-mono">{cl.channel}</strong> ({cl.status}) • {cl.sent_by_admin_name || 'Admin'}
                      </span>
                      <span className="font-mono text-[#5A5D64]">{new Date(cl.created_at).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Workflow Status Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-mono uppercase text-[10px] mb-1">Enquiry Status</label>
                <select
                  disabled={savingPassport}
                  value={selectedPassport.enquiry_status}
                  onChange={(e) => updatePassport({ enquiry_status: e.target.value })}
                  className="w-full p-2 border border-[#E8D5B5] rounded-sm"
                >
                  {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] mb-1">Sample Status</label>
                <select
                  disabled={savingPassport}
                  value={selectedPassport.sample_approval_status}
                  onChange={(e) => updatePassport({ sample_approval_status: e.target.value })}
                  className="w-full p-2 border border-[#E8D5B5] rounded-sm"
                >
                  {SAMPLE_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] mb-1">Quotation Status</label>
                <select
                  disabled={savingPassport}
                  value={selectedPassport.quotation_status}
                  onChange={(e) => updatePassport({ quotation_status: e.target.value })}
                  className="w-full p-2 border border-[#E8D5B5] rounded-sm"
                >
                  {QUOTATION_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select>
              </div>
            </div>

            {/* Internal Notes */}
            <div className="space-y-3">
              <h3 className="text-sm font-serif text-[#0A261D]">Internal Production Notes</h3>
              <form onSubmit={addInternalNote} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add production or costing note..."
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs border border-[#E8D5B5] rounded-sm"
                />
                <button type="submit" className="px-4 py-2 bg-[#0A261D] text-[#FBF9F5] text-xs font-mono rounded-sm cursor-pointer">
                  Add Note
                </button>
              </form>
              <div className="space-y-2">
                {passportNotes.map((n) => (
                  <div key={n.id} className="p-3 bg-[#F3EFE6]/60 border border-[#E8D5B5] rounded-xs text-xs">
                    <div className="flex justify-between text-[10px] font-mono text-[#8C6F34] mb-1">
                      <span>{n.admin_name}</span>
                      <span>{new Date(n.created_at).toLocaleString()}</span>
                    </div>
                    <p>{n.note_text}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Revision History */}
            <div className="space-y-2">
              <h3 className="text-sm font-serif text-[#0A261D]">Revision History</h3>
              {(selectedPassport.revision_history || []).map((rev, i) => (
                <div key={i} className="text-xs text-[#5A5D64] border-l-2 border-[#C5A059] pl-3 py-1">
                  <div className="font-mono text-[10px]">{new Date(rev.timestamp).toLocaleString()} • {rev.actor}</div>
                  <div className="text-[#121316]">{rev.event}</div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[#E8D5B5] flex justify-end">
              <button
                type="button"
                disabled={savingPassport}
                onClick={deleteSelectedPassport}
                className="px-4 py-2 rounded-sm border border-red-300 text-red-800 hover:bg-red-50 text-xs font-mono uppercase cursor-pointer"
              >
                Delete Enquiry &amp; Passport
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PRODUCT MODAL */}
      {editingProduct && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveEditedProduct} className="bg-white border border-[#E8D5B5] rounded-sm max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center border-b border-[#E8D5B5] pb-3">
              <h3 className="text-lg font-serif text-[#0A261D]">Edit {editingProduct.sku}</h3>
              <button type="button" onClick={() => setEditingProduct(null)}><X className="w-4 h-4" /></button>
            </div>
            <input type="text" value={editingProduct.title} onChange={(e) => setEditingProduct({ ...editingProduct, title: e.target.value })} className="w-full p-2 border border-[#E8D5B5] rounded-sm" placeholder="Title" />
            <input type="text" value={editingProduct.moq || ''} onChange={(e) => setEditingProduct({ ...editingProduct, moq: e.target.value })} className="w-full p-2 border border-[#E8D5B5] rounded-sm" placeholder="MOQ" />
            <input type="text" value={editingProduct.production_lead_time || ''} onChange={(e) => setEditingProduct({ ...editingProduct, production_lead_time: e.target.value })} className="w-full p-2 border border-[#E8D5B5] rounded-sm" placeholder="Lead Time" />
            <input type="text" value={editingProduct.dimensions || ''} onChange={(e) => setEditingProduct({ ...editingProduct, dimensions: e.target.value })} className="w-full p-2 border border-[#E8D5B5] rounded-sm" placeholder="Dimensions" />
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={editingProduct.is_published} onChange={(e) => setEditingProduct({ ...editingProduct, is_published: e.target.checked })} />
              <span>Published in public catalogue</span>
            </label>
            <div className="flex gap-2">
              <button type="submit" className="flex-1 py-2.5 bg-[#0A261D] text-[#FBF9F5] font-mono uppercase rounded-sm cursor-pointer">Save Product</button>
              <button type="button" onClick={deleteEditedProduct} className="px-4 py-2.5 border border-red-300 text-red-800 hover:bg-red-50 font-mono uppercase rounded-sm cursor-pointer">Delete</button>
            </div>
          </form>
        </div>
      )}

      {/* ADD PRODUCT MODAL */}
      {showAddProduct && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={createNewProduct} className="bg-white border border-[#E8D5B5] rounded-sm max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center border-b border-[#E8D5B5] pb-3">
              <h3 className="text-lg font-serif text-[#0A261D]">Add Catalogue Product</h3>
              <button type="button" onClick={() => setShowAddProduct(false)}><X className="w-4 h-4" /></button>
            </div>
            <input type="text" required value={newProduct.sku} onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })} className="w-full p-2 border border-[#E8D5B5] rounded-sm" placeholder="SKU (e.g. AR-014)" />
            <input type="text" required value={newProduct.title} onChange={(e) => setNewProduct({ ...newProduct, title: e.target.value })} className="w-full p-2 border border-[#E8D5B5] rounded-sm" placeholder="Product Title" />
            <input type="text" value={newProduct.moq} onChange={(e) => setNewProduct({ ...newProduct, moq: e.target.value })} className="w-full p-2 border border-[#E8D5B5] rounded-sm" placeholder="MOQ" />
            <input type="text" value={newProduct.production_lead_time} onChange={(e) => setNewProduct({ ...newProduct, production_lead_time: e.target.value })} className="w-full p-2 border border-[#E8D5B5] rounded-sm" placeholder="Production Lead Time" />
            <button type="submit" className="w-full py-2.5 bg-[#0A261D] text-[#FBF9F5] font-mono uppercase rounded-sm cursor-pointer">Create Product</button>
          </form>
        </div>
      )}
    </div>
  );
}
