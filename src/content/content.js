/**
 * ChatAnchor Content Script v1.1.0
 * Connects ChatAnchorDock with chrome.storage.local persistence (stars + turn notes),
 * SPA route tracking, and toolbar popup commands (including dynamic injection on self-hosted AI sites).
 */
(function () {
  'use strict';

  if (globalThis.__CHAT_ANCHOR_INITIALIZED__) return;
  globalThis.__CHAT_ANCHOR_INITIALIZED__ = true;

  const Core = globalThis.ChatAnchorCore;
  const Dock = globalThis.ChatAnchorDock;
  if (!Core || !Dock) return;

  let dockInstance = null;
  let lastPathname = location.pathname + location.search;

  function getConversationHash() {
    return Core.hashString(location.origin + location.pathname);
  }

  async function loadConversationState() {
    try {
      const h = getConversationHash();
      const starKey = 'stars_' + h;
      const noteKey = 'notes_' + h;
      const data = await chrome.storage.local.get([starKey, noteKey]);
      return {
        stars: Array.isArray(data[starKey]) ? data[starKey] : [],
        notes: data[noteKey] && typeof data[noteKey] === 'object' ? data[noteKey] : {}
      };
    } catch (_err) {
      return { stars: [], notes: {} };
    }
  }

  async function saveConversationStars(starArr) {
    try {
      const key = 'stars_' + getConversationHash();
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

  async function saveConversationNotes(notesObj) {
    try {
      const key = 'notes_' + getConversationHash();
      if (!notesObj || Object.keys(notesObj).length === 0) {
        await chrome.storage.local.remove(key);
      } else {
        const payload = {};
        payload[key] = notesObj;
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

    const convState = await loadConversationState();

    if (dockInstance) {
      dockInstance.destroy();
    }

    dockInstance = Dock.mount({
      settings: storedSettings,
      initialStars: convState.stars,
      initialNotes: convState.notes,
      onStarsChange: saveConversationStars,
      onNotesChange: saveConversationNotes
    });
  }

  bootDock();

  try {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area === 'local' && changes.settings && changes.settings.newValue && dockInstance) {
        dockInstance.updateSettings(changes.settings.newValue);
      }
    });
  } catch (_err) {
    // Ignore invalidated context
  }

  setInterval(function () {
    const current = location.pathname + location.search;
    if (current !== lastPathname) {
      lastPathname = current;
      bootDock();
    }
  }, 900);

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

    if (msg.type === 'EXPORT_JSON') {
      if (dockInstance) {
        const json = dockInstance.exportJson(msg.mode || 'all');
        sendResponse({ ok: true, json: json });
      } else {
        sendResponse({ ok: false });
      }
      return false;
    }

    return false;
  });
})();
