import { isStagingBuild } from "./staging.ts";

// Server-only decision: require explicit opt-in, including after redeploys.
// Preview and staging builds must remain non-commercial.
export function monetisationEnabled(env: NodeJS.ProcessEnv = process.env) {
  return env.MONETISATION_ENABLED === "true" && !isStagingBuild(env);
}
