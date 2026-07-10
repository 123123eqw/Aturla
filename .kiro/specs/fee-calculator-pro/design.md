# Design Document: Fee Calculator Pro

## Overview

Fee Calculator Pro transforms the existing free Shopee & TikTok Shop fee calculator (`/fee-calculator`) into a comprehensive monetization platform. The system introduces a freemium model with Pro subscription tier, bulk CSV processing, PDF/Excel exports, fee templates, cross-marketplace comparison, fee simulation, cloud-synced history, lead generation, affiliate links, consultation CTAs, digital product sales, and cross-sell capabilities.

**Key Architectural Decisions:**
- **Manual payment flow**: No payment gateway integration. Users pay via bank transfer/QRIS, submit proof via the app, and admins manually verify and activate subscriptions from the Admin Panel.
- **Client-side processing**: CSV parsing, fee calculations, PDF/Excel generation all run in the browser. Web Workers handle bulk operations for performance.
- **Supabase as sole backend**: Authentication, database, real-time subscriptions, and file storage all via Supabase. No separate API server.
- **Progressive enhancement**: Free users retain full single-product calculator functionality. Pro features are additive, gated by subscription status checks.

## Architecture

### High-Level System Architecture

```mermaid
graph TB
    subgraph Client["Browser (React + Vite)"]
        FC[FeeCalculatorPage]
        PM[PaywallModal]
        BC[BulkCalculator]
        RG[ReportGenerator]
        FT[FeeTemplates]
        CM[CrossMarketplace]
        FS[FeeSimulation]
        CH[CloudHistory]
        LG[LeadGate]
        DP[DigitalProducts]
        CS[CrossSell]
        AT[AnalyticsTracker]
        WW[Web Worker - CSV/Calc]
    end

    subgraph Supabase["Supabase Backend"]
        Auth[Supabase Auth]
        DB[(PostgreSQL)]
        Storage[Supabase Storage]
        RT[Realtime]
    end

    subgraph Admin["Admin Panel (/admin)"]
        ASM[AdminSubscriptions]
    end

    FC --> PM
    FC --> BC
    FC --> RG
    FC --> FT
    FC --> CM
    FC --> FS
    FC --> CH
    FC --> LG
    FC --> DP
    FC --> CS
    FC --> AT

    BC --> WW
    PM --> Auth
    CH --> DB
    FT --> DB
    LG --> DB
    AT --> DB
    DP --> DB
    CS --> DB
    ASM --> DB
    PM --> Storage

    RT --> FC
```

### Subscription Check Flow

```mermaid
sequenceDiagram
    participant U as User
    participant FC as FeeCalculator
    participant Hook as useProSubscription
    participant SB as Supabase

    U->>FC: Clicks Pro feature
    FC->>Hook: Check subscription status
    Hook->>SB: Query pro_subscriptions (user_id, status='active', expires_at > now())
    SB-->>Hook: Subscription record or null
    alt Has active subscription
        Hook-->>FC: { isPro: true, plan: 'basic'|'premium' }
        FC->>FC: Render Pro feature
    else No active subscription
        Hook-->>FC: { isPro: false }
        FC->>FC: Show PaywallModal
    end
```

### Manual Payment & Activation Flow

```mermaid
sequenceDiagram
    participant U as User
    participant App as FeeCalculator
    participant SB as Supabase
    participant Admin as Admin Panel

    U->>App: Select plan from PaywallModal
    App->>App: Display payment instructions (bank/QRIS)
    U->>App: Upload payment proof screenshot
    App->>SB: Insert subscription_requests (status='pending', proof_url)
    SB-->>App: Request created
    App->>U: Show "Pending verification" status

    Admin->>SB: Query pending subscription_requests
    Admin->>SB: Update status to 'approved', set expires_at
    SB->>SB: Trigger: insert/update pro_subscriptions

    Note over U,SB: Next page load or realtime check
    U->>App: Refresh / realtime event
    App->>SB: Check pro_subscriptions
    SB-->>App: Active subscription found
    App->>U: Pro features unlocked
```

## Components and Interfaces

### New React Components

