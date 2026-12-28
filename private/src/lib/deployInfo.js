// Current Vercel deployment identity, from the system env vars
// Vercel injects into middleware and functions. Public-safe fields
// only: deployment id, git commit + branch, environment, plus the
// public site/copyright block. No secrets, no project/org ids, and
// no deployment-specific URL — always the normal site
// (Mark, 2026-12-28).
export function deployInfo(env = process.env) {
  const site = "https://puppy-clicker.vercel.app";
  return {
    site: {
      name: "Puppy Clicker",
      url: site,
      owner: "Harley's Studios",
      developer: "HarleyTG",
      copyright: "© " + new Date().getUTCFullYear()
        + " Harley's Studios. All rights reserved.",
      links: {
        play: site + "/play",
        patchNotes: site + "/patch-notes",
        support: site + "/support",
        legal: site + "/legal",
        privacy: site + "/legal/privacy",
        terms: site + "/legal/terms",
      },
    },
    deploymentId: env.VERCEL_DEPLOYMENT_ID || null,
    environment: env.VERCEL_ENV || env.VERCEL_TARGET_ENV || null,
    gitCommitSha: env.VERCEL_GIT_COMMIT_SHA || null,
    gitCommitShort: env.VERCEL_GIT_COMMIT_SHA ? env.VERCEL_GIT_COMMIT_SHA.slice(0, 7) : null,
    gitCommitMessage: env.VERCEL_GIT_COMMIT_MESSAGE || null,
    gitBranch: env.VERCEL_GIT_COMMIT_REF || null,
    region: env.VERCEL_REGION || null,
  };
}
