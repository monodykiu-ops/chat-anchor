/**
 * ChatAnchor Core v1.1.0 — Universal AI Conversation Parser, Token Estimator & Markdown/JSON Exporter
 * Zero dependencies. Supports 13+ AI platforms, KaTeX/MathJax LaTeX extraction, Reasoning/Thinking blocks,
 * per-turn personal annotations, and OpenAI-compatible JSON dataset export.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChatAnchorCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = '1.1.0';

  /**
   * Built-in AI Platform Adapters (13+ platforms)
   */
  const SITE_ADAPTERS = [
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      hosts: ['chatgpt.com', 'chat.openai.com'],
      userSelector: '[data-message-author-role="user"]',
      assistantSelector: '[data-message-author-role="assistant"]',
      inputSelector: '#prompt-textarea, textarea'
    },
    {
      id: 'claude',
      name: 'Claude',
      hosts: ['claude.ai'],
      userSelector: '[data-testid="user-message"], .font-user-message',
      assistantSelector: '.font-claude-message, .font-claude-response, [data-testid="assistant-message"]',
      inputSelector: '[contenteditable="true"].ProseMirror, fieldset [contenteditable="true"]'
    },
    {
      id: 'deepseek',
      name: 'DeepSeek',
      hosts: ['chat.deepseek.com'],
      userSelector: '[data-chat-role="user"], .fbb737a4, [class*="user-message"]',
      assistantSelector: '[data-chat-role="assistant"], .ds-markdown, [class*="assistant-message"]',
      inputSelector: '#chat-input, textarea'
    },
    {
      id: 'gemini',
      name: 'Google Gemini',
      hosts: ['gemini.google.com'],
      userSelector: 'user-query, .user-query-container, [data-test-id="user-query"]',
      assistantSelector: 'model-response, .model-response-text, message-content',
      inputSelector: '.ql-editor[contenteditable="true"], rich-textarea [contenteditable="true"], textarea'
    },
    {
      id: 'kimi',
      name: 'Kimi',
      hosts: ['kimi.moonshot.cn', 'kimi.com', 'www.kimi.com'],
      userSelector: '[class*="chat-content-item-user"], .segment-user, [data-role="user"]',
      assistantSelector: '[class*="chat-content-item-assistant"], .segment-assistant, [data-role="assistant"]',
      inputSelector: '[contenteditable="true"], textarea'
    },
    {
      id: 'qwen',
      name: 'Qwen / 通义千问',
      hosts: ['chat.qwen.ai', 'tongyi.aliyun.com', 'qianwen.com', 'www.qianwen.com'],
      userSelector: '[class*="questionItem"], [data-role="user"], .chat-user',
      assistantSelector: '[class*="answerItem"], [data-role="assistant"], .chat-assistant',
      inputSelector: 'textarea, [contenteditable="true"]'
    },
    {
      id: 'doubao',
      name: '豆包 Doubao',
      hosts: ['www.doubao.com', 'doubao.com'],
      userSelector: '[data-testid="send_message"], [data-role="user"]',
      assistantSelector: '[data-testid="receive_message"], [data-role="assistant"]',
      inputSelector: 'textarea, [contenteditable="true"]'
    },
    {
      id: 'grok',
      name: 'Grok',
      hosts: ['grok.com', 'www.grok.com'],
      userSelector: '[data-role="user"], .message-bubble-user',
      assistantSelector: '[data-role="assistant"], .message-bubble-assistant',
      inputSelector: 'textarea, [contenteditable="true"]'
    },
    {
      id: 'perplexity',
      name: 'Perplexity',
      hosts: ['www.perplexity.ai', 'perplexity.ai'],
      userSelector: '[data-testid="query-title"], .whitespace-pre-line.break-words, [data-role="user"]',
      assistantSelector: '.prose, [dir="auto"].prose, [data-role="assistant"]',
      inputSelector: 'textarea, [contenteditable="true"]'
    },
    {
      id: 'yuanbao',
      name: '腾讯元宝',
      hosts: ['yuanbao.tencent.com'],
      userSelector: '.agent-chat__bubble--human, [class*="bubble--human"], [data-role="user"]',
      assistantSelector: '.agent-chat__bubble--ai, [class*="bubble--ai"], [data-role="assistant"]',
      inputSelector: '[contenteditable="true"], textarea'
    },
    {
      id: 'chatglm',
      name: '智谱清言',
      hosts: ['chatglm.cn', 'www.chatglm.cn'],
      userSelector: '.conversation-question, [class*="question-text"], [data-role="user"]',
      assistantSelector: '.conversation-answer, .markdown-body, [data-role="assistant"]',
      inputSelector: 'textarea, [contenteditable="true"]'
    },
    {
      id: 'poe',
      name: 'Poe',
      hosts: ['poe.com', 'www.poe.com'],
      userSelector: '[class*="ChatMessage_rightSideMessageWrapper"], [data-role="user"]',
      assistantSelector: '[class*="ChatMessage_leftSideMessageWrapper"], [data-role="assistant"]',
      inputSelector: 'textarea'
    },
    {
      id: 'mistral',
      name: 'Mistral Le Chat',
      hosts: ['chat.mistral.ai'],
      userSelector: '[data-message-author-role="user"], [data-role="user"]',
      assistantSelector: '[data-message-author-role="assistant"], .prose, [data-role="assistant"]',
      inputSelector: 'textarea, [contenteditable="true"]'
    }
  ];

  const GENERIC_ADAPTER = {
    id: 'generic',
    name: 'AI Chat',
    hosts: [],
    userSelector:
      '[data-chat-role="user"], [data-message-author-role="user"], [data-role="user"], .user-message',
    assistantSelector:
      '[data-chat-role="assistant"], [data-message-author-role="assistant"], [data-role="assistant"], .assistant-message',
    inputSelector: '#chat-input, #prompt-textarea, textarea, [contenteditable="true"]'
  };

  const DEFAULT_PROMPT_TEMPLATES = [
    { id: 'summary', label: '📌 总结核心结论', text: '请用简洁的要点总结我们上面讨论的核心结论与最终方案。' },
    { id: 'full_code', label: '💻 输出完整代码', text: '请整合刚才的所有修改，输出一份无省略、可直接运行的完整代码。' },
    { id: 'edge_case', label: '🔍 检查潜在 Bug', text: '请严格审查上述方案的并发安全、边界条件与异常处理，指出潜在隐患。' },
    { id: 'action_items', label: '✅ 列出执行步骤', text: '请把接下来的落地操作整理成按顺序列出的 Checklist 清单。' }
  ];

  const NOISE_TAGS = new Set(['BUTTON', 'SVG', 'STYLE', 'SCRIPT', 'NOSCRIPT', 'NAV', 'FORM']);
  const NOISE_CLASS_RE =
    /\b(copy-button|code-toolbar|sr-only|visually-hidden|chat-anchor-ignore|ds-icon|action-bar|katex-html)\b/i;

  const THINKING_CLASS_RE =
    /\b(ds-think-content|thinking-block|thought-process|think-content|reasoning-block|cot-content)\b/i;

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

  /**
   * Estimates approximate BPE token count for mixed Chinese/English/Code strings.
   */
  function estimateTokens(text) {
    if (!text) return 0;
    const s = String(text);
    const cjkMatches = s.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g);
    const cjkCount = cjkMatches ? cjkMatches.length : 0;
    const nonCjkLen = Math.max(0, s.length - cjkCount);
    return cjkCount + Math.ceil(nonCjkLen / 3.8);
  }

  function formatTokenCount(tokens) {
    const n = Number(tokens || 0);
    if (n >= 1000) {
      return '~' + (n / 1000).toFixed(1) + 'k tokens';
    }
    return '~' + n + ' tokens';
  }

  function isNoiseElement(node) {
    if (!node || node.nodeType !== 1) return false;
    if (NOISE_TAGS.has(node.tagName.toUpperCase())) return true;
    const cls = typeof node.className === 'string' ? node.className : '';
    if (cls && NOISE_CLASS_RE.test(cls)) return true;
    return false;
  }

  /**
   * Checks if a DOM element is an AI Reasoning / Chain-of-Thought container.
   */
  function isThinkingElement(node) {
    if (!node || node.nodeType !== 1) return false;
    const tag = node.tagName.toUpperCase();
    if (tag === 'THINK') return true;
    if (node.getAttribute) {
      if (
        node.getAttribute('data-thinking') === 'true' ||
        node.getAttribute('data-chat-thinking') === 'true'
      ) {
        return true;
      }
      const testId = node.getAttribute('data-testid') || '';
      if (/thinking|thought|reasoning/i.test(testId)) return true;
    }
    const cls = typeof node.className === 'string' ? node.className : '';
    if (cls && THINKING_CLASS_RE.test(cls)) return true;

    if (tag === 'DETAILS' && node.querySelector) {
      const sumEl = node.querySelector('summary');
      const sumTxt = sumEl ? sumEl.textContent || '' : '';
      if (/(?:思考|深度思考|Thought|Thinking|Reasoning)/i.test(sumTxt)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Detects KaTeX / MathJax DOM containers and extracts original LaTeX source without duplicate visual spans.
   */
  function extractMathLatex(node) {
    if (!node || node.nodeType !== 1) return null;
    const tag = node.tagName.toUpperCase();
    const cls = typeof node.className === 'string' ? node.className : '';

    const attrLatex =
      node.getAttribute &&
      (node.getAttribute('data-math') ||
        node.getAttribute('data-latex') ||
        node.getAttribute('data-tex'));

    const isKatexDisplay = /\bkatex-display\b/.test(cls);
    const isKatexInline = !isKatexDisplay && /\bkatex\b/.test(cls);
    const isMathTag = tag === 'MATH';

    if (!attrLatex && !isKatexDisplay && !isKatexInline && !isMathTag) {
      return null;
    }

    let tex = attrLatex || '';
    if (!tex && node.querySelector) {
      const ann = node.querySelector('annotation[encoding="application/x-tex"], annotation');
      if (ann) {
        tex = ann.textContent || '';
      }
    }

    tex = tex.trim();
    if (!tex) return null;

    const isDisplay =
      isKatexDisplay ||
      (isMathTag && node.getAttribute && node.getAttribute('display') === 'block') ||
      (tag === 'DIV' && !!attrLatex);

    return { tex: tex, display: isDisplay };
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

  function extractCleanText(node) {
    if (!node) return '';
    if (node.nodeType === 3) {
      return node.nodeValue || '';
    }
    if (node.nodeType !== 1 || isNoiseElement(node)) {
      return '';
    }
    const mathInfo = extractMathLatex(node);
    if (mathInfo) {
      return mathInfo.display ? '\n$$' + mathInfo.tex + '$$\n' : '$' + mathInfo.tex + '$';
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
   * Converts a DOM Element into clean GitHub-Flavored Markdown (preserving LaTeX & Reasoning blocks).
   * @param {Element} rootNode
   * @param {object} mdOptions { thinkingMode: 'collapsible' | 'exclude' | 'inline' }
   */
  function domToMarkdown(rootNode, mdOptions) {
    if (!rootNode) return '';
    const opts = mdOptions || {};
    const thinkingMode = opts.thinkingMode || 'collapsible';

    function serializeInline(node) {
      if (!node) return '';
      if (node.nodeType === 3) {
        return (node.nodeValue || '').replace(/\u00a0/g, ' ');
      }
      if (node.nodeType !== 1 || isNoiseElement(node)) return '';

      const mathInfo = extractMathLatex(node);
      if (mathInfo) {
        return mathInfo.display
          ? '\n\n$$\n' + mathInfo.tex + '\n$$\n\n'
          : '$' + mathInfo.tex + '$';
      }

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

    function serializeThinkingBlock(thinkNode) {
      if (thinkingMode === 'exclude') return '';
      let bodyBuf = '';
      const kids = thinkNode.childNodes || [];
      for (let i = 0; i < kids.length; i++) {
        const child = kids[i];
        if (child.nodeType === 1 && child.tagName.toUpperCase() === 'SUMMARY') {
          continue;
        }
        bodyBuf += serializeBlock(child, 0);
      }
      const cleanBody = bodyBuf
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      if (!cleanBody) return '';

      if (thinkingMode === 'inline') {
        const quoted = cleanBody
          .split('\n')
          .map(function (l) {
            return '> ' + l;
          })
          .join('\n');
        return '\n\n> 💭 **AI 思考过程**\n' + quoted + '\n\n';
      }

      return (
        '\n\n<details>\n<summary>💭 AI 深度思考过程</summary>\n\n' +
        cleanBody +
        '\n\n</details>\n\n'
      );
    }

    function serializeBlock(node, listDepth) {
      if (!node) return '';
      if (node.nodeType === 3) {
        return (node.nodeValue || '').replace(/\u00a0/g, ' ');
      }
      if (node.nodeType !== 1 || isNoiseElement(node)) return '';

      if (isThinkingElement(node)) {
        return serializeThinkingBlock(node);
      }

      const mathInfo = extractMathLatex(node);
      if (mathInfo) {
        return mathInfo.display
          ? '\n\n$$\n' + mathInfo.tex + '\n$$\n\n'
          : '$' + mathInfo.tex + '$';
      }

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

  function analyzeAssistantNodes(assistantEls) {
    const headings = [];
    const codeBlocks = [];
    let hasThinking = false;
    let hasMath = false;

    for (let i = 0; i < assistantEls.length; i++) {
      const root = assistantEls[i];
      if (!root || !root.querySelectorAll) continue;

      if (
        isThinkingElement(root) ||
        root.querySelector(
          'think, [data-thinking="true"], [data-chat-thinking="true"], .ds-think-content, .thinking-block, .thought-process, details'
        )
      ) {
        const candidates = [root].concat(
          Array.prototype.slice.call(
            root.querySelectorAll(
              'think, [data-thinking], [data-chat-thinking], .ds-think-content, .thinking-block, .thought-process, details'
            )
          )
        );
        for (let t = 0; t < candidates.length; t++) {
          if (isThinkingElement(candidates[t])) {
            hasThinking = true;
            break;
          }
        }
      }

      if (root.querySelector('.katex, math, [data-math], [data-latex]')) {
        hasMath = true;
      }

      const hNodes = root.querySelectorAll('h1, h2, h3, h4');
      for (let h = 0; h < hNodes.length; h++) {
        const hEl = hNodes[h];
        // Skip headings buried inside collapsed thinking blocks
        let parent = hEl.parentElement;
        let insideThink = false;
        while (parent && parent !== root) {
          if (isThinkingElement(parent)) {
            insideThink = true;
            break;
          }
          parent = parent.parentElement;
        }
        if (insideThink) continue;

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
          codeBlocks.push({
            lang: lang,
            code: code,
            lines: code.split('\n').length,
            el: preEl
          });
        }
      }
    }

    return {
      headings: headings,
      codeBlocks: codeBlocks,
      hasThinking: hasThinking,
      hasMath: hasMath
    };
  }

  function parseConversation(container, options) {
    const opts = options || {};
    if (!container || !container.querySelectorAll) return [];

    const adapter = opts.adapter || detectAdapter(opts.hostname || '');
    let userNodes = filterTopMostNodes(container.querySelectorAll(adapter.userSelector));
    let assistantNodes = filterTopMostNodes(container.querySelectorAll(adapter.assistantSelector));

    if (userNodes.length === 0 && adapter.id !== 'generic') {
      userNodes = filterTopMostNodes(container.querySelectorAll(GENERIC_ADAPTER.userSelector));
      assistantNodes = filterTopMostNodes(
        container.querySelectorAll(GENERIC_ADAPTER.assistantSelector)
      );
    }

    if (userNodes.length === 0) return [];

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
        return pos & 4 ? -1 : 1;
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
          hasThinking: false,
          hasMath: false,
          estimatedTokens: 0,
          searchText: promptText.toLowerCase()
        };
        turns.push(currentTurn);
      } else if (item.role === 'assistant') {
        if (!currentTurn) continue;
        currentTurn.assistantEls.push(item.el);
      }
    }

    for (let t = 0; t < turns.length; t++) {
      const turn = turns[t];
      const meta = analyzeAssistantNodes(turn.assistantEls);
      turn.headings = meta.headings;
      turn.codeBlocks = meta.codeBlocks;
      turn.hasThinking = meta.hasThinking;
      turn.hasMath = meta.hasMath;

      let replyText = '';
      for (let a = 0; a < turn.assistantEls.length; a++) {
        replyText += ' ' + extractCleanText(turn.assistantEls[a]);
      }
      turn.estimatedTokens = estimateTokens(turn.promptText + '\n' + replyText);
      turn.searchText = (turn.promptText + ' ' + replyText).toLowerCase();
    }

    return turns;
  }

  function filterTurnsForExport(turns, mode, starredSet) {
    return (turns || []).filter(function (t) {
      if (mode === 'starred') return starredSet.has(t.turnId);
      if (mode === 'code_only') return t.codeBlocks && t.codeBlocks.length > 0;
      return true;
    });
  }

  /**
   * Exports parsed turns into formatted GitHub-Flavored Markdown.
   */
  function exportToMarkdown(turns, options) {
    const opts = options || {};
    const mode = opts.mode || 'all';
    const thinkingMode = opts.thinkingMode || 'collapsible';
    const starredSet = opts.starredIds ? new Set(opts.starredIds) : new Set();
    const notesMap = opts.notesMap || {};

    const filtered = filterTurnsForExport(turns, mode, starredSet);
    const totalTokens = filtered.reduce(function (acc, t) {
      return acc + (t.estimatedTokens || 0);
    }, 0);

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
      lines.push('estimated_tokens: ' + totalTokens);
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
        if (notesMap[turn.turnId]) {
          lines.push('> 📝 **批注**：' + notesMap[turn.turnId]);
          lines.push('');
        }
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
      if (notesMap[turn.turnId]) {
        lines.push('> 📝 **个人批注**：' + notesMap[turn.turnId]);
        lines.push('');
      }
      const promptMd = turn.userEl
        ? domToMarkdown(turn.userEl, { thinkingMode: thinkingMode })
        : turn.promptText;
      lines.push(promptMd || turn.promptText);
      lines.push('');

      if (turn.assistantEls && turn.assistantEls.length > 0) {
        lines.push('### 🤖 AI 回复');
        lines.push('');
        for (let a = 0; a < turn.assistantEls.length; a++) {
          const replyMd = domToMarkdown(turn.assistantEls[a], {
            thinkingMode: thinkingMode
          });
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

  /**
   * Exports parsed turns into structured JSON (includes OpenAI-compatible `messages` array + turn metadata).
   */
  function exportToJson(turns, options) {
    const opts = options || {};
    const mode = opts.mode || 'all';
    const thinkingMode = opts.thinkingMode || 'exclude';
    const starredSet = opts.starredIds ? new Set(opts.starredIds) : new Set();
    const notesMap = opts.notesMap || {};

    const filtered = filterTurnsForExport(turns, mode, starredSet);
    const messages = [];
    const serializedTurns = [];
    let totalTokens = 0;

    filtered.forEach(function (turn) {
      totalTokens += turn.estimatedTokens || 0;
      const userMd = turn.userEl
        ? domToMarkdown(turn.userEl, { thinkingMode: thinkingMode })
        : turn.promptText;

      const replyParts = [];
      for (let a = 0; a < turn.assistantEls.length; a++) {
        const md = domToMarkdown(turn.assistantEls[a], { thinkingMode: thinkingMode });
        if (md) replyParts.push(md);
      }
      const assistantMd = replyParts.join('\n\n');

      messages.push({ role: 'user', content: userMd || turn.promptText });
      if (assistantMd) {
        messages.push({ role: 'assistant', content: assistantMd });
      }

      serializedTurns.push({
        index: turn.index,
        turnId: turn.turnId,
        starred: starredSet.has(turn.turnId),
        note: notesMap[turn.turnId] || null,
        hasThinking: !!turn.hasThinking,
        hasMath: !!turn.hasMath,
        estimatedTokens: turn.estimatedTokens || 0,
        prompt: userMd || turn.promptText,
        response: assistantMd,
        headings: turn.headings.map(function (h) {
          return { level: h.level, text: h.text };
        }),
        codeBlocks: turn.codeBlocks.map(function (cb) {
          return { lang: cb.lang, lines: cb.lines, code: cb.code };
        })
      });
    });

    const payload = {
      app: 'ChatAnchor',
      version: VERSION,
      title: opts.title || (turns && turns[0] ? turns[0].promptTitle : 'AI Conversation'),
      platform: opts.platform || 'AI Chat',
      source: opts.url || '',
      exportedAt: opts.exportedAt || new Date().toISOString(),
      turnCount: serializedTurns.length,
      estimatedTokens: totalTokens,
      messages: messages,
      turns: serializedTurns
    };

    return JSON.stringify(payload, null, 2) + '\n';
  }

  return {
    VERSION: VERSION,
    SITE_ADAPTERS: SITE_ADAPTERS,
    GENERIC_ADAPTER: GENERIC_ADAPTER,
    DEFAULT_PROMPT_TEMPLATES: DEFAULT_PROMPT_TEMPLATES,
    detectAdapter: detectAdapter,
    isSupportedHost: isSupportedHost,
    hashString: hashString,
    summarizePrompt: summarizePrompt,
    estimateTokens: estimateTokens,
    formatTokenCount: formatTokenCount,
    isThinkingElement: isThinkingElement,
    extractMathLatex: extractMathLatex,
    extractCleanText: extractCleanText,
    domToMarkdown: domToMarkdown,
    parseConversation: parseConversation,
    exportToMarkdown: exportToMarkdown,
    exportToJson: exportToJson
  };
});
