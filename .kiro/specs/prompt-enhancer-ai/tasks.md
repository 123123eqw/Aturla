# Implementation Plan: Prompt Enhancer AI

## Overview

Build a free AI-powered prompt enhancement tool at `/:locale/prompt-enhancer` that transforms basic user prompts into detailed, professional, AI-ready prompts optimized for 7 platforms (ChatGPT, Claude, Midjourney, Veo, Sora, Leonardo AI, Stable Diffusion). Implementation uses React + TypeScript + Vite frontend with Vercel Edge Functions backend, Supabase for persistence, and existing Redis-based rate limiting infrastructure.

## Tasks

- [x] 1. Database setup and migrations
  - [x] 1.1 Create Supabase migration for prompt_history, prompt_shares, and prompt_enhancer_analytics tables
    - Create migration file `supabase/migrations/YYYYMMDD_prompt_enhancer_tables.sql`
    - Define `prompt_history` table with UUID id, user_id FK, input_prompt (3-2000 chars), enhanced_prompt (≤4000 chars), platform CHECK constraint, style CHECK constraint, detail_level CHECK constraint, created_at
    - Define `prompt_shares` table with UUID id, input_prompt, enhanced_prompt, platform, style, detail_level, created_at, expires_at (default NOW() + 30 days)
    - Define `prompt_enhancer_analytics` table with UUID id, event_type CHECK, session_id, user_id nullable FK, timestamp, metadata JSONB
    - Create indexes: idx_prompt_history_user_date, idx_prompt_shares_expires, idx_prompt_shares_id (partial), idx_pe_analytics_type_date, idx_pe_analytics_session
    - Enable RLS on all three tables with policies: users manage own history, public read active shares, anyone can insert shares, anyone can insert analytics, service_role reads analytics
    - _Requirements: 11.1, 11.5, 9.4, 10.1, 10.8_

- [x] 2. Feature folder structure and TypeScript types
  - [x] 2.1 Create feature folder structure and type definitions
    - Create `src/features/prompt-enhancer/` directory structure: components/, hooks/, services/, types/, utils/
    - Create `src/features/prompt-enhancer/types/index.ts` with all interfaces: TargetPlatform, PlatformCategory, PlatformConfig, CreativeStyle, StyleConfig, DetailLevel, DetailLevelConfig, EnhanceRequest, EnhanceResponse, EnhanceError, PromptHistoryItem, PromptShare, AnalyticsEventType, AnalyticsEvent, ValidationResult, FormState
    - Create `src/features/prompt-enhancer/index.ts` barrel export file
    - _Requirements: 1.1, 2.1, 3.1, 4.1_

  - [x] 2.2 Create utility modules (validation, wordCount, platforms)
    - Create `src/features/prompt-enhancer/utils/validation.ts` with validatePromptLength (3-500 chars), validateFormState (all fields non-null), truncateForLog (50 chars)
    - Create `src/features/prompt-enhancer/utils/wordCount.ts` with countWords utility and isWithinRange checker for detail levels
    - Create `src/features/prompt-enhancer/utils/platforms.ts` with PLATFORMS array (7 platforms with id, label, category, icon, description), STYLES array (6 styles with id, label, colorSwatch, keywords), DETAIL_LEVELS array (3 levels with id, label, wordRange, description)
    - _Requirements: 1.1, 1.4, 1.5, 2.1, 2.3, 3.1, 3.3, 4.1, 4.2, 4.3, 4.4_

  - [ ]* 2.3 Write property tests for input validation and form completeness
    - **Property 1: Input length validation** — For any string S, validator accepts iff 3 ≤ length(S) ≤ 500
    - **Property 2: Form completeness validation** — For any form state, validator accepts iff all four fields non-null and prompt passes length validation
    - **Validates: Requirements 1.1, 1.4, 1.5, 1.8**

