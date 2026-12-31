'use client';

import { useState } from 'react';
import { Mail, Eye, EyeOff, RotateCcw, AlertTriangle, ShieldCheck, Check, Loader2 } from 'lucide-react';
import { SquashToggle } from '@/components/ui/MicroInteractions';

const SAMPLE_PREVIEW_DATA = {
  contact_name: 'Priya Sharma',
  company_name: 'Aura Botanicals Pvt Ltd',
  reference: 'RFQ-20261225-SAMPLE',
  sku: 'AR-009',
  product_name: 'Quilted Grid Puffer Volume Pouch',
};

const DEFAULT_AUTOMATIONS = [
  {
    id: 'confirmation',
    title: 'Enquiry Confirmation Email',
    audience: 'Sent to submitting buyer (requires DPDP consent)',
    enabled: false,
    subject: 'ARMANO Quotation Brief Received ({{reference}})',
    body: [
      'Dear {{contact_name}},',
      '',
      'Thank you for submitting your B2B manufacturing enquiry for {{company_name}}.',
      'Reference: {{reference}}',
      'Product: {{sku}} — {{product_name}}',
      '',
      'Our Mumbai manufacturing desk will review your brief and follow up with sampling and quotation guidance.',
      '',
      'Warm regards,',
      'ARMANO Manufacturing Desk (+91 8591897469)',
    ].join('\n'),
  },
  {
    id: 'admin_alert',
    title: 'Admin Notification Email',
    audience: 'Internal alert to verified factory recipient inbox',
    enabled: false,
    subject: '[New RFQ] {{reference}} — {{sku}} ({{company_name}})',
    body: [
      'A new B2B quotation brief has been logged.',
      '',
      'Reference: {{reference}}',
      'Company: {{company_name}} ({{contact_name}})',
      'Product: {{sku}} — {{product_name}}',
      '',
      'Open /admin to review specifications, priority, and Sales Brief draft.',
    ].join('\n'),
  },
  {
    id: 'followup_reminder',
    title: 'Follow-Up Reminder Draft',
    audience: 'Internal reminder draft for enquiries awaiting spec confirmation',
    enabled: false,
    timingLabel: 'Draft reminder after 3 business days (UI setting only)',
    subject: 'Follow-Up: {{sku}} Manufacturing Brief ({{reference}})',
    body: [
      'Hi {{contact_name}},',
      '',
      'Following up on your enquiry {{reference}} for {{sku}} ({{product_name}}).',
      'Please share any remaining dimensions, branding artwork, or target timeline details so we can prepare your quotation.',
      '',
      'Warm regards,',
      'ARMANO Manufacturing Desk',
    ].join('\n'),
  },
];

function renderPreview(text) {
  return String(text || '').replace(/\{\{(\w+)\}\}/g, (_, key) => SAMPLE_PREVIEW_DATA[key] || `{{${key}}}`);
}

/**
 * UI-Only Enquiry Email Automation Settings Panel
 * - Clearly marked as pending backend/Resend integration
 * - Zero API calls, zero database writes, zero auto-sending
 * - Enforces consent-only messaging notice
 */
