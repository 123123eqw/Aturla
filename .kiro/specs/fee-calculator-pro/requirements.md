# Requirements Document

## Introduction

Comprehensive monetization system for the Zuxop Fee Calculator page (`/fee-calculator`). The Fee Calculator is currently a free tool for Shopee & TikTok Shop sellers to calculate marketplace fees, admin costs, and net revenue. This feature introduces six monetization strategies: a freemium/Pro subscription tier, lead generation via email capture, contextual affiliate links, consultation service CTAs, digital product sales, and cross-sell to other Zuxop products.

## Glossary

- **Fee_Calculator**: The existing free web tool at `/fee-calculator` that calculates marketplace fees for Shopee and TikTok Shop sellers
- **Pro_Subscription**: A paid monthly subscription (Rp 29K–49K/month) that unlocks premium features
- **Free_User**: A visitor using the Fee Calculator without a Pro subscription
- **Pro_User**: An authenticated user with an active Pro subscription
- **Bulk_Calculator**: A Pro feature that processes multiple products from a CSV upload in a single operation
- **Fee_Template**: A saved set of fee percentages and configurations associated with a specific store
- **Cross_Marketplace_Comparison**: A Pro feature that displays profit calculations for the same product across Shopee and TikTok Shop side by side
- **Fee_Simulation**: A Pro feature that models the impact of hypothetical fee changes on profit margins
- **Lead_Gate**: A UI component that requires email submission before granting access to a resource
- **Email_Collector**: The system component responsible for capturing, validating, and storing user email addresses
- **Report_Generator**: The system component that produces PDF and Excel exports of calculation results
- **Digital_Product_Store**: The section of the page that displays and sells downloadable digital products
- **Consultation_CTA**: A call-to-action component that directs users to a consultation booking flow
- **Supabase_Auth**: The authentication system powered by Supabase used for user registration and login
- **Paywall_Modal**: A modal dialog that prompts Free Users to upgrade when they attempt to access Pro features

## Requirements

### Requirement 1: Pro Subscription Access Control

**User Story:** As a seller, I want to subscribe to a Pro plan so that I can access advanced calculator features that help me manage my business more efficiently.

#### Acceptance Criteria

1. WHEN a Free_User attempts to use a Pro-only feature (multi-product batch calculation, profit comparison across marketplaces, or calculation history export), THE Paywall_Modal SHALL display the subscription options with pricing (Rp 29K/month basic, Rp 49K/month premium) within 2 seconds of the interaction
2. WHEN a user completes payment and the payment gateway returns a success confirmation, THE Supabase_Auth SHALL activate the Pro_Subscription and grant access to Pro features within 5 seconds of payment confirmation
3. IF a payment attempt fails or is cancelled by the user, THEN THE Fee_Calculator SHALL display an error message indicating the failure reason and retain the user's current Free_User access level without data loss
4. WHILE a Pro_Subscription is active, THE Fee_Calculator SHALL display a "Pro" badge adjacent to the user's profile indicator and unlock all premium features for that user
5. WHEN a Pro_Subscription expires, THE Fee_Calculator SHALL revert the user to Free_User access level, retain their saved calculation history for 30 days, and delete the saved data permanently after the 30-day retention period elapses
6. THE Fee_Calculator SHALL allow Free_Users to perform single-product fee calculations (one product per calculation, for one marketplace at a time) with no limit on the number of calculations performed

### Requirement 2: Bulk Product Calculation via CSV Upload

**User Story:** As a Pro seller with many products, I want to upload a CSV file of my products so that I can calculate fees for all of them at once instead of one by one.

#### Acceptance Criteria

