#!/usr/bin/env node
/**
 * chatgpt-share-to-html.mjs
 *
 * 把 ChatGPT 分享页（https://chatgpt.com/s/...）导出成一个独立 HTML 文件：
 *   - 用本机 Chrome 打开分享页，等正文渲染完成
 *   - 抓取正文 DOM、页面 CSS（外链样式表会下载后内联）
 *   - 正文图片转成 base64 内嵌，输出单文件，可离线打开 / 打印
 *
 * 用法：
 *   node scripts/chatgpt-share-to-html.mjs <分享链接> [选项]
 *
 * 选项：
 *   -o, --out <file>       输出文件路径（默认用正文第一个标题命名）
 *       --selector <css>   正文选择器（默认 section[aria-label="DIL content"]）
 *       --width <px>       浏览器视口宽度（默认 1280）
 *       --timeout <ms>     等待正文渲染的超时时间（默认 60000）
 *       --chrome <path>    Chrome 可执行文件路径（默认自动探测，也可用 CHROME_PATH）
 *       --keep-buttons     保留复制按钮等页面控件（默认移除）
 *       --no-images        不内嵌图片，保留远程地址
 *   -q, --quiet            只输出结果路径
 *   -h, --help             显示帮助
 *
 * 依赖：playwright-core + 本机安装的 Chrome（无需下载 Chromium）。
 */

import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import process from 'node:process';

const HELP = `用法: node scripts/chatgpt-share-to-html.mjs <分享链接> [选项]

选项:
  -o, --out <file>       输出文件路径（默认用正文第一个标题命名）
      --selector <css>   正文选择器（默认 section[aria-label="DIL content"]）
      --width <px>       浏览器视口宽度（默认 1280）
      --timeout <ms>     等待正文渲染的超时时间（默认 60000）
      --chrome <path>    Chrome 可执行文件路径（默认自动探测，也可用 CHROME_PATH）
      --keep-buttons     保留复制按钮等页面控件（默认移除）
      --no-images        不内嵌图片，保留远程地址
  -q, --quiet            只输出结果路径
  -h, --help             显示帮助`;

function parseArgs(argv) {
  const opts = {
    url: null,
    out: null,
    selector: 'section[aria-label="DIL content"]',
    width: 1280,
    timeout: 60000,
    chrome: process.env.CHROME_PATH || null,
    keepButtons: false,
    inlineImages: true,
    quiet: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') {
      console.log(HELP);
      process.exit(0);
    } else if (a === '-o' || a === '--out') {
      opts.out = argv[++i];
    } else if (a === '--selector') {
      opts.selector = argv[++i];
    } else if (a === '--width') {
      opts.width = Number(argv[++i]) || opts.width;
    } else if (a === '--timeout') {
      opts.timeout = Number(argv[++i]) || opts.timeout;
    } else if (a === '--chrome') {
      opts.chrome = argv[++i];
    } else if (a === '--keep-buttons') {
      opts.keepButtons = true;
    } else if (a === '--no-images') {
      opts.inlineImages = false;
    } else if (a === '-q' || a === '--quiet') {
      opts.quiet = true;
    } else if (a.startsWith('-')) {
      throw new Error('未知选项: ' + a);
    } else if (!opts.url) {
      opts.url = a;
    } else {
      throw new Error('只能传入一个分享链接');
    }
  }
  if (!opts.url) throw new Error('缺少分享链接。\n\n' + HELP);
  if (!/^https?:\/\//i.test(opts.url)) throw new Error('链接必须是 http(s) 地址');
  return opts;
}

const CHROME_CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

