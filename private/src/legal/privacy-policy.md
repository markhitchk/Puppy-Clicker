# Puppy Clicker — Privacy Policy

> **Effective:** December 28, 2026  
> **Version:** 3  
> **What changed in this version:** This version discloses more of what already happens and documents new privacy tools. It now plainly describes the staff-only Discord sign-in log, the network-check providers that receive IP addresses, the Ko-fi donation embed, and Google AdSense advertising on the website (earlier wording said no advertising cookies were active while the AdSense script loaded on page view — the script now loads only if you open the optional Ads viewer, and this policy describes that accurately). It adds per-purpose legal bases, a fuller provider list, and a retention list. It also documents new Privacy Center tools shipping with this version: a self-serve data export and "what we hold" summary, a staff-reviewed erasure process with the categories that may be retained, consent receipts, and respect for the Global Privacy Control signal.  
> **Provider:** Harley's Studios  
> **Privacy contact:** harleytg.hq@gmail.com

This policy describes personal information handled when you use the **Puppy Clicker website** at https://puppy-clicker.vercel.app, connect a Paw ID, use a linked Android app, or use community features. One Paw ID works across Pup Clinker, Puppy Clicker and Kitty Tap — each game keeps its own progress. Different Android installation and save-protection details may also appear in the Android app's privacy information.

## 1. Information we process

- **Paw ID:** username, display name, account identifiers, required verified recovery email (and any support contact email you provide), authentication provider links (including Discord), avatar and account standing.
- **Game data:** linked cloud progress, rewards, roster, inventory, trade/gift actions, daily challenges and authoritative gameplay transaction records.
- **PupEye security:** installation and session identifiers, signing-key *public* fingerprints, save generations, integrity events, moderation records, account restrictions and network risk checks where enabled. Device private signing keys are not intentionally uploaded.
- **Website activity:** a short-lived browser session identifier, server-observed IP address, browser user agent, safe page category, timestamps, sign-in or registration outcomes, and error codes. We do not intentionally put passwords, tokens, page query strings or raw error traces into website activity records.
- **Staff sign-in log:** when you sign in or register, our authentication service posts an event to a staff-only Discord channel used for account security and abuse investigation. The post can include the event type and outcome, your account identifier, your Discord ID if your account is linked to Discord, a device/browser summary, your approximate region and country, and your IP address hidden behind a Discord spoiler so it is not visible until a staff member deliberately reveals it. Only authorized Harley's Studios staff can access that channel. Passwords and authentication tokens are not included.
- **Network checks:** to detect VPN, proxy and other network abuse, your IP address may be sent to the network-check providers listed in section 4, and the result (such as VPN/proxy detection and approximate region/country) may be stored with the check.
- **Community features:** messages you submit, moderation decisions, reports, blocks and membership, and optional leaderboard statistics. Published chat is visible to channel members and moderators.
- **Preferences and consent receipts:** interface language, theme and other preferences stored in browser storage. When you make a cookie/storage choice we store the choice with its version and timestamp; if you opt in to the public leaderboard we store the time of that opt-in. These receipts let us show what you agreed to and when.
- **Privacy requests:** the type of request, any note you add, its status and outcome, and records needed to show how it was handled.

## 2. Why we use this information — legal bases

Depending on the purpose, we rely on different legal bases:

- **Contract (providing the service you asked for):** creating and securing your Paw ID, saving and syncing game progress, trades, gifts and other gameplay features, and responding to account support requests.
- **Legitimate interests (security and abuse prevention):** PupEye integrity and fair-play checks, network/VPN risk checks, the staff sign-in log, moderation, ban and alt-account enforcement, and protecting other players. We balance these against your rights and limit them to what security requires.
- **Consent (genuinely optional activities):** public leaderboard participation, optional browser customization storage, and optional Discord account linking. You can withdraw consent at any time (section 8); withdrawing does not affect processing that already happened. A privacy-policy acknowledgment is **not** consent to unrelated tracking.
- **Legal obligation:** keeping or disclosing records where applicable law requires it, and handling privacy-rights requests.

## 3. Website storage and cookies

Paw ID sign-in sessions are stored in your browser so you can stay signed in. On supported browsers, Puppy Clicker encrypts saved Supabase authentication sessions using AES-GCM before writing them to localStorage. The non-exportable cryptographic key is kept in the website's origin-scoped IndexedDB storage. Existing saved sessions are upgraded automatically. If browser encryption or persistent storage is unavailable, new sessions are retained in memory only and may require signing in again after reloading.

