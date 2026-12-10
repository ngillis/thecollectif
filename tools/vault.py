#!/usr/bin/env python3
"""Encrypts the client pages and manages client logins for thecollectif.com.

The client pages (services, pricing and work samples) are kept in
portal/vault/ as AES-256-GCM ciphertext. One random page key encrypts
everything; each client login holds its own copy of that key, wrapped
with a key derived from the client's password (PBKDF2-SHA256).
The plain sources never go into this public repository.

  Build from a source folder (content.json + media/):
    python3 tools/vault.py build SRC --new                 first time: new page key
    python3 tools/vault.py build SRC --admin EMAIL         later builds: unlock with a login

  Logins (any existing login unlocks the page key):
    python3 tools/vault.py add-user EMAIL --admin EMAIL [--password P]
    python3 tools/vault.py remove-user EMAIL
    python3 tools/vault.py list-users

  Get the plain sources back out of the vault, to edit them:
    python3 tools/vault.py export OUT --admin EMAIL

Passwords are asked for on the terminal, or read from VAULT_PASSWORD.
"""
import argparse, base64, getpass, hashlib, hmac, json, mimetypes, os, secrets, sys
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parent.parent
VAULT = ROOT / "portal" / "vault"
USERS = VAULT / "users.json"
ITERATIONS = 600_000

b64 = lambda b: base64.b64encode(b).decode()
unb64 = base64.b64decode


def user_id(email):
    return hashlib.sha256(("thecollectif:" + email.strip().lower()).encode()).hexdigest()[:32]


def load_users():
    if USERS.exists():
        return json.loads(USERS.read_text())
    return {"version": 1, "iterations": ITERATIONS, "users": {}}


def save_users(data):
    VAULT.mkdir(parents=True, exist_ok=True)
    USERS.write_text(json.dumps(data, indent=1, sort_keys=True) + "\n")


def kek(password, salt, iterations):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations, 32)


def wrap(page_key, password, iterations):
    salt, iv = secrets.token_bytes(16), secrets.token_bytes(12)
    ct = AESGCM(kek(password, salt, iterations)).encrypt(iv, page_key, None)
    return {"salt": b64(salt), "iv": b64(iv), "key": b64(ct)}


def ask(prompt):
    return os.environ.get("VAULT_PASSWORD") or getpass.getpass(prompt)


def unlock(email):
    data = load_users()
    entry = data["users"].get(user_id(email))
    if not entry:
        sys.exit(f"No login for {email}.")
    password = ask(f"Password for {email}: ")
    try:
        return AESGCM(kek(password, unb64(entry["salt"]), data["iterations"])).decrypt(
            unb64(entry["iv"]), unb64(entry["key"]), None)
    except Exception:
        sys.exit("Wrong password.")


def seal(key, plain):
    iv = secrets.token_bytes(12)
    return iv + AESGCM(key).encrypt(iv, plain, None)


def unseal(key, blob):
    return AESGCM(key).decrypt(blob[:12], blob[12:], None)


def build(src, key):
    src = Path(src)
    content = json.loads((src / "content.json").read_text())
    media_dir = VAULT / "m"
    media_dir.mkdir(parents=True, exist_ok=True)
    media, keep = {}, set()
    for f in sorted((src / "media").iterdir()):
        if not f.is_file():
            continue
        plain = f.read_bytes()
        # The id hides the file name and changes only when the file does,
        # so unchanged media isn't rewritten on every build.
        mid = hmac.new(key, f.name.encode() + hashlib.sha256(plain).digest(), "sha256").hexdigest()[:24]
        out = media_dir / f"{mid}.bin"
        if not out.exists():
            out.write_bytes(seal(key, plain))
        mime = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
        media[f.name] = [mid, mime]
        keep.add(out.name)
    for old in media_dir.glob("*.bin"):
        if old.name not in keep:
            old.unlink()
    content["media"] = media
    (VAULT / "content.bin").write_bytes(seal(key, json.dumps(content, ensure_ascii=False).encode()))
    print(f"Encrypted content and {len(media)} media files into {VAULT.relative_to(ROOT)}/")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build"); b.add_argument("src"); g = b.add_mutually_exclusive_group(required=True)
    g.add_argument("--new", action="store_true"); g.add_argument("--admin")
    a = sub.add_parser("add-user"); a.add_argument("email"); a.add_argument("--admin"); a.add_argument("--password")
    a.add_argument("--key-file", help=argparse.SUPPRESS)
    r = sub.add_parser("remove-user"); r.add_argument("email")
    sub.add_parser("list-users")
    e = sub.add_parser("export"); e.add_argument("out"); e.add_argument("--admin", required=True)
    args = ap.parse_args()

    if args.cmd == "build":
        if args.new:
            if load_users()["users"]:
                sys.exit("This vault already has logins; use --admin EMAIL instead of --new.")
            key = secrets.token_bytes(32)
            keyfile = ROOT / ".vault-new-key"
            keyfile.write_bytes(key)
            print(f"New page key written to {keyfile.name} (git-ignored). Add the first login with:\n"
                  f"  python3 tools/vault.py add-user EMAIL --key-file {keyfile.name}")
        else:
            key = unlock(args.admin)
        build(args.src, key)

    elif args.cmd == "add-user":
        if args.key_file:
            key = Path(args.key_file).read_bytes()
        elif args.admin:
            key = unlock(args.admin)
        else:
            sys.exit("Give --admin EMAIL (an existing login) to unlock the page key.")
        data = load_users()
        password = args.password or secrets.token_urlsafe(12)
        data["users"][user_id(args.email)] = wrap(key, password, data["iterations"])
        save_users(data)
        if args.key_file:
            Path(args.key_file).unlink()
        print(f"Login added for {args.email}")
        if not args.password:
            print(f"Password: {password}")

    elif args.cmd == "remove-user":
        data = load_users()
        if data["users"].pop(user_id(args.email), None) is None:
            sys.exit(f"No login for {args.email}.")
        save_users(data)
        print(f"Login removed for {args.email}. They can no longer log in.")

    elif args.cmd == "list-users":
        data = load_users()
        print(f"{len(data['users'])} login(s). Emails are stored only as hashes, so they can't be listed.")

    elif args.cmd == "export":
        key = unlock(args.admin)
        out = Path(args.out); (out / "media").mkdir(parents=True, exist_ok=True)
        content = json.loads(unseal(key, (VAULT / "content.bin").read_bytes()))
        media = content.pop("media", {})
        (out / "content.json").write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n")
        for name, (mid, _) in media.items():
            (out / "media" / name).write_bytes(unseal(key, (VAULT / "m" / f"{mid}.bin").read_bytes()))
        print(f"Exported content.json and {len(media)} media files to {out}")


if __name__ == "__main__":
    main()
