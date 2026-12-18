// Client vault: the client pages are stored encrypted (AES-GCM).
// A client's email and password unlock the page key in the browser;
// nothing readable is ever served to someone without a login.
(function () {
  var ROOT = '/portal/vault/';
  var KEY_STORE = 'tc.key';
  var WHO_STORE = 'tc.who';
  var enc = new TextEncoder();

  function b64ToBytes(s) {
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) { out[i] = bin.charCodeAt(i); }
    return out;
  }
  function bytesToB64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) { bin += String.fromCharCode(bytes[i]); }
    return btoa(bin);
  }
  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
  }
  function store() {
    try { return window.sessionStorage; } catch (e) { return null; }
  }

  // Look up a client by a hash of their email, then derive a key from
  // their password and use it to unwrap the page key.
  function unlock(email, password) {
    email = String(email || '').trim().toLowerCase();
    var users;
    return fetch(ROOT + 'users.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) { throw new Error('unavailable'); } return r.json(); })
      .then(function (data) {
        users = data;
        return crypto.subtle.digest('SHA-256', enc.encode('thecollectif:' + email));
      })
      .then(function (digest) {
        var entry = users.users[hex(digest).slice(0, 32)];
        if (!entry) { throw new Error('denied'); }
        return crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
          .then(function (base) {
            return crypto.subtle.deriveKey(
              { name: 'PBKDF2', salt: b64ToBytes(entry.salt), iterations: users.iterations, hash: 'SHA-256' },
              base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
          })
          .then(function (kek) {
            return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(entry.iv) }, kek, b64ToBytes(entry.key));
          })
          .catch(function () { throw new Error('denied'); });
      })
      .then(function (raw) {
        var s = store();
        if (s) {
          s.setItem(KEY_STORE, bytesToB64(new Uint8Array(raw)));
          s.setItem(WHO_STORE, email);
        }
        return true;
      });
  }

  var keyPromise = null;
  function pageKey() {
    if (keyPromise) { return keyPromise; }
    var s = store(), raw = s && s.getItem(KEY_STORE);
    if (!raw) { return Promise.reject(new Error('locked')); }
    keyPromise = crypto.subtle.importKey('raw', b64ToBytes(raw), 'AES-GCM', false, ['decrypt']);
    return keyPromise;
  }

  // Files are 12 bytes of IV followed by the ciphertext.
  function fetchDecrypted(path) {
    return Promise.all([pageKey(), fetch(ROOT + path).then(function (r) {
      if (!r.ok) { throw new Error('missing ' + path); }
      return r.arrayBuffer();
    })]).then(function (both) {
      var buf = new Uint8Array(both[1]);
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, both[0], buf.slice(12));
    });
  }

  var urls = {};
  function mediaUrl(id, type) {
    if (!urls[id]) {
      urls[id] = fetchDecrypted('m/' + id + '.bin').then(function (plain) {
        return URL.createObjectURL(new Blob([plain], { type: type || 'image/jpeg' }));
      });
    }
    return urls[id];
  }

  window.TCVault = {
    unlock: unlock,
    isUnlocked: function () { var s = store(); return !!(s && s.getItem(KEY_STORE)); },
    who: function () { var s = store(); return (s && s.getItem(WHO_STORE)) || ''; },
    lock: function () { var s = store(); if (s) { s.removeItem(KEY_STORE); s.removeItem(WHO_STORE); } keyPromise = null; },
    content: function (name) {
      return fetchDecrypted(name || 'content.bin').then(function (plain) {
        return JSON.parse(new TextDecoder().decode(plain));
      });
    },
    mediaUrl: mediaUrl
  };
})();
