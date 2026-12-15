/**
 * ChatAnchor Popup Controller
 */
(function () {
  'use strict';

  let settings = {
    enabled: true,
    defaultExpanded: false,
    showHeadings: true,
    showCodeBadges: true,
    includeFrontmatter: true
  };

  let activeTabId = null;
  let toastTimer = null;

  const toggleEnabledEl = document.getElementById('toggle-enabled');
  const prefExpandedEl = document.getElementById('pref-expanded');
  const prefHeadingsEl = document.getElementById('pref-headings');
  const prefCodesEl = document.getElementById('pref-codes');
  const prefFrontmatterEl = document.getElementById('pref-frontmatter');

  const platformLabelEl = document.getElementById('platform-label');
  const mTurnsEl = document.getElementById('m-turns');
  const mStarsEl = document.getElementById('m-stars');
  const mCodesEl = document.getElementById('m-codes');
  const toastEl = document.getElementById('toast');

  function showToast(msg) {
    if (toastTimer) clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 2800);
  }

  function sendTabMessage(payload) {
    return new Promise(function (resolve) {
      if (!activeTabId) {
        resolve(null);
        return;
      }
      chrome.tabs.sendMessage(activeTabId, payload, function (resp) {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(resp || null);
      });
    });
  }

  async function saveSettings() {
    await chrome.storage.local.set({ settings: settings });
  }

  function bindPref(el, key) {
    el.addEventListener('change', async function () {
      settings[key] = el.checked;
      await saveSettings();
    });
  }

  bindPref(toggleEnabledEl, 'enabled');
  bindPref(prefExpandedEl, 'defaultExpanded');
  bindPref(prefHeadingsEl, 'showHeadings');
  bindPref(prefCodesEl, 'showCodeBadges');
  bindPref(prefFrontmatterEl, 'includeFrontmatter');

  document.getElementById('btn-toggle-drawer').addEventListener('click', async function () {
    const resp = await sendTabMessage({ type: 'TOGGLE_DRAWER' });
    if (!resp || !resp.ok) {
      showToast('请先打开受支持的 AI 对话页面（如 ChatGPT / Claude / DeepSeek）');
    }
  });

  document.getElementById('btn-copy-all').addEventListener('click', async function () {
    const resp = await sendTabMessage({ type: 'EXPORT_MARKDOWN', mode: 'all' });
    if (!resp || !resp.ok || !resp.markdown) {
      showToast('当前页面暂无可导出的 AI 对话');
      return;
    }
    await navigator.clipboard.writeText(resp.markdown);
    showToast('✅ 已将完整对话复制为干净的 Markdown！');
  });

  document.getElementById('btn-copy-codes').addEventListener('click', async function () {
    const resp = await sendTabMessage({ type: 'EXPORT_MARKDOWN', mode: 'code_only' });
    if (!resp || !resp.ok || !resp.markdown) {
      showToast('当前页面未检测到代码块');
      return;
    }
    await navigator.clipboard.writeText(resp.markdown);
    showToast('💻 已将全部代码块汇总复制到剪贴板！');
  });

  (async function init() {
    const stored = await chrome.storage.local.get('settings');
    if (stored && stored.settings) {
      settings = Object.assign({}, settings, stored.settings);
    }

    toggleEnabledEl.checked = settings.enabled !== false;
    prefExpandedEl.checked = !!settings.defaultExpanded;
    prefHeadingsEl.checked = settings.showHeadings !== false;
    prefCodesEl.checked = settings.showCodeBadges !== false;
    prefFrontmatterEl.checked = settings.includeFrontmatter !== false;

    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs && tabs[0]) {
        activeTabId = tabs[0].id;
      }
    } catch (_err) {
      activeTabId = null;
    }

    const statsResp = await sendTabMessage({ type: 'GET_CHAT_STATS' });
    if (statsResp && statsResp.ok && statsResp.stats) {
      platformLabelEl.textContent = statsResp.stats.platform + ' · 已连接';
      mTurnsEl.textContent = String(statsResp.stats.turns || 0);
      mStarsEl.textContent = String(statsResp.stats.starred || 0);
      mCodesEl.textContent = String(statsResp.stats.codeBlocks || 0);
    } else {
      platformLabelEl.textContent = '打开 ChatGPT / Claude / DeepSeek 自动生效';
    }
  })();
})();
