'use client';

import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { InputField } from '@/components/forms/InputField';
import { SelectField } from '@/components/forms/SelectField';
import { TextareaField } from '@/components/forms/TextareaField';
import { Button } from '@/components/ui/Button';
import { products as fallbackProducts } from '@/data/products';
import { trackConsentGatedEvent } from '@/lib/analytics/trackEvent';
import {
  CheckCircle2,
  FileText,
  X,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Phone,
  ArrowRight,
  ArrowLeft,
  ClipboardList,
  Copy,
  Check,
  Upload,
} from 'lucide-react';

const CUSTOM_VALUE = '__custom__';

const FALLBACK_DROPDOWNS = {
  divisions: [
    'Cosmetic & Skincare Pouches',
    'Tote Bags & Carry-Alls',
    'Corporate & Luxury Gifting',
    'Custom OEM / ODM Manufacturing',
  ],
  materials: [
    'Smooth Matte PU / Vegan Leatherette',
    'Pebble-Grain Vegan Leather',
    'Heavyweight Cotton Canvas / Woven',
    'Quilted / Lofted Puffer',
    'Velvet / Satin / Gifting Textile',
    'Transparent TPU / PVC Trim',
    'To Be Advised During Physical Sampling',
  ],
  branding: [
    'Blind Debossing',
    'Metallic Foil Stamping',
    'Screen / Transfer Printing',
    'Woven Label / Metal Logo Plaque',
    'Unbranded / Plain Finish',
    'Multiple / To Be Confirmed',
  ],
  hardware: [
    'Champagne Gold Coil Zipper & Puller',
    'Brushed Nickel Metal Zipper',
    'Dyed-to-Match Nylon Coil',
    'Dual-Slider Wrap-Around Closure',
    'Magnetic Snap / Drawstring',
    'Custom Tooling Puller (Subject to MOQ)',
  ],
  quantities: ['10000', '20000', '50000'],
};

function toSelectOptions(list = [], includeCustom = true) {
  const mapped = list.map((item) => ({ value: item, label: item }));
  if (includeCustom) {
    mapped.push({ value: CUSTOM_VALUE, label: 'Other / Specify Custom...' });
  }
  return mapped;
}

