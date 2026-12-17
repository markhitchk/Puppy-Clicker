# Puppy Clicker — Privacy Policy

> **Effective:** December 6, 2026  
> **Version:** 2  
> **What changed in this version:** Added this version and change note. This revision does not change what information we handle or why.  
> **Provider:** Harley's Studios  
> **Privacy contact:** harleytg.hq@gmail.com

This policy describes personal information handled when you use the **Puppy Clicker website** at https://puppy-clicker.vercel.app, connect a Pup Account, use a linked Android app, or use community features. Different Android installation and save-protection details may also appear in the Android app's privacy information.

## 1. Information we process

- **Pup Account:** username, display name, account identifiers, optional support/recovery email, authentication provider links (including Discord), avatar and account standing.
- **Game data:** linked cloud progress, rewards, roster, inventory, trade/gift actions, daily challenges and authoritative gameplay transaction records.
- **PupEye security:** installation and session identifiers, signing-key *public* fingerprints, save generations, integrity events, moderation records, account restrictions and network risk checks where enabled. Device private signing keys are not intentionally uploaded.
- **Website activity:** a short-lived browser session identifier, server-observed IP address, browser user agent, safe page category, timestamps, sign-in or registration outcomes, and error codes. We do not intentionally put passwords, tokens, page query strings or raw error traces into website activity records.
- **Community features:** messages you submit, moderation decisions, reports, blocks and membership, and optional leaderboard statistics. Published chat is visible to channel members and moderators.
- **Preferences:** interface language, theme and other preferences stored in browser storage.

## 2. Why we use this information

We process information to provide account access, maintain game progress and exchange features, enforce game rules, respond to support/privacy requests, detect abuse and protect users. Depending on the specific processing, relevant legal bases may include performance of our service agreement, legitimate interests in security and abuse prevention, compliance with legal obligations, and consent for genuinely optional activities such as public leaderboard participation. A privacy-policy acknowledgment is **not** consent to unrelated tracking.

## 3. Website storage and cookies

Pup Account sign-in sessions are stored in your browser so you can stay signed in. On supported browsers, Puppy Clicker encrypts saved Supabase authentication sessions using AES-GCM before writing them to localStorage. The non-exportable cryptographic key is kept in the website's origin-scoped IndexedDB storage. Existing saved sessions are upgraded automatically. If browser encryption or persistent storage is unavailable, new sessions are retained in memory only and may require signing in again after reloading.

This browser-side encryption protects against some forms of passive localStorage exposure; **it does not prevent malicious scripts running on our website from accessing an active session**, and it is not equivalent to an HttpOnly server-managed authentication cookie. Passwords and authentication tokens are not intentionally put into our website activity logs. Other browser storage holds interface preferences and pending gameplay synchronization actions.

We do not currently use our own optional advertising or analytics cookies, and the website's consent controls do not enable any such trackers. Hosting, authentication, and other external providers may use their own security cookies or similar technologies to deliver their services. **We cannot encrypt or control third-party cookies from browser JavaScript.** If optional analytics or advertising tracking is introduced in the future, it must be documented and gated behind any legally required prior consent before activation.

The website displays a cookie/storage notice and saves your decision locally in `puppy-clicker:cookie-choice:v1`. The categories are:
- **Essential (always on):** authentication, PupEye/security, local game action sync queue and the consent decision. The website cannot safely disable these while providing account gameplay.
- **Browser customization (optional):** remembers website appearance, graphics, pointer and language choices between visits. Choosing Necessary only stops new persistence of these settings and removes their existing saved values; customization can still work temporarily in the current tab. Existing users' settings remain until they make their first choice.
- **Analytics and advertising:** not active; they cannot be enabled through the current settings.

Manage these choices at any time through **Browser Settings → Browser storage & privacy** or the **Privacy Center**. The same settings offer an explicit, category-by-category local-data clearing control for saved customizations, notification display state, Android app reminder choices, the consent decision and this browser's Pup Account session. Signing out may pause pending gameplay syncing until you sign in again. **These controls never wipe cloud saves, database accounts or pending IndexedDB gameplay actions.** They also do not erase server-side activity or provider-controlled cookies; use a privacy-rights request or your browser's site-data controls as appropriate.

