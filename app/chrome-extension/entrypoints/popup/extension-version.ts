export function formatExtensionVersion(version: string): string {
  const normalizedVersion = version.trim();
  if (!normalizedVersion) {
    throw new Error('Extension version is required');
  }

  return `v${normalizedVersion}`;
}