This browser-side encryption protects against some forms of passive localStorage exposure; **it does not prevent malicious scripts running on our website from accessing an active session**, and it is not equivalent to an HttpOnly server-managed authentication cookie. Passwords and authentication tokens are not intentionally put into our website activity logs. Other browser storage holds interface preferences and pending gameplay synchronization actions.

We do not use our own analytics cookies or analytics tracking. **Advertising:** ads appear only inside an optional "Ads" viewer on pages outside gameplay, and only when an ad unit is configured; there are no inline ad placements and no rewards for viewing ads. The Google AdSense script is **not loaded when a page opens** — it loads only after you tap the Ads button yourself. Once loaded, Google may set or read cookies and receive technical information such as your IP address under Google's own policies. If you never open the Ads viewer, the script never loads. You can also block it with your browser's site-data and cookie controls or an ad blocker. Hosting, authentication, and other external providers may also use their own security cookies or similar technologies to deliver their services. **We cannot encrypt or control third-party cookies from browser JavaScript.**

The website displays a cookie/storage notice and saves your decision locally in `puppy-clicker:cookie-choice:v1`, together with the choice version and the time you made it. The categories are:
- **Essential (always on):** authentication, PupEye/security, local game action sync queue and the consent decision. The website cannot safely disable these while providing account gameplay.
- **Browser customization (optional):** remembers website appearance, graphics, pointer and language choices between visits. Choosing Necessary only stops new persistence of these settings and removes their existing saved values; customization can still work temporarily in the current tab. Existing users' settings remain until they make their first choice.
- **Analytics:** not used; it cannot be enabled through the current settings.
- **Advertising:** off unless you open the optional Ads viewer, as described above; it is not enabled by these settings.

**Global Privacy Control:** if your browser sends a Global Privacy Control (GPC) signal, we treat it as a choice against optional browser customization storage, the same as choosing Necessary only, for as long as your browser keeps sending the signal. While GPC is on, optional customization is not persisted even if it was previously allowed; previously saved preferences are not deleted by the signal itself.

Manage these choices at any time through **Browser Settings → Browser storage & privacy** or the **Privacy Center**. The same settings offer an explicit, category-by-category local-data clearing control for saved customizations, notification display state, app reminder choices, the consent decision and this browser's Paw ID session. Signing out may pause pending gameplay syncing until you sign in again. **These controls never wipe cloud saves, database accounts or pending IndexedDB gameplay actions.** They also do not erase server-side activity or provider-controlled cookies; use a privacy-rights request or your browser's site-data controls as appropriate.

## 4. Who receives information — providers

We do not sell your cloud game saves or PupEye security records to advertisers. Authorized administrators and developers may view information needed for support, security, privacy requests and moderation. The providers below process information to run the service, each under its own terms and privacy policy:

- **Supabase** — account authentication, database and gameplay/security backend, including the authentication service that posts the staff sign-in log. Processes account, game and security records and ordinary request information such as IP addresses.
- **Vercel** — website hosting. Processes ordinary request information such as IP addresses and user agents to serve the site.
- **Discord** — optional sign-in/account linking (we may receive Discord ID, username, display name, avatar information and email where permitted by the scopes and returned by Discord), and the staff-only sign-in log channel described in section 1. Discord login or linking is optional when username/password authentication is available.
- **ProxyCheck** — network/VPN risk checks. Receives IP addresses we check and returns risk and approximate location results.
- **ipwho.is** — IP location lookups for approximate region/country. Receives the IP addresses we look up.
- **GitHub** — hosting for some streamed assets and legal documents. Receives ordinary request information such as IP addresses when those resources are loaded.
- **Ko-fi** — optional donations. The Donate page embeds Ko-fi's checkout in a frame and also links out to Ko-fi; donations are processed by Ko-fi under Ko-fi's own terms and privacy policy. **We do not receive your card or payment details.** If you choose to copy your Paw ID name into Ko-fi's form, that text goes to Ko-fi because you put it there.
- **Google (AdSense)** — advertising script that loads only when you open the optional Ads viewer, as described in section 3. Google may receive technical information and set or read cookies under Google's own policies.

## 5. Sharing and cross-border transfers

Beyond the providers in section 4 and disclosures required by law, we do not share your personal information with third parties for their own marketing. Hosting and service providers may process information outside your country, potentially outside the EEA/UK. The specific locations and transfer mechanisms for each provider are those in that provider's current terms; we do not claim a specific transfer mechanism (such as standard contractual clauses) for a provider unless its terms provide one. Contact us if you need the current position for a particular provider.

