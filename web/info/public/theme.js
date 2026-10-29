// Before the first paint: the saved (or system) light / dark theme – same key on /nhom and /gioi-thieu – and, unless the
// visitor asked for less motion, the class that holds the cards back for the entrance (removed after 2.4 s whatever happens).
(function () {
  var d = document.documentElement;
  var t = null;
  try {
    t = localStorage.getItem('hlsg.theme');
  } catch (e) {}
  if (t !== 'light' && t !== 'dark') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  d.setAttribute('data-theme', t);
  if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    d.classList.add('motion-pending');
    setTimeout(function () {
      d.classList.remove('motion-pending');
    }, 2400);
  }
})();
