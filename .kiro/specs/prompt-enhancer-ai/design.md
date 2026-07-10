# Design Document: Prompt Enhancer AI

## Overview

Prompt Enhancer AI is a free tool at `/:locale/prompt-enhancer` that transforms basic user prompts into detailed, professional, AI-ready prompts optimized for specific platforms (ChatGPT, Claude, Midjourney, Veo, Sora, Leonardo AI, Stable Diffusion). The tool targets Indonesian sellers, content creators, and AI users who need high-quality prompts without prompt engineering expertise.

**Key Architectural Decisions:**

- **Serverless AI backend**: Enhancement requests are processed via a Vercel Edge Function (`api/prompt-enhance.ts`) that calls OpenAI's API with platform-specific system prompts and style/detail-level instructions. No custom ML model — leverages GPT-4o-mini for cost-effective, fast generation.
- **Template-driven enhancement**: Each combination of platform × style × detail level maps to a curated system prompt template. The AI fills in the user's idea with appropriate formatting, keywords, and structure.
- **Rate limiting via existing infrastructure**: Reuses `@upstash/ratelimit` with Redis (already configured) with custom limiters for anonymous (10/hr) and authenticated (50/hr) users.
- **Dual storage strategy**: Anonymous users get localStorage history (5 items). Authenticated users get Supabase-persisted history (20 items). No migration between the two — signing in doesn't import localStorage history.
- **Feature-based folder structure**: All components live in `src/features/prompt-enhancer/` following the established pattern (fee-calculator-pro, nokos, etc.).
- **Shared layout integration**: Uses existing `Header`, `Footer`, `SEO` components. Navigation added to `SimpleDropdown` (Layanan) and `MobileMenu`.

## Architecture

### High-Level System Architecture

```mermaid
graph TB
    subgraph Client["Browser (React + Vite)"]
        PE[PromptEnhancerPage]
        IF[InputForm]
        PS[PlatformSelector]
        SS[StyleSelector]
        DL[DetailLevelSelector]
        OA[OutputArea]
        CB[CopyButton]
        SH[SharePanel]
        HP[HistoryPanel]
        AT[AnalyticsTracker]
    end

    subgraph API["Vercel Edge Functions"]
        EA[api/prompt-enhance.ts]
        RL[api/_lib/rate-limit.ts]
        RD[api/_lib/redis.ts]
        SM[api/sitemap.ts]
        MT[api/meta.ts]
        OG[api/og-image.ts]
        SP[api/prompt-share.ts]
    end

    subgraph External["External Services"]
        OAI[OpenAI API - GPT-4o-mini]
    end

    subgraph Supabase["Supabase Backend"]
        Auth[Supabase Auth]
        DB[(PostgreSQL)]
    end

    PE --> IF
    PE --> PS
    PE --> SS
    PE --> DL
    PE --> OA
    PE --> CB
    PE --> SH
    PE --> HP
    PE --> AT

    IF -->|POST /api/prompt-enhance| EA
    EA --> RL
    RL --> RD
    EA --> OAI
    OAI -->|Enhanced Prompt| EA
    EA -->|Response| IF

    HP --> DB
    AT --> DB
    SH -->|POST /api/prompt-share| SP
    SP --> DB

    Auth --> PE
```

### Enhancement Request Flow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend
    participant API as api/prompt-enhance.ts
    participant RL as Rate Limiter (Redis)
    participant AI as OpenAI GPT-4o-mini

    U->>FE: Enter prompt + select platform/style/detail
    FE->>FE: Validate input (3-500 chars, all fields selected)
    FE->>API: POST { prompt, platform, style, detailLevel, locale }
    API->>RL: Check rate limit (IP + user_id)
    alt Rate limit exceeded
        RL-->>API: { success: false, reset: timestamp }
        API-->>FE: 429 Too Many Requests
        FE->>U: Show rate limit message + countdown
    else Within limit
        RL-->>API: { success: true }
        API->>AI: Chat completion with system prompt template
        AI-->>API: Enhanced prompt text
        API->>API: Validate word count, trim if needed
        API-->>FE: { enhanced_prompt, word_count, platform }
        FE->>U: Display enhanced prompt in output area
        FE->>FE: Save to history (localStorage or Supabase)
    end
