# Implementation Plan: Fee Calculator Pro

## Overview

Transform the existing free Fee Calculator into a monetization platform with Pro subscriptions, bulk CSV processing, exports, templates, cross-marketplace comparison, fee simulation, cloud history, lead generation, affiliate links, consultation CTAs, digital product sales, and cross-sell capabilities. All Pro features are client-side with Supabase as the sole backend. Manual payment flow with admin approval.

## Tasks

- [x] 1. Database schema and project structure
  - [x] 1.1 Create Supabase migration with all tables, indexes, and RLS policies
    - Create migration file in `supabase/migrations/` with all tables: `pro_subscriptions`, `subscription_requests`, `fee_templates`, `calculation_history`, `fee_calculator_leads`, `fee_calculator_products`, `fee_calculator_cross_sell`, `fee_calculator_affiliates`, `fee_calculator_analytics`
    - Include all indexes, constraints, CHECK constraints, and RLS policies as defined in the design
    - Create the `subscription-proofs` storage bucket with authenticated write and public read policies
    - _Requirements: 1.1, 1.2, 2.1, 4.1, 7.1, 8.2, 9.1, 11.5, 12.5, 13.2, 14.4_

  - [x] 1.2 Create feature directory structure, TypeScript interfaces, and shared types
    - Create `src/features/fee-calculator-pro/` directory with subdirectories: `components/`, `hooks/`, `services/`, `workers/`, `types/`, `utils/`
    - Define all TypeScript interfaces in `src/features/fee-calculator-pro/types/index.ts`: `ProSubscription`, `SubscriptionRequest`, `FeeTemplate`, `FeeConfig`, `CloudCalcResult`, `CSVProductRow`, `CSVValidationError`, `AnalyticsEvent`, `DigitalProduct`, `CrossSellProduct`, `EmailLead`, `AffiliateLink`
    - _Requirements: All_

- [x] 2. Subscription system and paywall
  - [x] 2.1 Implement subscription service and `useProSubscription` hook
    - Create `src/services/subscription.service.ts` with functions: `checkSubscription(userId)`, `createSubscriptionRequest(data)`, `getRequestStatus(userId)`, `uploadPaymentProof(file)`
    - Create `src/features/fee-calculator-pro/hooks/useProSubscription.ts` that queries `pro_subscriptions` for active status, caches in state, subscribes to Supabase Realtime for live updates
    - Handle edge cases: expired mid-session, network failure (fallback to localStorage cache), stale indicator
    - _Requirements: 1.1, 1.4, 1.5, 13.5_

  - [ ]* 2.2 Write property test for subscription access control
    - **Property 1: Subscription access control**
    - Generate random subscription states (no record, active with future expiry, active with past expiry, cancelled, pending), verify `isPro` returns true only for active + non-expired
    - **Validates: Requirements 1.1, 1.4, 1.5**

  - [x] 2.3 Implement `PaywallModal` component with payment flow
    - Create `src/features/fee-calculator-pro/components/PaywallModal.tsx`
    - Display plan options (Basic Rp 29K, Premium Rp 49K), payment instructions (bank/QRIS details), proof upload form
    - On proof upload: store file to `subscription-proofs` bucket, create `subscription_requests` record with status 'pending'
    - Show pending verification status after submission
    - Handle errors: upload failure (preserve form state), payment cancellation (retain Free access)
    - _Requirements: 1.1, 1.3, 13.1, 13.2, 13.3_

  - [ ]* 2.4 Write property test for plan pricing and duration
    - **Property 19: Subscription plan pricing and duration**
    - Generate plan selections ('basic'|'premium'), verify displayed amount is exactly 29000 or 49000, and upon approval expires_at equals starts_at + 30 days
    - **Validates: Requirements 13.1, 13.4**

  - [x] 2.5 Implement `ProBadge`, `SubscriptionStatus`, and `RenewalReminder` components
    - Create `ProBadge.tsx`: displays "Pro" badge when subscription active
    - Create `SubscriptionStatus.tsx`: shows current request status (pending/active/expired/rejected)
    - Create `RenewalReminder.tsx`: shows reminder when subscription expires within 7 days, once per session (sessionStorage flag)
    - _Requirements: 1.4, 13.3, 13.6, 13.7_

  - [ ]* 2.6 Write property test for renewal reminder timing
    - **Property 20: Renewal reminder timing**
    - Generate random expiry dates relative to now, verify reminder triggers only when (expires_at - now) ≤ 7 days
    - **Validates: Requirements 13.6**