- [x] 3. API endpoints
  - [x] 3.1 Create rate limiter for prompt enhancer in api/_lib/rate-limit.ts
    - Add `promptEnhancerAnonLimiter` using Ratelimit.slidingWindow(10, '60 m') with prefix `zuxop:rl:prompt-enhance:anon`
    - Add `promptEnhancerAuthLimiter` using Ratelimit.slidingWindow(50, '60 m') with prefix `zuxop:rl:prompt-enhance:auth`
    - Export both limiters with fallback to mockRatelimit when Redis unavailable
    - _Requirements: 10.2, 10.4_

  - [x] 3.2 Implement api/prompt-enhance.ts edge function
    - Create `api/prompt-enhance.ts` with POST handler
    - Validate request body (prompt 3-500 chars, valid platform/style/detailLevel, locale)
    - Determine user type from Authorization header (anon vs authenticated)
    - Apply rate limiting using appropriate limiter (anon by IP, auth by user_id)
    - Return 429 with retry_after on rate limit exceeded
    - Build system prompt template based on platform × style × detailLevel combination
    - Call OpenAI GPT-4o-mini chat completion with 10s timeout
    - Validate response word count against detail level range; trim if over
    - Return EnhanceResponse with enhanced_prompt, word_count, platform, style, detail_level, generation_time_ms
    - Handle errors: 504 on timeout, 502 on OpenAI error, 400 on validation error
    - Log errors with input truncated to 50 chars
    - _Requirements: 1.2, 1.6, 1.7, 2.2, 3.2, 4.2, 4.3, 4.4, 4.6, 10.2, 10.3, 10.4, 10.5, 10.6_

  - [x] 3.3 Implement api/prompt-share.ts edge function
    - Create `api/prompt-share.ts` with POST and GET handlers
    - POST: Validate body, insert into prompt_shares table, return { share_url }
    - GET: Accept share_id query param, fetch from prompt_shares where expires_at > NOW(), return share data or 404/410 for expired/invalid
    - _Requirements: 9.1, 9.4, 9.7_

  - [ ]* 3.4 Write property tests for rate limiting correctness
    - **Property 9: Rate limiting correctness** — For any user type and request sequence, limiter allows iff count within 60-min window < threshold (10 anon, 50 auth)
    - **Validates: Requirements 10.2, 10.4**

  - [ ]* 3.5 Write property test for error log truncation
    - **Property 10: Error log truncation** — For any input prompt triggering an error, logged input contains at most first 50 characters
    - **Validates: Requirements 10.6**

- [x] 4. Checkpoint - Ensure database, types, and API layer work
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Service layer (frontend API clients)
  - [x] 5.1 Create enhancer.service.ts
    - Create `src/features/prompt-enhancer/services/enhancer.service.ts`
    - Implement `enhancePrompt(request: EnhanceRequest): Promise<EnhanceResponse>` that POSTs to `/api/prompt-enhance`
    - Handle error responses and map to EnhanceError type
    - Include auth token in header when user is authenticated
    - _Requirements: 1.2, 1.6_

  - [x] 5.2 Create history.service.ts
    - Create `src/features/prompt-enhancer/services/history.service.ts`
    - Implement Supabase CRUD: getHistory(userId), saveHistory(userId, item), deleteHistory(userId, itemId)
    - Implement localStorage CRUD: getLocalHistory(), saveLocalHistory(item), deleteLocalHistory(id) with 5-item cap
    - Enforce 20-item limit for Supabase (delete oldest on insert when count > 20)
    - _Requirements: 11.1, 11.2, 11.4, 11.5_

  - [x] 5.3 Create share.service.ts and analytics.service.ts
    - Create `src/features/prompt-enhancer/services/share.service.ts` with createShareLink(data) and getSharedPrompt(shareId)
    - Create `src/features/prompt-enhancer/services/analytics.service.ts` with trackEvent(event) including retry logic (2 retries, 1s delay, silent discard)
    - _Requirements: 9.1, 9.4, 10.1, 10.7_

