/**
 * ChatAnchor Floating Minimap Rail & Outline Drawer (Isolated Shadow-DOM UI)
 * Reusable in both Manifest V3 Content Scripts and the standalone GitHub Pages Demo.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChatAnchorDock = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function findScrollableContainer(sampleEl) {
    let el = sampleEl ? sampleEl.parentElement : null;
    while (el && el !== document.body && el !== document.documentElement) {
      const style = window.getComputedStyle(el);
      const overflowY = style.overflowY;
      if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 40) {
        return el;
      }
      el = el.parentElement;
    }
    return window;
  }

  function downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 150);
  }

  function mount(options) {
    const Core = globalThis.ChatAnchorCore;
    if (!Core) throw new Error('ChatAnchorCore must be loaded before ChatAnchorDock');

    const opts = options || {};
    const containerEl = opts.container || document;
    const hostname = opts.hostname || location.hostname || '';
    const adapter = Core.detectAdapter(hostname);

    let settings = Object.assign(
      {
        enabled: true,
        defaultExpanded: false,
        showHeadings: true,
        showCodeBadges: true,
        includeFrontmatter: true
      },
      opts.settings || {}
    );

    let isExpanded = !!settings.defaultExpanded;
    let activeFilter = 'all'; // 'all' | 'starred' | 'code'
    let searchQuery = '';
    let turns = [];
    let activeTurnIndex = 1;
    let starredIds = new Set(opts.initialStars || []);
    let scrollTarget = window;
    let observer = null;
    let scanTimer = null;
    let toastTimer = null;

    // Remove existing instance if remounted
    const oldHost = document.getElementById('chat-anchor-host');
    if (oldHost && oldHost.parentNode) {
      oldHost.parentNode.removeChild(oldHost);
    }

    const host = document.createElement('div');
    host.id = 'chat-anchor-host';
    host.className = 'chat-anchor-ignore';
    host.style.cssText = 'all: initial; position: fixed; z-index: 2147483640; top: 0; right: 0; height: 0; width: 0;';
    const shadow = host.attachShadow({ mode: opts.openShadow ? 'open' : 'closed' });

    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; }
      * {
        box-sizing: border-box;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
      }
      .ca-hidden { display: none !important; }

      /* Slim Floating Minimap Rail */
      .ca-rail {
        position: fixed;
        right: 10px;
        top: 50%;
        transform: translateY(-50%);
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 6px;
        padding: 10px 6px;
        border-radius: 14px;
        background: rgba(15, 23, 42, 0.78);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(148, 163, 184, 0.22);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
        max-height: 74vh;
        transition: opacity 0.18s, transform 0.18s;
      }
      .ca-rail-toggle {
        width: 28px;
        height: 28px;
        border-radius: 8px;
        border: none;
        background: linear-gradient(135deg, #6366f1, #4f46e5);
        color: #fff;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 2px;
        box-shadow: 0 4px 10px rgba(99, 102, 241, 0.35);
      }
      .ca-rail-toggle:hover { filter: brightness(1.1); }

      .ca-ticks {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 5px;
        overflow-y: auto;
        max-height: 56vh;
        padding: 2px 2px;
        scrollbar-width: none;
      }
      .ca-ticks::-webkit-scrollbar { display: none; }

      .ca-tick-btn {
        position: relative;
        width: 24px;
        height: 14px;
        background: transparent;
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        padding: 0 2px;
      }
      .ca-tick-bar {
        height: 3px;
        width: 12px;
        border-radius: 3px;
        background: rgba(148, 163, 184, 0.5);
        transition: all 0.15s;
      }
      .ca-tick-btn.has-code .ca-tick-bar {
        width: 16px;
        background: rgba(56, 189, 248, 0.7);
      }
      .ca-tick-btn.starred .ca-tick-bar {
        width: 18px;
        background: #fbbf24;
        box-shadow: 0 0 6px rgba(251, 191, 36, 0.65);
      }
      .ca-tick-btn.active .ca-tick-bar,
      .ca-tick-btn:hover .ca-tick-bar {
        width: 20px;
        height: 4px;
        background: #818cf8;
        box-shadow: 0 0 8px rgba(129, 140, 248, 0.8);
      }

      /* Expanded Glassmorphic Drawer */
      .ca-drawer {
        position: fixed;
        right: 14px;
        top: 64px;
        width: 332px;
        max-height: calc(100vh - 96px);
        background: rgba(15, 23, 42, 0.94);
        backdrop-filter: blur(16px);
        color: #f8fafc;
        border: 1px solid rgba(148, 163, 184, 0.24);
        border-radius: 16px;
        box-shadow: 0 24px 48px -12px rgba(0, 0, 0, 0.6);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: caSlideIn 0.16s ease-out;
      }
      @keyframes caSlideIn {
        from { opacity: 0; transform: translateX(12px); }
        to { opacity: 1; transform: translateX(0); }
      }

      .ca-header {
        padding: 13px 14px 10px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.15);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ca-brand {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .ca-logo {
        width: 26px;
        height: 26px;
        border-radius: 7px;
        background: linear-gradient(135deg, #6366f1, #4f46e5);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
      }
      .ca-title {
        font-size: 13.5px;
        font-weight: 700;
        color: #f8fafc;
      }
      .ca-badge-platform {
        font-size: 10.5px;
        padding: 1px 6px;
        border-radius: 999px;
        background: rgba(99, 102, 241, 0.18);
        color: #a5b4fc;
        font-weight: 600;
      }
      .ca-icon-btn {
        background: transparent;
        border: none;
        color: #94a3b8;
        cursor: pointer;
        padding: 4px 7px;
        border-radius: 6px;
        font-size: 14px;
      }
      .ca-icon-btn:hover { background: rgba(148, 163, 184, 0.16); color: #fff; }

      .ca-controls {
        padding: 10px 14px 8px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.12);
      }
      .ca-search {
        width: 100%;
        background: rgba(2, 6, 23, 0.75);
        border: 1px solid rgba(148, 163, 184, 0.24);
        border-radius: 8px;
        padding: 6px 10px;
        color: #f1f5f9;
        font-size: 12px;
      }
      .ca-search:focus { outline: none; border-color: #818cf8; }

      .ca-filters {
        display: flex;
        gap: 6px;
      }
      .ca-chip {
        flex: 1;
        background: rgba(30, 41, 59, 0.75);
        border: 1px solid rgba(148, 163, 184, 0.16);
        color: #94a3b8;
        border-radius: 7px;
        padding: 4px 6px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        text-align: center;
      }
      .ca-chip:hover { color: #e2e8f0; }
      .ca-chip.active {
        background: rgba(99, 102, 241, 0.22);
        border-color: rgba(129, 140, 248, 0.55);
        color: #c7d2fe;
      }

      .ca-list {
        padding: 10px 12px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 7px;
        max-height: calc(100vh - 265px);
      }
      .ca-empty {
        padding: 22px 12px;
        text-align: center;
        color: #64748b;
        font-size: 12px;
      }

      .ca-turn {
        padding: 8px 10px;
        border-radius: 10px;
        background: rgba(30, 41, 59, 0.62);
        border: 1px solid rgba(148, 163, 184, 0.12);
        cursor: pointer;
        transition: border-color 0.14s, background 0.14s;
      }
      .ca-turn:hover {
        border-color: rgba(129, 140, 248, 0.45);
        background: rgba(30, 41, 59, 0.9);
      }
      .ca-turn.active {
        border-color: rgba(129, 140, 248, 0.75);
        background: rgba(49, 46, 129, 0.34);
      }
      .ca-turn-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 7px;
      }
      .ca-turn-num {
        font-size: 11px;
        font-weight: 700;
        color: #818cf8;
        background: rgba(99, 102, 241, 0.16);
        padding: 1px 6px;
        border-radius: 5px;
        flex-shrink: 0;
        margin-top: 1px;
      }
      .ca-turn-title {
        flex: 1;
        font-size: 12.5px;
        font-weight: 500;
        color: #f1f5f9;
        line-height: 1.4;
        word-break: break-word;
      }
      .ca-star-btn {
        background: transparent;
        border: none;
        cursor: pointer;
        font-size: 13px;
        color: #475569;
        padding: 0 2px;
        flex-shrink: 0;
      }
      .ca-star-btn.starred { color: #fbbf24; }
      .ca-star-btn:hover { transform: scale(1.15); }

      .ca-sub-headings {
        margin-top: 6px;
        padding-left: 8px;
        border-left: 2px solid rgba(99, 102, 241, 0.28);
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .ca-sub-h {
        font-size: 11px;
        color: #94a3b8;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ca-sub-h:hover { color: #c7d2fe; }

      .ca-code-tags {
        margin-top: 6px;
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }
      .ca-code-tag {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 10.5px;
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(14, 165, 233, 0.15);
        border: 1px solid rgba(56, 189, 248, 0.3);
        color: #7dd3fc;
        cursor: pointer;
      }
      .ca-code-tag:hover {
        background: rgba(14, 165, 233, 0.28);
        color: #fff;
      }

      .ca-footer {
        padding: 9px 12px;
        border-top: 1px solid rgba(148, 163, 184, 0.15);
        background: rgba(15, 23, 42, 0.96);
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .ca-fbtn {
        flex: 1;
        border-radius: 7px;
        padding: 6px 8px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        border: 1px solid rgba(148, 163, 184, 0.22);
        background: rgba(30, 41, 59, 0.85);
        color: #e2e8f0;
        text-align: center;
      }
      .ca-fbtn:hover { border-color: #818cf8; color: #fff; }
      .ca-fbtn.primary {
        background: linear-gradient(135deg, #6366f1, #4f46e5);
        border-color: transparent;
        color: #fff;
      }
      .ca-fbtn.primary:hover { filter: brightness(1.08); }

      .ca-toast {
        position: fixed;
        right: 20px;
        bottom: 20px;
        background: #1e1b4b;
        color: #e0e7ff;
        border: 1px solid rgba(129, 140, 248, 0.5);
        border-radius: 10px;
        padding: 9px 14px;
        font-size: 12.5px;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
      }
    `;

    const rootWrap = document.createElement('div');
    rootWrap.innerHTML = `
      <!-- Collapsed Minimap Rail -->
      <div class="ca-rail" id="ca-rail">
        <button class="ca-rail-toggle" id="ca-btn-expand" title="展开 AI 对话目录 (Alt+K)">☰</button>
        <div class="ca-ticks" id="ca-ticks"></div>
      </div>

      <!-- Expanded Outline Drawer -->
      <div class="ca-drawer ca-hidden" id="ca-drawer">
        <div class="ca-header">
          <div class="ca-brand">
            <div class="ca-logo">⚓</div>
            <span class="ca-title">ChatAnchor</span>
            <span class="ca-badge-platform" id="ca-platform-name"></span>
          </div>
          <div>
            <button class="ca-icon-btn" id="ca-btn-top" title="回到第一轮">↑</button>
            <button class="ca-icon-btn" id="ca-btn-bottom" title="跳到最新一轮">↓</button>
            <button class="ca-icon-btn" id="ca-btn-collapse" title="收起为迷你刻度条 (Alt+K)">✕</button>
          </div>
        </div>

        <div class="ca-controls">
          <input type="text" class="ca-search" id="ca-search-input" placeholder="搜索提示词、AI 回复或代码语言…" />
          <div class="ca-filters">
            <button class="ca-chip active" data-filter="all" id="ca-chip-all">全部 (0)</button>
            <button class="ca-chip" data-filter="starred" id="ca-chip-starred">⭐ 收藏 (0)</button>
            <button class="ca-chip" data-filter="code" id="ca-chip-code">💻 含代码 (0)</button>
          </div>
        </div>

        <div class="ca-list" id="ca-turn-list"></div>

        <div class="ca-footer">
          <button class="ca-fbtn primary" id="ca-btn-copy-md" title="将当前筛选的对话复制为干净的 Markdown">📋 复制 MD</button>
          <button class="ca-fbtn" id="ca-btn-dl-md" title="下载 .md 文件">⬇ 下载 .md</button>
        </div>
      </div>

      <div class="ca-toast ca-hidden" id="ca-toast"></div>
    `;

    shadow.appendChild(style);
    shadow.appendChild(rootWrap);
    (document.documentElement || document.body).appendChild(host);

    const railEl = shadow.getElementById('ca-rail');
    const ticksEl = shadow.getElementById('ca-ticks');
    const drawerEl = shadow.getElementById('ca-drawer');
    const platformNameEl = shadow.getElementById('ca-platform-name');
    const searchInputEl = shadow.getElementById('ca-search-input');
    const turnListEl = shadow.getElementById('ca-turn-list');
    const chipAllEl = shadow.getElementById('ca-chip-all');
    const chipStarredEl = shadow.getElementById('ca-chip-starred');
    const chipCodeEl = shadow.getElementById('ca-chip-code');
    const toastEl = shadow.getElementById('ca-toast');

    platformNameEl.textContent = adapter.name;

    function showToast(msg) {
      if (toastTimer) clearTimeout(toastTimer);
      toastEl.textContent = msg;
      toastEl.classList.remove('ca-hidden');
      toastTimer = setTimeout(function () {
        toastEl.classList.add('ca-hidden');
      }, 2800);
    }

    function persistStars() {
      if (typeof opts.onStarsChange === 'function') {
        opts.onStarsChange(Array.from(starredIds));
      }
    }

    function pulseHighlight(el) {
      if (!el || !el.style) return;
      const origOutline = el.style.outline;
      const origTransition = el.style.transition;
      el.style.transition = 'outline-color 0.4s ease';
      el.style.outline = '2px solid rgba(99, 102, 241, 0.85)';
      setTimeout(function () {
        el.style.outline = origOutline;
        el.style.transition = origTransition;
      }, 1100);
    }

    function jumpToElement(el, turnIndex) {
      if (!el) return;
      if (typeof turnIndex === 'number') {
        activeTurnIndex = turnIndex;
        renderUI();
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      pulseHighlight(el);
    }

    function syncVisibility() {
      if (!settings.enabled || turns.length === 0) {
        railEl.classList.add('ca-hidden');
        drawerEl.classList.add('ca-hidden');
        return;
      }
      if (isExpanded) {
        railEl.classList.add('ca-hidden');
        drawerEl.classList.remove('ca-hidden');
      } else {
        drawerEl.classList.add('ca-hidden');
        railEl.classList.remove('ca-hidden');
      }
    }

    function getFilteredTurns() {
      const q = searchQuery.trim().toLowerCase();
      return turns.filter(function (t) {
        if (activeFilter === 'starred' && !starredIds.has(t.turnId)) return false;
        if (activeFilter === 'code' && t.codeBlocks.length === 0) return false;
        if (q) {
          const codeLangMatch = t.codeBlocks.some(function (cb) {
            return cb.lang.toLowerCase().indexOf(q) !== -1;
          });
          if (t.searchText.indexOf(q) === -1 && !codeLangMatch) return false;
        }
        return true;
      });
    }

    function renderUI() {
      syncVisibility();
      if (!settings.enabled || turns.length === 0) return;

      // Update filter counts
      const starCount = turns.filter(function (t) {
        return starredIds.has(t.turnId);
      }).length;
      const codeTurnCount = turns.filter(function (t) {
        return t.codeBlocks.length > 0;
      }).length;

      chipAllEl.textContent = '全部 (' + turns.length + ')';
      chipStarredEl.textContent = '⭐ 收藏 (' + starCount + ')';
      chipCodeEl.textContent = '💻 含代码 (' + codeTurnCount + ')';

      // Render collapsed minimap ticks
      ticksEl.innerHTML = '';
      turns.forEach(function (t) {
        const btn = document.createElement('button');
        const classes = ['ca-tick-btn'];
        if (t.index === activeTurnIndex) classes.push('active');
        if (starredIds.has(t.turnId)) classes.push('starred');
        if (t.codeBlocks.length > 0) classes.push('has-code');
        btn.className = classes.join(' ');
        btn.title = '#' + t.index + ' ' + t.promptTitle;
        btn.innerHTML = '<span class="ca-tick-bar"></span>';
        btn.addEventListener('click', function () {
          jumpToElement(t.userEl, t.index);
        });
        ticksEl.appendChild(btn);
      });

      // Render expanded drawer cards
      const visibleTurns = getFilteredTurns();
      turnListEl.innerHTML = '';

      if (visibleTurns.length === 0) {
        turnListEl.innerHTML = '<div class="ca-empty">没有匹配的对话轮次</div>';
        return;
      }

      visibleTurns.forEach(function (t) {
        const card = document.createElement('div');
        card.className = 'ca-turn' + (t.index === activeTurnIndex ? ' active' : '');

        const isStarred = starredIds.has(t.turnId);
        let html = `
          <div class="ca-turn-top">
            <span class="ca-turn-num">#${t.index}</span>
            <span class="ca-turn-title">${escapeHtml(t.promptTitle)}</span>
            <button class="ca-star-btn ${isStarred ? 'starred' : ''}" data-star="${escapeHtml(t.turnId)}" title="收藏/标记本轮重点">
              ${isStarred ? '★' : '☆'}
            </button>
          </div>
        `;

        if (settings.showHeadings && t.headings.length > 0) {
          const subItems = t.headings.slice(0, 4).map(function (h, hIdx) {
            return (
              '<div class="ca-sub-h" data-h-idx="' +
              hIdx +
              '">§ ' +
              escapeHtml(h.text) +
              '</div>'
            );
          });
          html += '<div class="ca-sub-headings">' + subItems.join('') + '</div>';
        }

        if (settings.showCodeBadges && t.codeBlocks.length > 0) {
          const tags = t.codeBlocks.slice(0, 4).map(function (cb, cIdx) {
            return (
              '<span class="ca-code-tag" data-code-idx="' +
              cIdx +
              '" title="点击直接复制该代码块">' +
              escapeHtml(cb.lang.toUpperCase()) +
              ' · ' +
              cb.lines +
              '行</span>'
            );
          });
          html += '<div class="ca-code-tags">' + tags.join('') + '</div>';
        }

        card.innerHTML = html;

        card.addEventListener('click', async function (ev) {
          const starBtn = ev.target.closest ? ev.target.closest('[data-star]') : null;
          if (starBtn) {
            ev.stopPropagation();
            if (starredIds.has(t.turnId)) {
              starredIds.delete(t.turnId);
            } else {
              starredIds.add(t.turnId);
            }
            persistStars();
            renderUI();
            return;
          }

          const codeTag = ev.target.closest ? ev.target.closest('[data-code-idx]') : null;
          if (codeTag) {
            ev.stopPropagation();
            const cIdx = parseInt(codeTag.getAttribute('data-code-idx'), 10);
            const block = t.codeBlocks[cIdx];
            if (block) {
              try {
                await navigator.clipboard.writeText(block.code);
                showToast('📋 已复制 #' + t.index + ' 的 ' + block.lang.toUpperCase() + ' 代码块');
              } catch (_err) {
                jumpToElement(block.el, t.index);
              }
            }
            return;
          }

          const subHeading = ev.target.closest ? ev.target.closest('[data-h-idx]') : null;
          if (subHeading) {
            ev.stopPropagation();
            const hIdx = parseInt(subHeading.getAttribute('data-h-idx'), 10);
            if (t.headings[hIdx] && t.headings[hIdx].el) {
              jumpToElement(t.headings[hIdx].el, t.index);
              return;
            }
          }

          jumpToElement(t.userEl, t.index);
        });

        turnListEl.appendChild(card);
      });
    }

    function buildMarkdownPayload(customMode) {
      const exportMode =
        customMode ||
        (activeFilter === 'starred' ? 'starred' : activeFilter === 'code' ? 'code_only' : 'all');
      return Core.exportToMarkdown(turns, {
        mode: exportMode,
        starredIds: Array.from(starredIds),
        title: document.title || (turns[0] && turns[0].promptTitle) || 'AI Conversation',
        platform: adapter.name,
        url: location.href,
        includeFrontmatter: settings.includeFrontmatter
      });
    }

    function updateActiveTurnOnScroll() {
      if (turns.length === 0) return;
      const threshold = window.innerHeight * 0.36;
      let bestIdx = 1;
      for (let i = 0; i < turns.length; i++) {
        const rect = turns[i].userEl.getBoundingClientRect();
        if (rect.top <= threshold) {
          bestIdx = turns[i].index;
        } else {
          break;
        }
      }
      if (bestIdx !== activeTurnIndex) {
        activeTurnIndex = bestIdx;
        renderUI();
      }
    }

    function rescan() {
      turns = Core.parseConversation(containerEl, {
        adapter: adapter,
        hostname: hostname
      });

      if (turns.length > 0) {
        const nextScrollTarget = findScrollableContainer(turns[0].userEl);
        if (nextScrollTarget !== scrollTarget) {
          if (scrollTarget && scrollTarget.removeEventListener) {
            scrollTarget.removeEventListener('scroll', updateActiveTurnOnScroll);
          }
          scrollTarget = nextScrollTarget;
          scrollTarget.addEventListener('scroll', updateActiveTurnOnScroll, { passive: true });
        }
      }
      if (activeTurnIndex > turns.length) {
        activeTurnIndex = Math.max(1, turns.length);
      }
      renderUI();
      if (typeof opts.onTurnsChange === 'function') {
        opts.onTurnsChange(turns);
      }
    }

    function scheduleScan() {
      if (scanTimer) clearTimeout(scanTimer);
      scanTimer = setTimeout(rescan, 260);
    }

    // Event bindings inside Shadow DOM
    shadow.getElementById('ca-btn-expand').addEventListener('click', function () {
      isExpanded = true;
      renderUI();
    });

    shadow.getElementById('ca-btn-collapse').addEventListener('click', function () {
      isExpanded = false;
      renderUI();
    });

    shadow.getElementById('ca-btn-top').addEventListener('click', function () {
      if (turns.length > 0) jumpToElement(turns[0].userEl, 1);
    });

    shadow.getElementById('ca-btn-bottom').addEventListener('click', function () {
      if (turns.length > 0) {
        const last = turns[turns.length - 1];
        jumpToElement(last.userEl, last.index);
      }
    });

    searchInputEl.addEventListener('input', function () {
      searchQuery = searchInputEl.value || '';
      renderUI();
    });

    shadow.querySelectorAll('.ca-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        shadow.querySelectorAll('.ca-chip').forEach(function (c) {
          c.classList.remove('active');
        });
        chip.classList.add('active');
        activeFilter = chip.getAttribute('data-filter') || 'all';
        renderUI();
      });
    });

    shadow.getElementById('ca-btn-copy-md').addEventListener('click', async function () {
      const md = buildMarkdownPayload();
      await navigator.clipboard.writeText(md);
      showToast('✅ 已复制 ' + getFilteredTurns().length + ' 轮对话为干净的 Markdown！');
    });

    shadow.getElementById('ca-btn-dl-md').addEventListener('click', function () {
      const md = buildMarkdownPayload();
      const dateStr = new Date().toISOString().slice(0, 10);
      const slug = adapter.id + '-chat-' + dateStr + '.md';
      downloadTextFile(slug, md);
      showToast('⬇ 已导出 ' + slug);
    });

    // Global keyboard shortcuts (Alt+K toggle drawer, Alt+Up/Down jump turns)
    function onKeyDown(ev) {
      if (!settings.enabled || turns.length === 0) return;
      if (ev.altKey && (ev.key === 'k' || ev.key === 'K')) {
        ev.preventDefault();
        isExpanded = !isExpanded;
        renderUI();
      } else if (ev.altKey && ev.key === 'ArrowUp') {
        ev.preventDefault();
        const prevIdx = Math.max(1, activeTurnIndex - 1);
        const target = turns[prevIdx - 1];
        if (target) jumpToElement(target.userEl, target.index);
      } else if (ev.altKey && ev.key === 'ArrowDown') {
        ev.preventDefault();
        const nextIdx = Math.min(turns.length, activeTurnIndex + 1);
        const target = turns[nextIdx - 1];
        if (target) jumpToElement(target.userEl, target.index);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', updateActiveTurnOnScroll, { passive: true });

    // Observe dynamic streaming messages & SPA route changes
    const observeRoot = containerEl === document ? document.body : containerEl;
    if (observeRoot && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(function (mutations) {
        for (let i = 0; i < mutations.length; i++) {
          if (mutations[i].target === host) return;
        }
        scheduleScan();
      });
      observer.observe(observeRoot, { childList: true, subtree: true });
    }

    rescan();

    return {
      rescan: rescan,
      setExpanded: function (val) {
        isExpanded = !!val;
        renderUI();
      },
      toggleExpanded: function () {
        isExpanded = !isExpanded;
        renderUI();
        return isExpanded;
      },
      updateSettings: function (nextSettings) {
        settings = Object.assign({}, settings, nextSettings || {});
        renderUI();
      },
      exportMarkdown: function (mode) {
        return buildMarkdownPayload(mode);
      },
      getStats: function () {
        const codeCount = turns.reduce(function (sum, t) {
          return sum + t.codeBlocks.length;
        }, 0);
        return {
          platform: adapter.name,
          turns: turns.length,
          starred: Array.from(starredIds).length,
          codeBlocks: codeCount
        };
      },
      destroy: function () {
        if (observer) observer.disconnect();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('scroll', updateActiveTurnOnScroll);
        if (host.parentNode) host.parentNode.removeChild(host);
      }
    };
  }

  return { mount: mount };
});
