const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'www');
const entries = [
  'index.html',
  'app.js',
  'event.js',
  'business',
  'core',
  'data',
  'pages',
  'platform',
  'views',
  'css',
  'vendor',
  'webfonts'
];

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

entries.forEach((entry) => {
  const source = path.join(root, entry);
  if (!fs.existsSync(source)) {
    throw new Error(`Web 资源不存在：${entry}`);
  }
  fs.cpSync(source, path.join(output, entry), { recursive: true });
});

const html = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)];
references.forEach((match) => {
  const reference = match[1];
  if (/^(?:https?:|data:|blob:|mailto:|tel:|#)/.test(reference)) return;
  const cleanPath = reference.split(/[?#]/)[0];
  if (!cleanPath) return;
  const target = path.resolve(output, cleanPath);
  if (!target.startsWith(output + path.sep) || !fs.existsSync(target)) {
    throw new Error(`index.html 本地资源无法解析：${reference}`);
  }
});

// 递归校验 CSS 中的 url(...) 引用，避免样式引用的字体/图标在打包后 404。
function collectCssFiles(dir, acc) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((item) => {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) collectCssFiles(full, acc);
    else if (item.name.endsWith('.css')) acc.push(full);
  });
  return acc;
}

let cssChecked = 0;
collectCssFiles(path.join(output, 'css'), []).forEach((cssFile) => {
  const css = fs.readFileSync(cssFile, 'utf8');
  const urls = [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)];
  urls.forEach((match) => {
    const reference = match[1].trim();
    if (!reference || /^(?:https?:|data:|blob:|mailto:|tel:|#)/.test(reference)) return;
    const cleanPath = reference.split(/[?#]/)[0];
    if (!cleanPath) return;
    const target = path.resolve(path.dirname(cssFile), cleanPath);
    if (!target.startsWith(output + path.sep) || !fs.existsSync(target)) {
      throw new Error(`CSS 资源无法解析：${path.relative(output, cssFile)} → ${reference}`);
    }
    cssChecked++;
  });
});

console.log(`Web 资源已构建到 ${path.relative(root, output)}，并校验 ${references.length} 个 HTML 引用与 ${cssChecked} 个 CSS 引用。`);
