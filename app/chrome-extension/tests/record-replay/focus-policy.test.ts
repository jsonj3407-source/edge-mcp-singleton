import { beforeEach, describe, expect, it, vi } from 'vitest';

const policy = vi.hoisted(() => ({ shouldActivate: vi.fn() }));

vi.mock('@/entrypoints/background/tab-policy', () => ({ managedTabs: policy }));
vi.mock('@/entrypoints/background/tools', () => ({ handleCallTool: vi.fn() }));

import { ensureTab } from '@/entrypoints/background/record-replay/rr-utils';

describe('workflow focus policy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('chrome', {
      tabs: {
        query: vi.fn(async () => [
          { id: 1, active: true, url: 'chrome-extension://test/builder.html' },
          { id: 2, active: false, url: 'https://example.com/' },
        ]),
        update: vi.fn(async () => undefined),
      },
    });
  });

  it('does not activate another tab when the focus policy is never', async () => {
    policy.shouldActivate.mockResolvedValue(false);

    await expect(ensureTab({ tabTarget: 'current' })).rejects.toThrow('FOCUS_POLICY_BLOCKED');

    expect(chrome.tabs.update).not.toHaveBeenCalled();
  });

  it('activates an existing page when the focus policy allows it', async () => {
    policy.shouldActivate.mockResolvedValue(true);

    await expect(ensureTab({ tabTarget: 'current' })).resolves.toEqual({
      tabId: 2,
      url: 'https://example.com/',
    });

    expect(chrome.tabs.update).toHaveBeenCalledWith(2, { active: true });
  });
});