1. WHEN a Pro_User uploads a CSV file that contains the required header row and at least one data row, is UTF-8 encoded, uses comma delimiters, is no larger than 5 MB, and contains no more than 500 data rows, THE Bulk_Calculator SHALL parse and calculate fees for each valid row within 10 seconds
2. THE Bulk_Calculator SHALL accept CSV files with a header row containing the following columns: product name (max 100 characters), price (numeric, 1 to 999,999,999), packing cost (numeric, 0 to 999,999,999), and fee percentages each ranging from 0 to 100: admin, live extra, GOX, spaylater, affiliate, iklan
3. WHEN a CSV file contains a row where any required numeric field is non-numeric, price is less than 1, any fee percentage is outside 0–100, or product name exceeds 100 characters, THE Bulk_Calculator SHALL skip that row, continue processing remaining rows, and display a summary listing each skipped row number with a description indicating which field failed validation
4. IF a CSV file contains zero valid data rows after validation, THEN THE Bulk_Calculator SHALL display an error message indicating that no rows could be processed and list all row-level errors
5. WHEN bulk calculation completes with at least one valid row, THE Bulk_Calculator SHALL display results in a table sortable by product name, total fees, and net revenue columns, showing product name, total fees, and net revenue for each successfully processed product
6. IF a Pro_User uploads a file that is not CSV format, exceeds 5 MB, or exceeds 500 data rows, THEN THE Bulk_Calculator SHALL reject the file before processing and display an error message indicating the specific constraint violated
7. IF a Free_User attempts to use the Bulk_Calculator, THEN THE Paywall_Modal SHALL appear prompting subscription upgrade

### Requirement 3: Export Reports as PDF and Excel

**User Story:** As a Pro seller, I want to export my calculation results as PDF or Excel files so that I can share them with my team or use them for bookkeeping.

#### Acceptance Criteria

1. WHEN a Pro_User clicks the export button, THE Report_Generator SHALL display a format selection offering PDF and Excel (XLSX) options
2. WHEN PDF export is selected, THE Report_Generator SHALL generate a PDF containing the application logo, all calculation results for the active marketplace tab (Shopee or TikTok), fee breakdowns per product, and a totals summary, and deliver the file for download within 5 seconds
3. WHEN Excel export is selected, THE Report_Generator SHALL generate an XLSX file with one row per calculation result, columns for product name, selling price, each fee category amount, total fees, and net income, and deliver the file for download within 5 seconds
4. WHEN an export file is generated, THE Report_Generator SHALL include the export date, marketplace type (Shopee or TikTok), and total product count in the file header section
5. IF a Free_User attempts to export, THEN THE Paywall_Modal SHALL appear prompting subscription upgrade
6. IF the Pro_User initiates export with no calculation results in the active marketplace tab, THEN THE Report_Generator SHALL display an error message indicating that at least one calculation result is required before exporting
7. IF file generation exceeds 5 seconds or fails, THEN THE Report_Generator SHALL display an error message indicating the export failed and allow the user to retry

### Requirement 4: Save Fee Templates per Store

**User Story:** As a Pro seller managing multiple stores, I want to save fee configurations as templates so that I can quickly apply the correct fee structure without re-entering values each time.

#### Acceptance Criteria

1. WHEN a Pro_User saves a template, THE Fee_Calculator SHALL store the template name (1 to 50 characters), marketplace type (Shopee or TikTok Shop), and all fee percentage values in the Supabase database
2. WHEN a Pro_User selects a saved template, THE Fee_Calculator SHALL populate all fee input fields with the template values within 1 second of selection
3. THE Fee_Calculator SHALL allow a Pro_User to save up to 20 templates per account
4. IF a Pro_User attempts to save a template with a name that already exists within the same marketplace type, THEN THE Fee_Calculator SHALL prompt the user to confirm overwriting the existing template or cancel the operation
5. WHEN a Pro_User edits an existing template, THE Fee_Calculator SHALL update the stored values and display a confirmation message that remains visible for at least 3 seconds
6. WHEN a Pro_User deletes a template, THE Fee_Calculator SHALL display a confirmation prompt before removal, and remove the template only after the user confirms
7. IF a Pro_User attempts to save a template with an empty name or a name exceeding 50 characters, THEN THE Fee_Calculator SHALL display a validation error indicating the name must be between 1 and 50 characters and SHALL NOT save the template
8. IF a Free_User attempts to save a template, THEN THE Paywall_Modal SHALL appear prompting subscription upgrade
9. IF the Supabase database is unavailable when a Pro_User saves, edits, or deletes a template, THEN THE Fee_Calculator SHALL display an error message indicating the operation failed and SHALL preserve the user's input data

### Requirement 5: Cross-Marketplace Profit Comparison

**User Story:** As a seller on both Shopee and TikTok Shop, I want to compare profit margins for the same product across both marketplaces so that I can decide where to focus my sales efforts.

#### Acceptance Criteria