| Component | Location | Purpose |
|-----------|----------|---------|
| `PaywallModal` | `src/features/fee-calculator-pro/components/PaywallModal.tsx` | Displays subscription options, payment instructions, proof upload |
| `BulkCalculator` | `src/features/fee-calculator-pro/components/BulkCalculator.tsx` | CSV upload, validation, batch calculation display |
| `ReportGenerator` | `src/features/fee-calculator-pro/components/ReportGenerator.tsx` | PDF/Excel export with format selection |
| `FeeTemplateManager` | `src/features/fee-calculator-pro/components/FeeTemplateManager.tsx` | Save/load/delete fee templates |
| `CrossMarketplaceComparison` | `src/features/fee-calculator-pro/components/CrossMarketplaceComparison.tsx` | Side-by-side Shopee vs TikTok comparison |
| `FeeSimulation` | `src/features/fee-calculator-pro/components/FeeSimulation.tsx` | Slider-based fee change simulation |
| `CloudHistoryPanel` | `src/features/fee-calculator-pro/components/CloudHistoryPanel.tsx` | Cloud-synced calculation history |
| `LeadGateModal` | `src/features/fee-calculator-pro/components/LeadGateModal.tsx` | Email capture before report download |
| `DigitalProductStore` | `src/features/fee-calculator-pro/components/DigitalProductStore.tsx` | Digital product cards section |
| `CrossSellBanner` | `src/features/fee-calculator-pro/components/CrossSellBanner.tsx` | Contextual product cross-sell |
| `AffiliateLinks` | `src/features/fee-calculator-pro/components/AffiliateLinks.tsx` | Contextual affiliate suggestions |
| `ConsultationCTA` | `src/features/fee-calculator-pro/components/ConsultationCTA.tsx` | WhatsApp consultation card |
| `ProBadge` | `src/features/fee-calculator-pro/components/ProBadge.tsx` | Pro status indicator badge |
| `SubscriptionStatus` | `src/features/fee-calculator-pro/components/SubscriptionStatus.tsx` | Current subscription status display |
| `RenewalReminder` | `src/features/fee-calculator-pro/components/RenewalReminder.tsx` | Expiry reminder notification |
| `AdminSubscriptions` | `src/pages/admin/AdminSubscriptions.tsx` | Admin panel subscription management |

### New Hooks

| Hook | Purpose |
|------|---------|
| `useProSubscription` | Check and cache Pro subscription status, handle realtime updates |
| `useCloudHistory` | Sync calculation history to/from Supabase with offline fallback |
| `useFeeTemplates` | CRUD operations for fee templates |
| `useAnalyticsTracker` | Emit and deduplicate analytics events |
| `useLeadCapture` | Email validation and submission |

### New Services

| Service | Purpose |
|---------|---------|
| `src/services/subscription.service.ts` | Subscription CRUD, status checks, request submission |
| `src/services/feeCalculatorPro.service.ts` | Cloud history, templates, bulk calc persistence |
| `src/services/analytics.service.ts` | Analytics event storage with retry logic |

### Web Worker

| File | Purpose |
|------|---------|
| `src/features/fee-calculator-pro/workers/csvProcessor.worker.ts` | Parse CSV, validate rows, calculate fees for up to 500 products off-main-thread |

### Key Interfaces