- [x] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Bulk CSV processing
  - [x] 4.1 Implement CSV Web Worker for parsing and calculation
    - Create `src/features/fee-calculator-pro/workers/csvProcessor.worker.ts`
    - Parse CSV with comma delimiter, validate UTF-8, validate header row
    - For each row: validate product_name (≤100 chars), price (1–999999999), packing_cost (0–999999999), fee percentages (0–100)
    - Calculate fees for valid rows using existing fee calculation logic
    - Return results array and errors array, where results.length + errors.length = total rows
    - Fallback: if Worker fails, process on main thread
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [ ]* 4.2 Write property test for CSV processing correctness
    - **Property 2: CSV processing correctness**
    - Generate random CSV data with mix of valid/invalid rows, verify result count + error count = total row count
    - **Validates: Requirements 2.1, 2.2, 2.3**

  - [ ]* 4.3 Write property test for file pre-validation
    - **Property 3: File pre-validation**
    - Generate random file metadata (extension, size, row count), verify reject/accept decisions match constraints (.csv, ≤5MB, ≤500 rows)
    - **Validates: Requirements 2.6**

  - [x] 4.4 Implement `BulkCalculator` component
    - Create `src/features/fee-calculator-pro/components/BulkCalculator.tsx`
    - File upload with drag-and-drop, pre-validation (format, size, row count)
    - Progress indicator during processing
    - Results table sortable by product name, total fees, net revenue
    - Error summary listing skipped rows with reasons
    - Gate behind Pro subscription check
    - _Requirements: 2.1, 2.5, 2.6, 2.7_

  - [ ]* 4.5 Write property test for bulk results sorting
    - **Property 4: Bulk results sorting**
    - Generate random result lists, apply sort by each column, verify ordering is correct
    - **Validates: Requirements 2.5**

- [x] 5. Export reports (PDF and Excel)
  - [x] 5.1 Implement `ReportGenerator` component with PDF and Excel export
    - Create `src/features/fee-calculator-pro/components/ReportGenerator.tsx`
    - Format selection UI (PDF / XLSX buttons)
    - PDF generation: include logo, all results for active marketplace tab, fee breakdowns, totals summary, export date, marketplace type, product count
    - Excel generation: one row per result, columns for product name, selling price, each fee category, total fees, net income, header with metadata
    - Client-side generation using libraries (jsPDF + xlsx/exceljs)
    - Error handling: timeout after 5s, retry option, empty results guard
    - Gate behind Pro subscription check
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [ ]* 5.2 Write property test for export generation completeness
    - **Property 5: Export generation completeness**
    - Generate random CalcResult arrays, verify generated export contains: export date, marketplace type, correct product count, and all entries with required fields
    - **Validates: Requirements 3.2, 3.3, 3.4**

- [x] 6. Fee templates
  - [x] 6.1 Implement `useFeeTemplates` hook and `FeeTemplateManager` component
    - Create `src/features/fee-calculator-pro/hooks/useFeeTemplates.ts` with CRUD operations, 20-template limit enforcement
    - Create `src/features/fee-calculator-pro/components/FeeTemplateManager.tsx`
    - Save template: name validation (1–50 chars), marketplace selection, fee config capture
    - Load template: populate fee inputs within 1 second
    - Edit template: update stored values, show confirmation toast (3s visible)
    - Delete template: confirmation prompt before removal
    - Duplicate name detection: prompt overwrite or cancel
    - Error handling: network failure preserves user input, shows error toast
    - Gate behind Pro subscription check
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9_

  - [ ]* 6.2 Write property test for fee template round-trip
    - **Property 6: Fee template round-trip**
    - Generate random valid FeeConfigs (percentages 0–100, nominals 0–999999999) and names (1–50 chars), verify save→load produces identical config
    - **Validates: Requirements 4.1, 4.2**

  - [ ]* 6.3 Write property test for template duplicate detection
    - **Property 7: Template duplicate detection**
    - Generate template names and marketplaces, verify saving duplicate (same name + marketplace + user) returns conflict signal
    - **Validates: Requirements 4.4**

