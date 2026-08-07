import path from 'path';
import { HOST_NAME } from './constant';
import {
  BrowserType,
  SUPPORTED_BROWSER_TYPES,
  getBrowserConfig,
  getSystemManifestPathForBrowser,
  parseBrowserType,
} from './browser-config';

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

  it('keeps every all-browser operation aligned with the supported browser list', () => {
    expect(SUPPORTED_BROWSER_TYPES).toEqual([
      BrowserType.CHROME,
      BrowserType.CHROMIUM,
      BrowserType.EDGE,
    ]);
  });

  it('uses the Microsoft-documented system manifest path for Edge on macOS', () => {
    expect(getSystemManifestPathForBrowser(BrowserType.EDGE, 'darwin')).toBe(
      path.join('/Library', 'Microsoft', 'Edge', 'NativeMessagingHosts', `${HOST_NAME}.json`),
    );
  });
});