```typescript
// Subscription types
interface ProSubscription {
  id: string;
  user_id: string;
  plan: 'basic' | 'premium';
  status: 'pending' | 'active' | 'expired' | 'cancelled';
  starts_at: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

interface SubscriptionRequest {
  id: string;
  user_id: string;
  plan: 'basic' | 'premium';
  amount: number; // 29000 or 49000
  status: 'pending' | 'approved' | 'rejected';
  payment_proof_url: string;
  rejection_reason?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
}

// Fee template
interface FeeTemplate {
  id: string;
  user_id: string;
  name: string;
  marketplace: 'shopee' | 'tiktok';
  fee_config: FeeConfig;
  created_at: string;
  updated_at: string;
}

interface FeeConfig {
  admin?: number;
  live_extra?: number;
  gox?: number;
  spaylater?: number;
  affiliate?: number;
  iklan_persen?: number;
  iklan_nominal?: number;
  komisi_platform?: number; // TikTok only
  komisi_dinamis?: number;  // TikTok only
  packing?: number;
}

// Cloud history entry
interface CloudCalcResult {
  id: string;
  user_id: string;
  marketplace: 'shopee' | 'tiktok';
  mode: 'profit' | 'harga-jual';
  product_name: string;
  input_price: number;
  selling_price: number;
  service_fee: number;
  packing_cost: number;
  fees: FeeDetail[];
  total_fee_percent: number;
  total_fee_nominal: number;
  total_fee_all: number;
  net_revenue: number;
  calculated_at: string;
}

// CSV row for bulk upload
interface CSVProductRow {
  product_name: string;
  price: number;
  packing_cost: number;
  admin: number;
  live_extra: number;
  gox: number;
  spaylater: number;
  affiliate: number;
  iklan: number;
}

interface CSVValidationError {
  row: number;
  field: string;
  message: string;
}

// Analytics event
interface AnalyticsEvent {
  id: string;
  event_type: 'paywall_view' | 'paywall_click' | 'email_submit' | 'affiliate_click' | 'cta_click' | 'product_click' | 'export_click' | 'calc_result' | 'subscription_start' | 'subscription_complete';
  action: string;
  session_id: string;
  user_id?: string;
  page_path: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

// Digital product
interface DigitalProduct {
  id: string;
  title: string;
  description: string;
  price: number;
  checkout_url: string;
  image_url?: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

// Cross-sell product
interface CrossSellProduct {
  id: string;
  name: string;
  description: string;
  marketplace_tag: 'shopee' | 'tiktok' | 'both';
  cta_url: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

// Email lead
interface EmailLead {
  id: string;
  email: string;
  source: 'shopee' | 'tiktok';
  newsletter_opt_in: boolean;
  created_at: string;
}

// Affiliate link config
interface AffiliateLink {
  id: string;
  label: string;
  url: string;
  threshold_percent: number; // e.g., 10 = show when net revenue < 10% of selling price
  is_active: boolean;
  sort_order: number;
}
```

## Data Models

### Supabase Database Schema