export function RFQForm({ initialProducts = fallbackProducts, initialDropdownOptions = FALLBACK_DROPDOWNS }) {
  const products = Array.isArray(initialProducts) && initialProducts.length > 0 ? initialProducts : fallbackProducts;
  const dropdowns = {
    divisions: initialDropdownOptions?.divisions?.length ? initialDropdownOptions.divisions : FALLBACK_DROPDOWNS.divisions,
    materials: initialDropdownOptions?.materials?.length ? initialDropdownOptions.materials : FALLBACK_DROPDOWNS.materials,
    branding: initialDropdownOptions?.branding?.length ? initialDropdownOptions.branding : FALLBACK_DROPDOWNS.branding,
    hardware: initialDropdownOptions?.hardware?.length ? initialDropdownOptions.hardware : FALLBACK_DROPDOWNS.hardware,
    quantities: initialDropdownOptions?.quantities?.length ? initialDropdownOptions.quantities : FALLBACK_DROPDOWNS.quantities,
  };

  const divisionOptions = toSelectOptions(dropdowns.divisions, true);
  const materialOptions = toSelectOptions(dropdowns.materials, true);
  const brandingOptions = toSelectOptions(dropdowns.branding, true);
  const hardwareOptions = toSelectOptions(dropdowns.hardware, true);
  const quantityOptions = [
    ...dropdowns.quantities.map((q) => ({
      value: String(q),
      label: /^\d+$/.test(String(q)) ? `${Number(q).toLocaleString()} Units (Provisional Tier)` : String(q),
    })),
    { value: 'custom', label: 'Other Volume / Custom Batch Size' },
  ];

  const searchParams = useSearchParams();
  const paramSku = searchParams.get('sku') || '';
  const paramProduct = searchParams.get('product') || '';
  const paramBrandingNote = searchParams.get('brandingNote') || '';

  const [step, setStep] = useState(1);

  // Stage 1 State
  const [userSku, setUserSku] = useState(null);
  const selectedSku = userSku !== null ? userSku : paramSku;
  const matchedProduct = products.find((p) => p.sku === selectedSku);
  const [division, setDivision] = useState(
    matchedProduct?.categoryName || dropdowns.divisions[0] || 'Cosmetic & Skincare Pouches'
  );
  const [customDivision, setCustomDivision] = useState('');

  // Stage 2 State
  const [materialPreference, setMaterialPreference] = useState(dropdowns.materials[0] || '');
  const [customMaterial, setCustomMaterial] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [colourPreference, setColourPreference] = useState('');
  const [brandingRequirements, setBrandingRequirements] = useState(dropdowns.branding[0] || '');
  const [customBranding, setCustomBranding] = useState('');
  const [hardwareClosure, setHardwareClosure] = useState(dropdowns.hardware[0] || '');
  const [customHardware, setCustomHardware] = useState('');
  const [selectedScale, setSelectedScale] = useState(dropdowns.quantities[0] || '10000');
  const [customQuantity, setCustomQuantity] = useState('');
  const [targetDeadline, setTargetDeadline] = useState('');

  // Stage 3 State
  const [contactPerson, setContactPerson] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [notes, setNotes] = useState(paramBrandingNote);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  // Lifecycle States
  const [status, setStatus] = useState('idle');
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [submissionResult, setSubmissionResult] = useState(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Turnstile
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileContainerRef = useRef(null);
  const turnstileWidgetIdRef = useRef(null);

  const effectiveDivision = division === CUSTOM_VALUE ? customDivision.trim() : division;
  const effectiveMaterial = materialPreference === CUSTOM_VALUE ? customMaterial.trim() : materialPreference;
  const effectiveBranding = brandingRequirements === CUSTOM_VALUE ? customBranding.trim() : brandingRequirements;
  const effectiveHardware = hardwareClosure === CUSTOM_VALUE ? customHardware.trim() : hardwareClosure;

  const activeProductName = matchedProduct
    ? matchedProduct.workingName || matchedProduct.name || matchedProduct.title
    : selectedSku === 'BESPOKE'
    ? 'Bespoke Custom Silhouette (From Client Tech-Pack)'
    : selectedSku === paramSku
    ? paramProduct
    : '';

  const skuOptions = [
    ...products.map((p) => ({
      value: p.sku,
      label: `${p.sku}: ${p.workingName || p.name || p.title}`,
    })),
    { value: 'BESPOKE', label: 'Bespoke Custom Silhouette (From Client Tech-Pack)' },
  ];

  const handleSkuChange = (val) => {
    setUserSku(val);
    const prod = products.find((p) => p.sku === val);
    if (prod?.categoryName) {
      setDivision(dropdowns.divisions.includes(prod.categoryName) ? prod.categoryName : CUSTOM_VALUE);
      if (!dropdowns.divisions.includes(prod.categoryName)) {
        setCustomDivision(prod.categoryName);
      }
    } else if (val === 'BESPOKE') {
      const oem = dropdowns.divisions.find((d) => d.toLowerCase().includes('oem')) || dropdowns.divisions[0];
      setDivision(oem || CUSTOM_VALUE);
    }
    setFieldErrors((prev) => ({ ...prev, product_sku: '' }));
  };

  // Initialize Turnstile when reaching Stage 4 (Review & Submit)
  useEffect(() => {
    if (step !== 4) return;
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!siteKey || typeof window === 'undefined') return;

    const renderWidget = () => {
      if (window.turnstile && turnstileContainerRef.current && turnstileWidgetIdRef.current === null) {
        try {
          const id = window.turnstile.render(turnstileContainerRef.current, {
            sitekey: siteKey,
            callback: (token) => {
              setTurnstileToken(token);
              setFieldErrors((prev) => ({ ...prev, turnstile: '' }));
            },
            'error-callback': () => setTurnstileToken(''),
            'expired-callback': () => setTurnstileToken(''),
            theme: 'light',
          });
          turnstileWidgetIdRef.current = id;
        } catch {
          // ignore duplicate render
        }
      }
    };

    if (window.turnstile) {
      renderWidget();
    } else if (!document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]')) {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = renderWidget;
      document.head.appendChild(script);
    } else {
      const interval = setInterval(() => {
        if (window.turnstile) {
          clearInterval(interval);
          renderWidget();
        }
      }, 250);
      return () => clearInterval(interval);
    }
  }, [step]);

  const validateStage1 = () => {
    const errors = {};
    if (!selectedSku) {
      errors.product_sku = 'Please select a catalogue SKU or Bespoke Custom Silhouette.';
    }
    if (division === CUSTOM_VALUE && !customDivision.trim()) {
      errors.custom_division = 'Please specify your custom division or product type.';
    }
    return errors;
  };

  const validateStage2 = () => {
    const errors = {};
    if (materialPreference === CUSTOM_VALUE && !customMaterial.trim()) {
      errors.custom_material = 'Please specify your preferred material.';
    }
    if (brandingRequirements === CUSTOM_VALUE && !customBranding.trim()) {
      errors.custom_branding = 'Please specify your branding requirement.';
    }
    if (hardwareClosure === CUSTOM_VALUE && !customHardware.trim()) {
      errors.custom_hardware = 'Please specify your hardware or closure preference.';
    }
    if (selectedScale === 'custom' && !customQuantity.trim()) {
      errors.custom_quantity = 'Please specify your projected batch quantity or programme scope.';
    }
    return errors;
  };

  const validateStage3 = () => {
    const errors = {};
    if (!contactPerson.trim() || contactPerson.trim().length < 2) {
      errors.contact_person = 'Contact person name is required (min 2 characters).';
    }
    if (!companyName.trim() || companyName.trim().length < 2) {
      errors.company_name = 'Company or brand name is required.';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!businessEmail.trim() || !emailRegex.test(businessEmail.trim())) {
      errors.business_email = 'Please provide a valid business email address.';
    }
    const digitCount = (phoneNumber.match(/\d/g) || []).length;
    if (!phoneNumber.trim() || digitCount < 7) {
      errors.phone_number = 'Please provide a valid phone or WhatsApp number with country code.';
    }
    return errors;
  };

  const validateStage4 = () => {
    const errors = {};
    if (!privacyConsent) {
      errors.privacy_consent = 'Acknowledgement of the Privacy Policy is required to submit your quotation request.';
    }
    return errors;
  };

  const handleNext = () => {
    setGeneralError('');
    if (step === 1) {
      const errs = validateStage1();
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }
      setFieldErrors({});
      trackConsentGatedEvent({
        event_type: 'rfq_started',
        path: '/contact',
        product_sku: selectedSku || null,
      });
      setStep(2);
    } else if (step === 2) {
      const errs = validateStage2();
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }
      setFieldErrors({});
      setStep(3);
    } else if (step === 3) {
      const errs = validateStage3();
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }
      setFieldErrors({});
      setStep(4);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'submitting') return;

    setGeneralError('');
    const errs = {
      ...validateStage1(),
      ...validateStage2(),
      ...validateStage3(),
      ...validateStage4(),
    };
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      if (errs.product_sku) setStep(1);
      else if (errs.custom_quantity) setStep(2);
      else if (errs.contact_person || errs.company_name || errs.business_email || errs.phone_number) setStep(3);
      return;
    }

    const siteKeyConfigured = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
    if (siteKeyConfigured && !turnstileToken) {
      setFieldErrors({ turnstile: 'Please complete the security verification check before submitting.' });
      setGeneralError('Please complete the Cloudflare Turnstile verification before submitting.');
      return;
    }

    setFieldErrors({});
    setStatus('submitting');

    const combinedNotes = [
      targetDeadline ? `Target Deadline: ${targetDeadline}` : '',
      notes.trim(),
    ]
      .filter(Boolean)
      .join('\n');

    const isStandardTier = ['10000', '20000', '50000', 'custom'].includes(String(selectedScale));
    const payload = {
      contact_person: contactPerson.trim(),
      company_name: companyName.trim(),
      business_email: businessEmail.trim().toLowerCase(),
      phone_number: phoneNumber.trim(),
      division: effectiveDivision || 'Cosmetic & Skincare Pouches',
      product_sku: selectedSku,
      material_preference: effectiveMaterial,
      dimensions: dimensions.trim(),
      colour_preference: colourPreference.trim(),
      branding_requirements: effectiveBranding,
      hardware_closure: effectiveHardware,
      provisional_quantity: isStandardTier ? String(selectedScale) : 'custom',
      custom_quantity:
        selectedScale === 'custom'
          ? customQuantity.trim()
          : !isStandardTier
          ? String(selectedScale)
          : null,
      customisation_requirements: combinedNotes || null,
      privacy_consent: privacyConsent,
      marketing_consent: marketingConsent,
      whatsapp_consent: whatsappConsent,
      website: honeypot,
      turnstile_token: turnstileToken || (process.env.NODE_ENV !== 'production' ? 'TEST_PASS_TOKEN' : ''),
    };

    try {
      const response = await fetch('/api/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        setStatus('error');
        if (result.errors) {
          setFieldErrors(result.errors);
          setGeneralError(result.error || 'Please review the highlighted errors below.');
        } else {
          setGeneralError(
            result.error || 'Unable to record quotation request. Please call our Mumbai factory desk directly.'
          );
        }
        if (window.turnstile && turnstileWidgetIdRef.current !== null) {
          try {
            window.turnstile.reset(turnstileWidgetIdRef.current);
          } catch {
            // ignore
          }
        }
        return;
      }

      setStatus('success');
      setSubmissionResult(result);
      trackConsentGatedEvent({
        event_type: 'rfq_submitted',
        path: '/contact',
        product_sku: result.productSku || selectedSku || null,
      });
    } catch {
      setStatus('error');
      setGeneralError(
        'Network connection interrupted. Please verify your internet connection or call our Mumbai desk directly at +91 8591897469.'
      );
    }
  };

  if (status === 'success' && submissionResult) {
    return (
      <div className="p-8 sm:p-10 rounded-sm bg-white border border-[#C5A059]/60 shadow-lg text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-[#0A261D]/10 text-[#0A261D] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8 text-[#0A261D]" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#8C6F34] block font-semibold">
            ARMANO Manufacturing Passport Created
          </span>
          <h3 className="text-2xl sm:text-3xl font-serif text-[#0A261D]">
            Quotation Brief Recorded
          </h3>
          <p className="text-sm text-[#4A4D53] max-w-md mx-auto leading-relaxed">
            {submissionResult.message}
          </p>
        </div>

        <div className="p-5 bg-[#FBF9F5] rounded-sm border border-[#E8D5B5] max-w-md mx-auto text-left space-y-2.5 text-xs">
          <div className="flex justify-between items-center pb-2 border-b border-[#E8D5B5]/70">
            <span className="text-[#5A5D64] font-mono">Enquiry Reference</span>
            <span className="font-mono font-bold text-[#0A261D]">{submissionResult.reference}</span>
          </div>
          {submissionResult.projectReference && (
            <div className="flex justify-between items-center pb-2 border-b border-[#E8D5B5]/70">
              <span className="text-[#5A5D64] font-mono">Passport ID</span>
              <span className="font-mono font-bold text-[#8C6F34]">{submissionResult.projectReference}</span>
            </div>
          )}
          <div className="flex justify-between items-center">
            <span className="text-[#5A5D64] font-mono">Target Product</span>
            <span className="font-medium text-[#121316] text-right">
              {submissionResult.productSku} — {submissionResult.productName}
            </span>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setStatus('idle');
              setSubmissionResult(null);
              setStep(1);
              setNotes('');
              setPrivacyConsent(false);
              setMarketingConsent(false);
              setWhatsappConsent(false);
            }}
          >
            Submit Another Brief
          </Button>
          {whatsappConsent && (
            <a
              href={`https://wa.me/918591897469?text=${encodeURIComponent(
                `Hello ARMANO, I just submitted ${submissionResult.projectReference || submissionResult.reference} for ${submissionResult.productSku} (${companyName}).`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs font-mono bg-[#0A261D] text-[#FBF9F5] hover:bg-[#164E3D] px-4 py-2.5 rounded-sm"
            >
              <span>Continue on WhatsApp</span>
            </a>
          )}
          <a
            href="tel:+918591897469"
            className="inline-flex items-center gap-2 text-xs font-mono text-[#0A261D] hover:text-[#8C6F34] px-4 py-2.5 border border-[#E8D5B5] rounded-sm"
          >
            <Phone className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
            <span>+91 8591897469</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="p-6 sm:p-10 rounded-sm bg-white border border-[#E8D5B5] shadow-sm space-y-7"
      noValidate
    >
      {/* Desk Header & 3-Stage Stepper */}
      <div className="border-b border-[#E8D5B5]/80 pb-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#8C6F34] block font-semibold">
              ARMANO Manufacturing Desk
            </span>
            <h2 className="text-2xl font-serif text-[#0A261D] mt-0.5">
              Smart RFQ Builder
            </h2>
          </div>
          <span className="text-xs font-mono text-[#5A5D64] bg-[#F3EFE6] px-3 py-1 rounded-xs border border-[#E8D5B5]">
            Step {step} of 4
          </span>
        </div>

        {/* 4-Step Progress Bar */}
        <div className="h-1 w-full bg-[#F3EFE6] rounded-full overflow-hidden" aria-hidden="true">
          <div
            className="h-full bg-[#C5A059] transition-all duration-300 ease-out"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>

        {/* Stepper Indicators */}
        <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] sm:text-[11px] font-mono uppercase tracking-wider">
          {[
            { num: 1, title: '1. Product' },
            { num: 2, title: '2. Specs' },
            { num: 3, title: '3. Contact' },
            { num: 4, title: '4. Review' },
          ].map((item) => (
            <li key={item.num}>
              <button
                type="button"
                onClick={() => {
                  if (item.num < step) setStep(item.num);
                }}
                disabled={item.num > step}
                className={`w-full py-2 px-2 rounded-xs border text-center transition-colors ${
                  step === item.num
                    ? 'bg-[#0A261D] text-[#FBF9F5] border-[#0A261D] font-semibold'
                    : item.num < step
                    ? 'bg-[#F3EFE6] text-[#0A261D] border-[#C5A059]/60 cursor-pointer hover:bg-[#E8D5B5]/40'
                    : 'bg-[#FBF9F5] text-[#5A5D64] border-[#E8D5B5]/70 opacity-70 cursor-not-allowed'
                }`}
              >
                {item.title}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {/* General Error Banner */}
      {generalError && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded-sm bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-3"
        >
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed font-medium">{generalError}</p>
        </div>
      )}

      {/* Pre-selected SKU Context Pill */}
      {selectedSku && (
        <div className="p-3.5 rounded-sm bg-[#F3EFE6]/70 border border-[#C5A059]/40 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-[#8C6F34] shrink-0" aria-hidden="true" />
            <div className="truncate">
              <span className="font-mono font-semibold text-[#0A261D] mr-2">{selectedSku}</span>
              <span className="text-[#4A4D53] truncate">{activeProductName}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleSkuChange('')}
            className="text-[#5A5D64] hover:text-[#0A261D] p-1 rounded-sm"
            aria-label="Clear selected SKU"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* STAGE 1 — SELECT YOUR PRODUCT */}
      {step === 1 && (
        <div className="space-y-5">
          <SelectField
            label="Manufacturing Division"
            name="division"
            value={division}
            onChange={(e) => {
              setDivision(e.target.value);
              setFieldErrors((prev) => ({ ...prev, custom_division: '' }));
            }}
            options={divisionOptions}
            required
          />

          {division === CUSTOM_VALUE && (
            <InputField
              label="Specify Custom Division / Product Line"
              name="custom_division"
              placeholder="e.g., Insulated Cosmetic Travel Cases"
              value={customDivision}
              onChange={(e) => setCustomDivision(e.target.value)}
              error={fieldErrors.custom_division}
              required
            />
          )}

          <SelectField
            label="Select Catalogue SKU or Custom Enquiry"
            name="product_sku"
            value={selectedSku}
            onChange={(e) => handleSkuChange(e.target.value)}
            options={skuOptions}
            placeholder="Select catalogue SKU or Bespoke..."
            error={fieldErrors.product_sku}
            required
          />

          {matchedProduct?.heroImage && (
            <div className="p-3.5 rounded-sm bg-[#FBF9F5] border border-[#E8D5B5] flex items-center gap-4">
              <div className="relative w-16 h-16 rounded-xs bg-white border border-[#E8D5B5]/70 overflow-hidden shrink-0">
                <Image
                  src={matchedProduct.heroImage}
                  alt={activeProductName || matchedProduct.sku}
                  fill
                  sizes="64px"
                  className="object-contain p-1"
                />
              </div>
              <div className="min-w-0 space-y-0.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#8C6F34] block font-semibold">
                  {matchedProduct.sku} • {matchedProduct.categoryName || effectiveDivision}
                </span>
                <p className="text-sm font-serif text-[#0A261D] truncate">{activeProductName}</p>
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-sm bg-[#FBF9F5] border border-[#E8D5B5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5">
              <Upload className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong className="text-[#0A261D] block">Have your own design sketch or tech-pack?</strong>
                <span className="text-[#5A5D64]">Upload your artwork/PDF and description directly to our desk.</span>
              </div>
            </div>
            <Link
              href="/custom-design"
              className="inline-flex items-center gap-1.5 font-mono uppercase text-[11px] text-[#0A261D] hover:text-[#8C6F34] underline shrink-0"
            >
              <span>Share Your Design</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="button" variant="primary" size="md" icon={ArrowRight} onClick={handleNext}>
              Continue to Specifications
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 2 — DEFINE REQUIREMENTS */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-3">
              <SelectField
                label="Material Preference"
                name="material_preference"
                value={materialPreference}
                onChange={(e) => {
                  setMaterialPreference(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, custom_material: '' }));
                }}
                options={materialOptions}
              />
              {materialPreference === CUSTOM_VALUE && (
                <InputField
                  label="Specify Custom Material"
                  name="custom_material"
                  placeholder="e.g., Recycled Ripstop Nylon 420D"
                  value={customMaterial}
                  onChange={(e) => setCustomMaterial(e.target.value)}
                  error={fieldErrors.custom_material}
                  required
                />
              )}
            </div>
            <InputField
              label="Approximate Dimensions (Optional)"
              name="dimensions"
              placeholder="e.g., 220 × 140 × 80 mm"
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <InputField
              label="Colour / Shade Preference (Optional)"
              name="colour_preference"
              placeholder="e.g., Warm Ivory, Forest Green, Pantone ref"
              value={colourPreference}
              onChange={(e) => setColourPreference(e.target.value)}
            />
            <div className="space-y-3">
              <SelectField
                label="Branding Requirements"
                name="branding_requirements"
                value={brandingRequirements}
                onChange={(e) => {
                  setBrandingRequirements(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, custom_branding: '' }));
                }}
                options={brandingOptions}
              />
              {brandingRequirements === CUSTOM_VALUE && (
                <InputField
                  label="Specify Custom Branding"
                  name="custom_branding"
                  placeholder="e.g., Custom Silicone Patch + Embroidery"
                  value={customBranding}
                  onChange={(e) => setCustomBranding(e.target.value)}
                  error={fieldErrors.custom_branding}
                  required
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-3">
              <SelectField
                label="Hardware & Closure"
                name="hardware_closure"
                value={hardwareClosure}
                onChange={(e) => {
                  setHardwareClosure(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, custom_hardware: '' }));
                }}
                options={hardwareOptions}
              />
              {hardwareClosure === CUSTOM_VALUE && (
                <InputField
                  label="Specify Custom Hardware"
                  name="custom_hardware"
                  placeholder="e.g., Antique Brass YKK #5 Zipper"
                  value={customHardware}
                  onChange={(e) => setCustomHardware(e.target.value)}
                  error={fieldErrors.custom_hardware}
                  required
                />
              )}
            </div>
            <SelectField
              label="Estimated Order Quantity"
              name="provisional_quantity"
              value={selectedScale}
              onChange={(e) => {
                setSelectedScale(e.target.value);
                setFieldErrors((prev) => ({ ...prev, custom_quantity: '' }));
              }}
              options={quantityOptions}
              required
            />
          </div>

          {selectedScale === 'custom' && (
            <InputField
              label="Specify Custom Volume / Batch Scope"
              name="custom_quantity"
              placeholder="e.g., 5,000 units or 100,000+ annual programme"
              value={customQuantity}
              onChange={(e) => setCustomQuantity(e.target.value)}
              error={fieldErrors.custom_quantity}
              required
            />
          )}

          <InputField
            label="Target Delivery Deadline (Optional)"
            name="target_deadline"
            type="date"
            value={targetDeadline}
            onChange={(e) => setTargetDeadline(e.target.value)}
          />

          <div className="pt-2 flex items-center justify-between gap-3">
            <Button type="button" variant="outline" size="md" icon={ArrowLeft} iconPosition="left" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button type="button" variant="primary" size="md" icon={ArrowRight} onClick={handleNext}>
              Continue to Contact
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 3 — CUSTOMER CONTACT DETAILS */}
      {step === 3 && (
        <div className="space-y-5">
          {/* Honeypot */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="website_hp">Company Website</label>
            <input
              id="website_hp"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <InputField
              label="Contact Name"
              name="contact_person"
              placeholder="e.g., Priya Sharma"
              value={contactPerson}
              onChange={(e) => {
                setContactPerson(e.target.value);
                setFieldErrors((prev) => ({ ...prev, contact_person: '' }));
              }}
              error={fieldErrors.contact_person}
              required
            />
            <InputField
              label="Company / Brand Name"
              name="company_name"
              placeholder="e.g., Aura Botanicals Pvt Ltd"
              value={companyName}
              onChange={(e) => {
                setCompanyName(e.target.value);
                setFieldErrors((prev) => ({ ...prev, company_name: '' }));
              }}
              error={fieldErrors.company_name}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <InputField
              label="Business Email Address"
              name="business_email"
              type="email"
              placeholder="procurement@yourbrand.com"
              value={businessEmail}
              onChange={(e) => {
                setBusinessEmail(e.target.value);
                setFieldErrors((prev) => ({ ...prev, business_email: '' }));
              }}
              error={fieldErrors.business_email}
              required
            />
            <InputField
              label="Phone / WhatsApp Number"
              name="phone_number"
              type="tel"
              placeholder="+91 98XXXXXXXX"
              value={phoneNumber}
              onChange={(e) => {
                setPhoneNumber(e.target.value);
                setFieldErrors((prev) => ({ ...prev, phone_number: '' }));
              }}
              error={fieldErrors.phone_number}
              required
            />
          </div>

          <TextareaField
            label="Additional Technical Requirements (Optional)"
            name="customisation_requirements"
            rows={3}
            placeholder="Share lining requirements, packaging preferences, or tech-pack notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="pt-2 flex items-center justify-between gap-3">
            <Button type="button" variant="outline" size="md" icon={ArrowLeft} iconPosition="left" onClick={() => setStep(2)}>
              Back
            </Button>
            <Button type="button" variant="primary" size="md" icon={ArrowRight} onClick={handleNext}>
              Review Brief
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 4 — REVIEW, EDIT & SUBMIT */}
      {step === 4 && (() => {
        const quantityDisplay =
          selectedScale === 'custom'
            ? customQuantity
            : /^\d+$/.test(String(selectedScale))
            ? `${Number(selectedScale).toLocaleString('en-IN')} units`
            : String(selectedScale);
        const missingOptional = [
          !dimensions.trim() && 'Dimensions',
          !colourPreference.trim() && 'Colour / Shade',
          !targetDeadline && 'Target Deadline',
        ].filter(Boolean);
        const completedOptionalCount = 3 - missingOptional.length;
        const summaryText = [
          'ARMANO — RFQ Brief Summary',
          `Division: ${effectiveDivision}`,
          `Product: ${selectedSku}${activeProductName ? ` — ${activeProductName}` : ''}`,
          `Quantity: ${quantityDisplay}`,
          `Material: ${effectiveMaterial}`,
          `Branding: ${effectiveBranding}`,
          `Hardware: ${effectiveHardware}`,
          `Dimensions: ${dimensions.trim() || 'Not specified (to confirm during sampling)'}`,
          `Colour / Shade: ${colourPreference.trim() || 'Not specified'}`,
          `Target Deadline: ${targetDeadline || 'Flexible / not specified'}`,
          `Contact: ${contactPerson} (${companyName})`,
          `Email: ${businessEmail}`,
          `Phone: ${phoneNumber}`,
          notes.trim() ? `Notes: ${notes.trim()}` : null,
        ]
          .filter(Boolean)
          .join('\n');

        const handleCopySummary = async () => {
          try {
            await navigator.clipboard.writeText(summaryText);
            setCopiedSummary(true);
            window.setTimeout(() => setCopiedSummary(false), 2000);
          } catch {
            // fallback silently if clipboard API is unavailable
          }
        };

        return (
        <div className="space-y-6">
          {/* Quote Readiness Summary */}
          <div className="p-4 sm:p-5 rounded-sm bg-[#FBF9F5] border border-[#E8D5B5] space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8D5B5]/70 pb-3">
              <div className="space-y-0.5">
                <span className="font-mono uppercase tracking-wider text-[#0A261D] font-semibold flex items-center gap-1.5">
                  <ClipboardList className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
                  Quote Readiness Summary
                </span>
                <span className="text-[11px] font-mono text-[#5A5D64] block">
                  Required details complete • {completedOptionalCount} of 3 optional specs provided
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-[#E2D7C7] hover:border-[#10352C] bg-white text-[11px] font-mono text-[#0A261D] cursor-pointer transition-colors"
              >
                {copiedSummary ? (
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

            {missingOptional.length > 0 && (
              <div className="p-3 rounded-sm bg-amber-50/90 border border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-950">
                <div>
                  <span className="font-mono uppercase tracking-wider font-semibold text-amber-900 mr-1.5">
                    Optional missing:
                  </span>
                  <span>{missingOptional.join(', ')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="font-mono underline text-amber-900 hover:text-[#0A261D] cursor-pointer shrink-0"
                >
                  Add details
                </button>
              </div>
            )}

            {/* Product Section */}
            <div className="space-y-1.5 pb-3 border-b border-[#E8D5B5]/60">
              <div className="flex items-center justify-between">
                <span className="font-mono uppercase tracking-wider text-[10px] text-[#8C6F34] font-semibold">1. Product</span>
                <button type="button" onClick={() => setStep(1)} className="text-[11px] font-mono text-[#0A261D] hover:text-[#8C6F34] underline cursor-pointer">
                  Edit
                </button>
              </div>
              <div className="text-[#4A4D53]">
                <div><strong className="text-[#121316]">Division:</strong> {effectiveDivision}</div>
                <div><strong className="text-[#121316]">SKU:</strong> {selectedSku}{activeProductName ? ` — ${activeProductName}` : ''}</div>
              </div>
            </div>

            {/* Specifications Section */}
            <div className="space-y-1.5 pb-3 border-b border-[#E8D5B5]/60">
              <div className="flex items-center justify-between">
                <span className="font-mono uppercase tracking-wider text-[10px] text-[#8C6F34] font-semibold">2. Specifications</span>
                <button type="button" onClick={() => setStep(2)} className="text-[11px] font-mono text-[#0A261D] hover:text-[#8C6F34] underline cursor-pointer">
                  Edit
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[#4A4D53]">
                <div><strong className="text-[#121316]">Quantity:</strong> {quantityDisplay}</div>
                <div><strong className="text-[#121316]">Material:</strong> {effectiveMaterial}</div>
                <div><strong className="text-[#121316]">Branding:</strong> {effectiveBranding}</div>
                <div><strong className="text-[#121316]">Hardware:</strong> {effectiveHardware}</div>
                <div>
                  <strong className="text-[#121316]">Dimensions:</strong>{' '}
                  {dimensions.trim() ? dimensions : <span className="text-amber-800 italic">Not specified</span>}
                </div>
                <div>
                  <strong className="text-[#121316]">Deadline:</strong>{' '}
                  {targetDeadline ? targetDeadline : <span className="text-amber-800 italic">Not specified</span>}
                </div>
                <div>
                  <strong className="text-[#121316]">Colour:</strong>{' '}
                  {colourPreference.trim() ? colourPreference : <span className="text-amber-800 italic">Not specified</span>}
                </div>
              </div>
            </div>

            {/* Contact Section */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono uppercase tracking-wider text-[10px] text-[#8C6F34] font-semibold">3. Contact Details</span>
                <button type="button" onClick={() => setStep(3)} className="text-[11px] font-mono text-[#0A261D] hover:text-[#8C6F34] underline cursor-pointer">
                  Edit
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[#4A4D53]">
                <div><strong className="text-[#121316]">Name:</strong> {contactPerson}</div>
                <div><strong className="text-[#121316]">Company:</strong> {companyName}</div>
                <div><strong className="text-[#121316]">Email:</strong> {businessEmail}</div>
                <div><strong className="text-[#121316]">Phone:</strong> {phoneNumber}</div>
                {notes && <div className="sm:col-span-2 pt-1"><strong className="text-[#121316]">Notes:</strong> {notes}</div>}
              </div>
            </div>
          </div>

          {/* Separate DPDP Consent & Optional Marketing Consent */}
          <div className="space-y-3 pt-4 border-t border-[#E8D5B5]">
            <label className="flex items-start gap-3 cursor-pointer text-xs text-[#4A4D53]">
              <input
                type="checkbox"
                checked={privacyConsent}
                onChange={(e) => {
                  setPrivacyConsent(e.target.checked);
                  setFieldErrors((prev) => ({ ...prev, privacy_consent: '' }));
                }}
                className="mt-0.5 w-4 h-4 accent-[#0A261D] rounded-xs shrink-0"
              />
              <span className="leading-relaxed">
                <strong className="text-[#0A261D]">Required:</strong> I acknowledge the{' '}
                <Link href="/privacy-policy" target="_blank" className="text-[#0A261D] underline font-semibold hover:text-[#8C6F34]">
                  Privacy Policy
                </Link>{' '}
                and consent to ARMANO processing this enquiry to prepare a quotation and manufacturing brief.
              </span>
            </label>
            {fieldErrors.privacy_consent && (
              <p role="alert" className="text-xs text-red-700 font-medium pl-7">
                {fieldErrors.privacy_consent}
              </p>
            )}

            <label className="flex items-start gap-3 cursor-pointer text-xs text-[#5A5D64]">
              <input
                type="checkbox"
                checked={whatsappConsent}
                onChange={(e) => setWhatsappConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0A261D] rounded-xs shrink-0"
              />
              <span className="leading-relaxed">
                Optional: I consent to ARMANO contacting me on WhatsApp regarding this manufacturing brief and sampling updates.
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer text-xs text-[#5A5D64]">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0A261D] rounded-xs shrink-0"
              />
              <span className="leading-relaxed">
                Optional: I would like to receive occasional updates on new packaging silhouettes and material swatches from ARMANO.
              </span>
            </label>
          </div>

          {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
            <div className="pt-1">
              <div ref={turnstileContainerRef} className="min-h-[65px]" />
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <Button type="button" variant="outline" size="md" icon={ArrowLeft} iconPosition="left" onClick={() => setStep(3)}>
              Back
            </Button>

            <button
              type="submit"
              disabled={status === 'submitting'}
              aria-busy={status === 'submitting'}
              className="relative overflow-hidden inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-sm bg-[#0A261D] hover:bg-[#164E3D] text-[#FBF9F5] text-sm font-medium tracking-wide shadow-sm transition-all motion-reduce:transition-none cursor-pointer disabled:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
            >
              {status === 'submitting' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-2/3 bg-[#C5A059]/30 animate-pulse motion-reduce:animate-none pointer-events-none"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-2">
                {status === 'submitting' ? (
                  <>
                    <Loader2 className="w-4 h-4 text-[#C5A059] animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <span>Recording Brief...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Manufacturing Brief</span>
                    <ArrowRight className="w-4 h-4 text-[#C5A059]" aria-hidden="true" />
                  </>
                )}
              </span>
            </button>
          </div>

          <p className="text-[11px] text-[#5A5D64] text-center flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8C6F34]" aria-hidden="true" />
            <span>Direct factory review • No automated keystroke tracking or draft harvesting</span>
          </p>
        </div>
        );
      })()}
    </form>
  );
}