1. WHEN a Pro_User enters product details in the comparison view, THE Cross_Marketplace_Comparison SHALL calculate and display net revenue for both Shopee and TikTok Shop side by side
2. THE Cross_Marketplace_Comparison SHALL highlight which marketplace yields higher net revenue with a visual indicator (color and percentage difference)
3. THE Cross_Marketplace_Comparison SHALL allow the user to input different fee structures for each marketplace independently
4. WHEN comparison results are displayed, THE Cross_Marketplace_Comparison SHALL show the absolute and percentage difference in net revenue between the two marketplaces
5. IF a Free_User attempts to use the comparison feature, THEN THE Paywall_Modal SHALL appear prompting subscription upgrade

### Requirement 6: Auto Fee Change Simulation

**User Story:** As a seller, I want to simulate how changes in marketplace fees would affect my profit so that I can prepare pricing strategies in advance.

#### Acceptance Criteria

1. WHEN a Pro_User adjusts a fee slider or numeric input in simulation mode, THE Fee_Simulation SHALL recalculate and display updated net revenue within 200ms of the last input change
2. THE Fee_Simulation SHALL allow independent adjustment of each fee component (admin, live extra, GOX, spaylater, affiliate, iklan) via a slider (range 0.0% to 100.0%, step 0.1%) or numeric input (range 0.0% to 100.0% for percentage fees, 0 to 999,999,999 IDR for nominal fees)
3. WHILE simulation mode is active, THE Fee_Simulation SHALL display a side-by-side comparison showing: current fee percentages, simulated fee percentages, current net revenue per product, simulated net revenue per product, and the difference in IDR between them
4. THE Fee_Simulation SHALL support batch simulation across up to 500 products from the user's calculation history, applying the simulated fee values to all products simultaneously
5. IF a Free_User attempts to access the simulation feature, THEN THE Paywall_Modal SHALL appear and prevent access to simulation controls until the user upgrades to a Pro subscription
6. IF a Pro_User enters a fee value outside the allowed range (below 0% or above 100% for percentage, below 0 or above 999,999,999 for nominal), THEN THE Fee_Simulation SHALL reject the input, revert to the last valid value, and display an inline error message indicating the allowed range
7. IF a Pro_User activates batch simulation with no products in their calculation history, THEN THE Fee_Simulation SHALL display an empty state message indicating that at least one product calculation must exist before batch simulation can be used

### Requirement 7: Unlimited Cloud-Synced History

**User Story:** As a Pro seller, I want my calculation history saved in the cloud with no limit so that I can access it from any device and never lose my data.

#### Acceptance Criteria

1. WHILE a Pro_Subscription is active, THE Fee_Calculator SHALL store all calculation results in the Supabase database with no quantity limit
2. WHEN a Pro_User logs in from a different device, THE Fee_Calculator SHALL sync and display their complete calculation history within 3 seconds for up to 500 entries, or within 8 seconds for histories exceeding 500 entries
3. THE Fee_Calculator SHALL continue to store results in localStorage for Free_Users with a maximum of 100 entries per marketplace tab, discarding the oldest entry when the limit is exceeded
4. WHEN a Pro_User's subscription expires, THE Fee_Calculator SHALL retain their cloud history in read-only mode for 30 days, during which the user can view and search history but cannot create new cloud-stored calculations or delete existing entries
5. THE Fee_Calculator SHALL display calculation history in reverse chronological order grouped by calendar date using the user's local timezone
6. IF cloud sync fails due to network unavailability, THEN THE Fee_Calculator SHALL store the calculation result locally, display an indicator that sync is pending, and automatically retry sync when connectivity is restored
7. IF the 30-day read-only grace period elapses without subscription renewal, THEN THE Fee_Calculator SHALL permanently delete the expired user's cloud history and revert the account to Free_User localStorage-only behavior

### Requirement 8: Lead Generation via Email Capture

**User Story:** As the Zuxop business, I want to capture seller email addresses so that I can build a mailing list for marketing and upselling purposes.

#### Acceptance Criteria

