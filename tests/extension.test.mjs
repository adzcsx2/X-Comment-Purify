import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { chromium } from 'playwright';

const extension = resolve('extension');
const status = 'https://x.com/Alice/status/100';
let context;
let page;
let toggle;

function post(name, id, body = '') {
  const timestamp = `<a href="/${name}/status/${id}"><time>1h</time></a>`;
  return `<div data-testid="cellInnerDiv" id="row-${id}">
    <article data-testid="tweet" tabindex="${id === 100 ? -1 : 0}">
      <div data-testid="User-Name">
        <a href="/${name}">Same display name</a>
        ${id === 100 ? '' : timestamp}
      </div>
      ${body}
      ${id === 100 ? timestamp : ''}
    </article>
  </div>`;
}

const html = `<!doctype html><meta charset="utf-8">
  <main data-testid="primaryColumn">
    <section>
      ${post('Parent', 99)}
      ${post('Alice', 100, '<div role="link"><a href="/Bob/status/55"><time>2h</time></a></div>')}
      ${post('Bob', 101, '<a href="/Alice">@Alice</a>')}
      ${post('ALICE', 102)}
      ${post('Bob', 103)}
    </section>
    <section>${post('Other', 104)}</section>
  </main>
  <aside>${post('Other', 105)}</aside>
  <button data-testid="chat-drawer-main" style="position: fixed; right: 35px;
    bottom: 12px; width: 55px; height: 55px;">Chat</button>`;

async function launchExtension(lang) {
  const browser = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    locale: lang,
    env: { ...process.env, LANGUAGE: lang },
    args: ['--lang=' + lang, '--disable-extensions-except=' + extension, '--load-extension=' + extension],
  });
  // Use the real manifest and extension APIs without contacting X.
  await browser.route('**/*', route => route.fulfill({ contentType: 'text/html', body: html }));
  return browser;
}

before(async () => {
  context = await launchExtension('zh-CN');
});

beforeEach(async () => {
  page = await context.newPage();
  page.setDefaultTimeout(4000);
  toggle = page.getByRole('switch', { name: '只看作者回复' });
  await page.goto(status);
  await toggle.waitFor();
});

afterEach(async () => page.close());
after(async () => context?.close());

test('defaults to author only, restores replies immediately and remembers changes', async () => {
  assert.equal(await toggle.innerText(), '净化\n评论');
  assert.equal(await toggle.getAttribute('title'), '只看作者回复 · 点击显示全部');
  assert.equal(await toggle.getAttribute('aria-checked'), 'true');
  const hiddenRows = () => page.locator('[data-xcp-hidden]').evaluateAll(rows => rows.map(r => r.id));
  assert.deepEqual(await hiddenRows(), ['row-101', 'row-103']);
  assert.equal(await page.locator('#row-101').isVisible(), false);
  await toggle.click();
  assert.equal(await toggle.getAttribute('title'), '显示全部回复 · 点击只看作者');
  assert.deepEqual(await hiddenRows(), []);
  assert.equal(await page.locator('#row-101').isVisible(), true);
  await page.reload();
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  assert.deepEqual(await hiddenRows(), []);
  await toggle.press('Space');
  assert.deepEqual(await hiddenRows(), ['row-101', 'row-103']);
});

test('uses two English lines and localized hints on non-Chinese Chrome', async t => {
  const browser = await launchExtension('de-DE');
  t.after(() => browser.close());
  const tab = await browser.newPage();
  tab.setDefaultTimeout(4000);
  await tab.goto(status);
  const button = tab.getByRole('switch', { name: /Clean Replies/ });
  assert.equal(await button.innerText(), 'Clean\nReplies');
  assert.match(await button.getAttribute('title'), /Click to show all replies/);
  await button.click();
  assert.match(await button.getAttribute('title'), /Click to show only the author/);
  assert.equal(await button.evaluate(el => el.scrollWidth <= el.clientWidth), true);
});

test('handles navigation, including a reply opened as a new thread', async () => {
  const visit = path => page.evaluate(url => history.pushState({}, '', url), path);
  await visit('/home');
  await toggle.waitFor({ state: 'detached' });
  assert.equal(await page.locator('[data-xcp-hidden]').count(), 0);
  await visit('/Bob/status/101');
  await toggle.waitFor();
  assert.equal(await page.locator('#row-101').isVisible(), true);
  assert.equal(await page.locator('#row-102').isVisible(), false);
  assert.equal(await page.locator('#row-103').isVisible(), true);
  await page.goBack();
  await toggle.waitFor({ state: 'detached' });
  await page.goBack();
  await toggle.waitFor();
  assert.equal(await page.locator('#row-102').isVisible(), true);
  await visit('/Alice/status/100/photo/1');
  await toggle.waitFor({ state: 'detached' });
});

test('handles newly loaded replies and recycled rows after the original scrolls out', async () => {
  await page.locator('#row-100').evaluate(row => row.remove());
  await page.locator('section').first().evaluate((list, rows) => {
    list.insertAdjacentHTML('beforeend', rows);
  }, post('Bob', 106) + post('Alice', 107));
  await page.locator('#row-106').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#row-99').isVisible(), true);
  assert.equal(await page.locator('#row-107').isVisible(), true);
  await page.locator('#row-106 [data-testid="User-Name"] a').first()
    .evaluate(link => link.href = '/Alice');
  await page.locator('#row-106').waitFor({ state: 'visible' });
});

test('can enable after opening a long thread with filtering off and scrolling down', async () => {
  await toggle.click();
  await page.goto('https://x.com/i/web/status/100');
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  await page.locator('#row-100').evaluate(row => row.remove());
  await toggle.click();
  assert.equal(await page.locator('#row-101').isVisible(), false);
  assert.equal(await page.locator('#row-102').isVisible(), true);
});

test('keeps the 56px switch centered 12px to the left of chat across resizes', async () => {
  const chat = page.getByTestId('chat-drawer-main');
  const checkPosition = async () => {
    const a = await toggle.boundingBox();
    const b = await chat.boundingBox();
    assert.equal(a.width, 56);
    assert.equal(a.height, 56);
    assert.equal(b.x - a.x - a.width, 12);
    assert.equal(a.y + a.height / 2, b.y + b.height / 2);
  };
  await checkPosition();
  await page.setViewportSize({ width: 830, height: 640 });
  await chat.evaluate(button => { button.style.right = '20px'; });
  await checkPosition();
  await chat.evaluate(button => button.remove());
  const fallback = await toggle.boundingBox();
  assert.equal(830 - fallback.x - fallback.width, 20);
  assert.equal(640 - fallback.y - fallback.height, 20);
});
