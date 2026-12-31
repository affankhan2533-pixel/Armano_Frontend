'use client';

import { useState, useMemo } from 'react';
import { ClipboardList, Copy, Check, RotateCcw, AlertCircle } from 'lucide-react';

function extractDeadline(project) {
  if (project?.target_deadline) return String(project.target_deadline).trim();
  const notes = String(project?.technical_requirements || project?.customisation_requirements || '');
  const match = notes.match(/Target Deadline:\s*([^\n\r]+)/i);
  return match ? match[1].trim() : '';
}

function buildSalesBrief(project) {
  const ref = project?.project_reference || project?.reference_number || 'Enquiry';
  const company = project?.company_name || 'Client';
  const contact = project?.contact_person || 'there';
  const sku = project?.product_sku || 'Not specified';
  const productName = project?.product_name || 'Custom Product';
  const quantity =
    project?.estimated_quantity ||
    project?.custom_quantity ||
    project?.provisional_quantity ||
    '';
  const material = (project?.material_preference || '').trim();
  const branding = (project?.branding_requirements || '').trim();
  const dimensions = (project?.dimensions || '').trim();
  const deadline = extractDeadline(project);
  const rawNotes = String(project?.technical_requirements || project?.customisation_requirements || '').trim();

  const missingSpecs = [
    !quantity && 'Quantity',
    !material && 'Material Preference',
    !branding && 'Branding Method',
    !dimensions && 'Dimensions',
    !deadline && 'Target Deadline',
  ].filter(Boolean);

  const summaryLines = [
    `ARMANO Sales Brief — ${ref}`,
    `Company: ${company} (${contact})`,
    `Product: ${sku} — ${productName}`,
    `Quantity: ${quantity || 'Not specified'}`,
    `Material: ${material || 'Not specified'}`,
    `Branding: ${branding || 'Not specified'}`,
    `Dimensions: ${dimensions || 'Not specified'}`,
    `Target Deadline: ${deadline || 'Not specified'}`,
    missingSpecs.length > 0 ? `Missing Specs: ${missingSpecs.join(', ')}` : 'Missing Specs: None',
    rawNotes ? `Notes: ${rawNotes}` : null,
  ].filter(Boolean);

  const followUpBullets = missingSpecs.length > 0
    ? `\nTo prepare an accurate commercial quotation and counter-sample plan, could you please confirm:\n${missingSpecs
        .map((spec) => `- ${spec}`)
        .join('\n')}\n`
    : '\nWe have your core specifications on file and are preparing your quotation and counter-sampling guidance.\n';

  const defaultReply = [
    `Hi ${contact},`,
    '',
    `Thank you for contacting ARMANO regarding ${sku} (${productName}) for ${company} [Ref: ${ref}].`,
    followUpBullets.trim(),
    '',
    'We will follow up shortly with the next steps from our Mumbai manufacturing desk.',
    '',
    'Warm regards,',
    'ARMANO Manufacturing Desk',
    '+91 8591897469',
  ].join('\n');

  return {
    ref,
    sku,
    productName,
    quantity,
    material,
    branding,
    dimensions,
    deadline,
    missingSpecs,
    summaryText: summaryLines.join('\n'),
    defaultReply,
  };
}

/**
 * Deterministic Sales Brief Panel for Admin Enquiry Drawer
 * - Never auto-sends messages (copy & edit only)
 * - Gracefully handles older enquiries with missing fields
 * - Zero AI APIs, zero backend or database changes
 */
export function SalesBriefPanel({ project }) {
  const brief = useMemo(() => buildSalesBrief(project || {}), [project]);
  const [replyDraft, setReplyDraft] = useState(brief.defaultReply);
  const [copiedKey, setCopiedKey] = useState('');

  const handleCopy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      // ignore if clipboard access is blocked
    }
  };

  return (
    <div className="p-4 border border-[#E8D5B5] bg-white rounded-sm space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E8D5B5]/70">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-[#C5A059]" aria-hidden="true" />
          <h3 className="text-sm font-serif text-[#0A261D]">Sales Brief</h3>
        </div>
        <button
          type="button"
          onClick={() => handleCopy(brief.summaryText, 'summary')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-[#E8D5B5] hover:border-[#0A261D] bg-[#FBF9F5] text-[11px] font-mono text-[#0A261D] cursor-pointer transition-colors"
        >
          {copiedKey === 'summary' ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span className="text-emerald-800">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
              <span>Copy Summary</span>
            </>
          )}
        </button>
      </div>

      {/* Key Fields Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-[#4A4D53]">
        <div>
          <strong className="text-[#121316]">Product:</strong> {brief.sku} — {brief.productName}
        </div>
        <div>
          <strong className="text-[#121316]">Quantity:</strong>{' '}
          {brief.quantity || <span className="text-amber-800 italic">Not specified</span>}
        </div>
        <div>
          <strong className="text-[#121316]">Material:</strong>{' '}
          {brief.material || <span className="text-amber-800 italic">Not specified</span>}
        </div>
        <div>
          <strong className="text-[#121316]">Branding:</strong>{' '}
          {brief.branding || <span className="text-amber-800 italic">Not specified</span>}
        </div>
        <div>
          <strong className="text-[#121316]">Dimensions:</strong>{' '}
          {brief.dimensions || <span className="text-amber-800 italic">Not specified</span>}
        </div>
        <div>
          <strong className="text-[#121316]">Deadline:</strong>{' '}
          {brief.deadline || <span className="text-amber-800 italic">Not specified</span>}
        </div>
      </div>

      {/* Missing Specifications Notice */}
      {brief.missingSpecs.length > 0 && (
        <div className="p-2.5 rounded-sm bg-amber-50 border border-amber-200 text-amber-950 text-[11px] flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-mono uppercase tracking-wider font-semibold text-amber-900 mr-1.5">
              Missing Specs:
            </span>
            <span>{brief.missingSpecs.join(', ')}</span>
          </div>
        </div>
      )}

      {/* Editable Follow-Up Reply Draft */}
      <div className="space-y-2 pt-2 border-t border-[#E8D5B5]/70">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`sales-reply-${brief.ref}`}
            className="font-mono uppercase text-[10px] tracking-wider text-[#5A5D64]"
          >
            Editable Follow-Up Reply Draft (Manual Copy Only)
          </label>
          <button
            type="button"
            onClick={() => setReplyDraft(brief.defaultReply)}
            className="inline-flex items-center gap-1 text-[10px] font-mono text-[#8C6F34] hover:text-[#0A261D] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset Draft</span>
          </button>
        </div>

        <textarea
          id={`sales-reply-${brief.ref}`}
          rows={6}
          value={replyDraft}
          onChange={(e) => setReplyDraft(e.target.value)}
          className="w-full px-3 py-2 bg-[#FBF9F5] border border-[#E8D5B5] rounded-sm text-xs font-sans text-[#121316] leading-relaxed focus:outline-none focus:border-[#0A261D]"
        />

        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-mono text-[#737373]">
            Never auto-sent — copy and review before replying.
          </span>
          <button
            type="button"
            onClick={() => handleCopy(replyDraft, 'reply')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#0A261D] hover:bg-[#164E3D] text-[#FBF9F5] text-[11px] font-mono cursor-pointer transition-colors shrink-0"
          >
            {copiedKey === 'reply' ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
                <span>Copy Reply</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
