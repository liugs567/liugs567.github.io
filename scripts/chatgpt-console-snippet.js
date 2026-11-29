/**
 * ChatGPT 分享页 → 单文件 HTML（浏览器控制台版）
 *
 * 用法：
 *   1. 用 Chrome 打开 https://chatgpt.com/s/... 分享页，等正文显示出来
 *   2. 打开开发者工具 Console，粘贴本文件全部内容并回车
 *   3. 浏览器会下载一个 HTML 文件（标题即文件名）
 *
 * 说明：
 *   - 样式表从当前页面同源抓取后内联；图片优先直连，失败时经 wsrv.nl 图片代理
 *     转成 base64（不成功则保留远程地址）。
 *   - 导出的主题跟随你当前的 ChatGPT 主题（浅色 / 深色），不是强制浅色。
 *   - 正文里的交互按钮（如测试题）导出后是静态的。
 */
(async () => {
  const SELECTOR = 'section[aria-label="DIL content"]';
  const PROXY = 'https://wsrv.nl/?url=';
  const USE_PROXY = true; // 直连图片被跨域拦截时，是否用图片代理转 base64
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // 1. 等正文出现（最多 60 秒）
  let sections = [];
  for (let i = 0; i < 120; i++) {
    sections = Array.from(document.querySelectorAll(SELECTOR));
    if (sections.some((s) => (s.innerText || '').trim().length > 80)) break;
    await sleep(500);
  }
  if (!sections.length) {
    throw new Error('没有找到正文：请确认分享页正文已经显示，且链接是公开分享');
  }

  // 2. 克隆正文，移除无效控件
  const cleaned = sections.map((sec) => {
    const clone = sec.cloneNode(true);
    clone.querySelectorAll('script, noscript, [data-message-content-controls]').forEach((e) => e.remove());
    clone
      .querySelectorAll(
        'button[aria-label*="复制"], button[aria-label*="Copy"], button[aria-label*="滚动"], button[aria-label*="Scroll"]',
      )
      .forEach((e) => e.remove());
    return clone.outerHTML;
  });
  let html = cleaned.join('\n<hr class="gpt-archive-sep">\n');

  // 3. 内联样式表（外链 CSS 取回后把相对 url() 改成绝对地址）
  const cssParts = [];
  for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
    if (/accounts\.google\.com/.test(link.href)) continue;
    try {
      const res = await fetch(link.href);
      if (!res.ok) continue;
      const text = await res.text();
      cssParts.push(
        text.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, (m, quote, u) =>
          /^(data:|blob:|https?:|#)/i.test(u)
            ? m
            : `url(${quote}${new URL(u, link.href).href}${quote})`,
        ),
      );
    } catch (e) {
      console.warn('[archive] 跳过样式表', link.href, e);
    }
  }
  cssParts.push([...document.querySelectorAll('style')].map((s) => s.textContent).join('\n'));

  // 4. 图片转 base64（直连失败时走图片代理）
  const srcs = [
    ...new Set(
      [...html.matchAll(/<img[^>]+src="([^"]+)"/g)]
        .map((m) => m[1])
        .filter((s) => /^https?:/i.test(s)),
    ),
  ];
  let inlined = 0;
  for (const src of srcs) {
    let blob = null;
    try {
      const res = await fetch(src, { mode: 'cors' });
      if (res.ok) blob = await res.blob();
    } catch (e) {
      /* 跨域被拒绝，走代理 */
    }
    if (!blob && USE_PROXY) {
      try {
        const res = await fetch(PROXY + encodeURIComponent(src));
        if (res.ok) blob = await res.blob();
      } catch (e) {
        /* 保留远程地址 */
      }
    }
    if (!blob) {
      console.warn('[archive] 图片保持远程地址', src);
      continue;
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    html = html.split(src).join(dataUrl);
    inlined++;
  }
  html = html.replace(/\s+srcset="[^"]*"/g, '');

  // 5. 组装单文件
  const title = (sections[0].querySelector('h1')?.innerText || document.title || 'ChatGPT 分享').trim();
  const filename =
    title
      .replace(/[\\/:*?"<>|\r\n\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80) || 'chatgpt-share';
  const escapeHtml = (s) =>
    s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  const doc = `<!doctype html>
<html lang="zh-CN" class="${document.documentElement.className}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
${cssParts.join('\n')}
/* ---- standalone archive wrapper ---- */
html, body { height: auto !important; overflow: auto !important; }
body { margin: 0 !important; }
#gpt-archive { max-width: 860px; margin: 0 auto; padding: 48px 28px 96px; }
#gpt-archive > section, #gpt-archive > .gpt-archive-message {
  width: auto !important; max-width: 100% !important; margin: 0 !important;
}
#gpt-archive [style*="position: fixed"] { display: none !important; }
#gpt-archive .gpt-archive-sep {
  border: 0; border-top: 1px solid rgba(0, 0, 0, 0.12); margin: 56px 0;
}
@media print {
  html, body { background: #fff !important; }
  #gpt-archive { max-width: none; padding: 0; }
  #gpt-archive a { text-decoration: none; }
}
</style>
</head>
<body class="${document.body.className}">
<main id="gpt-archive">
${html}
</main>
</body>
</html>`;

  // 测试钩子（正常使用时不会触发）
  if (window.__GPT_ARCHIVE_KEEP__) {
    window.__gptArchiveDoc = doc;
    window.__gptArchiveStats = { inlined, total: srcs.length, title };
    return;
  }

  // 6. 触发下载
  const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename + '.html';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  console.log(
    `[archive] 已导出 ${filename}.html（${(blob.size / 1024 / 1024).toFixed(2)} MB，内嵌图片 ${inlined}/${srcs.length} 张）`,
  );
})().catch((err) => console.error('[archive] 导出失败:', err));