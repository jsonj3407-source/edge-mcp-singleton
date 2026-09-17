import {
  COMMAND_NAME,
  EDGE_STORE_EXTENSION_ID,
  HOST_NAME,
  OWNED_EXTENSION_ID,
  PACKAGE_NAME,
  PRODUCT_NAME,
  parseExtensionIds,
} from './constant';
import { createManifestContent } from './utils';

const EXTENSION_ID_ONE = 'abcdefghijklmnopabcdefghijklmnop';
const EXTENSION_ID_TWO = 'ponmlkjihgfedcbaponmlkjihgfedcba';

describe('owned product identity', () => {
  it('uses the Edge MCP Bridge package, command, and native host names', () => {
    expect(PRODUCT_NAME).toBe('Edge MCP Bridge');
    expect(PACKAGE_NAME).toBe('edge-mcp-bridge');
    expect(COMMAND_NAME).toBe('edge-mcp-bridge');
    expect(HOST_NAME).toBe('com.edgemcp.nativehost');
  });

  it('parses and de-duplicates extension IDs', () => {
    expect(
      parseExtensionIds(`${EXTENSION_ID_ONE}, ${EXTENSION_ID_TWO},${EXTENSION_ID_ONE}`),
    ).toEqual([EXTENSION_ID_ONE, EXTENSION_ID_TWO]);
  });

  it('defaults to both the local and Microsoft Edge Store identities', () => {
    expect(OWNED_EXTENSION_ID).toBe('apgncjfplmmeocijiiopfhbkoigbidfn');
    expect(EDGE_STORE_EXTENSION_ID).toBe('djmjffgohohfnjfcpmhmpllnjoiijage');
    expect(parseExtensionIds()).toEqual([OWNED_EXTENSION_ID, EDGE_STORE_EXTENSION_ID]);
  });

  it.each(['', 'abc', 'ABCDEFGHIJKLMNOPABCDEFGHIJKLMNOP', 'zbcdefghijklmnopabcdefghijklmnop'])(
    'rejects an invalid extension ID list: %s',
    (value) => {
      expect(() => parseExtensionIds(value)).toThrow(/extension id/i);
    },
  );

  it('writes every configured extension ID as an exact native-messaging origin', async () => {
    const manifest = await createManifestContent([EXTENSION_ID_ONE, EXTENSION_ID_TWO]);

    expect(manifest.allowed_origins).toEqual([
      `chrome-extension://${EXTENSION_ID_ONE}/`,
      `chrome-extension://${EXTENSION_ID_TWO}/`,
    ]);
  });
});