```

### Share Link Flow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend
    participant API as api/prompt-share.ts
    participant DB as Supabase

    U->>FE: Click "Share" button
    FE->>API: POST { input_prompt, enhanced_prompt, platform, style }
    API->>DB: INSERT into prompt_shares (expires_at = now + 30 days)
    DB-->>API: { id: share_id }
    API-->>FE: { share_url: /prompt-enhancer/share/{share_id} }
    FE->>U: Show share options (Copy Link, WhatsApp, Twitter, TikTok image)
```

## Components and Interfaces

### Feature Folder Structure

```
src/features/prompt-enhancer/
├── components/
│   ├── InputForm.tsx              # Text input with character counter
│   ├── PlatformSelector.tsx       # 7 platform options with icons
│   ├── StyleSelector.tsx          # 6 style options with color swatches
│   ├── DetailLevelSelector.tsx    # Short/Detailed/Ultra Detailed toggle
│   ├── OutputArea.tsx             # Enhanced prompt display with monospace
│   ├── CopyButton.tsx            # Clipboard copy with feedback
│   ├── SharePanel.tsx            # Share options (link, WhatsApp, Twitter, TikTok)
│   ├── ShareImageCard.tsx        # Before/After comparison card (1080x1920)
│   ├── HistoryPanel.tsx          # Collapsible history list
│   ├── HistoryItem.tsx           # Individual history entry
│   ├── RateLimitBanner.tsx       # Rate limit exceeded message
│   └── LoadingSkeleton.tsx       # Loading state animation
├── hooks/
│   ├── usePromptEnhancer.ts      # Main enhancement logic + state
│   ├── usePromptHistory.ts       # History CRUD (localStorage + Supabase)
│   ├── useRateLimit.ts           # Client-side rate limit tracking
│   └── usePromptAnalytics.ts     # Analytics event emission
├── services/
│   ├── enhancer.service.ts       # API call to /api/prompt-enhance
│   ├── history.service.ts        # Supabase history operations
│   ├── share.service.ts          # Share link creation/retrieval
│   └── analytics.service.ts      # Analytics event storage
├── types/
│   └── index.ts                  # All TypeScript interfaces
├── utils/
│   ├── validation.ts             # Input validation functions
│   ├── wordCount.ts              # Word counting utility
│   └── platforms.ts              # Platform configs (icons, labels, categories)
└── index.ts                      # Public exports
```

### Page Component

```
src/pages/PromptEnhancerPage.tsx   # Main page (lazy-loaded in App.tsx)
```

### API Endpoints

```
api/prompt-enhance.ts              # POST - Enhancement endpoint
api/prompt-share.ts                # POST - Create share link, GET - Retrieve shared prompt
```

### Key Interfaces

