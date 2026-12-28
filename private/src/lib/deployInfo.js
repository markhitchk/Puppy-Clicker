// Current Vercel deployment identity, from the system env vars
// Vercel injects into middleware and functions. Public-safe fields
// only: deployment id, git commit + branch, environment.
// No secrets, no project/org ids, and no deployment-specific URL —
// siteUrl is always the normal site (Mark, 2026-12-28).
export function deployInfo(env = process.env) {
  return {
    deploymentId: env.VERCEL_DEPLOYMENT_ID || null,
    siteUrl: "https://puppy-clicker.vercel.app",
    environment: env.VERCEL_ENV || env.VERCEL_TARGET_ENV || null,
    gitCommitSha: env.VERCEL_GIT_COMMIT_SHA || null,
    gitCommitShort: env.VERCEL_GIT_COMMIT_SHA ? env.VERCEL_GIT_COMMIT_SHA.slice(0, 7) : null,
    gitCommitMessage: env.VERCEL_GIT_COMMIT_MESSAGE || null,
    gitBranch: env.VERCEL_GIT_COMMIT_REF || null,
    region: env.VERCEL_REGION || null,
  };
}
