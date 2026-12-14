// Escape hides an open glossary popover (WCAG 1.4.13); moving the pointer or focus brings popovers back.
const root = document.documentElement;
addEventListener('keydown', e => { if (e.key === 'Escape') root.classList.add('tips-off'); });
const on = () => root.classList.remove('tips-off');
addEventListener('pointermove', on); addEventListener('focusin', on);
