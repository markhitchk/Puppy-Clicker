// PupEye alt-account review notice, built on the ban-notice template
// (enforcementEmailShell): same site logo header and 3-logo footer.
// Prepared for manual sending after staff approval — never auto-sent.
import {escapeHtml,emailCard,enforcementEmailShell,ENFORCEMENT_SITE} from "./enforcementEmail.js";

export const ALT_REVIEW_DISCORD = "https://discord.gg/HcZweHchbv";
export const ALT_REVIEW_EMAIL = "harleytg.hq@gmail.com";

const dateLabel = (value) => {
  const d = new Date(value);
  return Number.isFinite(d.getTime())
    ? d.toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric",timeZone:"UTC"})
    : "date not recorded";
};

// notice: {accounts:[{username,displayName,createdAt}], evidence,
//          contactEmail, recipientUsername}
export function buildAltReviewEmail(notice){
  const accounts = (notice.accounts || []).slice(0, 20);
  const evidence = notice.evidence || {};
  const count = accounts.length;
  const ipCount = Math.max(1, Number(evidence.registrationIpCount) || Number(evidence.ipCount) || 1);
  const recipient = notice.recipientUsername || accounts[0]?.username || "Player";
  const subject = "Puppy Clicker | Pup Account Review — Are these " + count + " accounts separate players?";
  const issued = "This account review was issued by PupEye, Puppy Clicker's anti-cheat system.";
  const intro = "We saw " + count + " Pup Accounts registered via " + ipCount +
    " IP address" + (ipCount === 1 ? "" : "es") +
    (evidence.sharedNetwork ? ", and one of those addresses appears to be under a school or shared network IP address" : "") +
    ". Puppy Clicker Support would like to know if these are " + count +
    " separate users, or alt accounts owned by the same player, which violates our account rules.";
  const sharedNote = "We understand friends, classmates, and family members often share school or household computers and networks, so a shared IP address alone does not prove these are alt accounts. That is why we are asking instead of assuming. No action has been taken and the accounts remain active.";
  const separate = "Reply confirming each username belongs to a different person, and we will close this review.";
  const alt = "Alt accounts are not accepted in Puppy Clicker. Each player may only have one Pup Account. " +
    "If one person owns more than one of these accounts, reply with the main username to keep and the alt username to remove.";
  const safety = "Please include only the usernames in your reply. Never send your password or Parental PIN — Support will never ask for them. A parent or guardian is welcome to reply instead.";
  const contacts = "Official contacts only: Discord " + ALT_REVIEW_DISCORD + " · Email " + ALT_REVIEW_EMAIL;
  const rows = accounts.map((a,i) => ["Account " + (i+1),
    String(a.username || "") + " — registered " + dateLabel(a.createdAt)]);
  const text = ["Hello " + recipient + ",", issued, intro,
    ...rows.map(([k,v]) => k + ": " + v),
    sharedNote, count + " separate users: " + separate, "Alt accounts: " + alt,
    safety, contacts, "Regards,\nPuppy Clicker Administration\nHarley's Studios",
    ENFORCEMENT_SITE].join("\n\n");
  const rowHtml = rows.map(([k,v]) =>
    '<tr><td style="padding:10px 0;border-bottom:1px solid #315466;color:#b5d0df;font-size:13px">' +
    escapeHtml(k) + '<br><strong style="color:#effbff;font-size:15px;overflow-wrap:anywhere">' +
    escapeHtml(v) + "</strong></td></tr>").join("");
  const bodyHtml =
    '<h1 style="font-size:26px;margin:0 0 15px;color:#effbff">Account review</h1>' +
    "<p>Hello " + escapeHtml(recipient) + ",</p>" +
    "<p>" + escapeHtml(issued) + "</p>" +
    "<p>" + escapeHtml(intro) + "</p>" +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#152f3e;border:1px solid #315466;border-radius:14px"><tr><td style="padding:16px">' +
    '<strong style="color:#00e5ff;font-size:12px">ACCOUNTS SEEN</strong>' +
    '<p style="padding:10px;border-radius:8px;background:#40351d;color:#ffd166;font-weight:bold">UNDER REVIEW — NO ACTION TAKEN</p>' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0">' + rowHtml + "</table></td></tr></table>" +
    "<p>" + escapeHtml(sharedNote) + "</p>" +
    '<h2 style="font-size:19px;color:#effbff">Please reply</h2>' +
    emailCard(count + " separate users", separate) +
    emailCard("Alt accounts", alt) +
    '<p style="color:#b5d0df;font-size:13px">' + escapeHtml(safety) + "</p>" +
    '<p style="color:#b5d0df;font-size:13px">' + escapeHtml(contacts) + "</p>" +
    "<p>Regards,<br><strong>Puppy Clicker Administration</strong><br>Harley&#39;s Studios</p>" +
    '<a href="' + ENFORCEMENT_SITE + '" style="display:inline-block;background:#00e5ff;color:#07141b;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Visit Puppy Clicker</a>' +
    ' <a href="' + ALT_REVIEW_DISCORD + '" style="display:inline-block;color:#00e5ff;padding:12px 6px;text-decoration:none;font-weight:bold">Discord Support</a>';
  const html = enforcementEmailShell({
    title: subject,
    eyebrow: "PUP ACCOUNT · PUPEYE ANTI-CHEAT",
    bodyHtml,
  });
  return {subject, text, html, contactEmail: notice.contactEmail || null, type: "alt-review"};
}