```sql
-- ============================================
-- Pro Subscriptions
-- ============================================
CREATE TABLE pro_subscriptions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL CHECK (plan IN ('basic', 'premium')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'cancelled')),
    starts_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_pro_subscriptions_active_user 
    ON pro_subscriptions(user_id) WHERE status = 'active';
CREATE INDEX idx_pro_subscriptions_expires ON pro_subscriptions(expires_at) WHERE status = 'active';

-- ============================================
-- Subscription Requests (manual payment flow)
-- ============================================
CREATE TABLE subscription_requests (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL CHECK (plan IN ('basic', 'premium')),
    amount INTEGER NOT NULL CHECK (amount > 0),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    payment_proof_url TEXT NOT NULL,
    rejection_reason TEXT,
    reviewed_by UUID REFERENCES auth.users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_subscription_requests_user ON subscription_requests(user_id);
CREATE INDEX idx_subscription_requests_status ON subscription_requests(status) WHERE status = 'pending';

-- ============================================
-- Fee Templates
-- ============================================
CREATE TABLE fee_templates (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 50),
    marketplace TEXT NOT NULL CHECK (marketplace IN ('shopee', 'tiktok')),
    fee_config JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, name, marketplace)
);

CREATE INDEX idx_fee_templates_user ON fee_templates(user_id);

-- ============================================
-- Cloud Calculation History
-- ============================================
CREATE TABLE calculation_history (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    marketplace TEXT NOT NULL CHECK (marketplace IN ('shopee', 'tiktok')),
    mode TEXT NOT NULL CHECK (mode IN ('profit', 'harga-jual')),
    product_name TEXT NOT NULL,
    input_price BIGINT NOT NULL,
    selling_price BIGINT NOT NULL,
    service_fee INTEGER NOT NULL DEFAULT 1250,
    packing_cost INTEGER NOT NULL DEFAULT 0,
    fees JSONB NOT NULL DEFAULT '[]',
    total_fee_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
    total_fee_nominal BIGINT NOT NULL DEFAULT 0,
    total_fee_all BIGINT NOT NULL DEFAULT 0,
    net_revenue BIGINT NOT NULL DEFAULT 0,
    calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_calc_history_user_date ON calculation_history(user_id, calculated_at DESC);
CREATE INDEX idx_calc_history_user_marketplace ON calculation_history(user_id, marketplace);

-- ============================================
-- Email Leads
-- ============================================
CREATE TABLE fee_calculator_leads (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    email TEXT NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('shopee', 'tiktok')),
    newsletter_opt_in BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(email, source)
);

CREATE INDEX idx_fee_leads_email ON fee_calculator_leads(email);
CREATE INDEX idx_fee_leads_created ON fee_calculator_leads(created_at DESC);

-- ============================================
-- Digital Products
-- ============================================
CREATE TABLE fee_calculator_products (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    title TEXT NOT NULL CHECK (char_length(title) <= 80),
    description TEXT NOT NULL CHECK (char_length(description) <= 200),
    price INTEGER NOT NULL CHECK (price >= 0),
    checkout_url TEXT NOT NULL,
    image_url TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_fee_products_active ON fee_calculator_products(sort_order) WHERE is_active = true;

-- ============================================
-- Cross-Sell Products
-- ============================================
CREATE TABLE fee_calculator_cross_sell (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL CHECK (char_length(description) <= 60),
    marketplace_tag TEXT NOT NULL CHECK (marketplace_tag IN ('shopee', 'tiktok', 'both')),
    cta_url TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_cross_sell_active ON fee_calculator_cross_sell(marketplace_tag, sort_order) WHERE is_active = true;

-- ============================================
-- Affiliate Links Configuration
-- ============================================
CREATE TABLE fee_calculator_affiliates (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    label TEXT NOT NULL,
    url TEXT NOT NULL,
    threshold_percent NUMERIC(5,2) NOT NULL DEFAULT 10,
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- Analytics Events
-- ============================================
CREATE TABLE fee_calculator_analytics (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    event_type TEXT NOT NULL,
    action TEXT NOT NULL,
    session_id TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    page_path TEXT NOT NULL DEFAULT '/fee-calculator',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_analytics_type_date ON fee_calculator_analytics(event_type, created_at DESC);
CREATE INDEX idx_analytics_session ON fee_calculator_analytics(session_id, created_at);
CREATE INDEX idx_analytics_user ON fee_calculator_analytics(user_id) WHERE user_id IS NOT NULL;

-- Partition or auto-delete after 90 days (via scheduled function)
-- Analytics retention: 90 days minimum

-- ============================================
-- RLS Policies
-- ============================================

-- Pro Subscriptions: users see own, admins see all
ALTER TABLE pro_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own subscription" ON pro_subscriptions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "System manages subscriptions" ON pro_subscriptions FOR ALL TO service_role USING (true);

-- Subscription Requests: users see own, admins manage all
ALTER TABLE subscription_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own requests" ON subscription_requests FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users create own requests" ON subscription_requests FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "System manages requests" ON subscription_requests FOR ALL TO service_role USING (true);

-- Fee Templates: users manage own
ALTER TABLE fee_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own templates" ON fee_templates FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Calculation History: users manage own
ALTER TABLE calculation_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own history" ON calculation_history FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Email Leads: anyone can insert, admins read
ALTER TABLE fee_calculator_leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can submit lead" ON fee_calculator_leads FOR INSERT WITH CHECK (true);
CREATE POLICY "System reads leads" ON fee_calculator_leads FOR SELECT TO service_role USING (true);

-- Digital Products: public read
ALTER TABLE fee_calculator_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read products" ON fee_calculator_products FOR SELECT USING (is_active = true);
CREATE POLICY "System manages products" ON fee_calculator_products FOR ALL TO service_role USING (true);

-- Cross-Sell: public read
ALTER TABLE fee_calculator_cross_sell ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read cross-sell" ON fee_calculator_cross_sell FOR SELECT USING (is_active = true);
CREATE POLICY "System manages cross-sell" ON fee_calculator_cross_sell FOR ALL TO service_role USING (true);

-- Affiliates: public read
ALTER TABLE fee_calculator_affiliates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read affiliates" ON fee_calculator_affiliates FOR SELECT USING (is_active = true);
CREATE POLICY "System manages affiliates" ON fee_calculator_affiliates FOR ALL TO service_role USING (true);

-- Analytics: users insert own, system reads all
ALTER TABLE fee_calculator_analytics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can insert analytics" ON fee_calculator_analytics FOR INSERT WITH CHECK (true);
CREATE POLICY "System reads analytics" ON fee_calculator_analytics FOR SELECT TO service_role USING (true);
```

