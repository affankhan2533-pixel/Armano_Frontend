'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Heart, Check } from 'lucide-react';

function canUsePointerEffects() {
  if (typeof window === 'undefined') return false;
  try {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    return !reduced && !coarse;
  } catch {
    return false;
  }
}

/**
 * 6. Magnetic Button — subtle pointer attraction (±4px) on desktop primary CTAs
 * Zero layout shift; auto-disabled on touch devices & reduced motion.
 */
export function MagneticButton({ children, className = '', strength = 0.16 }) {
  const ref = useRef(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e) => {
    if (!canUsePointerEffects() || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    const clamp = (v) => Math.max(-5, Math.min(5, v));
    setOffset({ x: clamp(dx), y: clamp(dy) });
  };

  const handleLeave = () => setOffset({ x: 0, y: 0 });

  return (
    <span
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition:
          offset.x === 0 && offset.y === 0
            ? 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'transform 80ms ease-out',
      }}
      className={`inline-flex ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * 8. Velocity Tilt — gentle 3D card tilt during pointer movement (±3.5 deg max)
 * Auto-disabled on touch devices & reduced motion; never causes layout shift.
 */
export function VelocityTiltCard({ children, className = '' }) {
  const ref = useRef(null);
  const [transform, setTransform] = useState('');

  const handleMove = (e) => {
    if (!canUsePointerEffects() || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    const rotY = px * 5.2;
    const rotX = -py * 4.4;
    setTransform(`perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(0)`);
  };

  const handleLeave = () => setTransform('');

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: transform || 'perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0)',
        transition: transform ? 'transform 110ms ease-out' : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: transform ? 'transform' : 'auto',
      }}
      className={className}
    >
      {children}
    </div>
  );
}

/**
 * 10. Liquid Heart — animated favourite toggle for product cards
 */
export function LiquidHeartButton({ sku, label, isFavourite, onToggle }) {
  const [burstKey, setBurstKey] = useState(0);

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isFavourite) {
      setBurstKey((k) => k + 1);
    }
    onToggle(sku);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isFavourite}
      aria-label={isFavourite ? `Remove ${label} from saved list` : `Save ${label}`}
      title={isFavourite ? 'Saved' : 'Save silhouette'}
      className={`relative w-9 h-9 rounded-full border backdrop-blur-xs flex items-center justify-center cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] ${
        isFavourite
          ? 'bg-[#10352C] border-[#C5A059] text-[#C5A059] shadow-xs'
          : 'bg-white/90 border-[#E8DED0] text-[#5A5D64] hover:border-[#C5A059] hover:text-[#10352C]'
      }`}
    >
      {burstKey > 0 && isFavourite && (
        <span
          key={burstKey}
          aria-hidden="true"
          className="heart-ring-burst absolute inset-0 rounded-full border border-[#C5A059] pointer-events-none"
        />
      )}
      <Heart
        className={`w-4 h-4 transition-colors ${isFavourite ? 'fill-[#C5A059] heart-liquid-pop' : ''}`}
        aria-hidden="true"
      />
    </button>
  );
}

/**
 * 4. Toggle Squash — pill switch with subtle spring squash/stretch motion
 */
export function SquashToggle({ checked, onChange, label, id, disabled = false }) {
  const [hasInteracted, setHasInteracted] = useState(false);

  const toggle = () => {
    if (disabled) return;
    setHasInteracted(true);
    onChange(!checked);
  };

  const thumbClass = hasInteracted
    ? checked
      ? 'toggle-thumb-on'
      : 'toggle-thumb-off'
    : checked
    ? 'translate-x-[18px]'
    : 'translate-x-0';

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={toggle}
      className={`relative inline-flex h-6 w-10.5 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] disabled:opacity-50 disabled:cursor-not-allowed ${
        checked
          ? 'bg-[#0A261D] border-[#C5A059]/70'
          : 'bg-[#E8DED0]/80 border-[#D6C7B2]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-4.5 w-4.5 rounded-full shadow-xs ${
          checked ? 'bg-[#C5A059]' : 'bg-white'
        } ${thumbClass}`}
      />
    </button>
  );
}

/**
 * 9. Hold to Confirm — optional hold progress for consequential admin actions
 * Always provides an accessible click/keyboard confirmation alternative.
 */
export function HoldToConfirmButton({
  label = 'Hold to Confirm',
  doneLabel = 'Confirmed',
  onConfirm,
  disabled = false,
  holdMs = 850,
  className = '',
}) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [justDone, setJustDone] = useState(false);
  const rafRef = useRef(null);
  const startRef = useRef(0);

  const stopHold = useCallback(() => {
    setHolding(false);
    setProgress(0);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => stopHold, [stopHold]);

  const fireConfirm = useCallback(() => {
    stopHold();
    setJustDone(true);
    window.setTimeout(() => setJustDone(false), 1200);
    onConfirm?.();
  }, [onConfirm, stopHold]);

  const startHold = () => {
    if (disabled || holding) return;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, (elapsed / holdMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        fireConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onPointerDown={startHold}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        className={`relative overflow-hidden inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-[#0A261D] text-[#FBF9F5] font-mono uppercase text-[11px] cursor-pointer select-none disabled:opacity-50 ${className}`}
      >
        <span
          aria-hidden="true"
          style={{ width: `${progress}%` }}
          className="absolute inset-y-0 left-0 bg-[#C5A059]/45 transition-[width] duration-75 motion-reduce:transition-none pointer-events-none"
        />
        <span className="relative z-10 inline-flex items-center gap-1.5">
          {justDone ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
              <span>{doneLabel}</span>
            </>
          ) : (
            <span>{holding ? 'Keep holding…' : label}</span>
          )}
        </span>
      </button>

      {/* Accessible keyboard / single-click alternative */}
      <button
        type="button"
        disabled={disabled}
        onClick={fireConfirm}
        className="text-[10.5px] font-mono underline text-[#0A261D] hover:text-[#8C6F34] cursor-pointer disabled:opacity-50"
      >
        Confirm via click
      </button>
    </div>
  );
}
