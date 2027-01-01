'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { InputField } from '@/components/forms/InputField';
import { SelectField } from '@/components/forms/SelectField';
import { TextareaField } from '@/components/forms/TextareaField';
import { Button } from '@/components/ui/Button';
import {
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  ArrowRight,
  Phone,
  ShieldCheck,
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
};

function toOptions(list = []) {
  return [
    ...list.map((item) => ({ value: item, label: item })),
    { value: CUSTOM_VALUE, label: 'Other / Specify Custom...' },
  ];
}

export function CustomDesignForm({ initialDropdownOptions = FALLBACK_DROPDOWNS }) {
  const dropdowns = {
    divisions: initialDropdownOptions?.divisions?.length ? initialDropdownOptions.divisions : FALLBACK_DROPDOWNS.divisions,
    materials: initialDropdownOptions?.materials?.length ? initialDropdownOptions.materials : FALLBACK_DROPDOWNS.materials,
    branding: initialDropdownOptions?.branding?.length ? initialDropdownOptions.branding : FALLBACK_DROPDOWNS.branding,
    hardware: initialDropdownOptions?.hardware?.length ? initialDropdownOptions.hardware : FALLBACK_DROPDOWNS.hardware,
  };

  const [designTitle, setDesignTitle] = useState('');
  const [category, setCategory] = useState(dropdowns.divisions[0] || '');
  const [customCategory, setCustomCategory] = useState('');
  const [material, setMaterial] = useState(dropdowns.materials[0] || '');
  const [customMaterial, setCustomMaterial] = useState('');
  const [branding, setBranding] = useState(dropdowns.branding[0] || '');
  const [customBranding, setCustomBranding] = useState('');
  const [hardware, setHardware] = useState(dropdowns.hardware[0] || '');
  const [customHardware, setCustomHardware] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [colourPreference, setColourPreference] = useState('');
  const [estimatedQuantity, setEstimatedQuantity] = useState('');
  const [designDescription, setDesignDescription] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);

  const [contactPerson, setContactPerson] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [status, setStatus] = useState('idle');
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [submissionResult, setSubmissionResult] = useState(null);

  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileRef = useRef(null);
  const turnstileWidgetRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!siteKey || typeof window === 'undefined') return;

    const renderWidget = () => {
      if (window.turnstile && turnstileRef.current && turnstileWidgetRef.current === null) {
        try {
          turnstileWidgetRef.current = window.turnstile.render(turnstileRef.current, {
            sitekey: siteKey,
            callback: (token) => setTurnstileToken(token),
            'error-callback': () => setTurnstileToken(''),
            'expired-callback': () => setTurnstileToken(''),
            theme: 'light',
          });
        } catch {
          // ignore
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
    }
  }, []);

  const handleFilesChange = (e) => {
    const incoming = Array.from(e.target.files || []);
    const combined = [...selectedFiles, ...incoming].slice(0, 3);
    const oversized = combined.find((f) => f.size > 5 * 1024 * 1024);
    if (oversized) {
      setGeneralError(`"${oversized.name}" exceeds the 5 MB per-file size limit.`);
      return;
    }
    setGeneralError('');
    setSelectedFiles(combined);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'submitting') return;

    setGeneralError('');
    const errs = {};
    if (designTitle.trim().length < 3) errs.design_title = 'Design title is required (min 3 characters).';
    if (designDescription.trim().length < 15) {
      errs.design_description = 'Please describe your custom design (min 15 characters).';
    }
    if (!estimatedQuantity.trim()) errs.estimated_quantity = 'Please enter estimated batch quantity.';
    if (contactPerson.trim().length < 2) errs.contact_person = 'Contact name is required.';
    if (companyName.trim().length < 2) errs.company_name = 'Company or brand name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail.trim())) {
      errs.business_email = 'Please provide a valid email address.';
    }
    if ((phoneNumber.match(/\d/g) || []).length < 7) {
      errs.phone_number = 'Please provide a valid phone or WhatsApp number.';
    }
    if (!privacyConsent) {
      errs.privacy_consent = 'Consent to the Privacy Policy is required.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !turnstileToken) {
      setGeneralError('Please complete the Cloudflare Turnstile verification check.');
      return;
    }

    setFieldErrors({});
    setStatus('submitting');

    const fd = new FormData();
    fd.append('design_title', designTitle.trim());
    fd.append('product_category', category === CUSTOM_VALUE ? customCategory.trim() || 'Custom Design' : category);
    fd.append('material_preference', material === CUSTOM_VALUE ? customMaterial.trim() : material);
    fd.append('branding_requirements', branding === CUSTOM_VALUE ? customBranding.trim() : branding);
    fd.append('hardware_closure', hardware === CUSTOM_VALUE ? customHardware.trim() : hardware);
    fd.append('dimensions', dimensions.trim());
    fd.append('colour_preference', colourPreference.trim());
    fd.append('estimated_quantity', estimatedQuantity.trim());
    fd.append('design_description', designDescription.trim());
    fd.append('contact_person', contactPerson.trim());
    fd.append('company_name', companyName.trim());
    fd.append('business_email', businessEmail.trim().toLowerCase());
    fd.append('phone_number', phoneNumber.trim());
    fd.append('privacy_consent', String(privacyConsent));
    fd.append('marketing_consent', String(marketingConsent));
    fd.append('website', honeypot);
    fd.append('turnstile_token', turnstileToken || (process.env.NODE_ENV !== 'production' ? 'TEST_PASS_TOKEN' : ''));

    for (const file of selectedFiles) {
      fd.append('files', file);
    }

    try {
      const res = await fetch('/api/custom-design', {
        method: 'POST',
        body: fd,
      });
      const result = await res.json();

      if (!res.ok || !result.success) {
        setStatus('error');
        if (result.errors) setFieldErrors(result.errors);
        setGeneralError(result.error || 'Unable to submit custom design brief.');
        return;
      }

      setStatus('success');
      setSubmissionResult(result);
    } catch {
      setStatus('error');
      setGeneralError('Network error submitting your design. Please try again or call +91 8591897469.');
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
            Custom Design Brief Recorded
          </span>
          <h3 className="text-2xl sm:text-3xl font-serif text-[#0A261D]">
            Design Received by Manufacturing Desk
          </h3>
          <p className="text-sm text-[#4A4D53] max-w-md mx-auto leading-relaxed">
            {submissionResult.message}
          </p>
        </div>

        <div className="p-5 bg-[#FBF9F5] rounded-sm border border-[#E8D5B5] max-w-md mx-auto text-left space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-[#5A5D64] font-mono">Design Reference</span>
            <span className="font-mono font-bold text-[#0A261D]">{submissionResult.reference}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5A5D64] font-mono">Passport ID</span>
            <span className="font-mono font-bold text-[#8C6F34]">{submissionResult.projectReference}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5A5D64] font-mono">Design Files Attached</span>
            <span className="font-mono font-semibold text-[#121316]">{submissionResult.attachmentCount} file(s)</span>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setStatus('idle');
              setSubmissionResult(null);
              setDesignTitle('');
              setDesignDescription('');
              setSelectedFiles([]);
              setPrivacyConsent(false);
            }}
          >
            Submit Another Design
          </Button>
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
    <form onSubmit={handleSubmit} className="p-6 sm:p-10 rounded-sm bg-white border border-[#E8D5B5] shadow-sm space-y-6" noValidate>
      <div className="border-b border-[#E8D5B5]/80 pb-4">
        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#8C6F34] block font-semibold">
          Bespoke OEM / ODM Fabrication
        </span>
        <h2 className="text-2xl font-serif text-[#0A261D] mt-0.5">
          Share Your Custom Design &amp; Specifications
        </h2>
      </div>

      {generalError && (
        <div role="alert" className="p-4 rounded-sm bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <p className="font-medium">{generalError}</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <InputField
          label="Design / Project Name"
          name="design_title"
          placeholder="e.g., Signature Quilted Travel Vanity Case"
          value={designTitle}
          onChange={(e) => {
            setDesignTitle(e.target.value);
            setFieldErrors((prev) => ({ ...prev, design_title: '' }));
          }}
          error={fieldErrors.design_title}
          required
        />
        <div className="space-y-3">
          <SelectField
            label="Product Category"
            name="product_category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={toOptions(dropdowns.divisions)}
          />
          {category === CUSTOM_VALUE && (
            <InputField
              label="Specify Custom Category"
              name="custom_category"
              placeholder="e.g., Structured Brush Roll"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="space-y-3">
          <SelectField
            label="Preferred Material"
            name="material_preference"
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            options={toOptions(dropdowns.materials)}
          />
          {material === CUSTOM_VALUE && (
            <InputField
              label="Specify Custom Material"
              name="custom_material"
              placeholder="e.g., Washed Linen 340 GSM"
              value={customMaterial}
              onChange={(e) => setCustomMaterial(e.target.value)}
            />
          )}
        </div>
        <InputField
          label="Target Dimensions (Optional)"
          name="dimensions"
          placeholder="e.g., 240 × 160 × 95 mm"
          value={dimensions}
          onChange={(e) => setDimensions(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="space-y-3">
          <SelectField
            label="Branding Treatment"
            name="branding_requirements"
            value={branding}
            onChange={(e) => setBranding(e.target.value)}
            options={toOptions(dropdowns.branding)}
          />
          {branding === CUSTOM_VALUE && (
            <InputField
              label="Specify Custom Branding"
              name="custom_branding"
              placeholder="e.g., Metal Enamel Pin"
              value={customBranding}
              onChange={(e) => setCustomBranding(e.target.value)}
            />
          )}
        </div>

        <div className="space-y-3">
          <SelectField
            label="Hardware & Closure"
            name="hardware_closure"
            value={hardware}
            onChange={(e) => setHardware(e.target.value)}
            options={toOptions(dropdowns.hardware)}
          />
          {hardware === CUSTOM_VALUE && (
            <InputField
              label="Specify Custom Hardware"
              name="custom_hardware"
              placeholder="e.g., Matte Black Zipper"
              value={customHardware}
              onChange={(e) => setCustomHardware(e.target.value)}
            />
          )}
        </div>

        <InputField
          label="Colour / Pantone Shade (Optional)"
          name="colour_preference"
          placeholder="e.g., Pantone 7536 C"
          value={colourPreference}
          onChange={(e) => setColourPreference(e.target.value)}
        />
      </div>

      <InputField
        label="Estimated Batch Quantity"
        name="estimated_quantity"
        placeholder="e.g., 5,000 units or 10,000 – 25,000 units"
        value={estimatedQuantity}
        onChange={(e) => {
          setEstimatedQuantity(e.target.value);
          setFieldErrors((prev) => ({ ...prev, estimated_quantity: '' }));
        }}
        error={fieldErrors.estimated_quantity}
        required
      />

      <TextareaField
        label="Detailed Design Description & Construction Notes"
        name="design_description"
        rows={5}
        placeholder="Describe compartments, pockets, lining, piping, strap length, weight requirements, and any reference construction details..."
        value={designDescription}
        onChange={(e) => {
          setDesignDescription(e.target.value);
          setFieldErrors((prev) => ({ ...prev, design_description: '' }));
        }}
        error={fieldErrors.design_description}
        required
      />

      {/* Design Upload Box */}
      <div className="space-y-3">
        <label className="block text-xs font-mono uppercase tracking-wider text-[#10352C] font-semibold">
          Upload Design Sketch, Reference Photo, or Tech-Pack PDF (Up to 3 files, 5 MB each)
        </label>
        <div className="p-5 border-2 border-dashed border-[#C5A059]/60 bg-[#FBF9F5] rounded-sm text-center space-y-2">
          <Upload className="w-6 h-6 text-[#8C6F34] mx-auto" aria-hidden="true" />
          <p className="text-xs text-[#4A4D53]">
            Accepted formats: <strong>PNG, JPG, WEBP, PDF</strong> (Max 5 MB per file)
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
            onChange={handleFilesChange}
            className="hidden"
            id="design-files-input"
          />
          <label
            htmlFor="design-files-input"
            className="inline-block px-4 py-2 bg-[#0A261D] text-[#FBF9F5] text-xs font-mono uppercase tracking-wider rounded-xs cursor-pointer hover:bg-[#164E3D]"
          >
            Select Design Files
          </label>
        </div>

        {selectedFiles.length > 0 && (
          <ul className="space-y-2">
            {selectedFiles.map((file, idx) => (
              <li
                key={`${file.name}-${idx}`}
                className="flex items-center justify-between p-2.5 bg-[#F3EFE6]/70 border border-[#E8D5B5] rounded-xs text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-[#8C6F34] shrink-0" />
                  <span className="font-medium text-[#0A261D] truncate">{file.name}</span>
                  <span className="font-mono text-[#5A5D64] text-[11px]">
                    ({(file.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeFile(idx)}
                  aria-label={`Remove ${file.name}`}
                  className="p-1 text-[#5A5D64] hover:text-red-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Honeypot */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="design_website_hp">Website</label>
        <input
          id="design_website_hp"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      {/* Client Contact Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-3 border-t border-[#E8D5B5]">
        <InputField
          label="Your Name"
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

      <div className="space-y-3 pt-2 border-t border-[#E8D5B5]">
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
            <Link href="/privacy-policy" target="_blank" className="text-[#0A261D] underline font-semibold">
              Privacy Policy
            </Link>{' '}
            and consent to ARMANO reviewing my custom design files and preparing a quotation.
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
            checked={marketingConsent}
            onChange={(e) => setMarketingConsent(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#0A261D] rounded-xs shrink-0"
          />
          <span>Optional: Receive occasional updates on ARMANO materials and manufacturing capabilities.</span>
        </label>
      </div>

      {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
        <div className="pt-1">
          <div ref={turnstileRef} className="min-h-[65px]" />
        </div>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={status === 'submitting'}
        icon={status === 'submitting' ? Loader2 : ArrowRight}
        className={`w-full ${status === 'submitting' ? '[&_svg]:animate-spin' : ''}`}
      >
        {status === 'submitting' ? 'Uploading Design & Sending...' : 'Send Custom Design to ARMANO Desk'}
      </Button>

      <p className="text-[11px] text-[#5A5D64] text-center flex items-center justify-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-[#8C6F34]" aria-hidden="true" />
        <span>All client sketches and tech-packs are stored securely and treated as strictly confidential.</span>
      </p>
    </form>
  );
}