### Storage Buckets

- **`subscription-proofs`**: Payment proof screenshots uploaded by users. Public read for admin review, authenticated write.


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Subscription access control

*For any* user state (no subscription, active subscription, expired subscription) and any Pro feature action, the subscription check function shall return `isPro=true` only when the user has a subscription record with `status='active'` and `expires_at > now()`. For all other states, it shall return `isPro=false`.

**Validates: Requirements 1.1, 1.4, 1.5**

### Property 2: CSV processing correctness

*For any* CSV content with a mix of valid and invalid rows (where valid means: product name ≤100 chars, price in [1, 999999999], packing cost in [0, 999999999], each fee percentage in [0, 100]), the bulk calculator shall produce exactly N valid results (where N = count of valid rows) and M error reports (where M = count of invalid rows), and N + M shall equal the total row count.

**Validates: Requirements 2.1, 2.2, 2.3**

### Property 3: File pre-validation

*For any* uploaded file, the pre-validator shall reject the file (before parsing) if and only if the file extension is not `.csv`, the file size exceeds 5 MB, or the row count exceeds 500. Files meeting all three constraints shall pass pre-validation.

**Validates: Requirements 2.6**

### Property 4: Bulk results sorting

*For any* list of calculation results and any sort column (product name, total fees, net revenue), sorting shall produce a list where each element is less than or equal to the next element according to the selected column's natural ordering.

**Validates: Requirements 2.5**

### Property 5: Export generation completeness

*For any* non-empty list of CalcResults and any export format (PDF or XLSX), the generated file shall contain: (a) the export date, (b) the marketplace type, (c) the total product count matching the input list length, and (d) one entry per CalcResult with product name, fee breakdown, and net revenue present.

**Validates: Requirements 3.2, 3.3, 3.4**

### Property 6: Fee template round-trip

*For any* valid FeeConfig (all percentage values in [0, 100], nominal values in [0, 999999999]) and any valid template name (1–50 characters), saving the template and then loading it by name shall produce a FeeConfig identical to the original.

**Validates: Requirements 4.1, 4.2**

### Property 7: Template duplicate detection

*For any* existing template with name N and marketplace M belonging to user U, attempting to save a new template with the same name N and marketplace M for user U shall return a conflict signal (not silently overwrite).

**Validates: Requirements 4.4**

### Property 8: Cross-marketplace comparison correctness

*For any* product price P, Shopee fee configuration Fs, and TikTok fee configuration Ft, the cross-marketplace comparison shall produce net revenues Rs and Rt where Rs equals the standard calculator output for (P, Fs) and Rt equals the standard calculator output for (P, Ft), and the displayed difference shall equal |Rs - Rt| with the higher-yielding marketplace correctly identified.

**Validates: Requirements 5.1, 5.2, 5.4**

### Property 9: Fee simulation correctness

*For any* list of products (1–500) with current fee configurations and any simulated fee configuration, the simulation shall produce for each product: (a) a simulated net revenue matching the standard calculator output with the simulated fees, and (b) a difference value equal to simulated_net_revenue minus current_net_revenue.

**Validates: Requirements 6.1, 6.3, 6.4**

### Property 10: Fee range validation

*For any* numeric input value V intended as a fee percentage, the validator shall accept V if and only if 0.0 ≤ V ≤ 100.0. For nominal fee values, the validator shall accept V if and only if 0 ≤ V ≤ 999,999,999.

**Validates: Requirements 6.2, 6.6**

### Property 11: localStorage bounded buffer

*For any* sequence of N calculation results stored for a Free_User in a single marketplace tab where N > 100, the localStorage shall contain exactly 100 entries, and those entries shall be the 100 most recently calculated results (oldest discarded first).

**Validates: Requirements 7.3**

### Property 12: Expired subscription grace period

