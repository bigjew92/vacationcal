// Read at RUNTIME (bracket access is not inlined by Next.js at build time), so
// changing NEXT_PUBLIC_APP_NAME in .env only needs a container restart, not a rebuild.
export function getAppName(): string {
  return process.env['NEXT_PUBLIC_APP_NAME'] || 'Vacation Home';
}
