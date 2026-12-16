/**
 * ChatAnchor v1.1.0 Automated Test Suite
 * Tests 13+ platform adapters, token estimation, DOM turn pairing, KaTeX math extraction,
 * Reasoning/Thinking block modes, personal turn notes, and GFM Markdown + JSON dataset export.
 */
(function (root) {
  'use strict';

  const Core =
    typeof module === 'object' && module.exports
      ? require('../src/core/chat-parser.js')
      : root.ChatAnchorCore;

  const results = [];

  function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + msg);
  }

  function test(name, fn) {
    try {
      fn();
      results.push({ name: name, ok: true });
    } catch (err) {
      results.push({ name: name, ok: false, error: err.message || String(err) });
    }
  }

  // 1. 13+ Platform Adapter Detection
  test('Detects 13+ AI platforms including Perplexity, Yuanbao, ChatGLM, Poe, Mistral, and generic fallback', function () {
    assert(Core.detectAdapter('chatgpt.com').id === 'chatgpt', 'chatgpt.com');
    assert(Core.detectAdapter('claude.ai').id === 'claude', 'claude.ai');
    assert(Core.detectAdapter('chat.deepseek.com').id === 'deepseek', 'deepseek');
    assert(Core.detectAdapter('gemini.google.com').id === 'gemini', 'gemini');
    assert(Core.detectAdapter('kimi.moonshot.cn').id === 'kimi', 'kimi');
    assert(Core.detectAdapter('chat.qwen.ai').id === 'qwen', 'qwen');
    assert(Core.detectAdapter('www.perplexity.ai').id === 'perplexity', 'perplexity');
    assert(Core.detectAdapter('yuanbao.tencent.com').id === 'yuanbao', 'yuanbao');
    assert(Core.detectAdapter('chatglm.cn').id === 'chatglm', 'chatglm');
    assert(Core.detectAdapter('poe.com').id === 'poe', 'poe');
    assert(Core.detectAdapter('chat.mistral.ai').id === 'mistral', 'mistral');
    assert(Core.detectAdapter('localhost').id === 'generic', 'generic fallback');
  });

  // 2. Deterministic Hash, Prompt Summarizer & Mixed CJK/Code Token Estimator
  test('Produces stable turn hash, clean single-line prompt titles, and accurate token estimates', function () {
    const h1 = Core.hashString('如何优化 PostgreSQL 索引？');
    const h2 = Core.hashString('如何优化 PostgreSQL 索引？');
    assert(h1 === h2 && h1.length === 8, 'Hash should be deterministic 8-char hex');

    const longPrompt = '这是一段非常长的多行提示词\n\n包含很多换行符和空格，用来测试目录标题自动截断逻辑是否正常工作并附加省略号';
    const summary = Core.summarizePrompt(longPrompt, 24);
    assert(summary.length === 24 && summary.endsWith('…'), 'Unexpected summary: ' + summary);

    const tokEst = Core.estimateTokens('我们需要设计一个分布式限流器 def allow_request(ip): return True');
    assert(tokEst >= 20 && tokEst <= 35, 'Unexpected token estimate: ' + tokEst);
    assert(Core.formatTokenCount(1840) === '~1.8k tokens', 'Compact token formatter failed');
  });

  if (typeof document !== 'undefined') {
    // 3. Multi-turn DOM parsing, code blocks, UI noise stripping & GFM tables
    test('Parses multi-turn DOM conversation, extracts headings/code blocks, and strips copy buttons', function () {
      const fixture = document.createElement('div');
      fixture.innerHTML = `
        <div data-message-author-role="user">帮我写一个 Python 快排并对比时间复杂度</div>
        <div data-message-author-role="assistant">
          <h2>快速排序实现</h2>
          <p>下面是 <strong>Python</strong> 代码实现，包含 <code>partition</code> 逻辑：</p>
          <pre><button class="copy-button">Copy code</button><code class="language-python">def quicksort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[0]
    return quicksort([x for x in arr[1:] if x < pivot]) + [pivot] + quicksort([x for x in arr[1:] if x >= pivot])</code></pre>
          <h3>复杂度对比表</h3>
          <table>
            <tr><th>算法</th><th>平均复杂度</th></tr>
            <tr><td>快速排序</td><td>O(n log n)</td></tr>
          </table>
        </div>
        <div data-message-author-role="user">如果是近似有序数组该怎么改进？</div>
        <div data-message-author-role="assistant">
          <p>可以使用随机化枢轴（Randomized Pivot）或三数取中法。</p>
        </div>
      `;

      const turns = Core.parseConversation(fixture, { hostname: 'chatgpt.com' });
      assert(turns.length === 2, 'Expected 2 turns, got ' + turns.length);
      assert(turns[0].headings.length === 2, 'Expected 2 headings in turn 1');
      assert(turns[0].codeBlocks.length === 1, 'Expected 1 code block in turn 1');
      assert(turns[0].codeBlocks[0].lang === 'python', 'Expected python lang');
      assert(turns[0].estimatedTokens > 25, 'Turn should include estimatedTokens');
      assert(
        turns[0].codeBlocks[0].code.indexOf('Copy code') === -1,
        'Should strip copy button text from code block'
      );

      const mdAll = Core.exportToMarkdown(turns, {
        mode: 'all',
        starredIds: [turns[0].turnId],
        title: '快排算法讨论',
        platform: 'ChatGPT'
      });
      assert(mdAll.includes('```python\ndef quicksort(arr):'), 'Markdown must contain fenced python code');
      assert(mdAll.includes('| 算法 | 平均复杂度 |'), 'Markdown must contain GFM pipe table');
      assert(mdAll.includes('estimated_tokens:'), 'Frontmatter must include estimated_tokens');
      assert(!mdAll.includes('Copy code'), 'Markdown must not leak Copy code UI button');
    });

    // 4. KaTeX Inline & Display Math LaTeX Extraction (Zero Duplicate katex-html Garble)
    test('Extracts clean inline & display LaTeX from KaTeX DOM without duplicating visual spans', function () {
      const mathContainer = document.createElement('div');
      mathContainer.innerHTML = `
        <div data-chat-role="user">推导质能方程与求和公式</div>
        <div data-chat-role="assistant">
          <p>质能公式为 <span class="katex"><span class="katex-mathml"><math><semantics><annotation encoding="application/x-tex">E = mc^2</annotation></semantics></math></span><span class="katex-html">E=mc2_GARBLED_VISUAL</span></span>。</p>
          <div class="katex-display">
            <span class="katex">
              <span class="katex-mathml"><math display="block"><semantics><annotation encoding="application/x-tex">\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}</annotation></semantics></math></span>
              <span class="katex-html">SUM_GARBLED_VISUAL</span>
            </span>
          </div>
        </div>
      `;

      const turns = Core.parseConversation(mathContainer);
      assert(turns.length === 1 && turns[0].hasMath === true, 'Should mark turn.hasMath = true');

      const md = Core.exportToMarkdown(turns, { includeFrontmatter: false });
      assert(md.includes('$E = mc^2$'), 'Missing inline LaTeX: ' + md);
      assert(md.includes('$$\n\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}\n$$'), 'Missing display LaTeX: ' + md);
      assert(!md.includes('GARBLED_VISUAL'), 'Must not include duplicate .katex-html text: ' + md);
    });

    // 5. Reasoning / Thinking Chain Handling (collapsible vs exclude)
    test('Handles DeepSeek/Claude reasoning blocks in collapsible and exclude modes', function () {
      const thinkContainer = document.createElement('div');
      thinkContainer.innerHTML = `
        <div data-chat-role="user">为什么跳表适合 Redis ZSET？</div>
        <div data-chat-role="assistant">
          <div class="ds-think-content"><p>先对比红黑树与跳表在范围查询 ZRANGE 上的实现复杂度。</p></div>
          <h2>跳表核心优势</h2>
          <p>跳表在区间遍历和无锁并发实现上远比平衡树简单。</p>
        </div>
      `;

      const turns = Core.parseConversation(thinkContainer);
      assert(turns[0].hasThinking === true, 'Should detect reasoning block');

      const mdCollapsible = Core.exportToMarkdown(turns, {
        thinkingMode: 'collapsible',
        includeFrontmatter: false
      });
      assert(mdCollapsible.includes('<details>\n<summary>💭 AI 深度思考过程</summary>'), 'Expected <details> wrapper');
      assert(mdCollapsible.includes('红黑树与跳表'), 'Expected thinking text in collapsible mode');

      const mdExcluded = Core.exportToMarkdown(turns, {
        thinkingMode: 'exclude',
        includeFrontmatter: false
      });
      assert(!mdExcluded.includes('红黑树与跳表'), 'Exclude mode must strip thinking chain: ' + mdExcluded);
      assert(mdExcluded.includes('## 跳表核心优势'), 'Exclude mode must preserve main answer');
    });

    // 6. Personal Turn Notes & Structured JSON Dataset Export
    test('Includes per-turn personal annotations in Markdown and exports valid OpenAI-compatible JSON', function () {
      const box = document.createElement('div');
      box.innerHTML = `
        <div data-chat-role="user">推荐一个高性能 Python HTTP 客户端</div>
        <div data-chat-role="assistant"><p>推荐使用 <code>httpx</code> 或 <code>aiohttp</code>。</p></div>
      `;

      const turns = Core.parseConversation(box);
      const notes = {};
      notes[turns[0].turnId] = '项目最终选定 httpx AsyncClient 连接池方案';

      const md = Core.exportToMarkdown(turns, {
        notesMap: notes,
        includeFrontmatter: false
      });
      assert(md.includes('> 📝 **个人批注**：项目最终选定 httpx AsyncClient 连接池方案'), 'Missing note callout in MD');

      const jsonStr = Core.exportToJson(turns, {
        notesMap: notes,
        starredIds: [turns[0].turnId],
        platform: 'DeepSeek'
      });
      const parsed = JSON.parse(jsonStr);
      assert(parsed.version === '1.1.0', 'Expected JSON version 1.1.0');
      assert(parsed.messages.length === 2, 'Expected 2 OpenAI messages');
      assert(parsed.turns[0].starred === true, 'Expected starred=true in JSON turn');
      assert(parsed.turns[0].note === '项目最终选定 httpx AsyncClient 连接池方案', 'Expected note in JSON turn');
    });
  }

  const failed = results.filter(function (r) {
    return !r.ok;
  });

  if (typeof module === 'object' && module.exports) {
    results.forEach(function (r) {
      if (r.ok) console.log('  PASS ', r.name);
      else console.error('  FAIL ', r.name, '->', r.error);
    });
    console.log('\nSummary: ' + (results.length - failed.length) + '/' + results.length + ' passed.');
    if (failed.length > 0) process.exit(1);
  } else {
    root.ChatAnchorTestResults = {
      total: results.length,
      passed: results.length - failed.length,
      failed: failed.length,
      results: results
    };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
