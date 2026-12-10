// Client login box: opens from any link marked data-login, in the same
// style as the contact box. A correct email and password unlock the
// client pages and go straight to them.
(function () {
  var overlay = document.createElement('div');
  overlay.className = 'contact-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML =
    '<div class="contact-box" role="dialog" aria-modal="true" aria-labelledby="login-title">' +
      '<button type="button" class="contact-close" aria-label="Close">&times;</button>' +
      '<h2 id="login-title">CLIENT LOGIN</h2>' +
      '<form novalidate>' +
        '<label for="login-email">EMAIL</label>' +
        '<input id="login-email" name="email" type="email" autocomplete="username" required>' +
        '<label for="login-password">PASSWORD</label>' +
        '<input id="login-password" name="password" type="password" autocomplete="current-password" required>' +
        '<button type="submit" class="contact-send">LOG IN</button>' +
        '<p class="contact-status" aria-live="polite"></p>' +
      '</form>' +
      '<p class="login-note">No login yet? <a href="#contact" data-login-contact>Contact&nbsp;us</a></p>' +
    '</div>';
  document.body.appendChild(overlay);

  var form = overlay.querySelector('form');
  var status = overlay.querySelector('.contact-status');
  var button = overlay.querySelector('.contact-send');
  var lastFocus = null;

  function open(e) {
    if (e) { e.preventDefault(); }
    if (window.TCVault && TCVault.isUnlocked()) { location.href = '/portal/'; return; }
    lastFocus = document.activeElement;
    status.textContent = '';
    status.className = 'contact-status';
    overlay.className = 'contact-overlay open';
    overlay.setAttribute('aria-hidden', 'false');
    document.body.className += ' contact-locked';
    setTimeout(function () { form.elements.email.focus(); }, 50);
  }

  function close() {
    overlay.className = 'contact-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.className = document.body.className.replace(/\s*contact-locked/g, '');
    form.elements.password.value = '';
    if (lastFocus && lastFocus.focus) { lastFocus.focus(); }
  }

  var links = document.querySelectorAll('[data-login]');
  for (var i = 0; i < links.length; i++) { links[i].addEventListener('click', open); }

  overlay.querySelector('.contact-close').addEventListener('click', close);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) { close(); } });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overlay.className.indexOf('open') !== -1) { close(); }
  });

  // "Contact us" swaps this box for the contact box.
  overlay.querySelector('[data-login-contact]').addEventListener('click', function (e) {
    e.preventDefault();
    close();
    var contact = document.querySelector('[data-contact]');
    if (contact) { contact.click(); }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = form.elements.email.value.trim();
    var password = form.elements.password.value;
    status.className = 'contact-status error';
    if (!email || !password) { status.textContent = 'PLEASE ENTER YOUR EMAIL AND PASSWORD.'; return; }

    status.className = 'contact-status';
    status.textContent = 'CHECKING...';
    button.disabled = true;

    TCVault.unlock(email, password)
      .then(function () { location.href = '/portal/'; })
      .catch(function (err) {
        status.className = 'contact-status error';
        status.textContent = err && err.message === 'denied'
          ? 'EMAIL OR PASSWORD NOT RECOGNISED.'
          : 'SORRY, LOGIN IS UNAVAILABLE RIGHT NOW. PLEASE TRY AGAIN.';
        form.elements.password.select();
        button.disabled = false;
      });
  });

  // Coming back from the client pages after a logout or an expired session.
  if (/[?&]login\b/.test(location.search)) { open(); }
})();