- [x] 6. Custom hooks
  - [x] 6.1 Create usePromptEnhancer hook
    - Create `src/features/prompt-enhancer/hooks/usePromptEnhancer.ts`
    - Manage form state (prompt, platform, style, detailLevel) with defaults (ChatGPT, Realistic, Detailed)
    - Handle enhancement request lifecycle: validate → submit → loading → success/error
    - Track generation time, manage output state, handle re-enhancement on style/detail change
    - Clear output on platform change with message to re-generate
    - _Requirements: 1.2, 1.8, 2.4, 2.5, 3.5, 3.6, 4.5, 4.7_

  - [x] 6.2 Create usePromptHistory hook
    - Create `src/features/prompt-enhancer/hooks/usePromptHistory.ts`
    - Detect auth state via existing useAuth() hook
    - Route to localStorage (anonymous, 5 items) or Supabase (authenticated, 20 items)
    - Expose: history[], saveToHistory(), deleteFromHistory(), loadHistoryItem()
    - Handle save/delete errors with toast notifications
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

  - [x] 6.3 Create useRateLimit and usePromptAnalytics hooks
    - Create `src/features/prompt-enhancer/hooks/useRateLimit.ts` with client-side tracking of remaining requests and countdown timer
    - Create `src/features/prompt-enhancer/hooks/usePromptAnalytics.ts` with event emission for page_view, enhancement_request, copy_action, share_action
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_

  - [ ]* 6.4 Write property tests for history ordering and bounded storage
    - **Property 12: History ordering and bounded storage** — For any sequence of N items, history displays in descending chronological order; anonymous ≤ 5 items, authenticated ≤ 20 items; oldest discarded on overflow
    - **Validates: Requirements 11.2, 11.5**

  - [ ]* 6.5 Write property test for analytics event structure
    - **Property 11: Analytics event structure completeness** — For any analytics event, payload contains non-empty event_type, non-empty session_id, valid ISO 8601 timestamp, and event-specific metadata
    - **Validates: Requirements 10.1**

- [x] 7. Checkpoint - Ensure services and hooks are complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Core UI components
  - [x] 8.1 Create InputForm component
    - Create `src/features/prompt-enhancer/components/InputForm.tsx`
    - Textarea with character counter (3-500), inline validation messages
    - Submit button disabled during loading or when form incomplete
    - Show loading state while Enhancement_Engine processes
    - _Requirements: 1.1, 1.3, 1.4, 1.5, 1.8, 8.3_

  - [x] 8.2 Create PlatformSelector and StyleSelector components
    - Create `src/features/prompt-enhancer/components/PlatformSelector.tsx` with 7 platform options, icons, category labels (text/image/video), horizontal scroll on mobile
    - Create `src/features/prompt-enhancer/components/StyleSelector.tsx` with 6 style options, color swatches, single-selection enforcement, horizontal scroll on mobile
    - _Requirements: 2.1, 2.3, 2.4, 3.1, 3.3, 3.4, 3.5, 8.2_

  - [x] 8.3 Create DetailLevelSelector and OutputArea components
    - Create `src/features/prompt-enhancer/components/DetailLevelSelector.tsx` with 3 toggle options (Short/Detailed/Ultra Detailed), word range labels
    - Create `src/features/prompt-enhancer/components/OutputArea.tsx` with distinct background, border, monospace font, loading skeleton state
    - _Requirements: 4.1, 4.5, 1.3, 8.3_

  - [x] 8.4 Create CopyButton and LoadingSkeleton components
    - Create `src/features/prompt-enhancer/components/CopyButton.tsx` with clipboard API, checkmark feedback (2s), fallback text selection + Ctrl/Cmd+C message, disabled when no output
    - Create `src/features/prompt-enhancer/components/LoadingSkeleton.tsx` with pulse animation for output area
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 8.3_

  - [ ]* 8.5 Write property tests for single style selection and clipboard fidelity
    - **Property 5: Single style selection invariant** — After each selection action, exactly one style is selected
    - **Property 7: Clipboard content fidelity** — Copy places exact plain text on clipboard, byte-for-byte identical
    - **Validates: Requirements 3.4, 5.2**

- [x] 9. Advanced UI components
  - [x] 9.1 Create SharePanel and ShareImageCard components
    - Create `src/features/prompt-enhancer/components/SharePanel.tsx` with share options: Copy Link, WhatsApp, Twitter/X, TikTok image download
    - Create `src/features/prompt-enhancer/components/ShareImageCard.tsx` with Before/After comparison card (1080x1920 portrait), branded template, text truncation at 280 chars with ellipsis
    - _Requirements: 9.1, 9.2, 9.3, 9.5, 9.6_

  - [x] 9.2 Create HistoryPanel, RateLimitBanner components
    - Create `src/features/prompt-enhancer/components/HistoryPanel.tsx` with collapsible panel (collapsed by default), reverse chronological list, click to load, delete with confirmation
    - Create `src/features/prompt-enhancer/components/HistoryItem.tsx` for individual history entries
    - Create `src/features/prompt-enhancer/components/RateLimitBanner.tsx` with countdown timer, upgrade CTA for anonymous users
    - _Requirements: 11.2, 11.3, 11.4, 10.3, 10.5_

  - [ ]* 9.3 Write property test for share card text truncation
    - **Property 8: Share card text truncation** — Text > 280 chars truncated to ≤ 280 chars + ellipsis; text ≤ 280 chars displayed in full
    - **Validates: Requirements 9.3**

