export type DatabaseSslOption = false | { rejectUnauthorized: boolean };

/**
 * Resolves PostgreSQL / Drizzle SSL configuration from environment variables.
 * - Explicit DATABASE_SSL=('true'|'1'|'require'|'false'|'0'|'disable') always takes precedence.
 * - When DATABASE_SSL is unset, SSL is enabled automatically in production for remote TCP hosts,
 *   while Unix domain sockets (/cloudsql/...) and localhost/loopback connections remain non-SSL
 *   unless explicitly requested.
 */
export function resolveDatabaseSsl(
  host: string | undefined,
  env: Record<string, string | undefined> = process.env
): DatabaseSslOption {
  const rawSsl = env.DATABASE_SSL?.trim().toLowerCase();
  const rejectUnauthorized = env.DATABASE_SSL_REJECT_UNAUTHORIZED?.trim().toLowerCase() !== 'false';

  if (rawSsl === 'false' || rawSsl === '0' || rawSsl === 'disable') {
    return false;
  }
  if (rawSsl === 'true' || rawSsl === '1' || rawSsl === 'require') {
    return { rejectUnauthorized };
  }

  const normalizedHost = (host ?? '').trim().toLowerCase();
  const isUnixSocket = normalizedHost.startsWith('/');
  const isLoopback =
    normalizedHost === 'localhost' ||
    normalizedHost === '127.0.0.1' ||
    normalizedHost === '::1';

  if (env.NODE_ENV === 'production' && normalizedHost && !isUnixSocket && !isLoopback) {
    return { rejectUnauthorized };
  }

  return false;
}
