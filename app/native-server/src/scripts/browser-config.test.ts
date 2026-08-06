import { BrowserType, getBrowserConfig, parseBrowserType } from './browser-config';

describe('browser registration contract', () => {
  it('supports Microsoft Edge as a first-class registration target', () => {
    expect(parseBrowserType('EDGE')).toBe(BrowserType.EDGE);

    const config = getBrowserConfig(BrowserType.EDGE);
    expect(config.displayName).toBe('Microsoft Edge');
    expect(config.userManifestPath).toContain('Microsoft');
    expect(config.userManifestPath).toContain('Edge');

    if (process.platform === 'win32') {
      expect(config.registryKey).toContain('Microsoft\\Edge\\NativeMessagingHosts');
      expect(config.systemRegistryKey).toContain('Microsoft\\Edge\\NativeMessagingHosts');
    }
  });
});
