/** Operational events contain identities and fixed classifications, never submitted/provider content. */
export type FailureReason = "model" | "format" | "authentication" | "quota" | "configuration" | "request";
export class ProviderFailure extends Error {
  constructor(readonly service: "Transcription" | "Journal analysis", readonly httpStatus: number, readonly reason: FailureReason) {
    const subject = service === "Transcription" ? "transcription" : "analysis";
    const hint: Record<FailureReason, string> = {
      model: `Check that the configured ${subject} model exists and is available to this account.`,
      format: service === "Transcription" ? "Check the recording format and transcription response format supported by this provider, or add a transcript." : "Check the response format supported by the configured analysis provider.",
      authentication: "Check the provider credentials and account permissions.",
      quota: "Check the provider quota, credits and rate limit, then retry later.",
      configuration: `Check that the configured provider supports the ${subject} endpoint.`,
      request: `Check the ${subject} provider configuration, then retry.`,
    };
    super(`${service} could not complete (HTTP ${httpStatus}). ${hint[reason]}`);
  }
}
export function failureMetadata(error: unknown): Record<string, string | number> {
  if ((error instanceof Error || error instanceof DOMException) && error.name === "TimeoutError") return {reason:"timeout"};
  if (error instanceof Error && "code" in error && (error.code === "ConnectionRefused" || error.code === "ECONNREFUSED")) return {reason:"connection"};
  return error instanceof ProviderFailure ? {httpStatus:error.httpStatus,reason:error.reason} : {reason:"unknown"};
}
export function diagnostic(event: string, details: Record<string, string | number> = {}) {
  console.log(JSON.stringify({time:new Date().toISOString(),event,...details}));
}
export function requestRoute(path: string) {
  if (/^\/api\/(workspace|threads|upload|baseline|context|ask|items|topics|links|backup|restore|export|import-existing|notion)$/.test(path)) return path;
  if (/^\/api\/notion\/(sync|open)$/.test(path)) return path;
  if (path === "/api/sources/search") return path;
  const match = path.match(/^\/api\/(sources|threads|items|topics|links|moments|recreations)\/[\w-]+(?:\/(retry|audio|original|transcript|finish|reopen|recreate|image))?$/);
  return match ? `/api/${match[1]}/:id${match[2] ? "/"+match[2] : ""}` : "/api/unknown";
}

