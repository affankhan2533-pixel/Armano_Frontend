'use client';

import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { InputField } from '@/components/forms/InputField';
import { SelectField } from '@/components/forms/SelectField';
import { TextareaField } from '@/components/forms/TextareaField';
import { Button } from '@/components/ui/Button';
import { products } from '@/data/products';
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
} from 'lucide-react';

const DIVISION_OPTIONS = [
  { value: 'Cosmetic & Skincare Pouches', label: 'Cosmetic & Skincare Pouches' },
  { value: 'Tote Bags & Carry-Alls', label: 'Tote Bags & Carry-Alls' },
  { value: 'Corporate & Luxury Gifting', label: 'Corporate & Luxury Gifting' },
  { value: 'Custom OEM / ODM Manufacturing', label: 'Custom OEM / ODM Manufacturing' },
];

const MATERIAL_OPTIONS = [
  { value: 'Smooth Matte PU / Vegan Leatherette', label: 'Smooth Matte PU / Vegan Leatherette' },
  { value: 'Pebble-Grain Vegan Leather', label: 'Pebble-Grain Vegan Leather' },
  { value: 'Heavyweight Cotton Canvas / Woven', label: 'Heavyweight Cotton Canvas / Woven' },
  { value: 'Quilted / Lofted Puffer', label: 'Quilted / Lofted Puffer' },
  { value: 'Velvet / Satin / Gifting Textile', label: 'Velvet / Satin / Gifting Textile' },
  { value: 'Transparent TPU / PVC Trim', label: 'Transparent TPU / PVC Trim' },
  { value: 'To Be Advised During Sampling', label: 'To Be Advised During Physical Sampling' },
];

const BRANDING_OPTIONS = [
  { value: 'Blind Debossing', label: 'Blind Debossing' },
  { value: 'Metallic Foil Stamping', label: 'Metallic Foil Stamping' },
  { value: 'Screen / Transfer Printing', label: 'Screen / Transfer Printing' },
  { value: 'Woven / Metal Logo Plaque', label: 'Woven Label / Metal Logo Plaque' },
  { value: 'Unbranded / Plain', label: 'Unbranded / Plain Finish' },
  { value: 'Multiple / To Be Confirmed', label: 'Multiple / To Be Confirmed' },
];

const HARDWARE_OPTIONS = [
  { value: 'Champagne Gold Coil Zipper & Puller', label: 'Champagne Gold Coil Zipper & Puller' },
  { value: 'Brushed Nickel Metal Zipper', label: 'Brushed Nickel Metal Zipper' },
  { value: 'Dyed-to-Match Nylon Coil', label: 'Dyed-to-Match Nylon Coil' },
  { value: 'Dual-Slider Wrap-Around Closure', label: 'Dual-Slider Wrap-Around Closure' },
  { value: 'Magnetic Snap / Drawstring', label: 'Magnetic Snap / Drawstring' },
  { value: 'Custom Tooling Puller', label: 'Custom Tooling Puller (Subject to MOQ)' },
];

const quantityOptions = [
  { value: '10000', label: '10,000 Units (Provisional Tier)' },
  { value: '20000', label: '20,000 Units (Provisional Tier)' },
  { value: '50000', label: '50,000 Units (Provisional Tier)' },
  { value: 'custom', label: 'Other Volume / Custom Batch Size' },
];

/**
 * ARMANO MANUFACTURING DESK — Guided Three-Stage B2B RFQ Experience
 * Stage 1: Select Your Product (Division, SKU or Bespoke)
 * Stage 2: Define Requirements (Material, Dimensions, Colour, Branding, Hardware, Quantity)
 * Stage 3: Business Contact & Pre-Submission Summary (Privacy + Optional Marketing Consent)
 *
 * Privacy Rule: Does NOT secretly save incomplete form entries or track keystrokes.
 */