*For any* expired subscription where `(now - expires_at)` is less than 30 days, the user's cloud history shall be accessible in read-only mode (reads succeed, writes are rejected). For any expired subscription where `(now - expires_at)` is 30 days or more, the history shall be inaccessible.

**Validates: Requirements 7.4, 7.7**

### Property 13: History chronological ordering

*For any* list of calculation history entries with varying timestamps, the display ordering shall be strictly descending by `calculated_at` (newest first).

**Validates: Requirements 7.5**

### Property 14: Email format validation

*For any* string S, the email validator shall accept S if and only if S conforms to RFC 5322 local@domain.tld structure and `length(S) ≤ 254`. All other strings shall be rejected.

**Validates: Requirements 8.3**

### Property 15: Email submission idempotency

*For any* valid email address E and source S, submitting E multiple times shall result in exactly one database record for the (E, S) pair, and each submission shall still trigger the report delivery flow.

**Validates: Requirements 8.5**

### Property 16: Affiliate display rules

*For any* CalcResult where `net_revenue < 0.10 * selling_price`, the affiliate section shall be displayed. For any CalcResult where `net_revenue >= 0.10 * selling_price`, the affiliate section shall be hidden. In all cases, the number of displayed affiliate links shall be at most 2.

**Validates: Requirements 9.1, 9.3**

### Property 17: WhatsApp URL construction

*For any* active marketplace tab (shopee or tiktok), the consultation CTA's generated WhatsApp URL shall contain the marketplace name string within the pre-filled message parameter.

**Validates: Requirements 10.3**

### Property 18: Cross-sell filtering and limiting

*For any* active marketplace tab T and any set of cross-sell products with various `marketplace_tag` values, the displayed products shall include only those tagged with T or 'both', and the count shall be at most 2.

**Validates: Requirements 12.1, 12.2, 12.4**

### Property 19: Subscription plan pricing and duration

*For any* plan selection ('basic' or 'premium'), the displayed payment amount shall be exactly Rp 29,000 for basic and Rp 49,000 for premium. Upon admin approval, the `expires_at` date shall equal `starts_at + 30 days` exactly.

**Validates: Requirements 13.1, 13.4**

### Property 20: Renewal reminder timing

*For any* active subscription where `(expires_at - now)` is 7 days or fewer, the renewal reminder shall be triggered (once per session). For any subscription where `(expires_at - now)` exceeds 7 days, no reminder shall be shown.

**Validates: Requirements 13.6**

### Property 21: Analytics event structure

*For any* monetization interaction (paywall_view, email_submit, affiliate_click, cta_click, product_click), the emitted analytics event shall contain all five required fields: event_type (non-empty string), action (non-empty string), created_at (valid ISO 8601 timestamp), session_id (non-empty string), and page_path (non-empty string starting with '/').

**Validates: Requirements 14.1**

### Property 22: Analytics retry logic

*For any* analytics write operation that fails, the system shall retry exactly 3 times with exponential backoff (delays increasing by factor of 2), then silently discard the event without throwing an error or blocking user interaction.

**Validates: Requirements 14.5**

### Property 23: Analytics deduplication

*For any* two analytics events with identical (event_type, session_id, action) emitted within 1 second of each other, only the first event shall be stored. Events with the same signature emitted more than 1 second apart shall both be stored.

**Validates: Requirements 14.6**

## Error Handling

### Network Failures

| Scenario | Behavior |
|----------|----------|
| Cloud history sync fails | Store locally with `sync_pending` flag, show sync indicator, auto-retry on reconnect |
| Template save/edit/delete fails | Show toast error "Gagal menyimpan. Coba lagi.", preserve user input in form state |
| Analytics event write fails | Retry 3x with exponential backoff (1s, 2s, 4s), then silently discard |
| Email lead submission fails | Show inline error, preserve email in input field, allow retry |
| Digital products/cross-sell fetch fails | Hide section entirely, no error shown to user |
| Subscription status check fails | Fall back to cached status from localStorage, show stale indicator |

### Input Validation Errors