```typescript
// ─── Platform & Style Types ─────────────────────────────────────

type TargetPlatform = 'chatgpt' | 'claude' | 'midjourney' | 'veo' | 'sora' | 'leonardo-ai' | 'stable-diffusion';

type PlatformCategory = 'text' | 'image' | 'video';

interface PlatformConfig {
  id: TargetPlatform;
  label: string;
  category: PlatformCategory;
  icon: string; // Icon component name or URL
  description: string;
}

type CreativeStyle = 'realistic' | 'cinematic' | 'anime' | 'luxury' | 'minimalist' | 'cyberpunk';

interface StyleConfig {
  id: CreativeStyle;
  label: string;
  colorSwatch: string; // Hex color for preview
  keywords: string[];  // Style-specific keywords injected into prompt
}

type DetailLevel = 'short' | 'detailed' | 'ultra-detailed';

interface DetailLevelConfig {
  id: DetailLevel;
  label: string;
  wordRange: { min: number; max: number };
  description: string;
}

// ─── Enhancement Request/Response ───────────────────────────────

interface EnhanceRequest {
  prompt: string;          // 3-500 characters
  platform: TargetPlatform;
  style: CreativeStyle;
  detailLevel: DetailLevel;
  locale: 'id' | 'en';    // Detected language
}

interface EnhanceResponse {
  enhanced_prompt: string;
  word_count: number;
  platform: TargetPlatform;
  style: CreativeStyle;
  detail_level: DetailLevel;
  generation_time_ms: number;
}

interface EnhanceError {
  error: string;
  code: 'RATE_LIMITED' | 'VALIDATION_ERROR' | 'GENERATION_FAILED' | 'TIMEOUT';
  retry_after?: number;   // Seconds until next request allowed
  remaining_time?: number; // Seconds until rate limit resets
}

// ─── History ────────────────────────────────────────────────────

interface PromptHistoryItem {
  id: string;
  input_prompt: string;       // Max 2000 chars
  enhanced_prompt: string;    // Max 4000 chars
  platform: TargetPlatform;
  style: CreativeStyle;
  detail_level: DetailLevel;
  created_at: string;         // ISO 8601
}

// ─── Share ──────────────────────────────────────────────────────

interface PromptShare {
  id: string;
  input_prompt: string;
  enhanced_prompt: string;
  platform: TargetPlatform;
  style: CreativeStyle;
  detail_level: DetailLevel;
  created_at: string;
  expires_at: string;         // 30 days from creation
}

// ─── Analytics ──────────────────────────────────────────────────

type AnalyticsEventType = 
  | 'page_view'
  | 'enhancement_request'
  | 'copy_action'
  | 'share_action';

interface AnalyticsEvent {
  id: string;
  event_type: AnalyticsEventType;
  session_id: string;
  user_id?: string;
  timestamp: string;
  metadata: Record<string, unknown>;
}

// ─── Validation ─────────────────────────────────────────────────

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

interface FormState {
  prompt: string;
  platform: TargetPlatform | null;
  style: CreativeStyle | null;
  detailLevel: DetailLevel | null;
}
```

### Integration Points with Existing System

| Integration | How |
|-------------|-----|
| **Routing** | Add `prompt-enhancer` route in `App.tsx` under locale-prefixed routes, after `fee-calculator` |
| **Navigation** | Add item to `LAYANAN_ITEMS` in `SimpleDropdown.tsx` with Sparkles icon, after fee-calculator |
| **Mobile Nav** | Add to MobileMenu accordion under Layanan section |
| **SEO** | Use existing `SEO` component with custom `jsonLd` prop for WebApplication + FAQ schemas |
| **Sitemap** | Add `/prompt-enhancer` to `staticUrls` in `api/sitemap.ts` |
| **Meta/OG** | Add prompt-enhancer case in `api/meta.ts` for bot-served meta tags |
| **OG Image** | Extend `api/og-image.ts` or create dedicated OG image for the tool |
| **Rate Limiting** | Create new `promptEnhancerLimiter` in `api/_lib/rate-limit.ts` using existing Redis + Ratelimit |
| **Auth** | Use existing `useAuth()` hook to determine user state for rate limits and history |
| **Layout** | Use `Header` + `Footer` from `@/shared/components` |

## Data Models

### Supabase Database Schema

