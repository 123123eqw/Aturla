# Requirements Document

## Introduction

Prompt Enhancer AI is a free tool for the Zuxop platform (`/prompt-enhancer`) that transforms basic, simple prompts into detailed, professional, AI-ready prompts. The tool targets sellers, content creators, and anyone using AI tools (ChatGPT, Claude, Midjourney, Leonardo AI, Stable Diffusion, Veo, Sora) who need high-quality prompts but lack prompt engineering expertise. Users input a simple idea (e.g., "buat banner promo susu murah") and receive an enhanced prompt with style directives, lighting specifications, color palettes, composition details, and platform-specific formatting. The tool is designed for the Indonesian market with viral potential on TikTok and strong SEO positioning.

## Glossary

- **Prompt_Enhancer**: The web tool at `/prompt-enhancer` that transforms basic prompts into detailed, AI-ready prompts
- **Input_Prompt**: The basic, simple text that a user provides as the starting idea to be enhanced
- **Enhanced_Prompt**: The detailed, professional output generated from the Input_Prompt, containing style directives, technical specifications, and platform-specific formatting
- **Mode_Selector**: The UI component that allows users to select the target AI platform for prompt optimization
- **Style_Selector**: The UI component that allows users to choose a visual/creative style to apply to the enhanced prompt
- **Detail_Level_Selector**: The UI component that allows users to choose the output verbosity (short, detailed, ultra detailed)
- **Target_Platform**: The AI tool the enhanced prompt is optimized for (ChatGPT, Claude, Midjourney, Veo, Sora, Leonardo AI, Stable Diffusion)
- **Copy_Button**: The UI button that copies the Enhanced_Prompt text to the user's clipboard
- **Enhancement_Engine**: The system component responsible for transforming Input_Prompts into Enhanced_Prompts using predefined templates and AI logic
- **SEO_Module**: The system component responsible for meta tags, structured data, sitemap entries, and search engine discoverability
- **Navigation_Menu**: The site-wide header navigation component that provides access to all Zuxop tools and pages

## Requirements

### Requirement 1: Prompt Input and Enhancement

**User Story:** As a content creator, I want to input a simple prompt idea and receive a detailed, professional AI-ready prompt, so that I can produce better results from AI tools without learning prompt engineering.

#### Acceptance Criteria

1. THE Prompt_Enhancer SHALL provide a text input field that accepts Input_Prompts between 3 and 500 characters in length
2. WHEN a user submits a valid Input_Prompt with a selected Target_Platform, style, and detail level, THE Enhancement_Engine SHALL generate an Enhanced_Prompt within 5 seconds of submission
3. WHEN the Enhancement_Engine generates an Enhanced_Prompt, THE Prompt_Enhancer SHALL display the result in a visually distinct output area with a different background color, border, and monospace font to differentiate it from the input area
4. IF a user submits an Input_Prompt shorter than 3 characters, THEN THE Prompt_Enhancer SHALL display a validation message indicating the minimum character requirement
5. IF a user submits an Input_Prompt longer than 500 characters, THEN THE Prompt_Enhancer SHALL display a validation message indicating the maximum character limit
6. IF the Enhancement_Engine fails to generate a result within 10 seconds, THEN THE Prompt_Enhancer SHALL display an error message and allow the user to retry the enhancement
7. THE Prompt_Enhancer SHALL support Input_Prompts written in Bahasa Indonesia and English, detecting the language and generating the Enhanced_Prompt in the same language as the input
8. IF a user attempts to submit without selecting a Target_Platform, style, or detail level, THEN THE Prompt_Enhancer SHALL display a validation message indicating all selections are required

### Requirement 2: Target AI Platform Selection

**User Story:** As a user of multiple AI tools, I want to select which AI platform my prompt is for, so that the enhanced prompt uses the correct syntax and formatting for that specific tool.

#### Acceptance Criteria

1. THE Mode_Selector SHALL display the following Target_Platform options: ChatGPT, Claude, Midjourney, Veo, Sora, Leonardo AI, Stable Diffusion
2. WHEN a user selects a Target_Platform, THE Enhancement_Engine SHALL format the Enhanced_Prompt using syntax and conventions specific to that platform, including at minimum: parameter flags (e.g., `--ar`, `--v`, `--style`) for Midjourney, weighted token notation with parentheses for Stable Diffusion, and structured natural language sections for ChatGPT and Claude
3. THE Mode_Selector SHALL display each Target_Platform option with an icon or logo representing the platform and a platform type label categorized as follows: text AI (ChatGPT, Claude), image AI (Midjourney, Leonardo AI, Stable Diffusion), or video AI (Veo, Sora)
4. WHEN the page loads, THE Mode_Selector SHALL display "ChatGPT" as the pre-selected Target_Platform
5. WHEN a user changes the Target_Platform after an Enhanced_Prompt has been generated, THE Prompt_Enhancer SHALL clear the previous Enhanced_Prompt output and display a visible message indicating that the user must re-generate the prompt for the newly selected platform