| Scenario | Behavior |
|----------|----------|
| CSV invalid rows | Skip row, continue processing, show summary of skipped rows with reasons |
| CSV file too large / wrong format | Reject immediately with specific error message |
| Fee value out of range | Revert to last valid value, show inline error with allowed range |
| Template name invalid (empty or >50 chars) | Show inline validation error, prevent save |
| Email format invalid | Show inline error "Format email tidak valid", prevent submission |
| Payment proof upload fails | Show error, allow re-upload without losing form state |

### Subscription Edge Cases

| Scenario | Behavior |
|----------|----------|
| Subscription expires mid-session | Continue current operation, show expiry notice on next navigation |
| Admin rejects payment | Show notification with reason, allow resubmission |
| Multiple pending requests | Show latest request status, disable new request until resolved |
| User deletes account | CASCADE delete all subscription data, templates, history |

### Graceful Degradation

- If Supabase is completely unreachable, the free calculator continues to work (localStorage only)
- Pro features show "Layanan sedang tidak tersedia" message instead of crashing
- Web Worker failure falls back to main-thread CSV processing (slower but functional)

## Testing Strategy

### Unit Tests (Example-Based)

Focus on specific scenarios and edge cases:

- PaywallModal renders correct pricing for each plan
- Export button disabled when no results exist
- Template delete shows confirmation dialog
- Cross-sell section hidden when no data
- Digital products skeleton shown during loading
- Consultation CTA renders correct WhatsApp URL format
- Renewal reminder shown only once per session (session storage flag)
- Affiliate link has correct `target="_blank"` and `rel` attributes

### Property-Based Tests

**Library**: [fast-check](https://github.com/dubzzz/fast-check) (already compatible with vitest)

**Configuration**: Minimum 100 iterations per property test.

Each property test references its design document property:

```typescript
// Tag format example:
// Feature: fee-calculator-pro, Property 1: Subscription access control
```

**Properties to implement:**

1. **Subscription access control** — Generate random subscription states, verify access check correctness
2. **CSV processing correctness** — Generate random CSV data with valid/invalid mix, verify result/error counts
3. **File pre-validation** — Generate random file metadata, verify accept/reject decisions
4. **Bulk results sorting** — Generate random result lists, verify sort ordering
5. **Export generation completeness** — Generate random CalcResult arrays, verify export contains all data
6. **Fee template round-trip** — Generate random FeeConfigs, verify save→load identity
7. **Template duplicate detection** — Generate template names, verify conflict detection
8. **Cross-marketplace comparison** — Generate random prices and fee configs, verify comparison math
9. **Fee simulation correctness** — Generate product lists and fee changes, verify simulation output
10. **Fee range validation** — Generate random numbers, verify accept/reject at boundaries
11. **localStorage bounded buffer** — Generate sequences >100, verify buffer size and recency
12. **Expired subscription grace period** — Generate random expiry dates, verify access rules
13. **History chronological ordering** — Generate random timestamps, verify sort order
14. **Email format validation** — Generate random strings, verify RFC 5322 compliance check
15. **Email submission idempotency** — Generate duplicate submissions, verify single storage
16. **Affiliate display rules** — Generate random CalcResults, verify threshold and count limits
17. **WhatsApp URL construction** — Generate marketplace tab values, verify URL content
18. **Cross-sell filtering** — Generate products with various tags, verify filtering
19. **Plan pricing and duration** — Generate plan selections, verify amounts and dates
20. **Renewal reminder timing** — Generate expiry dates, verify reminder trigger logic
21. **Analytics event structure** — Generate interaction events, verify field presence
22. **Analytics retry logic** — Simulate failures, verify retry count and backoff
23. **Analytics deduplication** — Generate rapid duplicate events, verify single storage

### Integration Tests

- Supabase subscription CRUD operations
- Payment proof upload to Supabase Storage
- Cloud history sync across simulated devices
- Admin subscription approval workflow
- Real-time subscription status update propagation

### SEO Verification

- Structured data (JSON-LD) validates against Schema.org
- Meta tags present for all new sections
- Canonical URL correct
- FAQ schema includes Pro-related questions
- Page load performance within Core Web Vitals thresholds

### Performance Tests

- CSV processing of 500 rows completes within 10 seconds
- Fee simulation recalculation within 200ms
- PDF/Excel generation within 5 seconds for 500 products
- Cloud history load within 3 seconds for 500 entries