- [x] 10. Page component and routing integration
  - [x] 10.1 Create PromptEnhancerPage with SEO and JSON-LD
    - Create `src/pages/PromptEnhancerPage.tsx` using Header, Footer from shared components
    - Compose all feature components: InputForm, PlatformSelector, StyleSelector, DetailLevelSelector, OutputArea, CopyButton, SharePanel, HistoryPanel, RateLimitBanner
    - Add SEO component with title, meta description (120-160 chars with keywords), OG tags, canonical URL
    - Add JSON-LD: WebApplication schema (UtilityApplication, AI Tool, Free), BreadcrumbList (Home > Layanan > Prompt Enhancer AI), FAQPage schema (3-10 Q&A pairs, answers 50-300 chars)
    - Add hreflang tags for id, en, ms locales + x-default
    - Add breadcrumb navigation UI
    - Implement responsive single-column layout for mobile (<768px), touch targets ≥ 44px, font sizes ≥ 16px body / 14px labels
    - _Requirements: 6.1, 6.2, 6.4, 6.5, 6.6, 6.7, 6.8, 7.3, 7.4, 8.1, 8.4, 8.5, 8.6_

  - [x] 10.2 Add routing in App.tsx and navigation links
    - Add lazy import for PromptEnhancerPage in App.tsx
    - Add locale-prefixed route `prompt-enhancer` after `fee-calculator` route
    - Add non-locale redirect route `/prompt-enhancer` → LocaleRedirect
    - Add "Prompt Enhancer AI" link with Sparkles icon to SimpleDropdown (Layanan section, after Fee Calculator)
    - Add "Prompt Enhancer AI" link to MobileMenu accordion (Layanan section)
    - _Requirements: 7.1, 7.2, 7.5, 7.6_

  - [ ]* 10.3 Write property test for FAQ structured data constraints
    - **Property 13: FAQ structured data constraints** — FAQ JSON-LD has 3-10 Q&A pairs, each answer 50-300 characters
    - **Validates: Requirements 6.5**

- [x] 11. Sitemap, OG image, and meta integration
  - [x] 11.1 Add prompt-enhancer to sitemap and meta endpoints
    - Add `{ url: '/prompt-enhancer', priority: '0.8', changefreq: 'weekly' }` to staticUrls in `api/sitemap.ts`
    - Add prompt-enhancer case in `api/meta.ts` for bot-served meta tags
    - Extend `api/og-image.ts` with prompt-enhancer OG image (1200x630, tool name, description ≤ 80 chars, Zuxop logo)
    - _Requirements: 6.1, 6.3, 6.4_

- [x] 12. Share page route for shared prompts
  - [x] 12.1 Create shared prompt view page
    - Create route `prompt-enhancer/share/:shareId` that fetches shared prompt data via api/prompt-share.ts GET
    - Display shared prompt result with Before/After comparison
    - Show "Try it yourself" CTA linking to tool input
    - Handle expired/invalid links with appropriate messages and CTA to tool
    - Add OG meta tags for shared links with before/after preview image
    - _Requirements: 9.4, 9.5, 9.7_

- [x] 13. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The project uses TypeScript with React + Vite, Supabase, Vercel Edge Functions, and existing Redis rate-limit infrastructure
- All components follow the feature-based folder structure pattern established by fee-calculator-pro and nokos features
- The design specifies GPT-4o-mini for cost-effective generation — ensure OPENAI_API_KEY is available in Vercel environment

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["2.2", "3.1"] },
    { "id": 2, "tasks": ["2.3", "3.2", "3.3"] },
    { "id": 3, "tasks": ["3.4", "3.5", "5.1", "5.2", "5.3"] },
    { "id": 4, "tasks": ["6.1", "6.2", "6.3"] },
    { "id": 5, "tasks": ["6.4", "6.5", "8.1", "8.2"] },
    { "id": 6, "tasks": ["8.3", "8.4"] },
    { "id": 7, "tasks": ["8.5", "9.1", "9.2"] },
    { "id": 8, "tasks": ["9.3", "10.1"] },
    { "id": 9, "tasks": ["10.2", "10.3", "11.1"] },
    { "id": 10, "tasks": ["12.1"] }
  ]
}
```