async function findChrome(explicit) {
  if (explicit) {
    await fs.access(explicit);
    return explicit;
  }
  for (const p of CHROME_CANDIDATES) {
    try {
      await fs.access(p);
      return p;
    } catch {
      /* keep looking */
    }
  }
  throw new Error(
    '没有找到 Chrome。请安装 Google Chrome，或用 --chrome <path> 指定可执行文件路径。',
  );
}

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/** 下载 URL，跟随重定向，返回 Buffer。 */
function fetchBuffer(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('http:') ? http : https;
    const req = client.get(
        url,
        {
          headers: {
            'user-agent': UA,
            accept: '*/*',
            'accept-encoding': 'identity',
          },
          timeout: 30000,
        },
        (res) => {
          if (
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location &&
            redirects < 8
          ) {
            res.resume();
            resolve(fetchBuffer(new URL(res.headers.location, url).href, redirects + 1));
            return;
          }
          if (res.statusCode !== 200) {
            res.resume();
            reject(new Error(`${url} -> HTTP ${res.statusCode}`));
            return;
          }
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => resolve(Buffer.concat(chunks)));
        },
      );
      req.on('timeout', () => req.destroy(new Error('请求超时: ' + url)));
      req.on('error', reject);
  });
}

/** 把 CSS 里的相对 url() 改成绝对地址。 */
function absolutizeCss(css, baseUrl) {
  return css.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, (m, quote, u) => {
    if (/^(data:|blob:|https?:|#)/i.test(u)) return m;
    try {
      return `url(${quote}${new URL(u, baseUrl).href}${quote})`;
    } catch {
      return m;
    }
  });
}

function detectImageMime(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x47 && buf[1] === 0x49) return 'image/gif';
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[8] === 0x57) return 'image/webp';
  if (buf.slice(0, 4).toString() === '<svg') return 'image/svg+xml';
  return 'application/octet-stream';
}

