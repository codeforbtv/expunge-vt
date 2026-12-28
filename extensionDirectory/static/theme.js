/*
 * Dark and light mode for the extension's own pages: light until someone uses the switch, and then
 * whichever they chose last. This runs in each page's <head>, so a page is never drawn in the wrong
 * mode first. The colors are in theme.css.
 */
(() => {
  const key = 'expungeVTTheme';
  const root = document.documentElement;
  const show = () => {
    root.dataset.theme = localStorage.getItem(key) || 'light';
  };
  show();
  addEventListener('storage', (event) => event.key === key && show()); // the switch on another page

  addEventListener('click', ({ target }) => {
    if (!target.closest('.theme-switch')) return;
    localStorage.setItem(key, root.dataset.theme === 'dark' ? 'light' : 'dark');
    show();
  });
})();