- [x] 7. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Cross-marketplace comparison and fee simulation
  - [x] 8.1 Implement `CrossMarketplaceComparison` component
    - Create `src/features/fee-calculator-pro/components/CrossMarketplaceComparison.tsx`
    - Side-by-side input for Shopee and TikTok fee structures
    - Calculate net revenue for both using standard calculator logic
    - Display: net revenue per marketplace, absolute difference, percentage difference, visual highlight of higher-yielding marketplace
    - Gate behind Pro subscription check
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [ ]* 8.2 Write property test for cross-marketplace comparison correctness
    - **Property 8: Cross-marketplace comparison correctness**
    - Generate random prices and fee configs for both marketplaces, verify net revenues match standard calculator output and difference is |Rs - Rt|
    - **Validates: Requirements 5.1, 5.2, 5.4**

  - [x] 8.3 Implement `FeeSimulation` component
    - Create `src/features/fee-calculator-pro/components/FeeSimulation.tsx`
    - Slider controls (0.0%–100.0%, step 0.1%) and numeric inputs for each fee component
    - Recalculate within 200ms of last input change (debounce)
    - Side-by-side display: current vs simulated fees, current vs simulated net revenue, difference in IDR
    - Batch simulation across up to 500 products from history
    - Input validation: reject out-of-range, revert to last valid, show inline error
    - Empty state when no products in history
    - Gate behind Pro subscription check
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7_

  - [ ]* 8.4 Write property test for fee simulation correctness
    - **Property 9: Fee simulation correctness**
    - Generate product lists and simulated fee configs, verify simulated net revenue matches standard calculator and difference = simulated - current
    - **Validates: Requirements 6.1, 6.3, 6.4**

  - [ ]* 8.5 Write property test for fee range validation
    - **Property 10: Fee range validation**
    - Generate random numeric values, verify acceptance only when 0.0 ≤ V ≤ 100.0 for percentages and 0 ≤ V ≤ 999999999 for nominals
    - **Validates: Requirements 6.2, 6.6**

- [x] 9. Cloud-synced history
  - [x] 9.1 Implement `useCloudHistory` hook and `CloudHistoryPanel` component
    - Create `src/features/fee-calculator-pro/hooks/useCloudHistory.ts` with sync logic, offline fallback (localStorage with `sync_pending` flag), auto-retry on reconnect
    - Create `src/features/fee-calculator-pro/components/CloudHistoryPanel.tsx`
    - Pro users: unlimited cloud storage, sync across devices, reverse chronological display grouped by date (local timezone)
    - Free users: localStorage with 100-entry cap per marketplace tab (discard oldest)
    - Expired subscription: read-only for 30 days, then permanent deletion
    - Sync indicator when pending, stale indicator on failure
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

  - [ ]* 9.2 Write property test for localStorage bounded buffer
    - **Property 11: localStorage bounded buffer**
    - Generate sequences of >100 calculation results, verify buffer contains exactly 100 most recent entries
    - **Validates: Requirements 7.3**

  - [ ]* 9.3 Write property test for expired subscription grace period
    - **Property 12: Expired subscription grace period**
    - Generate random expiry dates, verify read-only access when (now - expires_at) < 30 days, inaccessible when ≥ 30 days
    - **Validates: Requirements 7.4, 7.7**

  - [ ]* 9.4 Write property test for history chronological ordering
    - **Property 13: History chronological ordering**
    - Generate entries with random timestamps, verify display order is strictly descending by calculated_at
    - **Validates: Requirements 7.5**

