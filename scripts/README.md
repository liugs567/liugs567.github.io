# ChatGPT 分享页导出工具

把 `https://chatgpt.com/s/...` 的分享内容导出成单文件 HTML，保留原页面排版、表格、代码块、卡片和图片。

## 方式一：浏览器控制台（推荐，零安装）

1. 用 Chrome 打开分享页，等正文显示出来。
2. 打开开发者工具 Console。
3. 打开 `scripts/chatgpt-console-snippet.js`，全选复制，粘贴到 Console 回车。
4. 浏览器会下载 `<文章标题>.html`。

注意：

- Chrome 第一次粘贴会提示「Warning: Don't paste code...」，按提示输入 `allow pasting` 再粘贴。
- 图片优先直连抓取；跨域被拒时会经 `wsrv.nl` 图片代理转 base64。不想走代理，把脚本里的 `USE_PROXY` 改成 `false`。
- 导出主题跟随你当前的 ChatGPT 主题（浅色 / 深色）。
- 正文里的交互组件（测试题选项等）导出后是静态的，不会响应点击。
- 导出文件约 1～3 MB，可直接双击离线打开、打印或发给别人。

## 方式二：命令行（可批量、可进 CI）

依赖 `playwright-core` + 本机 Chrome，不下载 Chromium：

```bash
npm run archive:chatgpt -- "https://chatgpt.com/s/xxx" -o out.html
```

参数：

| 参数 | 说明 |
| --- | --- |
| `-o, --out <file>` | 输出路径，默认用正文第一个标题命名 |
| `--selector <css>` | 正文选择器，默认 `section[aria-label="DIL content"]` |
| `--width <px>` | 视口宽度，默认 1280 |
| `--timeout <ms>` | 等待正文时间，默认 60000，失败会自动刷新重试一次 |
| `--chrome <path>` | 指定 Chrome，默认自动探测，也可用 `CHROME_PATH` |
| `--no-images` | 不内嵌图片，保留远程地址 |
| `--keep-buttons` | 保留复制按钮等页面控件 |
| `-q, --quiet` | 只输出文件路径 |

## 工作原理

1. 等 `section[aria-label="DIL content"]` 渲染出正文（分享页是客户端渲染，`curl` 只能拿到登录外壳）。
2. 克隆正文 DOM，移除复制按钮、滚动按钮等无效控件。
3. 抓取页面样式表并内联，`url()` 相对路径改成绝对地址。
4. 图片转 base64，`srcset` 移除。
5. 套上归档样式（最大宽度、居中、移动端自适应、打印样式），用 Blob 触发下载。

## 已知边界

- 超长对话如果被 ChatGPT 虚拟化，只导出当前 DOM 里已有的消息。
- 分享链接必须公开可访问；链接失效会提示找不到正文。
- 字体仍指向 CDN，完全断网时回退到系统字体，正文和版式不受影响。
- 导出的 CSS 类名来自 ChatGPT 当前版本，页面改版不会影响抓取，但可能影响细节样式。