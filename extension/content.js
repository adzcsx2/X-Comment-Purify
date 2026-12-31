(() => {
  const statusPath = /^\/(\w+|i\/web)\/status\/(\d+)\/?$/i;
  const tweet = 'article[data-testid="tweet"]';
  const hidden = new Set();
  let thread;
  let enabled = true;

  const chinese = /^zh(?:[-_]|$)/i.test(chrome.i18n.getUILanguage());
  const labels = chinese ? {
    button: '净化\n评论',
    name: '净化评论，只看作者回复',
    on: '只看作者回复 · 点击显示全部',
    off: '显示全部回复 · 点击只看作者',
  } : {
    button: 'Clean\nReplies',
    name: 'Clean Replies, show only replies from the author',
    on: 'Showing only the author’s replies · Click to show all replies',
    off: 'Showing all replies · Click to show only the author’s replies',
  };

  const toggle = document.createElement('button');
  toggle.id = 'xcp-toggle';
  toggle.type = 'button';
  toggle.lang = chinese ? 'zh-CN' : 'en';
  toggle.translate = false;
  toggle.textContent = labels.button;
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-label', labels.name);

  // Read only the outer post, ignoring quoted posts and @mentions in the body.
  function identify(article) {
    const header = article.querySelector('[data-testid="User-Name"]');
    const profile = header?.querySelector('a[href]')?.pathname.match(/^\/(\w+)\/?$/);
    const time = header?.querySelector('time') ??
      [...article.querySelectorAll('time')].find(node => !node.closest('div[role="link"]'));
    const status = time?.closest('a[href]')?.pathname.match(statusPath);
    const author = (profile?.[1] ?? status?.[1])?.toLowerCase();
    return { article, id: status?.[2], author };
  }

  function rowsToHide() {
    const rows = new Set();
    if (!thread || (!enabled && thread.author)) return rows;
    const column = document.querySelector('[data-testid="primaryColumn"]');
    if (!column) return rows;

    const posts = [...column.querySelectorAll(tweet)]
      .filter(article => !article.parentElement.closest(tweet))
      .map(identify);
    const index = posts.findIndex(post => post.id === thread.id);
    // X can unmount the focal post even while filtering is switched off.
    if (index >= 0) {
      const root = posts[index];
      thread.author = root.author;
      thread.list = root.article.closest('section') ?? column;
      thread.parents = new Set(posts.slice(0, index).map(post => post.id).filter(Boolean));
    }
    if (!enabled || !thread.author || !thread.list.isConnected) return rows;

    for (const { article, author, id } of posts.slice(index + 1)) {
      if (!thread.list.contains(article) || thread.parents.has(id)) continue;
      if (!author || author === thread.author) continue;
      const row = article.closest('[data-testid="cellInnerDiv"]');
      rows.add(row && row.querySelectorAll(tweet).length === 1 ? row : article);
    }
    return rows;
  }

  function filterReplies() {
    const next = rowsToHide();
    for (const row of hidden) {
      if (!next.has(row)) {
        row.removeAttribute('data-xcp-hidden');
        hidden.delete(row);
      }
    }
    for (const row of next) {
      if (!hidden.has(row)) {
        row.setAttribute('data-xcp-hidden', '');
        hidden.add(row);
      }
    }
  }

  function updatePage() {
    const id = location.pathname.match(statusPath)?.[2];
    if (id !== thread?.id) thread = id ? { id } : undefined;
    if (thread && !toggle.isConnected) document.body.append(toggle);
    if (!thread) toggle.remove();
    if (thread || hidden.size) filterReplies();
  }

  function setEnabled(value) {
    enabled = value;
    toggle.setAttribute('aria-checked', String(enabled));
    toggle.title = enabled ? labels.on : labels.off;
    updatePage();
  }

  toggle.addEventListener('click', () => {
    setEnabled(!enabled);
    chrome.storage.local.set({ enabled });
  });

  chrome.storage.local.get({ enabled: true }).then(settings => {
    setEnabled(settings.enabled);
    chrome.storage.local.onChanged.addListener(changes => {
      if (changes.enabled) setEnabled(changes.enabled.newValue ?? true);
    });
    window.navigation.addEventListener('currententrychange', updatePage);
    window.addEventListener('pageshow', updatePage);

    let pending = false;
    new MutationObserver(() => {
      if (pending || !thread || (!enabled && thread.author)) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        updatePage();
      });
    }).observe(document.body, { childList: true, subtree: true, attributeFilter: ['href'] });
  });
})();
