'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Upload, RotateCcw, Trash2, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const DEFAULT_PLACEMENT = {
  size: 28, // percentage of preview width
  x: 50,    // center X %
  y: 52,    // center Y %
  opacity: 85,
};

/**
 * Browser-only Brand Logo Placement Preview
 * - Validates PNG/JPG/WebP and <= 5 MB
 * - Processes strictly in-memory via URL.createObjectURL (never uploaded or stored)
 * - Supports sliders + drag-to-position, Reset, Remove, and pre-filled RFQ handoff
 */
export function BrandLogoPreview({ sku, productName, productImage }) {
  const [logoUrl, setLogoUrl] = useState(null);
  const [logoName, setLogoName] = useState('');
  const [error, setError] = useState('');
  const [placement, setPlacement] = useState(DEFAULT_PLACEMENT);
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef(null);
  const fileInputRef = useRef(null);
  const prevUrlRef = useRef(null);

  // Cleanly revoke object URLs on replace / unmount
  useEffect(() => {
    const previous = prevUrlRef.current;
    prevUrlRef.current = logoUrl;
    if (previous && previous !== logoUrl) {
      URL.revokeObjectURL(previous);
    }
  }, [logoUrl]);

  useEffect(() => {
    return () => {
      if (prevUrlRef.current) {
        URL.revokeObjectURL(prevUrlRef.current);
      }
    };
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Invalid file format. Please upload a PNG, JPG, or WebP image.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError('File is too large. Maximum allowed logo size is 5 MB.');
      e.target.value = '';
      return;
    }

    setError('');
    const objectUrl = URL.createObjectURL(file);
    setLogoUrl(objectUrl);
    setLogoName(file.name);
    setPlacement(DEFAULT_PLACEMENT);
  };

  const handleRemove = () => {
    setLogoUrl(null);
    setLogoName('');
    setError('');
    setPlacement(DEFAULT_PLACEMENT);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleReset = () => {
    setPlacement(DEFAULT_PLACEMENT);
  };

  const updateFromPointer = (clientX, clientY) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nextX = Math.min(85, Math.max(15, ((clientX - rect.left) / rect.width) * 100));
    const nextY = Math.min(85, Math.max(15, ((clientY - rect.top) / rect.height) * 100));
    setPlacement((prev) => ({
      ...prev,
      x: Math.round(nextX),
      y: Math.round(nextY),
    }));
  };

  const brandingSummary = logoUrl
    ? `Logo placement preference (illustrative preview): ${placement.size}% width, X:${placement.x}% Y:${placement.y}%, opacity ${placement.opacity}%. (Customer will supply vector artwork during sampling.)`
    : `Branding placement enquiry for ${sku} (custom artwork to be supplied during sampling).`;

  const rfqHref = `/contact?sku=${encodeURIComponent(sku)}&product=${encodeURIComponent(
    productName
  )}&brandingNote=${encodeURIComponent(brandingSummary)}#rfq`;

  return (
    <section
      aria-label="Brand Logo Placement Preview"
      className="rounded-2xl bg-white border border-[#E8DED0] shadow-[0_6px_28px_-10px_rgba(16,53,44,0.08)] overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 sm:px-7 py-4 sm:py-5 bg-[#FBF9F5] border-b border-[#E8DED0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6F34] block font-semibold">
            Browser-Only Visualiser • Illustrative Preview
          </span>
          <h2 className="text-xl sm:text-2xl font-serif text-[#10352C] font-normal mt-0.5">
            Brand Logo Placement Preview
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#5A5D64] bg-white px-3 py-1 rounded-full border border-[#E8DED0] self-start sm:self-center">
          <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
          <span>Never uploaded or stored</span>
        </span>
      </div>

      <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Preview Stage */}
        <div className="lg:col-span-7 space-y-2.5">
          <div
            ref={stageRef}
            onPointerMove={(e) => {
              if (isDragging) updateFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => setIsDragging(false)}
            onPointerLeave={() => setIsDragging(false)}
            className="relative w-full aspect-[4/3] bg-white rounded-xl border border-[#E8DED0] overflow-hidden select-none touch-none"
          >
            {/* Base Product Photograph */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={productImage}
              alt={`${productName} (${sku}) logo placement preview`}
              draggable={false}
              className="w-full h-full object-contain p-4 pointer-events-none"
            />

            {/* Uploaded Logo Overlay (strictly local object URL) */}
            {logoUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={logoUrl}
                alt="Illustrative brand logo overlay"
                draggable={false}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                  updateFromPointer(e.clientX, e.clientY);
                }}
                style={{
                  position: 'absolute',
                  left: `${placement.x}%`,
                  top: `${placement.y}%`,
                  width: `${placement.size}%`,
                  opacity: placement.opacity / 100,
                  transform: 'translate(-50%, -50%)',
                }}
                className="max-w-[65%] h-auto cursor-grab active:cursor-grabbing object-contain drop-shadow-xs"
              />
            )}

            {/* Empty State Hint */}
            {!logoUrl && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#FBF9F5]/95 border border-[#E8DED0] text-[11px] font-mono text-[#5A5D64] whitespace-nowrap">
                Upload a logo to preview placement
              </div>
            )}
          </div>

          <p className="text-[11px] text-[#737373] leading-relaxed">
            <strong>Illustrative preview only:</strong> Processing runs locally in your browser; no logo file is uploaded or stored on our servers. Final logo method, scale, and positioning are confirmed during physical counter-sampling.
          </p>
        </div>

        {/* Controls Panel */}
        <div className="lg:col-span-5 space-y-5">
          {/* File Upload */}
          <div className="space-y-2">
            <label
              htmlFor={`logo-upload-${sku}`}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-sm border border-dashed border-[#C5A059] bg-[#FBF9F5] hover:bg-[#F3EFE6] text-xs font-mono uppercase tracking-wider text-[#10352C] cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4 text-[#C5A059]" aria-hidden="true" />
              <span>{logoUrl ? 'Replace Logo (PNG / JPG / WebP)' : 'Upload Logo (PNG / JPG / WebP)'}</span>
            </label>
            <input
              ref={fileInputRef}
              id={`logo-upload-${sku}`}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />
            <p className="text-[11px] font-mono text-[#737373]">
              Accepted: PNG, JPG, WebP • Max 5 MB • Transparent PNG recommended
            </p>
            {logoName && !error && (
              <p className="text-[11px] font-mono text-[#10352C] truncate">
                Loaded locally: <span className="font-semibold">{logoName}</span>
              </p>
            )}
            {error && (
              <div role="alert" className="p-2.5 rounded-sm bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Placement Sliders */}
          <div className={`space-y-3.5 transition-opacity ${logoUrl ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono text-[#10352C]">
                <label htmlFor={`logo-size-${sku}`}>Size</label>
                <span>{placement.size}%</span>
              </div>
              <input
                id={`logo-size-${sku}`}
                type="range"
                min={10}
                max={60}
                value={placement.size}
                onChange={(e) => setPlacement((p) => ({ ...p, size: Number(e.target.value) }))}
                className="w-full accent-[#10352C] cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-[#10352C]">
                  <label htmlFor={`logo-x-${sku}`}>Horizontal</label>
                  <span>{placement.x}%</span>
                </div>
                <input
                  id={`logo-x-${sku}`}
                  type="range"
                  min={15}
                  max={85}
                  value={placement.x}
                  onChange={(e) => setPlacement((p) => ({ ...p, x: Number(e.target.value) }))}
                  className="w-full accent-[#10352C] cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-[#10352C]">
                  <label htmlFor={`logo-y-${sku}`}>Vertical</label>
                  <span>{placement.y}%</span>
                </div>
                <input
                  id={`logo-y-${sku}`}
                  type="range"
                  min={15}
                  max={85}
                  value={placement.y}
                  onChange={(e) => setPlacement((p) => ({ ...p, y: Number(e.target.value) }))}
                  className="w-full accent-[#10352C] cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono text-[#10352C]">
                <label htmlFor={`logo-opacity-${sku}`}>Opacity</label>
                <span>{placement.opacity}%</span>
              </div>
              <input
                id={`logo-opacity-${sku}`}
                type="range"
                min={20}
                max={100}
                value={placement.opacity}
                onChange={(e) => setPlacement((p) => ({ ...p, opacity: Number(e.target.value) }))}
                className="w-full accent-[#10352C] cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-[#E2D7C7] hover:border-[#10352C] bg-white text-xs font-mono text-[#10352C] cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-[#E2D7C7] hover:border-red-300 bg-white text-xs font-mono text-[#5A5D64] hover:text-red-700 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>

          {/* Pre-filled Smart RFQ Handoff */}
          <div className="pt-3 border-t border-[#E8DED0]">
            <Link
              href={rfqHref}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-sm bg-[#10352C] hover:bg-[#164E3D] text-[#F7F4EF] text-sm font-medium transition-colors shadow-xs"
            >
              <span>Request Quote with Preferences</span>
              <ArrowRight className="w-4 h-4 text-[#C5A059]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
