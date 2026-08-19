const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

export function resolveMcpHttpUrl(defaultUrl: string, overrideUrl?: string): string {
  const configuredUrl = overrideUrl?.trim() || defaultUrl;
  let url: URL;

  try {
    url = new URL(configuredUrl);
  } catch {
    throw new Error('EDGE_MCP_HTTP_URL must be a valid URL');
  }

  if (url.protocol !== 'http:' || !LOOPBACK_HOSTS.has(url.hostname)) {
    throw new Error('EDGE_MCP_HTTP_URL must use HTTP on a loopback host');
  }

  return url.toString();
}