## 6. Public leaderboard and moderated chat

Leaderboard participation is opt-in, and we record the time you opted in. If you join, your chosen public name and selected game statistics can be displayed; email, IP addresses, Friend Code and private save contents are not leaderboard fields. You can leave the leaderboard at any time, which withdraws that consent going forward.

**Community chat is not end-to-end encrypted.** PupEye screens messages before publication; messages without detected flags may be automatically published, while flagged or uncertain messages are held for staff review. Authorized moderators may review and remove messages after publication. Automated screening does not guarantee that all harmful content is detected. Chat reports and decisions may be retained for safety review.

## 7. Retention

- **Website activity, sessions and network checks:** 30 days. Cleanup runs opportunistically inside the application rather than on a guaranteed schedule, so a record can remain somewhat longer before the cleanup next runs.
- **Chat held for staff review:** messages not reviewed within approximately 24 hours expire before publication.
- **Published community chat messages do not expire** on a schedule; messages remain visible until removed through moderation or account/data deletion.
- **Chat reports:** approximately 90 days. **Moderation action records:** approximately 180 days.
- **PupEye fair-play and strict-enforcement records:** approximately 90 days.
- **Paw ID, cloud progress, device and transaction information:** while the account is active and as necessary afterwards for ongoing security, legal claims or support.
- **Staff sign-in log posts, privacy-request records, ban/IP-ban records and backups:** retained as needed for security, legal and accountability purposes and reviewed; we do not publish a fixed period for these because no verified automatic purge schedule currently applies to them. Submitting a privacy request does not automatically erase data.

These periods are not a guarantee that every backup, third-party log or legally retained record is immediately removed.

## 8. Your privacy rights

Depending on applicable law you may request access, correction, a portable copy, restriction, objection or deletion, and you may withdraw consent for optional processing (leaderboard participation, browser customization storage, Discord linking) at any time without affecting the lawfulness of earlier processing.

- **See and export your data yourself:** signed-in players can use the [Privacy Center](/account/privacy) to view a "what we hold" summary of the categories of information linked to their account and to download a self-serve JSON export of their data.
- **Requests and erasure:** you can submit a request and check its status at the [Privacy Center](/account/privacy). If you cannot sign in, email **harleytg.hq@gmail.com** instead. We may need to verify your identity before releasing or deleting personal data, including data linked to the Android app.
- **Response time:** we aim to respond without undue delay and generally within one month of receiving a verified request. If a request is complex or we receive many requests, the law may allow an extension; if we use one, we will tell you within the first month and explain why.
- **Deletion is reviewed, not automatic:** requesting account erasure starts a staff-reviewed process. Before anything is deleted, staff see a preview of what would be removed and must confirm the erasure explicitly; the decision is recorded in an audit record. Deleting your Paw ID removes your account and its linked cloud progress for Pup Clinker and Puppy Clicker. It does not delete saves stored only on your device, or separate Kitty Tap progress. A verified deletion could remove your linked cloud progress and access across the website and Android. Some categories may be retained where a lawful exception applies — in particular ban and safety records, the admin audit record of the erasure itself, an anonymized receipt showing the request was handled, and a retired username/friend-code marker so a deleted identity cannot be re-registered by someone else. We will explain the outcome, anything retained and why, and your complaint options.
- **Global Privacy Control:** as described in section 3, a GPC signal is respected for optional browser customization storage.
- **Complaints:** you may complain to the applicable supervisory/data protection authority, in addition to contacting us first so we can try to resolve the issue.

## 9. PupEye and decisions

PupEye and related account systems can detect suspicious gameplay, save integrity problems and prohibited online behavior. Technical controls may reject transactions or restrict access. You can request human review of a PupEye or moderation decision through support. We do not rely on the Privacy Center to override active security measures or to automatically determine whether an account should be banned.

## 10. Younger users

Puppy Clicker is intended to be accessible to a broad audience. Community features require additional safeguards for younger users. Where applicable law requires parental permission for a child's information or online services, such permission must be obtained and verified before processing based on that consent. Contact support about a child's data or safety concerns.

## 11. Security

We use account authorization checks, restricted server access, transport security, limited staff access and PupEye integrity protections. No service can promise perfect protection. Please do not submit passwords or access tokens in privacy requests.

## 12. Changes and contact

We may update this policy to reflect changes in the website, Android services or applicable laws. Material changes will be communicated as appropriate, and each version carries a version number, effective date and what-changed note. For privacy questions or rights requests contact **harleytg.hq@gmail.com** or visit the [Privacy Center](/account/privacy).
