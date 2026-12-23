import { products } from '../../data/products.js';

/**
 * Resolve verified product URL and photograph from master catalogue.
 */
export function resolveProductContext(sku) {
  if (!sku || String(sku).toUpperCase() === 'BESPOKE') {
    return {
      productUrl: '/custom-manufacturing',
      productImage: '/images/categories/04-oem-manufacturing.png',
    };
  }

  const match = products.find((p) => p.sku.toUpperCase() === String(sku).toUpperCase());
  if (!match) {
    return {
      productUrl: '/products',
      productImage: '/images/products/AR-009.png',
    };
  }

  return {
    productUrl: `/products/${match.slug}`,
    productImage: match.heroImage || '/images/products/AR-001.png',
  };
}

/**
 * Generate inquiry-type-tailored, editable Email and WhatsApp drafts
 * using ONLY submitted customer and specification details.
 */
export function buildSmartLeadDrafts(rfqData, referenceNumber, projectReference) {
  const name = rfqData.contact_person || 'Team';
  const company = rfqData.company_name || 'your brand';
  const division = rfqData.division || rfqData.product_category || 'Custom Manufacturing';
  const sku = rfqData.product_sku || 'BESPOKE';
  const productName = rfqData.product_name || 'Custom Silhouette';
  const qty =
    rfqData.provisional_quantity === 'custom'
      ? rfqData.custom_quantity || 'Custom Batch'
      : `${Number(rfqData.provisional_quantity).toLocaleString('en-IN')} units`;

  const material = rfqData.material_preference || 'To be confirmed during sampling';
  const branding = rfqData.branding_requirements || 'To be confirmed';
  const hardware = rfqData.hardware_closure || 'To be confirmed';

  const emailSubject = `ARMANO Manufacturing Brief ${projectReference} — ${sku} (${company})`;

  const emailBody = [
    `Dear ${name},`,
    '',
    `Thank you for contacting ARMANO regarding ${division} for ${company}.`,
    '',
    `We have logged your Manufacturing Passport (${projectReference} / Ref: ${referenceNumber}) with the following submitted brief:`,
    `- Product: ${sku} — ${productName}`,
    `- Projected Quantity: ${qty}`,
    `- Material Direction: ${material}`,
    `- Branding: ${branding}`,
    `- Hardware / Closure: ${hardware}`,
    rfqData.dimensions ? `- Approximate Dimensions: ${rfqData.dimensions}` : null,
    rfqData.colour_preference ? `- Colour Preference: ${rfqData.colour_preference}` : null,
    '',
    `Next Steps from Our Mumbai Atelier:`,
    `1. Our production desk is reviewing your target specifications and material availability.`,
    `2. We will share physical counter-sampling timelines and a formal B2B quotation for your review.`,
    '',
    `Please reply to this email if you have a CAD tech-pack or artwork file to attach.`,
    '',
    `Warm regards,`,
    `ARMANO Manufacturing Desk`,
    `Sion-Dharavi, Mumbai | +91 8591897469`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const whatsappDraft = [
    `Hello ${name}, this is ARMANO (Mumbai Manufacturing Desk) following up on ${company}'s enquiry (${projectReference}).`,
    `Product: ${sku} — ${productName} (${division})`,
    `Estimated Qty: ${qty} | Material: ${material}`,
    `Would you like to schedule physical counter-sampling or share your tech-pack?`,
  ].join('\n');

  return {
    emailSubject,
    emailBody,
    whatsappDraft,
  };
}
