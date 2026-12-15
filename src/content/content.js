/**
 * ChatAnchor Content Script
 * Connects ChatAnchorDock with chrome.storage.local persistence, SPA route tracking,
 * and toolbar popup commands.
 */
(function () {
  'use strict';

  const Core = globalThis.ChatAnchorCore;
  const Dock = globalThis.ChatAnchorDock;
  if (!Core || !Dock) return;

  let dockInstance = null;
  let lastPathname = location.pathname + location.search;

  function getConversationStorageKey() {
    const cleanUrl = location.origin + location.pathname;
    return 'stars_' + Core.hashString(cleanUrl);
  }

  async function loadConversationStars() {
    try {
      const key = getConversationStorageKey();
      const data = await chrome.storage.local.get(key);
      return Array.isArray(data[key]) ? data[key] : [];
    } catch (_err) {
      return [];
    }
  }

  async function saveConversationStars(starArr) {
    try {
      const key = getConversationStorageKey();
      if (!starArr || starArr.length === 0) {
        await chrome.storage.local.remove(key);
      } else {
        const payload = {};
        payload[key] = starArr;
        await chrome.storage.local.set(payload);
      }
    } catch (_err) {
      // Ignore storage quota errors
    }
  }

  async function bootDock() {
    let storedSettings = {};
    try {
      const data = await chrome.storage.local.get('settings');
      storedSettings = data.settings || {};
    } catch (_err) {
      storedSettings = {};
    }

    const stars = await loadConversationStars();

    if (dockInstance) {
      dockInstance.destroy();
    }

    dockInstance = Dock.mount({
      settings: storedSettings,
      initialStars: stars,
      onStarsChange: saveConversationStars
    });
  }

  bootDock();

  // Watch for settings changes from popup
  try {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area === 'local' && changes.settings && changes.settings.newValue && dockInstance) {
        dockInstance.updateSettings(changes.settings.newValue);
      }
    });
  } catch (_err) {
    // Ignore invalidated context
  }

  // Track SPA conversation switches (ChatGPT / Claude / DeepSeek / Gemini all use pushState)
  setInterval(function () {
    const current = location.pathname + location.search;
    if (current !== lastPathname) {
      lastPathname = current;
      bootDock();
    }
  }, 900);

  // Listen to Popup commands
  chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
    if (!msg || !msg.type) return false;

    if (msg.type === 'GET_CHAT_STATS') {
      if (!dockInstance) {
        sendResponse({ ok: false });
      } else {
        dockInstance.rescan();
        sendResponse({ ok: true, stats: dockInstance.getStats() });
      }
      return false;
    }

    if (msg.type === 'TOGGLE_DRAWER') {
      if (dockInstance) {
        const expanded = dockInstance.toggleExpanded();
        sendResponse({ ok: true, expanded: expanded });
      } else {
        sendResponse({ ok: false });
      }
      return false;
    }

    if (msg.type === 'EXPORT_MARKDOWN') {
      if (dockInstance) {
        const md = dockInstance.exportMarkdown(msg.mode || 'all');
        sendResponse({ ok: true, markdown: md });
      } else {
        sendResponse({ ok: false });
      }
      return false;
    }

    return false;
  });
})();
