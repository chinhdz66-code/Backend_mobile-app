(function () {
  var sidebar = document.getElementById('cqsSidebar');
  var toggleBtns = document.querySelectorAll('.js-sidebar-toggle');
  if (sidebar && toggleBtns.length) {
    var STORAGE_KEY = 'cqs-sidebar-collapsed';
    var apply = function (collapsed) {
      sidebar.classList.toggle('sidebar-collapsed', collapsed);
      sidebar.style.width = collapsed ? '72px' : '264px';
      sidebar.querySelectorAll('[data-label]').forEach(function (el) {
        el.style.display = collapsed ? 'none' : '';
      });
      if (typeof lucide !== 'undefined') {
        lucide.createIcons({ attrs: { 'stroke-width': 1.5 } });
      }
    };
    apply(localStorage.getItem(STORAGE_KEY) === '1');
    toggleBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var collapsed = !sidebar.classList.contains('sidebar-collapsed');
        localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0');
        apply(collapsed);
      });
    });
  }

  if (typeof lucide !== 'undefined') lucide.createIcons({ attrs: { 'stroke-width': 1.5 } });
})();

function togglePassword() {
  var input = document.getElementById('passwordInput');
  if (!input) return;
  var hidden = input.type === 'password';
  input.type = hidden ? 'text' : 'password';
  var btn = document.getElementById('togglePasswordBtn');
  if (btn) {
    btn.innerHTML = '<i data-lucide="' + (hidden ? 'eye-off' : 'eye') + '" style="width:16px;height:16px"></i>';
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }
}