- [x] 10. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Lead generation and email capture
  - [x] 11.1 Implement `useLeadCapture` hook and `LeadGateModal` component
    - Create `src/features/fee-calculator-pro/hooks/useLeadCapture.ts` with email validation (RFC 5322, ≤254 chars), submission, idempotency handling
    - Create `src/features/fee-calculator-pro/components/LeadGateModal.tsx`
    - Email input form shown before "Download Full Fee Report"
    - Newsletter opt-in checkbox (unchecked by default)
    - On valid submission: store lead in `fee_calculator_leads`, generate and deliver PDF report
    - Duplicate email: proceed without duplicate entry, still deliver report
    - Error handling: preserve email in input, allow retry
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

  - [ ]* 11.2 Write property test for email format validation
    - **Property 14: Email format validation**
    - Generate random strings, verify acceptance only for RFC 5322 compliant emails with length ≤ 254
    - **Validates: Requirements 8.3**

  - [ ]* 11.3 Write property test for email submission idempotency
    - **Property 15: Email submission idempotency**
    - Generate valid emails, submit multiple times, verify exactly one database record per (email, source) pair
    - **Validates: Requirements 8.5**

- [x] 12. Affiliate links, consultation CTA, and monetization components
  - [x] 12.1 Implement `AffiliateLinks` component
    - Create `src/features/fee-calculator-pro/components/AffiliateLinks.tsx`
    - Display contextual affiliate suggestions when net_revenue < 10% of selling_price
    - Max 2 links displayed, labeled "Rekomendasi" or "Iklan", positioned outside result card
    - Links open in new tab with `target="_blank" rel="noopener noreferrer"`
    - Record click events (link ID + timestamp)
    - Hide section when no affiliates configured
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_

  - [ ]* 12.2 Write property test for affiliate display rules
    - **Property 16: Affiliate display rules**
    - Generate random CalcResults with varying net_revenue/selling_price ratios, verify display when < 10% threshold and hidden when ≥ 10%, max 2 links
    - **Validates: Requirements 9.1, 9.3**

  - [x] 12.3 Implement `ConsultationCTA` component
    - Create `src/features/fee-calculator-pro/components/ConsultationCTA.tsx`
    - Card-style layout matching existing Card components (border-radius, padding, fonts)
    - Value proposition text: "Butuh bantuan optimasi profit? Konsultasi dengan tim kami"
    - WhatsApp link with pre-filled message containing active marketplace tab name
    - Fallback: display WhatsApp number as selectable text if link fails
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_

  - [ ]* 12.4 Write property test for WhatsApp URL construction
    - **Property 17: WhatsApp URL construction**
    - Generate marketplace tab values ('shopee'|'tiktok'), verify generated WhatsApp URL contains the marketplace name in the pre-filled message parameter
    - **Validates: Requirements 10.3**

  - [x] 12.5 Implement `DigitalProductStore` component
    - Create `src/features/fee-calculator-pro/components/DigitalProductStore.tsx`
    - Fetch products from `fee_calculator_products` table (active only, sorted by sort_order)
    - Display: title, description, price (formatted IDR), purchase button linking to checkout_url
    - Loading skeleton during fetch
    - Hide section on fetch failure or empty results
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

  - [x] 12.6 Implement `CrossSellBanner` component
    - Create `src/features/fee-calculator-pro/components/CrossSellBanner.tsx`
    - Fetch from `fee_calculator_cross_sell` filtered by active marketplace tab ('shopee'|'tiktok'|'both')
    - Display max 2 product cards: name, description (≤60 chars), CTA link (new tab)
    - Hide section on fetch failure or no products for active tab
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

  - [ ]* 12.7 Write property test for cross-sell filtering and limiting
    - **Property 18: Cross-sell filtering and limiting**
    - Generate products with various marketplace_tag values, verify only matching tags displayed and count ≤ 2
    - **Validates: Requirements 12.1, 12.2, 12.4**

