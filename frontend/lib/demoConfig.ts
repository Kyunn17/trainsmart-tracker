export function isDemoMode(): boolean {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
    return true;
  }
  if (
    typeof window !== "undefined" &&
    !process.env.NEXT_PUBLIC_API_URL &&
    window.location.hostname.endsWith(".vercel.app")
  ) {
    return true;
  }
  return false;
}
