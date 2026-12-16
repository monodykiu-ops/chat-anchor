/**
 * ChatAnchor Popup Controller v1.1.0
 */
(function () {
  'use strict';

  let settings = {
    enabled: true,
    defaultExpanded: false,
    showHeadings: true,
    showCodeBadges: true,
    showPromptBar: true,
    includeFrontmatter: true,
    thinkingMode: 'collapsible'
  };

  let activeTabId = null;
  let isConnectedToTab = false;
  let toastTimer = null;

  const toggleEnabledEl = document.getElementById('toggle-enabled');
  const prefExpandedEl = document.getElementById('pref-expanded');
  const prefHeadingsEl = document.getElementById('pref-headings');
  const prefPromptsEl = document.getElementById('pref-prompts');
  const prefFrontmatterEl = document.getElementById('pref-frontmatter');

  const platformLabelEl = document.getElementById('platform-label');
  const btnToggleDrawerEl = document.getElementById('btn-toggle-drawer');
  const mTurnsEl = document.getElementById('m-turns');
  const mStarsEl = document.getElementById('m-stars');
  const mCodesEl = document.getElementById('m-codes');
  const mTokensEl = document.getElementById('m-tokens');
  const toastEl = document.getElementById('toast');

  function showToast(msg) {
    if (toastTimer) clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 2800);
  }

  function formatCompactNumber(n) {
    const num = Number(n || 0);
    return num >= 1000 ? (num / 1000).toFixed(1) + 'k' : String(num);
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

  function renderThinkingButtons() {
    const current = settings.thinkingMode || 'collapsible';
    document.querySelectorAll('#thinking-mode-group .seg-pill').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-think') === current);
    });
  }

  function updateStatsCard(stats) {
    isConnectedToTab = true;
    platformLabelEl.textContent = stats.platform + ' · 已连接';
    btnToggleDrawerEl.textContent = '展开/收起目录';
    mTurnsEl.textContent = String(stats.turns || 0);
    mStarsEl.textContent = String((stats.starred || 0) + (stats.notes || 0));
    mCodesEl.textContent = String(stats.codeBlocks || 0);
    mTokensEl.textContent = formatCompactNumber(stats.estimatedTokens || 0);
  }

  toggleEnabledEl.addEventListener('change', async function () {
    settings.enabled = toggleEnabledEl.checked;
    await saveSettings();
  });

  prefExpandedEl.addEventListener('change', async function () {
    settings.defaultExpanded = prefExpandedEl.checked;
    await saveSettings();
  });

  prefHeadingsEl.addEventListener('change', async function () {
    settings.showHeadings = prefHeadingsEl.checked;
    settings.showCodeBadges = prefHeadingsEl.checked;
    await saveSettings();
  });

  prefPromptsEl.addEventListener('change', async function () {
    settings.showPromptBar = prefPromptsEl.checked;
    await saveSettings();
  });

  prefFrontmatterEl.addEventListener('change', async function () {
    settings.includeFrontmatter = prefFrontmatterEl.checked;
    await saveSettings();
  });

  document.querySelectorAll('#thinking-mode-group .seg-pill').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      settings.thinkingMode = btn.getAttribute('data-think') || 'collapsible';
      await saveSettings();
      renderThinkingButtons();
    });
  });

  // Toggle drawer OR dynamically inject onto self-hosted AI sites (OpenWebUI / LobeChat / localhost)
  btnToggleDrawerEl.addEventListener('click', async function () {
    if (isConnectedToTab) {
      await sendTabMessage({ type: 'TOGGLE_DRAWER' });
      return;
    }
    if (!activeTabId || !chrome.scripting) {
      showToast('请先打开网页版 AI 对话标签页');
      return;
    }
    try {
      await chrome.scripting.executeScript({
        target: { tabId: activeTabId },
        files: [
          'src/core/chat-parser.js',
          'src/ui/anchor-dock.js',
          'src/content/content.js'
        ]
      });
      const statsResp = await sendTabMessage({ type: 'GET_CHAT_STATS' });
      if (statsResp && statsResp.ok && statsResp.stats) {
        updateStatsCard(statsResp.stats);
        await sendTabMessage({ type: 'TOGGLE_DRAWER' });
        showToast('⚓ 已在当前页面挂载 ChatAnchor 目录！');
      } else {
        showToast('已注入脚本，但当前页面暂未识别到对话节点');
      }
    } catch (_err) {
      showToast('浏览器系统页面不支持注入脚本');
    }
  });

  document.getElementById('btn-copy-all').addEventListener('click', async function () {
    const resp = await sendTabMessage({ type: 'EXPORT_MARKDOWN', mode: 'all' });
    if (!resp || !resp.ok || !resp.markdown) {
      showToast('当前页面暂无可导出的 AI 对话');
      return;
    }
    await navigator.clipboard.writeText(resp.markdown);
    showToast('✅ 已复制完整对话为干净的 Markdown！');
  });

  document.getElementById('btn-copy-json').addEventListener('click', async function () {
    const resp = await sendTabMessage({ type: 'EXPORT_JSON', mode: 'all' });
    if (!resp || !resp.ok || !resp.json) {
      showToast('当前页面暂无可导出的 AI 对话');
      return;
    }
    await navigator.clipboard.writeText(resp.json);
    showToast('{} 已复制 OpenAI 兼容 JSON 数据集到剪贴板！');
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
    prefPromptsEl.checked = settings.showPromptBar !== false;
    prefFrontmatterEl.checked = settings.includeFrontmatter !== false;
    renderThinkingButtons();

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
      updateStatsCard(statsResp.stats);
    } else {
      platformLabelEl.textContent = '13+ AI 平台自动生效 / 自建站点可一键挂载';
      btnToggleDrawerEl.textContent = '在此页挂载目录';
    }
  })();
})();