### Requirement 3: Creative Style Selection

**User Story:** As a content creator, I want to choose a visual or creative style for my prompt, so that the enhanced output matches the aesthetic I need for my project.

#### Acceptance Criteria

1. THE Style_Selector SHALL display the following style options: Realistic, Cinematic, Anime, Luxury, Minimalist, Cyberpunk
2. WHEN a user selects a style, THE Enhancement_Engine SHALL incorporate style-specific keywords, modifiers, and descriptors into the Enhanced_Prompt (e.g., "Luxury" adds gold accents, premium materials, elegant lighting; "Cyberpunk" adds neon colors, futuristic elements, dark atmosphere)
3. THE Style_Selector SHALL display each style option with a color swatch or thumbnail preview that visually conveys the style's aesthetic
4. THE Style_Selector SHALL allow only one style to be selected at a time and SHALL visually distinguish the currently selected style from unselected styles
5. WHEN the page loads, THE Style_Selector SHALL display "Realistic" as the pre-selected style
6. WHEN a user changes the selected style while an Enhanced_Prompt is already displayed, THE Enhancement_Engine SHALL re-enhance the prompt using the newly selected style within 3 seconds

### Requirement 4: Output Detail Level Control

**User Story:** As a user, I want to control how detailed the enhanced prompt is, so that I can get a quick prompt for simple tasks or an ultra-detailed prompt for complex projects.

#### Acceptance Criteria

1. THE Detail_Level_Selector SHALL display three options: Short (50-100 words), Detailed (150-250 words), Ultra Detailed (300-500 words)
2. WHEN "Short" is selected, THE Enhancement_Engine SHALL generate an Enhanced_Prompt containing core subject description, one style modifier, and composition guidance limited to a single directional instruction, within 50 to 100 words
3. WHEN "Detailed" is selected, THE Enhancement_Engine SHALL generate an Enhanced_Prompt containing subject description, style modifiers, lighting direction, color palette, composition, and camera angle within 150 to 250 words
4. WHEN "Ultra Detailed" is selected, THE Enhancement_Engine SHALL generate an Enhanced_Prompt containing subject description, style modifiers, lighting setup, color palette with specific color values, composition rules, camera specifications, atmosphere, texture details, and negative prompts within 300 to 500 words
5. WHEN the page loads, THE Detail_Level_Selector SHALL display "Detailed" as the pre-selected level
6. IF the Enhancement_Engine generates an Enhanced_Prompt that falls outside the word count range for the selected detail level, THEN THE Enhancement_Engine SHALL regenerate or trim the output to fit within the specified word count range before displaying it to the user
7. WHEN the user changes the Detail_Level_Selector after an Enhanced_Prompt has been generated, THE Enhancement_Engine SHALL regenerate the Enhanced_Prompt using the original input and the newly selected detail level

### Requirement 5: Copy to Clipboard

**User Story:** As a user, I want to copy the enhanced prompt to my clipboard with one click, so that I can quickly paste it into my AI tool of choice.

#### Acceptance Criteria