```sql
-- ============================================
-- Prompt Enhancement History (authenticated users)
-- ============================================
CREATE TABLE prompt_history (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    input_prompt TEXT NOT NULL CHECK (char_length(input_prompt) BETWEEN 3 AND 2000),
    enhanced_prompt TEXT NOT NULL CHECK (char_length(enhanced_prompt) <= 4000),
    platform TEXT NOT NULL CHECK (platform IN ('chatgpt', 'claude', 'midjourney', 'veo', 'sora', 'leonardo-ai', 'stable-diffusion')),
    style TEXT NOT NULL CHECK (style IN ('realistic', 'cinematic', 'anime', 'luxury', 'minimalist', 'cyberpunk')),
    detail_level TEXT NOT NULL CHECK (detail_level IN ('short', 'detailed', 'ultra-detailed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_prompt_history_user_date ON prompt_history(user_id, created_at DESC);

-- Limit to 20 items per user via application logic (delete oldest on insert when count > 20)

-- ============================================
-- Shared Prompts (public, time-limited)
-- ============================================
CREATE TABLE prompt_shares (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    input_prompt TEXT NOT NULL CHECK (char_length(input_prompt) <= 2000),
    enhanced_prompt TEXT NOT NULL CHECK (char_length(enhanced_prompt) <= 4000),
    platform TEXT NOT NULL CHECK (platform IN ('chatgpt', 'claude', 'midjourney', 'veo', 'sora', 'leonardo-ai', 'stable-diffusion')),
    style TEXT NOT NULL CHECK (style IN ('realistic', 'cinematic', 'anime', 'luxury', 'minimalist', 'cyberpunk')),
    detail_level TEXT NOT NULL CHECK (detail_level IN ('short', 'detailed', 'ultra-detailed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (NOW() + INTERVAL '30 days')
);

CREATE INDEX idx_prompt_shares_expires ON prompt_shares(expires_at);
CREATE INDEX idx_prompt_shares_id ON prompt_shares(id) WHERE expires_at > NOW();

-- ============================================
-- Prompt Enhancer Analytics
-- ============================================
CREATE TABLE prompt_enhancer_analytics (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'enhancement_request', 'copy_action', 'share_action')),
    session_id TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'
);

CREATE INDEX idx_pe_analytics_type_date ON prompt_enhancer_analytics(event_type, timestamp DESC);
CREATE INDEX idx_pe_analytics_session ON prompt_enhancer_analytics(session_id);

-- Retention: 90 days minimum (cleanup via scheduled function)

-- ============================================
-- RLS Policies
-- ============================================

-- Prompt History: users manage own
ALTER TABLE prompt_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own history" ON prompt_history 
    FOR ALL TO authenticated 
    USING (user_id = auth.uid()) 
    WITH CHECK (user_id = auth.uid());

-- Prompt Shares: public read, anyone can insert
ALTER TABLE prompt_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read active shares" ON prompt_shares 
    FOR SELECT USING (expires_at > NOW());
CREATE POLICY "Anyone can create shares" ON prompt_shares 
    FOR INSERT WITH CHECK (true);

-- Analytics: anyone can insert, service role reads
ALTER TABLE prompt_enhancer_analytics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can insert analytics" ON prompt_enhancer_analytics 
    FOR INSERT WITH CHECK (true);
CREATE POLICY "Service reads analytics" ON prompt_enhancer_analytics 
    FOR SELECT TO service_role USING (true);
```

### localStorage Schema (Anonymous Users)

```typescript
// Key: 'zuxop_prompt_history'
// Value: JSON array of PromptHistoryItem (max 5 items, newest first)
// On each new enhancement: unshift new item, splice to 5 if length > 5
```

### Rate Limit Keys (Redis)

