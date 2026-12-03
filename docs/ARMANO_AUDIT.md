# ARMANO — Complete Project Audit Report (Phase 0)

**Audit Date:** 2026-12-03  
**Recovery Point:** Git tag `v9.0-pre-transformation` created on both `frontend` and `backend` repositories.

---

## Executive Summary

| Area | Current State | Status |
| :--- | :--- | :--- |
| **Frontend Framework** | Next.js 16.4.6 (App Router, React 19.3.1, JavaScript, Tailwind CSS 4) | Working |
| **Backend Architecture** | Dual setup: Next.js `/api/enquiry` + standalone Node `http` server (`backend/src/index.js`) | Partially Functional |
| **Database** | Supabase PostgreSQL migrations (`rfq_enquiries`, `rfq_rate_limits`) | Schema Partial (needs execution + new tables) |
| **Product Catalogue** | Static JS array (`AR-001` to `AR-013` in `src/data/products.js`) | Working (not DB-backed) |
| **RFQ Submission** | Single-page `RFQForm.jsx` with Turnstile, validation, rate limit, Supabase insert | Working (needs 3-stage Manufacturing Desk) |
| **Admin Dashboard (`/admin`)** | Does not exist | Missing (Critical) |
| **Analytics & Consent** | Placeholder `.gitkeep` folders (`src/features/analytics`, `src/features/consent`) | Visual / Unimplemented |
| **Legal Pages** | Draft shells at `/privacy-policy`, `/terms-and-conditions`, `/cookie-policy`, `/returns-and-refunds` | Draft Shells (`/returns-refund-policy` missing) |

---

## Findings by Severity

### Critical

1. **Missing Admin Dashboard & Authentication (`/admin`)**
   - **Observation:** No `/admin` route, login endpoint, password hashing, HTTP-only session cookie, RBAC, or admin audit log exists anywhere in `frontend` or `backend`.
   - **Impact:** Factory owner cannot manage enquiries, Manufacturing Passports, products, or business settings.
2. **Missing Database Tables for Full B2B Platform**
   - **Observation:** Only `rfq_enquiries` (`20261102_001`) and `rfq_rate_limits` (`20261102_002`) exist in `backend/supabase/migrations/`. There are no tables for `admins`, `products`, `categories`, `manufacturing_projects` (Passports), `internal_notes`, `consent_records`, or `admin_audit_events`.
   - **Impact:** Product catalogue is hardcoded in `src/data/products.js`; enquiries have no project lifecycle, notes, or revision history.
3. **Production `/api/enquiry` HTTP 500 on Unmigrated DB**
   - **Observation:** `frontend/src/app/api/enquiry/route.js` returns HTTP `500` (`PERSISTENCE_FAILED`) if the Supabase `rfq_enquiries` table has not been created yet, without clear diagnostic guidance.

### High

4. **No Guided Three-Stage RFQ ("ARMANO Manufacturing Desk")**
   - **Observation:** `RFQForm.jsx` is a single flat form. It lacks the 3-stage guided flow (Stage 1: Select Product/Division/Custom, Stage 2: Material/Dimensions/Colour/Branding/Hardware/Qty, Stage 3: Contact + Privacy + Separate Marketing Consent + Pre-submit Summary).
5. **Missing `/returns-refund-policy` Route**
   - **Observation:** Existing route is `/returns-and-refunds`, whereas Phase 7 requires `/returns-refund-policy` with the full 11-section B2B draft policy.
6. **Cookie & Consent Management Unimplemented**
   - **Observation:** `src/features/consent/` only contains `.gitkeep`. There is no consent banner, preference modal, or persistent consent record storage.
7. **Analytics Separation Missing**
   - **Observation:** `src/features/analytics/` only contains `.gitkeep`. No privacy-preserving aggregate page-view/product-visit tracking exists.
8. **Homepage Identity & Navigation Alignment**
   - **Observation:** Current `Header.jsx` has `Manufacturing Divisions`, `Catalogue`, `About`, `Contact`, `Request a Quote`. Phase 2 requires: `Manufacturing`, `Catalogue`, `Materials & Customisation`, `Our Factory`, `Contact`, `Request a Quote`, plus the `"Custom Bags & Pouches. Manufactured for Your Brand."` hero, Material Library, and updated 4-stage Manufacturing Process.

### Medium

9. **Legal Pages Need Complete B2B & Indian Statutory Review Alignment**
   - **Observation:** Existing legal pages are short 80-line draft shells (`[PROPOSED SPECIFICATION / DRAFT SHELL]`). They need structured sections for DPDP Act 2023 (explicitly noting commencement/rule status), IT Act, B2B Terms, exact Cookie Audit, and owner-verified placeholders.
10. **Product Catalogue Commercial Fields**
    - **Observation:** `products.js` lacks explicit editable fields for MOQ, sampling availability, production lead time, closure type, and material options in a unified DB/admin-editable structure (missing values must remain clearly marked for owner confirmation).
11. **Dual Backend / Frontend API Duplication**
    - **Observation:** Both `frontend/src/app/api/enquiry/route.js` and `backend/src/routes/enquiry.js` implement RFQ handling independently. Shared validation/business logic should remain consistent.

### Low

12. **WebGL Context Loss Warning on Mobile Emulation**
    - **Observation:** `Hero3DCanvas.jsx` logs `WebGL context lost, awaiting restoration...` in constrained/emulated environments. A cleaner image-led hero (as specified in Phase 2: real product photograph on the right, avoiding overloaded 3D scenes) improves LCP, eliminates WebGL context loss, and ensures consistent luxury presentation.
13. **Accessibility Audit Needed (WCAG 2.2 AA)**
    - **Observation:** Needs systematic verification of skip links, heading hierarchy, focus-visible rings, ARIA live regions for form errors, and touch target sizes (`>= 44x44px`).

---

## Feature Classification

- **Working:** Next.js App Router pages, static catalogue (`AR-001`–`AR-013`), Turnstile verification, server-side input validation & XSS escaping (`validation.js`), HMAC-SHA-256 rate limiter (`rateLimiter.js`), Resend email gate (`email.js`), `brandRegistry.js` zero-trust trademark guard.
- **Partially Functional:** Supabase persistence (requires running migrations + new schema tables), Legal pages (draft shells exist, need full content & `/returns-refund-policy`), Navigation (needs updated Phase 2 links).
- **Visual / Placeholder Only:** `src/features/analytics/` (`.gitkeep`), `src/features/consent/` (`.gitkeep`), `/admin` (missing), Manufacturing Passport (missing).
