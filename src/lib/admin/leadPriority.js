/**
 * Deterministic, transparent B2B lead prioritisation helper.
 * Based strictly on available quantity, deadline proximity, and specification completeness.
 * Zero AI APIs, zero external calls, graceful handling of missing/older enquiry fields.
 */

function parseQuantityNumber(raw) {
  if (!raw) return null;
  const cleaned = String(raw).replace(/,/g, '');
  const match = cleaned.match(/\d+/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function parseDeadlineDaysAway(project) {
  let raw = project?.target_deadline ? String(project.target_deadline).trim() : '';
  if (!raw) {
    const notes = String(project?.technical_requirements || project?.customisation_requirements || '');
    const m = notes.match(/Target Deadline:\s*([^\n\r]+)/i);
    raw = m ? m[1].trim() : '';
  }
  if (!raw) return { raw: '', daysAway: null };

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return { raw, daysAway: null };
  }
  const now = new Date();
  const diffMs = parsed.getTime() - now.getTime();
  const daysAway = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return { raw, daysAway };
}

export function evaluateLeadPriority(project = {}) {
  const quantityRaw =
    project?.estimated_quantity ||
    project?.custom_quantity ||
    project?.provisional_quantity ||
    '';
  const qtyNum = parseQuantityNumber(quantityRaw);

  const hasQuantity = Boolean(String(quantityRaw).trim());
  const hasMaterial = Boolean(String(project?.material_preference || '').trim());
  const hasBranding = Boolean(String(project?.branding_requirements || '').trim());
  const hasDimensions = Boolean(String(project?.dimensions || '').trim());
  const { raw: deadlineRaw, daysAway } = parseDeadlineDaysAway(project);
  const hasDeadline = Boolean(deadlineRaw);

  const corePresent = [hasQuantity, hasMaterial, hasBranding, hasDimensions].filter(Boolean).length;
  const totalPresent = corePresent + (hasDeadline ? 1 : 0);

  const missing = [
    !hasQuantity && 'quantity',
    !hasMaterial && 'material',
    !hasBranding && 'branding',
    !hasDimensions && 'dimensions',
    !hasDeadline && 'deadline',
  ].filter(Boolean);

  // Rule 1: Needs Details — missing quantity or 2+ missing core specs
  if (!hasQuantity || corePresent <= 2) {
    return {
      level: 'Needs Details',
      rank: 1,
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      reasons: [`Missing: ${missing.slice(0, 3).join(', ')}`],
      completeness: `${totalPresent}/5 specs`,
    };
  }

  // Rule 2: High — large quantity (>= 20,000), urgent deadline (<= 30 days), or complete specs + >= 10,000
  const highReasons = [];
  if (qtyNum !== null && qtyNum >= 20000) {
    highReasons.push(`High volume (${qtyNum.toLocaleString('en-IN')} units)`);
  }
  if (daysAway !== null && daysAway <= 30) {
    highReasons.push(
      daysAway < 0 ? 'Deadline passed / urgent' : `Deadline in ${daysAway} day${daysAway === 1 ? '' : 's'}`
    );
  }
  if (totalPresent >= 4 && qtyNum !== null && qtyNum >= 10000 && highReasons.length === 0) {
    highReasons.push(`Complete brief (${totalPresent}/5 specs) • ${qtyNum.toLocaleString('en-IN')} units`);
  }

  if (highReasons.length > 0) {
    return {
      level: 'High',
      rank: 3,
      badgeClass: 'bg-[#0A261D] text-[#FBF9F5] border-[#C5A059]/70',
      reasons: highReasons,
      completeness: `${totalPresent}/5 specs`,
    };
  }

  // Rule 3: Medium — usable core specs, standard/unquantified volume or flexible deadline
  const mediumReasons = [];
  if (qtyNum !== null) {
    mediumReasons.push(`Standard volume (${qtyNum.toLocaleString('en-IN')} units)`);
  } else {
    mediumReasons.push('Custom quantity provided');
  }
  if (hasDeadline && daysAway !== null && daysAway > 30) {
    mediumReasons.push(`Flexible deadline (${daysAway}d)`);
  } else if (!hasDeadline) {
    mediumReasons.push('No deadline set');
  }

  return {
    level: 'Medium',
    rank: 2,
    badgeClass: 'bg-[#F3EFE6] text-[#0A261D] border-[#C5A059]/50',
    reasons: mediumReasons,
    completeness: `${totalPresent}/5 specs`,
  };
}