export function RFQForm() {
  const searchParams = useSearchParams();
  const paramSku = searchParams.get('sku') || '';
  const paramProduct = searchParams.get('product') || '';

  const [step, setStep] = useState(1);

  // Stage 1 State
  const [userSku, setUserSku] = useState(null);
  const selectedSku = userSku !== null ? userSku : paramSku;
  const matchedProduct = products.find((p) => p.sku === selectedSku);
  const [division, setDivision] = useState(
    matchedProduct?.categoryName || 'Cosmetic & Skincare Pouches'
  );

  // Stage 2 State
  const [materialPreference, setMaterialPreference] = useState('Smooth Matte PU / Vegan Leatherette');
  const [dimensions, setDimensions] = useState('');
  const [colourPreference, setColourPreference] = useState('');
  const [brandingRequirements, setBrandingRequirements] = useState('Blind Debossing');
  const [hardwareClosure, setHardwareClosure] = useState('Champagne Gold Coil Zipper & Puller');
  const [selectedScale, setSelectedScale] = useState('10000');
  const [customQuantity, setCustomQuantity] = useState('');

  // Stage 3 State
  const [contactPerson, setContactPerson] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  // Lifecycle States
  const [status, setStatus] = useState('idle');
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [submissionResult, setSubmissionResult] = useState(null);

  // Turnstile
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileContainerRef = useRef(null);
  const turnstileWidgetIdRef = useRef(null);

  const activeProductName = matchedProduct
    ? (matchedProduct.workingName || matchedProduct.name || matchedProduct.title)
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

  // Sync division automatically when SKU changes
  const handleSkuChange = (val) => {
    setUserSku(val);
    const prod = products.find((p) => p.sku === val);
    if (prod?.categoryName) {
      setDivision(prod.categoryName);
    } else if (val === 'BESPOKE') {
      setDivision('Custom OEM / ODM Manufacturing');
    }
    setFieldErrors((prev) => ({ ...prev, product_sku: '' }));
  };

  // Initialize Turnstile when reaching Stage 3
  useEffect(() => {
    if (step !== 3) return;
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
    return errors;
  };

  const validateStage2 = () => {
    const errors = {};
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
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'submitting') return;

    setGeneralError('');
    const errs = { ...validateStage1(), ...validateStage2(), ...validateStage3() };
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setStatus('submitting');

    const payload = {
      contact_person: contactPerson.trim(),
      company_name: companyName.trim(),
      business_email: businessEmail.trim().toLowerCase(),
      phone_number: phoneNumber.trim(),
      division,
      product_sku: selectedSku,
      material_preference: materialPreference,
      dimensions: dimensions.trim(),
      colour_preference: colourPreference.trim(),
      branding_requirements: brandingRequirements,
      hardware_closure: hardwareClosure,
      provisional_quantity: selectedScale,
      custom_quantity: selectedScale === 'custom' ? customQuantity.trim() : null,
      customisation_requirements: notes.trim() || null,
      privacy_consent: privacyConsent,
      marketing_consent: marketingConsent,
      whatsapp_consent: whatsappConsent,
      website: honeypot,
      turnstile_token: turnstileToken || 'TEST_PASS_TOKEN',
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
              Guided Manufacturing Brief
            </h2>
          </div>
          <span className="text-xs font-mono text-[#5A5D64] bg-[#F3EFE6] px-3 py-1 rounded-xs border border-[#E8D5B5]">
            Stage {step} of 3
          </span>
        </div>

        {/* Stepper Indicators */}
        <ol className="grid grid-cols-3 gap-2 text-[11px] font-mono uppercase tracking-wider">
          {[
            { num: 1, title: '1. Product' },
            { num: 2, title: '2. Specifications' },
            { num: 3, title: '3. Contact & Review' },
          ].map((item) => (
            <li key={item.num}>
              <button
                type="button"
                onClick={() => {
                  if (item.num < step) setStep(item.num);
                }}
                disabled={item.num > step}
                className={`w-full py-2 px-2.5 rounded-xs border text-center transition-colors ${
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
            onChange={(e) => setDivision(e.target.value)}
            options={DIVISION_OPTIONS}
            required
          />

          <SelectField
            label="Select Catalogue SKU or Custom Enquiry"
            name="product_sku"
            value={selectedSku}
            onChange={(e) => handleSkuChange(e.target.value)}
            options={skuOptions}
            placeholder="Select catalogue SKU (AR-001 – AR-013) or Bespoke..."
            error={fieldErrors.product_sku}
            required
          />

          <div className="pt-2 flex justify-end">
            <Button type="button" variant="primary" size="md" icon={ArrowRight} onClick={handleNext}>
              Continue to Requirements
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 2 — DEFINE REQUIREMENTS */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <SelectField
              label="Material Preference"
              name="material_preference"
              value={materialPreference}
              onChange={(e) => setMaterialPreference(e.target.value)}
              options={MATERIAL_OPTIONS}
            />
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
            <SelectField
              label="Branding Requirements"
              name="branding_requirements"
              value={brandingRequirements}
              onChange={(e) => setBrandingRequirements(e.target.value)}
              options={BRANDING_OPTIONS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <SelectField
              label="Hardware & Closure"
              name="hardware_closure"
              value={hardwareClosure}
              onChange={(e) => setHardwareClosure(e.target.value)}
              options={HARDWARE_OPTIONS}
            />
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

          <div className="pt-2 flex items-center justify-between gap-3">
            <Button type="button" variant="outline" size="md" icon={ArrowLeft} iconPosition="left" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button type="button" variant="primary" size="md" icon={ArrowRight} onClick={handleNext}>
              Review &amp; Contact
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 3 — BUSINESS CONTACT & SUMMARY */}
      {step === 3 && (
        <div className="space-y-6">
          {/* Pre-Submission Summary */}
          <div className="p-4 rounded-sm bg-[#FBF9F5] border border-[#E8D5B5] space-y-2 text-xs">
            <div className="flex items-center justify-between border-b border-[#E8D5B5]/70 pb-2">
              <span className="font-mono uppercase tracking-wider text-[#0A261D] font-semibold flex items-center gap-1.5">
                <ClipboardList className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
                Manufacturing Brief Summary
              </span>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-[11px] font-mono text-[#8C6F34] hover:underline cursor-pointer"
              >
                Edit Specs
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[#4A4D53] pt-1">
              <div><strong className="text-[#121316]">Division:</strong> {division}</div>
              <div><strong className="text-[#121316]">Product:</strong> {selectedSku}</div>
              <div><strong className="text-[#121316]">Material:</strong> {materialPreference}</div>
              <div><strong className="text-[#121316]">Branding:</strong> {brandingRequirements}</div>
              <div><strong className="text-[#121316]">Hardware:</strong> {hardwareClosure}</div>
              <div>
                <strong className="text-[#121316]">Quantity:</strong>{' '}
                {selectedScale === 'custom' ? customQuantity : `${Number(selectedScale).toLocaleString()} units`}
              </div>
              {dimensions && <div><strong className="text-[#121316]">Dimensions:</strong> {dimensions}</div>}
              {colourPreference && <div><strong className="text-[#121316]">Colour:</strong> {colourPreference}</div>}
            </div>
          </div>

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
            placeholder="Share target delivery timeline, lining requirements, or tech-pack notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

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
            <Button type="button" variant="outline" size="md" icon={ArrowLeft} iconPosition="left" onClick={() => setStep(2)}>
              Back
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={status === 'submitting'}
              icon={status === 'submitting' ? Loader2 : ArrowRight}
              className={status === 'submitting' ? '[&_svg]:animate-spin' : ''}
            >
              {status === 'submitting' ? 'Recording Brief...' : 'Submit Manufacturing Brief'}
            </Button>
          </div>

          <p className="text-[11px] text-[#5A5D64] text-center flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8C6F34]" aria-hidden="true" />
            <span>Direct factory review • No automated keystroke tracking or draft harvesting</span>
          </p>
        </div>
      )}
    </form>
  );
}
