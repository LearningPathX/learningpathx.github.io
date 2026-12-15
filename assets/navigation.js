(() => {
  const sidebar = document.querySelector('.sidebar');
  const menu = sidebar.querySelector('.sidebar-mobile');
  const menuToggle = menu.querySelector('summary');
  const mobile = window.matchMedia('(max-width: 720px)');
  const readingLesson = !!sidebar.querySelector('.lesson-links a[href^="#"]');
  const headings = [...document.querySelectorAll(
    readingLesson ? '.markdown > h2' : '#study-resources > :is(h2, h3)'
  )];
  const topicLinks = [...sidebar.querySelectorAll('.topic-link[data-topic]')];
  const sectionLinks = [...sidebar.querySelectorAll('.lesson-links a[href^="#"]')];
  document.documentElement.classList.add('tree-ready');

  // Scroll only the navigation pane. The browser owns fragment and history scrolling.
  function revealCurrent(nav) {
    if (!nav.clientHeight || nav.classList.contains('filtering')) return;
    const link = nav.querySelector('[aria-current="location"]') || nav.querySelector('[aria-current="page"]');
    if (!link || !link.getClientRects().length) return;
    const pane = nav.getBoundingClientRect();
    const entry = link.closest('.topic-entry');
    const group = entry?.getBoundingClientRect();
    const top = pane.top + nav.querySelector('.tree-search').offsetHeight;
    const available = pane.bottom - top;
    // Keep the domain and lesson sections together, even when references run below the fold.
    const steps = entry?.querySelector('.lesson-links');
    let row = group && group.height < available ? group : link.getBoundingClientRect();
    if (steps?.getClientRects().length) {
      const bottom = steps.getBoundingClientRect().bottom;
      if (bottom - group.top < available) row = {top: group.top, bottom, height: bottom - group.top};
    }
    if (row.top < top || row.bottom > pane.bottom) {
      const domain = entry?.closest('.branch').querySelector('.domain-link').getBoundingClientRect();
      if (steps && domain && row.bottom - domain.top < available) {
        nav.scrollTop += domain.top - top - 6;
      } else {
        nav.scrollTop += row.top - top - (available - row.height) / 2;
      }
    }
  }

  function closeMenu() {
    menu.open = false;
  }
  menu.addEventListener('click', event => {
    if (event.target.closest('a:not([target="_blank"])') && !event.metaKey && !event.ctrlKey && !event.shiftKey) closeMenu();
  });
  // Position the menu before a second click can land on a moving row.
  menuToggle.addEventListener('click', event => {
    event.preventDefault();
    menu.open = !menu.open;
    if (menu.open) revealCurrent(menu.querySelector('nav'));
  });
  document.addEventListener('click', event => {
    if (menu.open && !menu.contains(event.target)) closeMenu();
  });
  document.addEventListener('focusin', event => {
    if (menu.open && !menu.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      closeMenu();
      menuToggle.focus({preventScroll: true});
    }
  });
  mobile.addEventListener('change', closeMenu);

  const desktopNav = sidebar.querySelector('.sidebar-desktop');
  // Only deliberate changes persist. Reading-position and search expansions are temporary.
  const key = 'learningpathx.study-tree.v1.' + sidebar.dataset.course;
  const branches = [...sidebar.querySelectorAll('details[data-branch]')];
  const preferences = new Map();
  function restoreBranches() {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
      for (const branch of branches) {
        const id = branch.dataset.branch;
        if (typeof saved[id] !== 'boolean') continue;
        preferences.set(id, saved[id]);
        branch.open = saved[id];
        delete branch.dataset.follow;
      }
    } catch {
      // Keep native navigation usable when storage is blocked or data is invalid.
    }
  }
  function saveBranches() {
    try {
      localStorage.setItem(key, JSON.stringify(Object.fromEntries(preferences)));
    } catch {
      // The two navigation layouts still share the current in-memory choices.
    }
  }
  restoreBranches();
  window.addEventListener('pageshow', event => {
    if (event.persisted) restoreBranches();
  });
  sidebar.addEventListener('click', event => {
    const action = event.target.closest('[data-tree-action]');
    const toggle = event.target.closest('details[data-branch] > summary');
    if (!action && !toggle) return;
    const nav = event.target.closest('nav');
    const filtering = nav.classList.contains('filtering');
    const target = toggle?.parentElement;
    const expand = action ? action.dataset.treeAction === 'expand' : !target.open;
    // One update for both copies of the tree, including keyboard activation of a summary.
    event.preventDefault();
    // Retain already open defaults alongside the first manual change.
    if (!filtering && !preferences.size) {
      for (const branch of branches) {
        if (branch.open && !branch.hasAttribute('data-follow')) preferences.set(branch.dataset.branch, true);
      }
    }
    const nodes = filtering ? sidebar.querySelectorAll('.filtering details[data-branch]') : branches;
    for (const branch of nodes) {
      if (target && branch.dataset.branch !== target.dataset.branch) continue;
      if (filtering && branch.closest('[hidden]')) continue;
      branch.open = expand;
      delete branch.dataset.follow;
      if (!filtering) preferences.set(branch.dataset.branch, expand);
    }
    if (!filtering) saveBranches();
    if (action) nav.scrollTop = 0;
  });
  let current;
  function update(force = false) {
    if (!headings.length) {
      if (force) revealCurrent(desktopNav);
      return;
    }
    const inset = parseFloat(getComputedStyle(headings[0]).scrollMarginTop);
    const remaining = document.documentElement.scrollHeight - innerHeight - scrollY;
    // Near the end, the last heading may never reach the sticky header.
    const line = Math.max(inset + 12, innerHeight - remaining * 4 - 140);
    let section = null;
    for (const heading of headings) {
      if (heading.getBoundingClientRect().top > line) break;
      section = heading;
    }
    const target = document.getElementById(location.hash.slice(1));
    if (headings.includes(target)) {
      const top = target.getBoundingClientRect().top;
      if (Math.abs(top - inset) <= 2 || (remaining <= 2 && top >= inset - 2)) section = target;
    }
    const id = section && (readingLesson || section.tagName === 'H3') ? section.id : '';
    if (id === current && !force) return;
    const changed = current !== id;
    current = id;
    if (readingLesson) {
      for (const link of [...sectionLinks, ...sidebar.querySelectorAll('.filtering .lesson-links a[href^="#"]')]) {
        if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
      if (force) revealCurrent(desktopNav);
      return;
    }
    for (const link of topicLinks) {
      const articles = link.nextElementSibling;
      if (id && link.dataset.topic === id) {
        link.setAttribute('aria-current', 'location');
        const domain = link.closest('.topic-branch');
        if (!preferences.has(domain.dataset.branch)) domain.open = true;
        if (changed && domain.open && !articles.open && !preferences.has(articles.dataset.branch)) {
          articles.dataset.follow = '';
          articles.open = true;
        }
      } else {
        link.removeAttribute('aria-current');
        if (articles.hasAttribute('data-follow')) {
          articles.open = false;
          delete articles.dataset.follow;
        }
      }
    }
    revealCurrent(desktopNav);
    for (const link of sidebar.querySelectorAll('.filtering .topic-link[data-topic]')) {
      if (id && link.dataset.topic === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  let frame;
  function onScroll() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      update();
    });
  }
  if (headings.length) window.addEventListener('scroll', onScroll, {passive: true});
  for (const event of ['pageshow', 'hashchange', 'resize']) {
    window.addEventListener(event, () => update(true));
  }
  // Match literal words in a single title. Only text nodes are inserted into the page.
  function highlight(label, words) {
    const text = label.textContent;
    const lower = text.toLowerCase();
    if (!words.every(word => lower.includes(word))) return false;
    const matches = new Uint8Array(text.length);
    for (const word of words) {
      for (let i = lower.indexOf(word); i !== -1; i = lower.indexOf(word, i + 1)) {
        matches.fill(1, i, i + word.length);
      }
    }
    label.replaceChildren();
    for (let i = 0; i < text.length;) {
      let end = i + 1;
      while (end < text.length && matches[end] === matches[i]) end++;
      const part = text.slice(i, end);
      if (matches[i]) {
        const mark = document.createElement('mark');
        mark.textContent = part;
        label.append(mark);
      } else {
        label.append(part);
      }
      i = end;
    }
    return true;
  }

  function filterTree(tree, words) {
    let count = 0;
    for (const branch of tree.querySelectorAll('.branch')) {
      const domainHit = highlight(branch.querySelector('.domain-link span:last-child'), words);
      if (domainHit) count++;
      const practice = branch.querySelector('.practice-entry');
      if (practice) practice.hidden = !domainHit;
      for (const entry of branch.querySelectorAll('.article-entry')) {
        const hit = highlight(entry.querySelector('.article-name'), words);
        if (hit) count++;
        entry.hidden = !hit && !domainHit;
      }
      for (const topic of branch.querySelectorAll('.topic-entry')) {
        const topicHit = highlight(topic.querySelector('.topic-link'), words);
        if (topicHit) count++;
        const details = topic.querySelector('.article-branch');
        const articles = [...details.querySelectorAll('.article-entry')];
        const articleHit = !!details.querySelector('mark');
        const steps = details.querySelector('.lesson-links');
        if (steps) steps.hidden = !topicHit && !domainHit;
        if (topicHit) articles.forEach(article => { article.hidden = false; });
        topic.hidden = !domainHit && !topicHit && !articleHit;
        details.open = topicHit || articleHit;
        const visible = articles.filter(article => !article.hidden).length;
        const toggle = details.querySelector('summary');
        toggle.textContent = visible;
        toggle.setAttribute('aria-label', visible + (visible === 1 ? ' article for ' : ' articles for ') + topic.querySelector('.topic-link').textContent);
      }
      branch.hidden = !branch.querySelector('mark');
      branch.querySelector('.topic-branch').open = !branch.hidden;
    }
    return count;
  }

  // Keep the original tree intact, including manually opened groups and the live reading position.
  const searches = [...sidebar.querySelectorAll('nav')].map(nav => {
    const box = nav.querySelector('.tree-search');
    const field = box.querySelector('input');
    const clear = box.querySelector('.search-field button');
    const status = box.querySelector('.search-status');
    const actions = box.querySelector('.tree-actions');
    const original = nav.querySelector('.domain-list');
    let scrollTop = 0;
    let startTopic;
    box.hidden = false;
    function render(value, words) {
      if (field.value !== value) field.value = value;
      clear.hidden = !value;
      const shown = nav.querySelector('.domain-list');
      if (!words.length) {
        if (shown === original) return;
        shown.replaceWith(original);
        nav.classList.remove('filtering');
        status.textContent = '';
        actions.hidden = false;
        nav.scrollTop = scrollTop;
        if (startTopic !== current) revealCurrent(nav);
        return;
      }
      if (shown === original) {
        scrollTop = nav.scrollTop;
        startTopic = current;
      }
      const results = original.cloneNode(true);
      const count = filterTree(results, words);
      nav.classList.add('filtering');
      shown.replaceWith(results);
      actions.hidden = !count;
      status.textContent = count ? count + (count === 1 ? ' match' : ' matches') : 'No matches. Try a different keyword.';
      nav.scrollTop = 0;
    }
    field.addEventListener('input', () => search(field.value));
    clear.addEventListener('click', () => {
      search('');
      field.focus({preventScroll: true});
    });
    field.addEventListener('keydown', event => {
      if (event.isComposing || event.key !== 'Enter') return;
      const result = nav.querySelector('mark')?.closest('a');
      if (result) {
        event.preventDefault();
        result.click();
      }
    });
    return render;
  });

  function search(value) {
    const words = [...new Set(value.trim().toLowerCase().split(/\s+/).filter(Boolean))];
    searches.forEach(render => render(value, words));
  }

  sidebar.addEventListener('keydown', event => {
    const field = event.target.closest('nav')?.querySelector('input');
    if (event.key === 'Escape' && field?.value && !event.isComposing) {
      event.preventDefault();
      event.stopPropagation();
      search('');
      field.focus({preventScroll: true});
    }
  });
  sidebar.addEventListener('click', event => {
    const link = event.target.closest('.filtering a:not([target="_blank"])');
    if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      // Let the native link finish navigating before restoring its original tree.
      setTimeout(() => search(''), 0);
    }
  });
  update(true);
})();