1. WHEN a Free_User clicks "Download Full Fee Report", THE Lead_Gate SHALL display an email input form before generating the report
2. WHEN a valid email is submitted, THE Email_Collector SHALL store the email address in the Supabase database with the submission timestamp and a source identifier indicating the originating calculator tab (Shopee or TikTok)
3. IF the submitted email does not match a valid format (RFC 5322 local@domain.tld structure, maximum 254 characters), THEN THE Email_Collector SHALL display an inline error message indicating the format requirement and SHALL NOT submit the form
4. WHEN email capture is successful, THE Lead_Gate SHALL generate and deliver the requested fee report as a PDF file download containing the user's current calculation results
5. IF the submitted email already exists in the database, THEN THE Email_Collector SHALL proceed without creating a duplicate entry and still deliver the report
6. THE Lead_Gate SHALL display a checkbox for opt-in to "Weekly Seller Profit Tips" newsletter with the checkbox unchecked by default
7. IF the email storage operation fails due to a database error, THEN THE Lead_Gate SHALL display an error message indicating the submission could not be processed and SHALL allow the user to retry without re-entering the email address

### Requirement 9: Contextual Affiliate Links

**User Story:** As the Zuxop business, I want to display relevant affiliate links within the calculator results so that I can earn commission from referrals without disrupting the user experience.

#### Acceptance Criteria

1. WHEN a calculation result yields net revenue (pendapatan bersih) below 10% of the selling price (harga jual), THE Fee_Calculator SHALL display a contextual suggestion section below that result card, linking to a pre-configured financial service (e.g., "Butuh modal? Coba Shopee Pinjaman")
2. THE Fee_Calculator SHALL render each affiliate link with a visible label containing the word "Rekomendasi" or "Iklan", positioned outside the result card's bordered area so that users can distinguish affiliate content from calculation output without scrolling
3. THE Fee_Calculator SHALL display a maximum of 2 affiliate suggestions per individual calculation result, and no more than 2 visible at any time across all results on the page
4. WHEN a user clicks an affiliate link, THE Fee_Calculator SHALL open the destination URL in a new browser tab (target="_blank" with rel="noopener noreferrer") and record the click event including the link identifier and a timestamp
5. IF no affiliate links are configured or available for display, THEN THE Fee_Calculator SHALL render the calculation results without any affiliate suggestion section and without placeholder or empty space

### Requirement 10: Consultation Service CTA

**User Story:** As a seller who needs personalized help, I want to see an option to book a consultation so that I can get expert advice on optimizing my marketplace profits.

#### Acceptance Criteria

1. THE Fee_Calculator SHALL display a consultation CTA section below the calculation results area, visible regardless of whether a calculation has been performed
2. THE Consultation_CTA SHALL include the value proposition text "Butuh bantuan optimasi profit? Konsultasi dengan tim kami" and a contact action button labeled with the destination channel name (e.g., "Hubungi via WhatsApp")
3. WHEN a user clicks the consultation CTA, THE Fee_Calculator SHALL open a WhatsApp link in a new browser tab with a pre-filled message containing the currently active marketplace tab name (Shopee or TikTok Shop)
4. THE Consultation_CTA SHALL use a card-style layout with the same border-radius, padding, and font styles as other Card components on the page, and SHALL not exceed the width of the calculator section
5. IF the WhatsApp link fails to open (e.g., blocked by browser), THEN THE Fee_Calculator SHALL display the WhatsApp contact number as selectable text so the user can copy it manually

### Requirement 11: Digital Product Sales

**User Story:** As the Zuxop business, I want to sell digital products (Excel templates, ebooks, courses) on the Fee Calculator page so that I can generate additional revenue from engaged sellers.

#### Acceptance Criteria

1. THE Digital_Product_Store SHALL display available digital products in a section positioned below the fee calculator results area on the Fee Calculator page
2. THE Digital_Product_Store SHALL show each product with a title (maximum 80 characters), a description (maximum 200 characters), price formatted in Rupiah (IDR), and a purchase button
3. WHEN a user clicks a product purchase button, THE Digital_Product_Store SHALL navigate to the product's external checkout URL as stored in the Supabase product record
4. THE Digital_Product_Store SHALL display a minimum of 3 and a maximum of 12 products, including at minimum: an Excel fee calculator template, an ebook ("Rahasia Profit Marketplace"), and a seller course
5. THE Digital_Product_Store SHALL load product data from the Supabase database to allow dynamic updates without code changes
6. IF the Supabase product data fails to load or returns an empty result, THEN THE Digital_Product_Store SHALL hide the digital products section without displaying an error to the user
7. WHILE product data is being fetched from Supabase, THE Digital_Product_Store SHALL display a loading skeleton placeholder in the digital products section