export function EmailAutomationPanel({
  emailConfigured = false,
  configStatus = null,
  initialSettings = null,
  onSave = null,
  isDemo = false,
}) {
  const hydrate = (saved) =>
    DEFAULT_AUTOMATIONS.map((rule) =>
      saved && saved[rule.id]
        ? {
            ...rule,
            enabled: Boolean(saved[rule.id].enabled),
            subject: saved[rule.id].subject || rule.subject,
            body: saved[rule.id].body || rule.body,
          }
        : rule
    );

  const [automations, setAutomations] = useState(() => hydrate(initialSettings));
  const [previewMap, setPreviewMap] = useState({});
  const [testMode, setTestMode] = useState(true);
  const [mockLogs, setMockLogs] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  const handlePersist = async () => {
    setSaveMessage('');
    const payload = {};
    for (const rule of automations) {
      payload[rule.id] = {
        enabled: rule.enabled,
        subject: rule.subject,
        body: rule.body,
      };
    }

    if (isDemo || !onSave) {
      setSaveMessage('Demo preview — settings not saved to database.');
      return;
    }

    setSaving(true);
    try {
      const ok = await onSave(payload);
      setSaveMessage(ok ? 'Automation settings saved.' : 'Failed to save automation settings.');
    } finally {
      setSaving(false);
    }
  };

  const updateRule = (id, patch) => {
    setAutomations((prev) => prev.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)));
  };

  const resetRule = (id) => {
    const def = DEFAULT_AUTOMATIONS.find((r) => r.id === id);
    if (!def) return;
    setAutomations((prev) => prev.map((rule) => (rule.id === id ? { ...def } : rule)));
  };

  const togglePreview = (id) => {
    setPreviewMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const runMockTest = (rule) => {
    if (!testMode) return;
    const recipient =
      rule.id === 'admin_alert' ? 'configured-admin-inbox (mock)' : 'priya@example.com (mock)';
    setMockLogs((prev) => ({
      ...prev,
      [rule.id]: {
        status: 'mock_sent',
        recipient,
        subject: renderPreview(rule.subject),
        timestamp: new Date().toLocaleTimeString(),
      },
    }));
  };

  return (
    <section
      aria-label="Enquiry Email Automation Settings"
      className="bg-white border border-[#E8D5B5] rounded-sm p-6 space-y-5 text-xs"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E8D5B5]/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#C5A059]" aria-hidden="true" />
            <h2 className="text-xl font-serif text-[#0A261D] font-normal">
              Enquiry Email Automation
            </h2>
          </div>
          <p className="text-[#5A5D64] text-xs">
            Configure editable templates and local preview states for confirmations, admin alerts, and follow-up reminders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FBF9F5] border border-[#E8D5B5] text-[10px] font-mono uppercase tracking-wider text-[#0A261D]">
            <SquashToggle
              id="email-test-mode-toggle"
              checked={testMode}
              onChange={setTestMode}
              label="Toggle test mode (mock delivery)"
            />
            <span>Test Mode (Mock)</span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-wider font-semibold border ${
              emailConfigured
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-amber-100 border-amber-300 text-amber-900'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{emailConfigured ? 'Email Provider Configured' : 'Configuration Missing'}</span>
          </span>
        </div>
      </div>

      {/* Server-Only Resend Configuration Checklist (booleans only — never exposes secret values) */}
      <div className="p-3.5 rounded-sm bg-[#FBF9F5] border border-[#E8D5B5] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono uppercase text-[10px] tracking-wider font-semibold text-[#0A261D]">
            Server Environment Checklist (Staging / Production)
          </span>
          <span className="font-mono text-[10px] text-[#5A5D64]">
            {isDemo ? 'Demo Preview (checks disabled)' : emailConfigured ? 'Ready for controlled live test' : 'Incomplete — live sending disabled'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[10.5px] font-mono">
          {[
            { key: 'RESEND_API_KEY', set: Boolean(configStatus?.resendApiKeySet) },
            { key: 'RFQ_FROM_EMAIL', set: Boolean(configStatus?.fromEmailSet) },
            { key: 'RFQ_RECIPIENT_EMAIL', set: Boolean(configStatus?.recipientEmailSet) },
            { key: 'ENABLE_PRODUCTION_EMAIL=true', set: Boolean(configStatus?.productionSendingEnabled) },
          ].map((item) => (
            <div
              key={item.key}
              className={`px-2.5 py-1.5 rounded-xs border flex items-center justify-between gap-2 ${
                item.set
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                  : 'bg-white border-amber-200 text-amber-950'
              }`}
            >
              <span className="truncate">{item.key}</span>
              <span className="font-semibold shrink-0">{isDemo ? '—' : item.set ? 'SET' : 'MISSING'}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Consent & Pending Delivery Notice */}
      <div className="p-3.5 rounded-sm bg-amber-50 border border-amber-200 text-amber-950 text-[11.5px] leading-relaxed flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 flex-1 min-w-[240px]">
          <ShieldCheck className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong>Connected to Business Settings (`email_automation`).</strong> Saved templates and enable/disable toggles are respected by automatic RFQ emails. Live delivery stays disabled until Resend credentials and `ENABLE_PRODUCTION_EMAIL=true` are configured on the server. Test Mode (Mock) never sends real emails.
          </div>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handlePersist}
          className="relative overflow-hidden inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#0A261D] hover:bg-[#164E3D] text-[#FBF9F5] text-[11px] font-mono uppercase tracking-wider cursor-pointer disabled:opacity-70 shrink-0 transition-all"
        >
          {saving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 text-[#C5A059] animate-spin" aria-hidden="true" />
              <span>Saving...</span>
            </>
          ) : saveMessage.includes('saved') ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
              <span>Saved</span>
            </>
          ) : (
            <span>Save Automation Settings</span>
          )}
        </button>
      </div>

      {saveMessage && (
        <div role="status" className="p-2.5 rounded-sm bg-[#F3EFE6] border border-[#C5A059]/60 text-[11px] font-mono text-[#0A261D]">
          {saveMessage}
        </div>
      )}

      {/* Placeholder Legend */}
      <div className="text-[11px] font-mono text-[#5A5D64] flex flex-wrap items-center gap-2">
        <span className="text-[#0A261D] font-semibold">Variables:</span>
        {Object.keys(SAMPLE_PREVIEW_DATA).map((key) => (
          <code key={key} className="px-1.5 py-0.5 rounded-xs bg-[#F3EFE6] border border-[#E8D5B5] text-[#0A261D]">
            {`{{${key}}}`}
          </code>
        ))}
      </div>

      {/* Automation Cards */}
      <div className="space-y-4">
        {automations.map((rule) => {
          const showPreview = Boolean(previewMap[rule.id]);
          return (
            <div
              key={rule.id}
              className="p-4 rounded-sm bg-[#FBF9F5] border border-[#E8D5B5] space-y-3.5"
            >
              {/* Card Header & Enable Toggle */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-serif text-[#0A261D] font-medium">{rule.title}</h3>
                  <p className="text-[11px] text-[#5A5D64]">{rule.audience}</p>
                  {rule.timingLabel && (
                    <p className="text-[10.5px] font-mono text-[#8C6F34]">{rule.timingLabel}</p>
                  )}
                </div>

                <div className="inline-flex items-center gap-2.5 select-none">
                  <SquashToggle
                    id={`rule-toggle-${rule.id}`}
                    checked={rule.enabled}
                    onChange={(next) => updateRule(rule.id, { enabled: next })}
                    label={`Enable or disable ${rule.title}`}
                  />
                  <span
                    className={`font-mono uppercase text-[10px] tracking-wider px-2 py-0.5 rounded-xs border transition-colors ${
                      rule.enabled
                        ? 'bg-[#0A261D] text-[#FBF9F5] border-[#0A261D]'
                        : 'bg-white text-[#5A5D64] border-[#E8D5B5]'
                    }`}
                  >
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </div>

              {/* Editable Template Fields */}
              <div className="space-y-2.5">
                <div>
                  <label
                    htmlFor={`auto-subj-${rule.id}`}
                    className="block font-mono uppercase text-[10px] text-[#5A5D64] mb-1"
                  >
                    Subject Template
                  </label>
                  <input
                    id={`auto-subj-${rule.id}`}
                    type="text"
                    value={rule.subject}
                    onChange={(e) => updateRule(rule.id, { subject: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-sm text-xs text-[#121316] focus:outline-none focus:border-[#0A261D]"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`auto-body-${rule.id}`}
                    className="block font-mono uppercase text-[10px] text-[#5A5D64] mb-1"
                  >
                    Body Template
                  </label>
                  <textarea
                    id={`auto-body-${rule.id}`}
                    rows={5}
                    value={rule.body}
                    onChange={(e) => updateRule(rule.id, { body: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#E8D5B5] rounded-sm text-xs font-sans text-[#121316] leading-relaxed focus:outline-none focus:border-[#0A261D]"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => togglePreview(rule.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#0A261D] hover:bg-[#164E3D] text-[#FBF9F5] text-[11px] font-mono cursor-pointer transition-colors"
                  >
                    {showPreview ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
                        <span>Hide Preview</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
                        <span>Preview Email</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!testMode}
                    onClick={() => runMockTest(rule)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-[#C5A059] bg-white hover:bg-[#F3EFE6] text-[#0A261D] text-[11px] font-mono cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
                    <span>Run Mock Test</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => resetRule(rule.id)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#8C6F34] hover:text-[#0A261D] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset Template</span>
                </button>
              </div>

              {mockLogs[rule.id] && (
                <div
                  role="status"
                  className="p-2.5 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-950 text-[11px] font-mono"
                >
                  <strong>MOCK DELIVERED ({mockLogs[rule.id].timestamp}):</strong> Simulated send to{' '}
                  {mockLogs[rule.id].recipient} — no real email sent.
                </div>
              )}

              {/* Live Template Preview */}
              {showPreview && (
                <div className="p-4 rounded-sm bg-white border border-[#C5A059]/60 space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#8C6F34] font-semibold">
                    Sample Preview (Illustrative Data — Not Sent)
                  </div>
                  <div className="text-xs font-semibold text-[#0A261D] border-b border-[#E8D5B5]/60 pb-2">
                    Subject: {renderPreview(rule.subject)}
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-[#4A4D53] leading-relaxed">
                    {renderPreview(rule.body)}
                  </pre>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
