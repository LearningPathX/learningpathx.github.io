(() => {
  const input = document.querySelector('#exam-search');
  const select = document.querySelector('#provider-filter');
  const reset = document.querySelector('#clear-filters');
  const status = document.querySelector('#result-count');
  const featured = document.querySelector('#featured');
  const cases = Array.from(featured.querySelectorAll('[data-exam]'));
  const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const providers = Array.from(document.querySelectorAll('.provider'), group => ({
    group,
    count: group.querySelector('.provider-heading span'),
    exams: Array.from(group.querySelectorAll('.exam'), row => ({
      row, keywords: normalize(row.dataset.search)
    }))
  }));

  function update() {
    const words = input.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    const active = Boolean(input.value.trim() || select.value);
    const visible = new Set();
    for (const {group, count, exams} of providers) {
      const included = !select.value || group.id === select.value;
      let hits = 0;
      for (const {row, keywords} of exams) {
        row.hidden = !included || !words.every(word => keywords.includes(word));
        if (!row.hidden) {
          visible.add(row.id);
          hits++;
        }
      }
      group.hidden = hits === 0;
      count.textContent = hits + (hits === 1 ? ' certification' : ' certifications');
    }
    for (const link of cases) link.hidden = !visible.has(link.dataset.exam);
    featured.hidden = !cases.some(link => !link.hidden);
    reset.hidden = !active;
    status.textContent = !active ? '' : visible.size
      ? visible.size + (visible.size === 1 ? ' match' : ' matches')
      : 'No matching certifications. Try another exam code or provider.';
  }

  function clear() {
    input.value = '';
    select.value = '';
    update();
    input.focus();
  }

  document.querySelector('#site-menu').addEventListener('click', event => {
    if (event.target.closest('a')) event.currentTarget.hidePopover();
  });
  for (const link of document.querySelectorAll('a[href$="#featured"]')) {
    link.addEventListener('click', () => {
      if (featured.hidden) clear();
    });
  }
  input.addEventListener('input', update);
  select.addEventListener('change', update);
  reset.addEventListener('click', clear);
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.key === '/' && !event.target.closest('input, select, textarea, [contenteditable]')) {
      event.preventDefault();
      input.focus();
    } else if (event.target === input && event.key === 'Escape') {
      event.preventDefault();
      clear();
    }
  });
  window.addEventListener('pageshow', update);
  input.closest('[role="search"]').hidden = false;
  select.hidden = false;
  update();
})();