```
zuxop:rl:prompt-enhance:anon:{ip}       → 10 requests / 60 min sliding window
zuxop:rl:prompt-enhance:auth:{user_id}  → 50 requests / 60 min sliding window
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Input length validation

*For any* string S, the input validator shall accept S if and only if `3 ≤ length(S) ≤ 500`. Strings shorter than 3 characters or longer than 500 characters shall be rejected with an appropriate error message.

**Validates: Requirements 1.1, 1.4, 1.5**

### Property 2: Form completeness validation

*For any* form state with fields (prompt, platform, style, detailLevel) where each field is either a valid value or null, the form validator shall accept the state if and only if all four fields are non-null and the prompt passes length validation. All other states shall be rejected.

**Validates: Requirements 1.8**

### Property 3: Platform-specific output formatting

*For any* valid input prompt and any selected Target_Platform, the Enhanced_Prompt shall contain at least one platform-specific syntax marker: parameter flags (e.g., `--ar`, `--v`) for Midjourney, weighted token notation with parentheses for Stable Diffusion, structured natural language sections for ChatGPT and Claude, cinematic directives for Veo and Sora, and generation parameters for Leonardo AI.

**Validates: Requirements 2.2**

### Property 4: Style keyword incorporation

*For any* valid input prompt and any selected CreativeStyle, the Enhanced_Prompt shall contain at least one keyword from that style's predefined keyword set (e.g., "Luxury" → gold, premium, elegant; "Cyberpunk" → neon, futuristic, dark).

**Validates: Requirements 3.2**

### Property 5: Single style selection invariant

*For any* sequence of style selection actions on the Style_Selector, after each action exactly one style shall be marked as selected and all others shall be unselected.

**Validates: Requirements 3.4**

### Property 6: Word count enforcement per detail level

*For any* valid input prompt and any selected detail level, the final Enhanced_Prompt word count shall fall within the specified range: Short (50–100 words), Detailed (150–250 words), Ultra Detailed (300–500 words). If the AI generates output outside the range, the system shall trim or regenerate to satisfy the constraint.

**Validates: Requirements 4.2, 4.3, 4.4, 4.6**

### Property 7: Clipboard content fidelity

*For any* Enhanced_Prompt displayed in the output area, clicking the Copy_Button shall place exactly the plain text content (without HTML markup) on the system clipboard, byte-for-byte identical to the displayed text.

**Validates: Requirements 5.2**

### Property 8: Share card text truncation

*For any* prompt text (input or enhanced) displayed in the Before/After comparison card, if the text exceeds 280 characters, it shall be truncated to at most 280 characters with an ellipsis indicator appended. Texts of 280 characters or fewer shall be displayed in full.

**Validates: Requirements 9.3**

### Property 9: Rate limiting correctness

*For any* user type (anonymous or authenticated) and any sequence of enhancement requests with timestamps, the rate limiter shall allow requests if and only if the count of requests within the preceding 60-minute rolling window is below the threshold (10 for anonymous, 50 for authenticated). Requests exceeding the threshold shall be rejected with a 429 status and the response shall include the time until the next request becomes available.

**Validates: Requirements 10.2, 10.4**

### Property 10: Error log truncation

*For any* input prompt that triggers an Enhancement_Engine error, the logged input shall contain at most the first 50 characters of the original prompt with all subsequent characters removed.

**Validates: Requirements 10.6**

### Property 11: Analytics event structure completeness

*For any* analytics event emitted by the Prompt_Enhancer, the event payload shall contain all required fields: a non-empty event_type string, a non-empty session_id string, a valid ISO 8601 timestamp, and event-specific metadata (referrer for page_view; platform, style, detail_level for enhancement_request; enhancement_id for copy/share actions).

**Validates: Requirements 10.1**

### Property 12: History ordering and bounded storage

*For any* sequence of N enhancement results stored for a user, the history display shall show items in strictly descending chronological order. For anonymous users, localStorage shall contain at most 5 items (most recent). For authenticated users, Supabase shall contain at most 20 items (most recent). When the limit is exceeded, the oldest item shall be discarded.

**Validates: Requirements 11.2, 11.5**

### Property 13: FAQ structured data constraints

*For any* FAQ data rendered in the JSON-LD FAQPage schema, the number of question-answer pairs shall be between 3 and 10 inclusive, and each answer text shall be between 50 and 300 characters in length.

**Validates: Requirements 6.5**

## Error Handling

### Network & API Failures

| Scenario | Behavior |
|----------|----------|
| OpenAI API timeout (>10s) | Return 504 from edge function, frontend shows "Gagal menghasilkan prompt. Coba lagi." with retry button |
| OpenAI API error (4xx/5xx) | Return 502, frontend shows generic error with retry button |
| Rate limit exceeded | Return 429 with `retry_after` seconds, frontend shows countdown timer |
| Redis unavailable | Fall back to mock rate limiter (allow all requests) — same pattern as existing `rate-limit.ts` |
| Supabase history save fails | Show toast "Riwayat gagal disimpan", retain output so user can copy manually |
| Supabase history delete fails | Show toast "Gagal menghapus", retain item in list unchanged |
| Share link creation fails | Show toast error, offer manual copy of prompt text as fallback |
| Analytics event write fails | Retry 2x with 1s delay, then silently discard without affecting UX |
| Clipboard API unavailable | Select full text in output area, show "Tekan Ctrl+C untuk menyalin" (or Cmd+C on macOS) |

### Input Validation Errors

| Scenario | Behavior |
|----------|----------|
| Prompt too short (<3 chars) | Inline error below input: "Minimal 3 karakter" |
| Prompt too long (>500 chars) | Inline error + character counter turns red, submit disabled |
| Missing platform/style/detail selection | Inline error on submit: "Pilih semua opsi sebelum generate" |
| Word count out of range after generation | Backend trims (for over) or regenerates once (for under), then returns best-effort result |

### Edge Cases

| Scenario | Behavior |
|----------|----------|
| Shared link expired (>30 days) | Show "Prompt ini sudah tidak tersedia" with CTA to tool |
| Shared link invalid ID | Show 404-style message with CTA to tool |
| User signs out while history panel open | Hide history panel, clear authenticated state |
| Concurrent enhancement requests | Disable submit button during processing, show loading state |
| Browser offline | Disable submit, show offline indicator, history panel still shows localStorage items |

## Testing Strategy

### Unit Tests (Example-Based)

- **Component rendering**: Verify all selectors render correct options, default selections, icons
- **UI state transitions**: Platform change clears output, style change triggers re-enhance, copy button feedback cycle
- **Error states**: Timeout display, rate limit banner, validation messages
- **SEO rendering**: Meta tags, JSON-LD schemas, breadcrumbs present with correct content
- **Navigation integration**: Link present in Layanan dropdown, correct position, sparkle icon

### Property-Based Tests (fast-check)

- **Library**: `fast-check` (already compatible with Vitest ecosystem)
- **Minimum iterations**: 100 per property
- **Tag format**: `Feature: prompt-enhancer-ai, Property {N}: {title}`

Properties to implement:
1. Input length validation (Property 1)
2. Form completeness validation (Property 2)
3. Platform-specific output markers (Property 3) — with mocked AI responses
4. Style keyword presence (Property 4) — with mocked AI responses
5. Single style selection invariant (Property 5)
6. Word count enforcement (Property 6) — with mocked AI responses
7. Clipboard content fidelity (Property 7)
8. Share card truncation (Property 8)
9. Rate limiting correctness (Property 9) — with mocked Redis
10. Error log truncation (Property 10)
11. Analytics event structure (Property 11)
12. History ordering and bounds (Property 12)
13. FAQ data constraints (Property 13)

### Integration Tests

- **Enhancement API end-to-end**: Submit real prompt, verify response structure and timing
- **Rate limiting with Redis**: Verify 10/50 thresholds with actual Redis calls
- **Supabase history CRUD**: Create, read, delete history items
- **Share link lifecycle**: Create → retrieve → verify expiry after 30 days
- **Sitemap inclusion**: Verify `/prompt-enhancer` appears in generated sitemap XML
- **OG image generation**: Verify endpoint returns valid HTML with correct dimensions

### Performance Tests

- **Lighthouse mobile audit**: Target TTI < 3s, Performance score > 80
- **Bundle size**: Verify lazy-loaded chunk is under 50KB gzipped
- **API response time**: Enhancement completes within 5s (p95)
