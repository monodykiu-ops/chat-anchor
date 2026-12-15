/**
 * ChatAnchor Core — Universal AI Conversation Parser & Clean GFM Markdown Exporter
 * Zero dependencies. Supports ChatGPT, Claude, DeepSeek, Gemini, Kimi, Qwen, Grok, and OpenWebUI/custom chats.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChatAnchorCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Built-in AI Platform Adapters
   */
  const SITE_ADAPTERS = [
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      hosts: ['chatgpt.com', 'chat.openai.com'],
      userSelector: '[data-message-author-role="user"]',
      assistantSelector: '[data-message-author-role="assistant"]'
    },
    {
      id: 'claude',
      name: 'Claude',
      hosts: ['claude.ai'],
      userSelector: '[data-testid="user-message"], .font-user-message',
      assistantSelector: '.font-claude-message, .font-claude-response, [data-testid="assistant-message"]'
    },
    {
      id: 'deepseek',
      name: 'DeepSeek',
      hosts: ['chat.deepseek.com'],
      userSelector: '[data-chat-role="user"], .fbb737a4, [class*="user-message"]',
      assistantSelector: '[data-chat-role="assistant"], .ds-markdown, [class*="assistant-message"]'
    },
    {
      id: 'gemini',
      name: 'Google Gemini',
      hosts: ['gemini.google.com'],
      userSelector: 'user-query, .user-query-container, [data-test-id="user-query"]',
      assistantSelector: 'model-response, .model-response-text, message-content'
    },
    {
      id: 'kimi',
      name: 'Kimi',
      hosts: ['kimi.moonshot.cn', 'kimi.com', 'www.kimi.com'],
      userSelector: '[class*="chat-content-item-user"], .segment-user, [data-role="user"]',
      assistantSelector: '[class*="chat-content-item-assistant"], .segment-assistant, [data-role="assistant"]'
    },
    {
      id: 'qwen',
      name: 'Qwen / 通义千问',
      hosts: ['chat.qwen.ai', 'tongyi.aliyun.com', 'qianwen.com', 'www.qianwen.com'],
      userSelector: '[class*="questionItem"], [data-role="user"], .chat-user',
      assistantSelector: '[class*="answerItem"], [data-role="assistant"], .chat-assistant'
    },
    {
      id: 'doubao',
      name: '豆包 Doubao',
      hosts: ['www.doubao.com', 'doubao.com'],
      userSelector: '[data-testid="send_message"], [data-role="user"]',
      assistantSelector: '[data-testid="receive_message"], [data-role="assistant"]'
    },
    {
      id: 'grok',
      name: 'Grok',
      hosts: ['grok.com', 'www.grok.com'],
      userSelector: '[data-role="user"], .message-bubble-user',
      assistantSelector: '[data-role="assistant"], .message-bubble-assistant'
    }
  ];

  const GENERIC_ADAPTER = {
    id: 'generic',
    name: 'AI Chat',
    hosts: [],
    userSelector:
      '[data-chat-role="user"], [data-message-author-role="user"], [data-role="user"], .user-message',
    assistantSelector:
      '[data-chat-role="assistant"], [data-message-author-role="assistant"], [data-role="assistant"], .assistant-message'
  };

  // UI noise selectors to ignore when extracting text or converting HTML to Markdown
  const NOISE_TAGS = new Set(['BUTTON', 'SVG', 'STYLE', 'SCRIPT', 'NOSCRIPT', 'NAV', 'FORM']);
  const NOISE_CLASS_RE =
    /\b(copy-button|code-toolbar|sr-only|visually-hidden|chat-anchor-ignore|ds-icon|action-bar)\b/i;

  function detectAdapter(hostname) {
    const host = String(hostname || '').toLowerCase();
    for (let i = 0; i < SITE_ADAPTERS.length; i++) {
      const adapter = SITE_ADAPTERS[i];
      for (let j = 0; j < adapter.hosts.length; j++) {
        const target = adapter.hosts[j];
        if (host === target || host.endsWith('.' + target)) {
          return adapter;
        }
      }
    }
    return GENERIC_ADAPTER;
  }

  function isSupportedHost(hostname) {
    return detectAdapter(hostname).id !== 'generic';
  }

  /**
   * Fast deterministic string hash (FNV-1a 32-bit hex) for stable turn bookmarking.
   */
  function hashString(str) {
    let h = 0x811c9dc5;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  function collapseWhitespace(str) {
    return String(str || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function summarizePrompt(text, maxLen) {
    const limit = maxLen || 56;
    const clean = collapseWhitespace(text);
    if (!clean) return '(无文本内容)';
    if (clean.length <= limit) return clean;
    return clean.slice(0, limit - 1) + '…';
  }

  function isNoiseElement(node) {
    if (!node || node.nodeType !== 1) return false;
    if (NOISE_TAGS.has(node.tagName.toUpperCase())) return true;
    if (node.getAttribute && node.getAttribute('aria-hidden') === 'true') {
      // Allow math/code spans that sometimes set aria-hidden only if inside pre/code, otherwise skip icon spans
      const tag = node.tagName.toUpperCase();
      if (tag === 'SPAN' && (node.className || '').indexOf('katex') === -1) {
        return false;
      }
    }
    const cls = typeof node.className === 'string' ? node.className : '';
    if (cls && NOISE_CLASS_RE.test(cls)) return true;
    return false;
  }

  function detectCodeLanguage(preNode, codeNode) {
    const candidates = [codeNode, preNode];
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (!el) continue;
      if (el.getAttribute) {
        const dataLang = el.getAttribute('data-language') || el.getAttribute('data-lang');
        if (dataLang) return dataLang.trim().toLowerCase();
      }
      const cls = typeof el.className === 'string' ? el.className : '';
      const m = cls.match(/(?:language-|lang-|highlight-source-)([A-Za-z0-9_+#-]+)/i);
      if (m && m[1]) return m[1].toLowerCase();
    }
    // Check header label often placed right before <code> inside <pre> in ChatGPT/Claude
    if (preNode && preNode.querySelector) {
      const headerSpan = preNode.querySelector('div:first-child span, .code-lang');
      if (headerSpan && headerSpan !== codeNode && (!codeNode || !codeNode.contains(headerSpan))) {
        const label = collapseWhitespace(headerSpan.textContent || '').toLowerCase();
        if (/^[a-z0-9+#-]{1,16}$/.test(label) && label !== 'copy' && label !== 'edit') {
          return label;
        }
      }
    }
    return '';
  }

  /**
   * Extracts clean text from a DOM node, ignoring UI buttons/toolbars.
   */
  function extractCleanText(node) {
    if (!node) return '';
    if (node.nodeType === 3) {
      return node.nodeValue || '';
    }
    if (node.nodeType !== 1 || isNoiseElement(node)) {
      return '';
    }
    let out = '';
    const children = node.childNodes || [];
    for (let i = 0; i < children.length; i++) {
      out += extractCleanText(children[i]);
    }
    const tag = node.tagName.toUpperCase();
    if (
      tag === 'P' ||
      tag === 'DIV' ||
      tag === 'LI' ||
      tag === 'PRE' ||
      tag === 'BR' ||
      /^H[1-6]$/.test(tag)
    ) {
      out += '\n';
    }
    return out;
  }

  /**
   * Converts a DOM Element into clean GitHub-Flavored Markdown.
   */
  function domToMarkdown(rootNode) {
    if (!rootNode) return '';

    function serializeInline(node) {
      if (!node) return '';
      if (node.nodeType === 3) {
        return (node.nodeValue || '').replace(/\u00a0/g, ' ');
      }
      if (node.nodeType !== 1 || isNoiseElement(node)) return '';

      const tag = node.tagName.toUpperCase();
      if (tag === 'BR') return '\n';

      if (tag === 'CODE' && (!node.parentElement || node.parentElement.tagName.toUpperCase() !== 'PRE')) {
        const codeTxt = (node.textContent || '').replace(/\r?\n/g, ' ').trim();
        if (!codeTxt) return '';
        const fence = codeTxt.indexOf('`') !== -1 ? '`` ' : '`';
        const closeFence = codeTxt.indexOf('`') !== -1 ? ' ``' : '`';
        return fence + codeTxt + closeFence;
      }

      let inner = '';
      const kids = node.childNodes || [];
      for (let i = 0; i < kids.length; i++) {
        inner += serializeInline(kids[i]);
      }

      if (tag === 'STRONG' || tag === 'B') {
        const trimmed = inner.trim();
        return trimmed ? '**' + trimmed + '**' : '';
      }
      if (tag === 'EM' || tag === 'I') {
        const trimmed = inner.trim();
        return trimmed ? '*' + trimmed + '*' : '';
      }
      if (tag === 'DEL' || tag === 'S') {
        const trimmed = inner.trim();
        return trimmed ? '~~' + trimmed + '~~' : '';
      }
      if (tag === 'A') {
        const href = (node.getAttribute && node.getAttribute('href')) || '';
        const label = inner.trim() || href;
        if (!href || href.startsWith('javascript:')) return label;
        return '[' + label + '](' + href + ')';
      }
      return inner;
    }

    function serializeTable(tableEl) {
      const rows = tableEl.querySelectorAll ? tableEl.querySelectorAll('tr') : [];
      if (!rows || rows.length === 0) return '';
      const matrix = [];
      for (let r = 0; r < rows.length; r++) {
        const cells = rows[r].querySelectorAll('th, td');
        const rowArr = [];
        for (let c = 0; c < cells.length; c++) {
          const cellText = collapseWhitespace(serializeInline(cells[c])).replace(/\|/g, '\\|');
          rowArr.push(cellText);
        }
        if (rowArr.length > 0) matrix.push(rowArr);
      }
      if (matrix.length === 0) return '';
      const colCount = Math.max.apply(
        null,
        matrix.map(function (row) {
          return row.length;
        })
      );
      const padRow = function (row) {
        const copy = row.slice();
        while (copy.length < colCount) copy.push('');
        return '| ' + copy.join(' | ') + ' |';
      };
      const lines = [];
      lines.push(padRow(matrix[0]));
      const sep = [];
      for (let k = 0; k < colCount; k++) sep.push('---');
      lines.push('| ' + sep.join(' | ') + ' |');
      for (let m = 1; m < matrix.length; m++) {
        lines.push(padRow(matrix[m]));
      }
      return '\n\n' + lines.join('\n') + '\n\n';
    }

    function serializeList(listEl, depth) {
      const ordered = listEl.tagName.toUpperCase() === 'OL';
      const startNum = ordered ? parseInt(listEl.getAttribute('start') || '1', 10) || 1 : 1;
      const items = listEl.children || [];
      const lines = [];
      let counter = startNum;

      for (let i = 0; i < items.length; i++) {
        const li = items[i];
        if (!li || li.tagName.toUpperCase() !== 'LI') continue;
        const prefix = '  '.repeat(depth) + (ordered ? counter++ + '. ' : '- ');

        let itemParts = '';
        const subLists = [];
        const liKids = li.childNodes || [];
        for (let c = 0; c < liKids.length; c++) {
          const child = liKids[c];
          if (
            child.nodeType === 1 &&
            (child.tagName.toUpperCase() === 'UL' || child.tagName.toUpperCase() === 'OL')
          ) {
            subLists.push(serializeList(child, depth + 1));
          } else {
            itemParts += serializeBlock(child, depth + 1);
          }
        }
        lines.push(prefix + collapseWhitespace(itemParts));
        for (let s = 0; s < subLists.length; s++) {
          if (subLists[s].trim()) lines.push(subLists[s].replace(/^\n+|\n+$/g, ''));
        }
      }
      return (depth === 0 ? '\n\n' : '\n') + lines.join('\n') + (depth === 0 ? '\n\n' : '');
    }

    function serializeBlock(node, listDepth) {
      if (!node) return '';
      if (node.nodeType === 3) {
        return (node.nodeValue || '').replace(/\u00a0/g, ' ');
      }
      if (node.nodeType !== 1 || isNoiseElement(node)) return '';

      const tag = node.tagName.toUpperCase();

      if (/^H([1-6])$/.test(tag)) {
        const level = parseInt(tag.slice(1), 10);
        const headingText = collapseWhitespace(serializeInline(node));
        if (!headingText) return '';
        return '\n\n' + '#'.repeat(level) + ' ' + headingText + '\n\n';
      }

      if (tag === 'PRE') {
        const codeEl = node.querySelector ? node.querySelector('code') : null;
        const lang = detectCodeLanguage(node, codeEl);
        const rawCode = codeEl ? codeEl.textContent || '' : extractCleanText(node);
        const cleanedCode = rawCode.replace(/\r\n/g, '\n').replace(/\n+$/, '');
        const backticks = cleanedCode.indexOf('```') !== -1 ? '````' : '```';
        return '\n\n' + backticks + lang + '\n' + cleanedCode + '\n' + backticks + '\n\n';
      }

      if (tag === 'UL' || tag === 'OL') {
        return serializeList(node, listDepth || 0);
      }

      if (tag === 'TABLE') {
        return serializeTable(node);
      }

      if (tag === 'HR') {
        return '\n\n---\n\n';
      }

      if (tag === 'BLOCKQUOTE') {
        const inner = serializeChildren(node, listDepth).trim();
        if (!inner) return '';
        const quoted = inner
          .split('\n')
          .map(function (l) {
            return '> ' + l;
          })
          .join('\n');
        return '\n\n' + quoted + '\n\n';
      }

      if (tag === 'P') {
        const txt = serializeInline(node).trim();
        return txt ? '\n\n' + txt + '\n\n' : '';
      }

      if (
        tag === 'STRONG' ||
        tag === 'B' ||
        tag === 'EM' ||
        tag === 'I' ||
        tag === 'CODE' ||
        tag === 'A' ||
        tag === 'DEL'
      ) {
        return serializeInline(node);
      }

      return serializeChildren(node, listDepth);
    }

    function serializeChildren(parent, listDepth) {
      let buf = '';
      const kids = parent.childNodes || [];
      for (let i = 0; i < kids.length; i++) {
        buf += serializeBlock(kids[i], listDepth);
      }
      return buf;
    }

    const rawMd = serializeBlock(rootNode, 0);
    return rawMd
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /**
   * Removes nested duplicate matches (e.g. if both an outer wrapper and inner div match a selector).
   */
  function filterTopMostNodes(nodeList) {
    const arr = Array.prototype.slice.call(nodeList || []);
    return arr.filter(function (el, idx) {
      for (let j = 0; j < arr.length; j++) {
        if (idx !== j && arr[j].contains && arr[j].contains(el)) {
          return false;
        }
      }
      return true;
    });
  }

  /**
   * Extracts headings and code blocks inside assistant message DOM elements.
   */
  function analyzeAssistantNodes(assistantEls) {
    const headings = [];
    const codeBlocks = [];

    for (let i = 0; i < assistantEls.length; i++) {
      const root = assistantEls[i];
      if (!root || !root.querySelectorAll) continue;

      const hNodes = root.querySelectorAll('h1, h2, h3, h4');
      for (let h = 0; h < hNodes.length; h++) {
        const hEl = hNodes[h];
        const txt = collapseWhitespace(hEl.textContent || '');
        if (txt) {
          headings.push({
            level: parseInt(hEl.tagName.slice(1), 10),
            text: txt,
            el: hEl
          });
        }
      }

      const preNodes = root.querySelectorAll('pre');
      for (let p = 0; p < preNodes.length; p++) {
        const preEl = preNodes[p];
        const codeEl = preEl.querySelector ? preEl.querySelector('code') : null;
        const lang = detectCodeLanguage(preEl, codeEl) || 'text';
        const code = (codeEl ? codeEl.textContent || '' : extractCleanText(preEl))
          .replace(/\r\n/g, '\n')
          .trim();
        if (code) {
          const lineCount = code.split('\n').length;
          codeBlocks.push({
            lang: lang,
            code: code,
            lines: lineCount,
            el: preEl
          });
        }
      }
    }

    return { headings: headings, codeBlocks: codeBlocks };
  }

  /**
   * Scans a document/container and groups user prompts + assistant replies into structured Turns.
   */
  function parseConversation(container, options) {
    const opts = options || {};
    if (!container || !container.querySelectorAll) return [];

    const adapter = opts.adapter || detectAdapter(opts.hostname || '');
    let userNodes = filterTopMostNodes(container.querySelectorAll(adapter.userSelector));
    let assistantNodes = filterTopMostNodes(container.querySelectorAll(adapter.assistantSelector));

    // Fallback to generic selectors if platform-specific selectors changed or returned 0
    if (userNodes.length === 0 && adapter.id !== 'generic') {
      userNodes = filterTopMostNodes(container.querySelectorAll(GENERIC_ADAPTER.userSelector));
      assistantNodes = filterTopMostNodes(
        container.querySelectorAll(GENERIC_ADAPTER.assistantSelector)
      );
    }

    if (userNodes.length === 0) return [];

    // Merge into document order using compareDocumentPosition
    const tagged = [];
    userNodes.forEach(function (el) {
      if (assistantNodes.indexOf(el) === -1) {
        tagged.push({ role: 'user', el: el });
      }
    });
    assistantNodes.forEach(function (el) {
      tagged.push({ role: 'assistant', el: el });
    });

    if (typeof tagged[0].el.compareDocumentPosition === 'function') {
      tagged.sort(function (a, b) {
        if (a.el === b.el) return 0;
        const pos = a.el.compareDocumentPosition(b.el);
        return pos & 4 ? -1 : 1; // Node.DOCUMENT_POSITION_FOLLOWING = 4
      });
    }

    const turns = [];
    let currentTurn = null;

    for (let i = 0; i < tagged.length; i++) {
      const item = tagged[i];
      if (item.role === 'user') {
        const promptText = extractCleanText(item.el).trim();
        if (!promptText) continue;
        const turnIndex = turns.length + 1;
        currentTurn = {
          index: turnIndex,
          turnId: 't' + turnIndex + '_' + hashString(promptText.slice(0, 80)),
          promptTitle: summarizePrompt(promptText, opts.maxTitleLength || 54),
          promptText: promptText,
          userEl: item.el,
          assistantEls: [],
          headings: [],
          codeBlocks: [],
          searchText: promptText.toLowerCase()
        };
        turns.push(currentTurn);
      } else if (item.role === 'assistant') {
        if (!currentTurn) {
          // Assistant greeting before first user prompt -> skip until user asks something
          continue;
        }
        currentTurn.assistantEls.push(item.el);
      }
    }

    // Enrich each turn with headings, code blocks, and searchable text
    for (let t = 0; t < turns.length; t++) {
      const turn = turns[t];
      const meta = analyzeAssistantNodes(turn.assistantEls);
      turn.headings = meta.headings;
      turn.codeBlocks = meta.codeBlocks;

      let replySearch = '';
      for (let a = 0; a < turn.assistantEls.length; a++) {
        replySearch += ' ' + extractCleanText(turn.assistantEls[a]);
      }
      turn.searchText = (turn.promptText + ' ' + replySearch).toLowerCase();
    }

    return turns;
  }

  /**
   * Exports parsed turns into formatted GitHub-Flavored Markdown.
   *
   * @param {Array} turns Array of parsed turn objects
   * @param {object} options { mode: 'all' | 'starred' | 'code_only', starredSet, title, url, platform, includeFrontmatter }
   */
  function exportToMarkdown(turns, options) {
    const opts = options || {};
    const mode = opts.mode || 'all';
    const starredSet = opts.starredIds ? new Set(opts.starredIds) : new Set();

    const filtered = (turns || []).filter(function (t) {
      if (mode === 'starred') return starredSet.has(t.turnId);
      if (mode === 'code_only') return t.codeBlocks && t.codeBlocks.length > 0;
      return true;
    });

    const title = opts.title || (turns && turns[0] ? turns[0].promptTitle : 'AI Conversation');
    const platform = opts.platform || 'AI Chat';
    const exportedAt = opts.exportedAt || new Date().toISOString();
    const lines = [];

    if (opts.includeFrontmatter !== false) {
      lines.push('---');
      lines.push('title: "' + String(title).replace(/"/g, '\\"') + '"');
      lines.push('platform: "' + String(platform).replace(/"/g, '\\"') + '"');
      if (opts.url) {
        lines.push('source: "' + String(opts.url).replace(/"/g, '\\"') + '"');
      }
      lines.push('turns: ' + filtered.length);
      lines.push('exported_at: "' + exportedAt + '"');
      lines.push('---');
      lines.push('');
    }

    lines.push('# ' + title);
    lines.push('');

    if (filtered.length === 0) {
      lines.push('_没有匹配导出条件的对话轮次。_');
      return lines.join('\n');
    }

    if (mode === 'code_only') {
      filtered.forEach(function (turn) {
        lines.push('## Turn #' + turn.index + ' — ' + turn.promptTitle);
        lines.push('');
        turn.codeBlocks.forEach(function (cb, idx) {
          const fence = cb.code.indexOf('```') !== -1 ? '````' : '```';
          lines.push('### 代码片段 ' + (idx + 1) + ' (' + cb.lang + ')');
          lines.push('');
          lines.push(fence + (cb.lang === 'text' ? '' : cb.lang));
          lines.push(cb.code);
          lines.push(fence);
          lines.push('');
        });
      });
      return lines.join('\n').trim() + '\n';
    }

    filtered.forEach(function (turn) {
      const starMark = starredSet.has(turn.turnId) ? ' ⭐' : '';
      lines.push('## 🙋 Turn #' + turn.index + starMark);
      lines.push('');
      const promptMd = turn.userEl ? domToMarkdown(turn.userEl) : turn.promptText;
      lines.push(promptMd || turn.promptText);
      lines.push('');

      if (turn.assistantEls && turn.assistantEls.length > 0) {
        lines.push('### 🤖 AI 回复');
        lines.push('');
        for (let a = 0; a < turn.assistantEls.length; a++) {
          const replyMd = domToMarkdown(turn.assistantEls[a]);
          if (replyMd) {
            lines.push(replyMd);
            lines.push('');
          }
        }
      }
      lines.push('---');
      lines.push('');
    });

    return lines.join('\n').trim() + '\n';
  }

  return {
    SITE_ADAPTERS: SITE_ADAPTERS,
    GENERIC_ADAPTER: GENERIC_ADAPTER,
    detectAdapter: detectAdapter,
    isSupportedHost: isSupportedHost,
    hashString: hashString,
    summarizePrompt: summarizePrompt,
    extractCleanText: extractCleanText,
    domToMarkdown: domToMarkdown,
    parseConversation: parseConversation,
    exportToMarkdown: exportToMarkdown
  };
});