function sanitizeFilename(name) {
  return (
    name
      .replace(/[\\/:*?"<>|\n\r\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[. ]+$/, '')
      .slice(0, 80) || 'chatgpt-share'
  );
}

function escapeHtml(s) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

const WRAPPER_CSS = `
/* ---- standalone archive wrapper ---- */
html, body {
  height: auto !important;
  overflow: auto !important;
  background: #fcfcfc !important;
}
body { margin: 0 !important; }
#gpt-archive {
  max-width: 860px;
  margin: 0 auto;
  padding: 48px 28px 96px;
}
#gpt-archive > section,
#gpt-archive > .gpt-archive-message {
  width: auto !important;
  max-width: 100% !important;
  margin: 0 !important;
}
#gpt-archive [style*="position: fixed"] { display: none !important; }
#gpt-archive .gpt-archive-sep {
  border: 0;
  border-top: 1px solid rgba(0, 0, 0, 0.12);
  margin: 56px 0;
}
@media print {
  html, body { background: #fff !important; }
  #gpt-archive { max-width: none; padding: 0; }
  #gpt-archive a { text-decoration: none; }
}
`;

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const started = Date.now();
  const chromePath = await findChrome(opts.chrome);

  const browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--disable-blink-features=AutomationControlled'],
  });

  let page;
  try {
    page = await browser.newPage({
      viewport: { width: opts.width, height: 1000 },
      userAgent: UA,
      locale: 'zh-CN',
    });

    // 去掉 headless 的 webdriver 标记，分享页偶尔会对明显的自动化环境返回登录墙
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });

    await page.goto(opts.url, { waitUntil: 'domcontentloaded', timeout: opts.timeout });

    // 分享页首次渲染偶尔较慢或被临时登录墙拦截，失败后刷新重试一次
    let ready = false;
    for (let attempt = 0; attempt < 2 && !ready; attempt++) {
      if (attempt > 0) {
        await page
          .reload({ waitUntil: 'domcontentloaded', timeout: opts.timeout })
          .catch(() => {});
      }
      try {
        await page.waitForFunction(
          (sel) => {
            const nodes = document.querySelectorAll(sel);
            if (!nodes.length) return false;
            return Array.from(nodes).some((n) => (n.innerText || '').trim().length > 80);
          },
          opts.selector,
          { timeout: opts.timeout },
        );
        ready = true;
      } catch {
        /* 留给下一次尝试 */
      }
    }
    if (!ready) {
      throw new Error(
        '等待正文超时：链接可能不是公开分享、已经失效，或页面被登录墙拦截。\n' +
          '可以先用浏览器打开链接确认能直接看到内容，再用 --timeout 调大等待时间。',
      );
    }

    // 等图片、字体等资源基本就绪（不追求完美，失败也不影响导出）
    await page
      .waitForFunction(
        () => Array.from(document.images).every((img) => img.complete),
        null,
        { timeout: 10000 },
      )
      .catch(() => {});

    const data = await page.evaluate(
      ({ selector, keepButtons }) => {
        const sections = Array.from(document.querySelectorAll(selector));
        if (!sections.length) throw new Error('没有找到正文节点');

        const clones = sections.map((sec) => {
          const clone = sec.cloneNode(true);
          clone.querySelectorAll('script, noscript').forEach((e) => e.remove());
          clone.querySelectorAll('[data-message-content-controls]').forEach((e) => e.remove());
          if (!keepButtons) {
            clone
              .querySelectorAll(
                'button[aria-label*="复制"], button[aria-label*="Copy"], button[aria-label*="滚动"], button[aria-label*="Scroll"]',
              )
              .forEach((e) => e.remove());
          }
          return clone.outerHTML;
        });

        const first = sections[0];
        const h1 = first.querySelector('h1');
        const title =
          (h1 && h1.innerText.trim()) ||
          document.title.replace(/^ChatGPT\s*[-–|]\s*/i, '').trim() ||
          'ChatGPT 分享';

        return {
          html: clones.join('\n<hr class="gpt-archive-sep">\n'),
          sectionCount: sections.length,
          title,
          htmlCls: document.documentElement.className,
          bodyCls: document.body.className,
          inlineStyles: Array.from(document.querySelectorAll('style')).map((s) => s.textContent),
          links: Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map((l) => l.href),
        };
      },
      { selector: opts.selector, keepButtons: opts.keepButtons },
    );

    let html = data.html;

    // CSS：下载外链样式表并内联
    const cssParts = [];
    let cssBytes = 0;
    for (const href of data.links) {
      if (/accounts\.google\.com/.test(href)) continue;
      try {
        const buf = await fetchBuffer(href);
        const css = absolutizeCss(buf.toString('utf8'), href);
        cssParts.push(`/* ${href} */\n${css}`);
        cssBytes += buf.length;
      } catch (e) {
        if (!opts.quiet) console.warn(`[warn] 样式表下载失败: ${href} (${e.message})`);
      }
    }
    cssParts.push('/* inline page styles */\n' + data.inlineStyles.join('\n'));

    // 图片：转 base64 内嵌
    let inlined = 0;
    if (opts.inlineImages) {
      const srcs = [
        ...new Set(
          [...html.matchAll(/<img[^>]+src="([^"]+)"/g)]
            .map((m) => m[1])
            .filter((s) => /^https?:/i.test(s)),
        ),
      ];
      for (const src of srcs) {
        try {
          const buf = await fetchBuffer(src);
          const dataUri = `data:${detectImageMime(buf)};base64,${buf.toString('base64')}`;
          html = html.split(src).join(dataUri);
          inlined++;
        } catch (e) {
          if (!opts.quiet) console.warn(`[warn] 图片下载失败: ${src.slice(0, 80)} (${e.message})`);
        }
      }
      html = html.replace(/\s+srcset="[^"]*"/g, '');
    }

    const doc = `<!doctype html>
<html lang="zh-CN" class="${escapeHtml(data.htmlCls)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="generator" content="chatgpt-share-to-html">
<title>${escapeHtml(data.title)}</title>
<style>
${cssParts.join('\n')}
${WRAPPER_CSS}
</style>
</head>
<body class="${escapeHtml(data.bodyCls)}">
<main id="gpt-archive">
${html}
</main>
</body>
</html>`;

    const outPath = path.resolve(
      opts.out || sanitizeFilename(data.title) + '.html',
    );
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, doc);

    if (opts.quiet) {
      console.log(outPath);
    } else {
      const kb = (Buffer.byteLength(doc) / 1024).toFixed(0);
      console.log(`已生成: ${outPath}`);
      console.log(
        `正文 ${data.sectionCount} 段 · CSS ${(cssBytes / 1024).toFixed(0)} KB · 内嵌图片 ${inlined} 张 · 共 ${kb} KB · 用时 ${((Date.now() - started) / 1000).toFixed(1)}s`,
      );
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('导出失败:', err.message);
  process.exit(1);
});