1. WHEN an Enhanced_Prompt is displayed, THE Prompt_Enhancer SHALL show a Copy_Button adjacent to the output area
2. WHEN a user clicks the Copy_Button, THE Prompt_Enhancer SHALL copy the full Enhanced_Prompt as plain text (without HTML markup or rich formatting) to the user's system clipboard
3. WHEN the copy operation succeeds, THE Prompt_Enhancer SHALL change the Copy_Button icon to a checkmark and revert to the original icon after 2 seconds
4. WHILE the checkmark confirmation is displayed, THE Prompt_Enhancer SHALL ignore additional clicks on the Copy_Button
5. IF the clipboard API is unavailable or the copy operation fails, THEN THE Prompt_Enhancer SHALL automatically select the full text in the output area and display a message instructing the user to press Ctrl+C (or Cmd+C on macOS, detected from the user's operating system)
6. THE Copy_Button SHALL remain disabled when no Enhanced_Prompt has been generated

### Requirement 6: SEO and Search Engine Discoverability

**User Story:** As the platform owner, I want the Prompt Enhancer page to be fully optimized for search engines, so that it attracts organic traffic from users searching for prompt-related tools.

#### Acceptance Criteria

1. THE SEO_Module SHALL render the following meta tags on the Prompt Enhancer page: a title tag containing "Prompt Enhancer AI - Generator Prompt Profesional Gratis | Zuxop", a meta description between 120 and 160 characters containing the keywords "prompt enhancer", "AI prompt generator", "prompt Midjourney", and "prompt ChatGPT", and Open Graph tags (og:title, og:description, og:image, og:type, og:url) referencing the custom OG image
2. THE SEO_Module SHALL include JSON-LD structured data with WebApplication schema (type: UtilityApplication, applicationCategory: AI Tool, offers: Free) and BreadcrumbList schema (Home > AI Tools > Prompt Enhancer) on the Prompt Enhancer page
3. THE SEO_Module SHALL register the `/prompt-enhancer` URL in the sitemap with priority 0.8 and changefreq "weekly"
4. THE SEO_Module SHALL generate a custom OG image for the Prompt Enhancer page in 1200x630 pixel dimensions that displays the tool name "Prompt Enhancer AI", a description of no more than 80 characters, and the Zuxop logo
5. THE SEO_Module SHALL include FAQ structured data (FAQPage schema) with at least 3 and no more than 10 question-answer pairs related to prompt enhancement, where each answer is between 50 and 300 characters in length
6. THE SEO_Module SHALL set the canonical URL to `https://zuxop.com/prompt-enhancer`
7. THE SEO_Module SHALL include hreflang tags for id, en, and ms locales using the URL pattern `https://zuxop.com/{locale}/prompt-enhancer`, and an x-default hreflang pointing to `https://zuxop.com/id/prompt-enhancer`
8. IF the JSON-LD structured data or meta tags fail to render due to a data error, THEN THE SEO_Module SHALL fall back to rendering the page with default site-wide meta tags (site name and default description) so that the page remains indexable

### Requirement 7: Navigation and Menu Placement

**User Story:** As a site visitor, I want to find the Prompt Enhancer tool easily from the main navigation, so that I can access it without searching.

#### Acceptance Criteria

1. THE Navigation_Menu SHALL include a "Prompt Enhancer AI" link within the existing "Layanan" (Services) dropdown section, alongside the Fee Calculator, Affiliate, ZUX Coin, and Cek Invoice links
2. THE Navigation_Menu SHALL display the Prompt Enhancer link with a sparkle icon and the label "Prompt Enhancer AI" in both the desktop SimpleDropdown and the mobile MobileMenu accordion
3. WHEN a user navigates to `/prompt-enhancer`, THE Prompt_Enhancer page SHALL render within the standard site layout including the shared Header component, main content area, and shared Footer component
4. THE Prompt_Enhancer page SHALL include breadcrumb navigation showing: Home > Layanan > Prompt Enhancer AI
5. THE Navigation_Menu SHALL position the Prompt Enhancer AI link immediately after the Fee Calculator link in the Layanan dropdown item list
6. WHEN the Prompt Enhancer link is clicked, THE Navigation_Menu SHALL navigate to the locale-prefixed route `/:locale/prompt-enhancer` within 300ms without a full page reload

### Requirement 8: Responsive UI and Mobile Experience

**User Story:** As a mobile user, I want to use the Prompt Enhancer comfortably on my phone, so that I can enhance prompts on the go.

#### Acceptance Criteria

1. WHILE the viewport width is narrower than 768px, THE Prompt_Enhancer SHALL render all UI components (input field, selectors, output area, Copy_Button) in a single-column vertical layout
2. WHILE the viewport width is narrower than 768px, THE Prompt_Enhancer SHALL render the Mode_Selector and Style_Selector as horizontally scrollable chip/pill components that do not wrap to multiple lines
3. WHILE the Enhancement_Engine is processing, THE Prompt_Enhancer SHALL display a loading skeleton or spinner animation in the output area until processing completes or fails
4. WHILE the viewport width is narrower than 768px, THE Prompt_Enhancer SHALL maintain touch targets of at least 44x44 CSS pixels for all interactive elements
5. THE Prompt_Enhancer SHALL achieve a Time to Interactive (TTI) of 3 seconds or less and a Lighthouse Performance score above 80 when tested using Lighthouse mobile simulation (1.6 Mbps throughput, 150ms RTT)
6. WHILE the viewport width is narrower than 768px, THE Prompt_Enhancer SHALL render all body text at a minimum of 16px font size and all labels at a minimum of 14px font size to ensure readability without user-initiated zooming

### Requirement 9: Viral and Social Sharing Features

**User Story:** As a content creator, I want to share my enhanced prompts on social media, so that I can show others the tool and help it go viral.

#### Acceptance Criteria

1. WHEN an Enhanced_Prompt is displayed, THE Prompt_Enhancer SHALL show a "Share" button that generates a shareable link or image card containing the before/after prompt comparison
2. WHEN a user clicks the Share button, THE Prompt_Enhancer SHALL offer sharing options for: Copy Link, WhatsApp, Twitter/X, and TikTok-friendly image download (1080x1920 portrait format with branded template)
3. THE Prompt_Enhancer SHALL include a "Before → After" visual comparison section that displays the original Input_Prompt alongside the Enhanced_Prompt in a card format with minimum dimensions of 1080x1080 pixels, truncating prompt text exceeding 280 characters with an ellipsis indicator
4. WHEN a shared link is opened, THE Prompt_Enhancer SHALL display the shared prompt result with a CTA to "Try it yourself" that leads to the tool input, where shared links remain accessible for at least 30 days from creation
5. THE Prompt_Enhancer SHALL include Open Graph meta tags on shared links that display the before/after comparison as the preview image with dimensions of 1200x630 pixels
6. IF the share action fails due to clipboard unavailability or network error, THEN THE Prompt_Enhancer SHALL display an error message indicating the failure reason and offer a fallback option to manually copy the shareable link text
7. IF a shared link is opened after its expiration period or is invalid, THEN THE Prompt_Enhancer SHALL display a message indicating the content is no longer available and provide a link to the tool input page

### Requirement 10: Usage Analytics and Rate Limiting

**User Story:** As the platform owner, I want to track usage and prevent abuse, so that the tool remains performant and I can understand user behavior.

#### Acceptance Criteria

1. THE Prompt_Enhancer SHALL track the following events with the specified payload: page view (timestamp, session ID, referrer URL), enhancement request (timestamp, session ID, Target_Platform, style, detail level), copy action (timestamp, session ID, enhancement ID), and share action (timestamp, session ID, enhancement ID, share destination)
2. THE Prompt_Enhancer SHALL limit anonymous users to 10 enhancement requests per rolling 60-minute window, identified by IP address and browser fingerprint, resetting on a sliding basis as each request ages past 60 minutes
3. WHEN an anonymous user exceeds the rate limit, THE Prompt_Enhancer SHALL display a message indicating the limit has been reached, show the remaining time until the next request becomes available, and suggest creating a free Zuxop account for higher limits
4. WHILE a user is authenticated as a Zuxop user, THE Prompt_Enhancer SHALL allow 50 enhancement requests per rolling 60-minute window
5. WHEN an authenticated Zuxop user exceeds the 50 requests per hour limit, THE Prompt_Enhancer SHALL display a message indicating the limit has been reached and show the remaining time until the next request becomes available
6. IF the Enhancement_Engine encounters an internal error, THEN THE Prompt_Enhancer SHALL log the error with the Input_Prompt truncated to the first 50 characters with all other characters removed, Target_Platform, style, and detail level for debugging purposes
7. IF an analytics event fails to be stored, THEN THE Prompt_Enhancer SHALL retry up to 2 times and silently discard the event after all retries are exhausted without affecting the user's current interaction
8. THE Prompt_Enhancer SHALL retain stored analytics events for a minimum of 90 days

### Requirement 11: Prompt History (Authenticated Users)

**User Story:** As a registered user, I want to see my recent prompt enhancements, so that I can reuse or reference previous results without re-entering them.

#### Acceptance Criteria

1. WHEN an authenticated user generates an Enhanced_Prompt, THE Prompt_Enhancer SHALL save the Input_Prompt (maximum 2000 characters), Enhanced_Prompt (maximum 4000 characters), Target_Platform, style, and detail level to the user's history in the Supabase database within 3 seconds of generation
2. THE Prompt_Enhancer SHALL display the 20 most recent enhancement results in reverse chronological order within a collapsible history panel that is collapsed by default, visible only to authenticated users
3. WHEN a user clicks a history item, THE Prompt_Enhancer SHALL populate the output area with the saved Enhanced_Prompt and display the original Input_Prompt in the input field within 1 second of the click
4. WHEN an authenticated user clicks the delete control on a history item, THE Prompt_Enhancer SHALL display a confirmation prompt before removal, and remove the item from the history panel and the Supabase database only after the user confirms
5. THE Prompt_Enhancer SHALL store history data in localStorage for anonymous users (last 5 results) and in Supabase for authenticated users (last 20 results), discarding the oldest entry when the respective limit is exceeded
6. IF saving a history entry to Supabase fails due to a network or database error, THEN THE Prompt_Enhancer SHALL display an error message indicating the history entry could not be saved and SHALL retain the Enhanced_Prompt in the output area so the user can copy it manually
7. IF deletion of a history item fails due to a network or database error, THEN THE Prompt_Enhancer SHALL display an error message indicating the deletion could not be completed and SHALL retain the item in the history panel unchanged