### Requirement 12: Zuxop Product Cross-Sell

**User Story:** As the Zuxop business, I want to promote other Zuxop products (premium accounts, vouchers) to Fee Calculator users so that I can increase overall platform revenue.

#### Acceptance Criteria

1. THE Fee_Calculator SHALL display a cross-sell banner section below the calculator card, containing at most 2 product cards, each showing the product name, a short description (maximum 60 characters), and a call-to-action link
2. WHILE the Shopee tab is active, THE Fee_Calculator SHALL display cross-sell product cards tagged with the "shopee" marketplace category in Supabase, and WHILE the TikTok tab is active, THE Fee_Calculator SHALL display product cards tagged with the "tiktok" marketplace category
3. WHEN a user clicks a cross-sell product card, THE Fee_Calculator SHALL open the corresponding product page on zuxop.com in a new browser tab
4. THE Fee_Calculator SHALL limit cross-sell displays to a maximum of 2 product cards per marketplace tab to maintain page focus on the calculator tool
5. THE Fee_Calculator SHALL load cross-sell product data from the Supabase database to allow dynamic updates without code changes
6. IF the Supabase cross-sell data fails to load or returns no products for the active tab, THEN THE Fee_Calculator SHALL hide the cross-sell banner section without displaying an error and without affecting calculator functionality

### Requirement 13: Manual Payment & Admin Activation

**User Story:** As a seller who wants to upgrade to Pro, I want to submit a manual payment (transfer bank/e-wallet) so that an admin can verify and activate my Pro subscription.

#### Acceptance Criteria

1. WHEN a user selects a subscription plan from the Paywall_Modal, THE Fee_Calculator SHALL display payment instructions showing the bank account / e-wallet details and the exact amount to transfer (Rp 29K or Rp 49K)
2. WHEN a user submits a payment proof (upload screenshot or input transaction reference), THE Fee_Calculator SHALL create a pending subscription request in the Supabase database with user ID, plan type, payment proof URL, and submission timestamp
3. THE Fee_Calculator SHALL display the current subscription request status (pending, active, expired, rejected) in the user's account section
4. WHEN an admin approves a subscription request via the Admin Panel, THE Supabase database SHALL update the user's subscription status to "active" with the start date and expiry date (30 days from activation)
5. WHEN a Pro_Subscription is activated by admin, THE Fee_Calculator SHALL grant immediate access to Pro features on the user's next page load or within 10 seconds via real-time subscription check
6. WHEN a subscription is within 7 days of expiry, THE Fee_Calculator SHALL display a renewal reminder notification once per login session until the user dismisses it or renews
7. IF an admin rejects a subscription request, THEN THE Fee_Calculator SHALL display a notification to the user indicating the rejection reason and allow them to resubmit with corrected payment proof

### Requirement 14: Analytics and Conversion Tracking

**User Story:** As the Zuxop business, I want to track user interactions with monetization elements so that I can optimize conversion rates and revenue.

#### Acceptance Criteria

1. WHEN a user interacts with a monetization element (paywall view, email submit, affiliate click, CTA click, product purchase), THE Fee_Calculator SHALL emit a tracking event containing: element type, action name, ISO 8601 timestamp, session identifier, and page path
2. THE Fee_Calculator SHALL track conversion funnel stages where each stage is defined by a specific event: free usage (first calculator result generated) → paywall impression (paywall element rendered in viewport) → subscription start (user initiates payment) → subscription completion (payment confirmation received)
3. THE Fee_Calculator SHALL track email capture rate calculated as the number of successful email submissions divided by the number of report download button clicks, computed over a rolling 30-day window
4. THE Fee_Calculator SHALL store analytics events in the Supabase database with a minimum retention period of 90 days
5. IF a database write fails when storing an analytics event, THEN THE Fee_Calculator SHALL retry the write up to 3 times with exponential backoff and silently discard the event after all retries are exhausted without blocking the user interaction
6. THE Fee_Calculator SHALL not emit duplicate tracking events for the same user interaction within a 1-second deduplication window per session
