// Contact box: opens from any link marked data-contact and sends
// messages through Web3Forms, so no email address appears on the site.
(function () {
  var ACCESS_KEY = 'bda9c1c3-3d97-4ca1-9b89-cafccdeb916a';

  var overlay = document.createElement('div');
  overlay.className = 'contact-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML =
    '<div class="contact-box" role="dialog" aria-modal="true" aria-labelledby="contact-title">' +
      '<button type="button" class="contact-close" aria-label="Close">&times;</button>' +
      '<h2 id="contact-title">CONTACT</h2>' +
      '<form novalidate>' +
        '<label for="contact-name">NAME</label>' +
        '<input id="contact-name" name="name" type="text" autocomplete="name" required>' +
        '<label for="contact-email">EMAIL</label>' +
        '<input id="contact-email" name="email" type="email" autocomplete="email" required>' +
        '<label for="contact-message">MESSAGE</label>' +
        '<textarea id="contact-message" name="message" required></textarea>' +
        '<input class="contact-honeypot" type="checkbox" name="botcheck" tabindex="-1" autocomplete="off">' +
        '<button type="submit" class="contact-send">SEND</button>' +
        '<p class="contact-status" aria-live="polite"></p>' +
      '</form>' +
      '<p class="contact-thanks">THANK YOU. YOUR MESSAGE HAS BEEN SENT.</p>' +
    '</div>';
  document.body.appendChild(overlay);

  var box = overlay.querySelector('.contact-box');
  var form = overlay.querySelector('form');
  var status = overlay.querySelector('.contact-status');
  var sendButton = overlay.querySelector('.contact-send');
  var lastFocus = null;

  function open(e) {
    if (e) { e.preventDefault(); }
    lastFocus = document.activeElement;
    var toggle = document.getElementById('toggle');
    if (toggle) { toggle.className = toggle.className.replace(/\bon\b/, '').trim(); }
    box.className = 'contact-box';
    status.textContent = '';
    status.className = 'contact-status';
    overlay.className = 'contact-overlay open';
    overlay.setAttribute('aria-hidden', 'false');
    document.body.className += ' contact-locked';
    setTimeout(function () { form.elements.name.focus(); }, 50);
  }

  function close() {
    overlay.className = 'contact-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.className = document.body.className.replace(/\s*contact-locked/g, '');
    if (box.className.indexOf('sent') !== -1) { form.reset(); }
    if (lastFocus && lastFocus.focus) { lastFocus.focus(); }
  }

  var links = document.querySelectorAll('[data-contact]');
  for (var i = 0; i < links.length; i++) {
    links[i].addEventListener('click', open);
  }

  overlay.querySelector('.contact-close').addEventListener('click', close);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) { close(); } });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overlay.className.indexOf('open') !== -1) { close(); }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.elements.name.value.trim();
    var email = form.elements.email.value.trim();
    var message = form.elements.message.value.trim();

    status.className = 'contact-status error';
    if (!name || !email || !message) { status.textContent = 'PLEASE FILL IN ALL FIELDS.'; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = 'PLEASE ENTER A VALID EMAIL.'; return; }
    if (form.elements.botcheck.checked) { return; }

    status.className = 'contact-status';
    status.textContent = 'SENDING...';
    sendButton.disabled = true;

    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        access_key: ACCESS_KEY,
        subject: 'New message from thecollectif.com: ' + name,
        from_name: 'thecollectif.com',
        name: name,
        email: email,
        message: message
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.success) {
          box.className = 'contact-box sent';
          status.textContent = '';
        } else {
          throw new Error((data && data.message) || 'failed');
        }
      })
      .catch(function () {
        status.className = 'contact-status error';
        status.textContent = 'SORRY, THE MESSAGE COULD NOT BE SENT. PLEASE TRY AGAIN.';
      })
      .then(function () { sendButton.disabled = false; });
  });
})();
