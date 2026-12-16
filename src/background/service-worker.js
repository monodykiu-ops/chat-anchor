/**
 * ChatAnchor Background Service Worker v1.1.0 (Manifest V3)
 * Initializes default settings and manages extension badge state.
 */
'use strict';

const DEFAULT_SETTINGS = {
  enabled: true,
  defaultExpanded: false,
  showHeadings: true,
  showCodeBadges: true,
  showPromptBar: true,
  includeFrontmatter: true,
  thinkingMode: 'collapsible' // 'collapsible' | 'exclude' | 'inline'
};

chrome.runtime.onInstalled.addListener(async function () {
  const existing = await chrome.storage.local.get('settings');
  if (!existing.settings) {
    await chrome.storage.local.set({ settings: DEFAULT_SETTINGS });
  } else {
    const merged = Object.assign({}, DEFAULT_SETTINGS, existing.settings);
    await chrome.storage.local.set({ settings: merged });
  }
});

chrome.storage.onChanged.addListener(async function (changes, area) {
  if (area === 'local' && changes.settings && changes.settings.newValue) {
    const enabled = changes.settings.newValue.enabled !== false;
    try {
      await chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' });
      if (!enabled) {
        await chrome.action.setBadgeBackgroundColor({ color: '#64748b' });
      }
    } catch (_err) {
      // Ignore badge update errors
    }
  }
});
