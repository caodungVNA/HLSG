// Applies the saved (or system) light / dark theme before the page paints, so dark-mode visitors never see a flash.
(function () {
  var t = null;
  try {
    t = localStorage.getItem('hlsg.theme');
  } catch (e) {}
  if (t !== 'light' && t !== 'dark') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
})();