## 4. Discord and other providers

If you authorize Discord, we may receive Discord ID, username, display name, avatar information and email where permitted by the scopes and returned by Discord. Discord login or linking is optional when username/password authentication is available. We use **Supabase** for account and gameplay infrastructure, **Vercel** for website hosting, and may load assets from **GitHub**. We may use **ProxyCheck** for network risk analysis when enabled. These providers may process technical request information, including IP addresses, under their own policies.

## 5. Sharing and cross-border transfers

We do not sell your cloud game saves or PupEye security records to advertisers. Authorized administrators and developers may view information needed for support, security, privacy requests and moderation. Hosting and service providers may process information outside your country, potentially outside the EEA/UK, subject to applicable contractual and legal safeguards. Specific provider locations and transfer mechanisms should be confirmed against current provider terms.

## 6. Public leaderboard and moderated chat

Leaderboard participation is opt-in. If you join, your chosen public name and selected game statistics can be displayed; email, IP addresses, Friend Code and private save contents are not leaderboard fields. You can leave the leaderboard.

**Community chat is not end-to-end encrypted.** PupEye screens messages before publication; messages without detected flags may be automatically published, while flagged or uncertain messages are held for staff review. Authorized moderators may review and remove messages after publication. Automated screening does not guarantee that all harmful content is detected. Chat reports and decisions may be retained for safety review.

## 7. Retention

- Website sessions, activity events and network-check records have a 30-day retention cleanup mechanism in the current application.
- Published community chat messages do not expire on a schedule; they remain visible until removed through moderation or account/data deletion. Messages held for staff review that are not reviewed within approximately 24 hours expire before publication. Chat reports are scheduled for approximately 90-day retention and moderation action records for approximately 180 days under current database rules.
- Pup Account, cloud progress, device and transaction information may remain while the account is active and as necessary for ongoing security, legal claims or support.
- Privacy-rights request receipts have their own response deadlines and will be subject to a separate retention schedule; submitting a request does not automatically erase data.

These periods are not a guarantee that every backup, third-party log or legally retained record is immediately removed.

## 8. Your privacy rights

Depending on applicable law you may request access, correction, a portable copy, restriction, objection or deletion. You can submit a request and check its status at the [Privacy Center](/account/privacy), or contact harleytg.hq@gmail.com. We may need to verify your identity before releasing or deleting personal data, including data linked to the Android app. We aim to respond without undue delay and generally within one month, subject to extensions allowed by law.

**Deletion is not automatic:** requesting account erasure starts a reviewed process. A verified deletion could remove your linked cloud progress and access across the website and Android. Some records may be withheld or retained where a lawful exception applies. We will explain an outcome or a refusal and available complaint options.

You may also complain to the applicable supervisory/data protection authority.

## 9. PupEye and decisions

PupEye and related account systems can detect suspicious gameplay, save integrity problems and prohibited online behavior. Technical controls may reject transactions or restrict access. You can request review through support. We do not rely on the Privacy Center to override active security measures or to automatically determine whether an account should be banned.

## 10. Younger users

Puppy Clicker is intended to be accessible to a broad audience. Community features require additional safeguards for younger users. Where applicable law requires parental permission for a child's information or online services, such permission must be obtained and verified before processing based on that consent. Contact support about a child's data or safety concerns.

## 11. Security

We use account authorization checks, restricted server access, transport security, limited staff access and PupEye integrity protections. No service can promise perfect protection. Please do not submit passwords or access tokens in privacy requests.

## 12. Changes and contact

We may update this policy to reflect changes in the website, Android services or applicable laws. Material changes will be communicated as appropriate. For privacy questions or rights requests contact **harleytg.hq@gmail.com** or visit the [Privacy Center](/account/privacy).