- [x] 13. Analytics and conversion tracking
  - [x] 13.1 Implement `useAnalyticsTracker` hook and analytics service
    - Create `src/services/analytics.service.ts` with event storage, retry logic (3x exponential backoff: 1s, 2s, 4s), silent discard after exhaustion
    - Create `src/features/fee-calculator-pro/hooks/useAnalyticsTracker.ts`
    - Track events: paywall_view, paywall_click, email_submit, affiliate_click, cta_click, product_click, export_click, calc_result, subscription_start, subscription_complete
    - Each event includes: event_type, action, created_at (ISO 8601), session_id, page_path
    - Deduplication: same (event_type, session_id, action) within 1 second → store only first
    - Never block user interaction on analytics failure
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6_

  - [ ]* 13.2 Write property test for analytics event structure
    - **Property 21: Analytics event structure**
    - Generate monetization interaction events, verify all five required fields present and valid
    - **Validates: Requirements 14.1**

  - [ ]* 13.3 Write property test for analytics retry logic
    - **Property 22: Analytics retry logic**
    - Simulate write failures, verify exactly 3 retries with exponential backoff (delays doubling), then silent discard without error thrown
    - **Validates: Requirements 14.5**

  - [ ]* 13.4 Write property test for analytics deduplication
    - **Property 23: Analytics deduplication**
    - Generate rapid duplicate events (same event_type, session_id, action within 1s), verify only first stored; events >1s apart both stored
    - **Validates: Requirements 14.6**

- [x] 14. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 15. Integration and wiring
  - [x] 15.1 Integrate Pro features into existing FeeCalculatorPage
    - Modify `src/pages/FeeCalculatorPage.tsx` to import and render all Pro components
    - Add Pro feature gates (useProSubscription checks) at each Pro feature entry point
    - Wire PaywallModal to trigger on any Pro feature access by Free users
    - Add ProBadge to user profile area
    - Add SubscriptionStatus and RenewalReminder to account section
    - Position components per design: BulkCalculator, ReportGenerator, FeeTemplateManager, CrossMarketplaceComparison, FeeSimulation, CloudHistoryPanel above monetization sections
    - Position monetization components below results: AffiliateLinks, ConsultationCTA, DigitalProductStore, CrossSellBanner
    - Integrate analytics tracking on all monetization interactions
    - _Requirements: 1.1, 1.4, 1.6, 9.1, 10.1, 11.1, 12.1_

  - [x] 15.2 Implement Admin Subscription Management page
    - Create `src/pages/admin/AdminSubscriptions.tsx`
    - List pending subscription requests with user info, plan, amount, proof image
    - Approve action: set subscription_requests status to 'approved', create/update pro_subscriptions with status='active', starts_at=now, expires_at=now+30days
    - Reject action: set status to 'rejected' with reason input
    - List all active subscriptions with expiry dates
    - Filter by status (pending/approved/rejected/all)
    - _Requirements: 13.4, 13.5, 13.7_

  - [x] 15.3 Add routes and navigation for new pages
    - Add admin route for `/admin/subscriptions` in App.tsx router config
    - Add navigation link in admin sidebar/menu
    - Ensure proper auth guards (admin role check) on admin routes
    - _Requirements: 13.4_

- [x] 16. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- All components use existing shadcn/ui components and Tailwind CSS patterns
- Use existing Supabase client from the project (no new backend setup)
- Web Worker provides non-blocking CSV processing with main-thread fallback
- Manual payment flow — no payment gateway integration needed

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "13.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.5", "13.2", "13.3", "13.4"] },
    { "id": 3, "tasks": ["2.4", "2.6", "4.1", "6.1"] },
    { "id": 4, "tasks": ["4.2", "4.3", "4.4", "6.2", "6.3"] },
    { "id": 5, "tasks": ["4.5", "5.1", "8.1", "8.3"] },
    { "id": 6, "tasks": ["5.2", "8.2", "8.4", "8.5", "9.1"] },
    { "id": 7, "tasks": ["9.2", "9.3", "9.4", "11.1", "12.1", "12.3", "12.5", "12.6"] },
    { "id": 8, "tasks": ["11.2", "11.3", "12.2", "12.4", "12.7"] },
    { "id": 9, "tasks": ["15.1", "15.2", "15.3"] }
  ]
}
```
