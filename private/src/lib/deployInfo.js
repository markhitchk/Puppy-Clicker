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

// Human-readable /deploy (Mark, 2026-12-28): terminal style,
// full detail with links. Same public-safe fields as the JSON.
export function deployText(info, time = new Date()) {
  const v = (x) => x || "unknown";
  const checked = time.toISOString().replace("T", " ").slice(0, 19) + " UTC";
  const lines = [
    "$ puppy-clicker --deploy",
    "✓ " + v(info.environment) + "  " + v(info.region),
    "  deploy   " + v(info.deploymentId),
    "  url      " + v(info.deploymentUrl),
    "  live     https://puppy-clicker.vercel.app",
    "",
    "  commit   " + v(info.gitCommitShort) + " (" + v(info.gitBranch) + ")",
    "  message  " + v(info.gitCommitMessage),
    "  sha      " + v(info.gitCommitSha),
  ];
  if (info.gitCommitSha) {
    lines.push("  github   https://github.com/markhitchk/Puppy-Clicker/commit/" + info.gitCommitSha);
  }
  lines.push(
    "",
    "  checked  " + checked,
    "  json     https://puppy-clicker.vercel.app/deploy?format=json",
    "",
  );
  return lines.join("\n");
}
