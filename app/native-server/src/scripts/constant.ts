export const PRODUCT_NAME = 'Edge MCP Bridge';
export const PACKAGE_NAME = 'edge-mcp-bridge';
export const COMMAND_NAME = PACKAGE_NAME;
export const HOST_NAME = 'com.edgemcp.nativehost';
export const DESCRIPTION = 'Native Messaging host for Edge MCP Bridge';
export const EXTENSION_IDS_ENV = 'EDGE_MCP_EXTENSION_IDS';
export const OWNED_EXTENSION_ID = 'apgncjfplmmeocijiiopfhbkoigbidfn';
export const EDGE_STORE_EXTENSION_ID = 'djmjffgohohfnjfcpmhmpllnjoiijage';

const DEFAULT_EXTENSION_IDS = [OWNED_EXTENSION_ID, EDGE_STORE_EXTENSION_ID] as const;

const EXTENSION_ID_PATTERN = /^[a-p]{32}$/;

export function isExtensionId(value: unknown): value is string {
  return typeof value === 'string' && EXTENSION_ID_PATTERN.test(value);
}

export function parseExtensionIds(
  value = process.env[EXTENSION_IDS_ENV] ?? DEFAULT_EXTENSION_IDS.join(','),
): string[] {
  const extensionIds = [
    ...new Set(
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];

  if (extensionIds.length === 0 || extensionIds.some((id) => !isExtensionId(id))) {
    throw new Error(
      `Extension ID must contain 32 lowercase letters from a-p. Pass --extension-id or set ${EXTENSION_IDS_ENV}.`,
    );
  }

  return extensionIds;
}

export function validateExtensionIds(extensionIds: readonly string[]): string[] {
  return parseExtensionIds(extensionIds.join(','));
}
