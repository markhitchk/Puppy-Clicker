// Current Vercel deployment identity, from the system env vars
// Vercel injects into middleware and functions. Public-safe fields
// only: deployment id/url, git commit + branch, environment.
// No secrets, no project/org ids.
export function deployInfo(env = process.env) {
  const deploymentId = env.VERCEL_DEPLOYMENT_ID || null;
  const deploymentUrl = env.VERCEL_URL ? "https://" + env.VERCEL_URL : null;
  return {
    deploymentId,
    deploymentUrl,
    environment: env.VERCEL_ENV || env.VERCEL_TARGET_ENV || null,
    gitCommitSha: env.VERCEL_GIT_COMMIT_SHA || null,
    gitCommitShort: env.VERCEL_GIT_COMMIT_SHA ? env.VERCEL_GIT_COMMIT_SHA.slice(0, 7) : null,
    gitCommitMessage: env.VERCEL_GIT_COMMIT_MESSAGE || null,
    gitBranch: env.VERCEL_GIT_COMMIT_REF || null,
    region: env.VERCEL_REGION || null,
  };
}
