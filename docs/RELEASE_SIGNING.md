# Signing releases (maintainers)

An update has to answer two questions: did the bytes survive the trip, and who
produced them. A checksum only answers the first — it travels the same channel
as the binary, so anyone who can replace the release can replace both. A
detached Ed25519 signature checked against a public key **pinned inside the
app** answers the second, and cannot be forged even by someone who controls the
release channel.

## Current state

`arena/updater.py` ships with `RELEASE_PUBKEY = ""` and
`REQUIRE_SIGNATURE = True`. Until a key is pinned, the app cannot attribute a
download, so it does not replace itself: it says so and points the user at the
release page. Arming the key below turns one-click updating back on, this time
with a proof of origin.

The Windows build signs automatically when the repository secret
`RELEASE_SIGNING_KEY` exists, and **fails a tagged release** that has no key.
Branch builds without the secret are still produced, but the log carries an
`İmzasız paket` warning and that artifact can never be installed by the
updater.

## One-time setup (three commands)

Run these on a machine you trust, in a checkout of this repository:

```
python scripts/sign_release.py keygen release.key     # prints a base64 public key
python scripts/pin_release_key.py <printed-public-key>
gh secret set RELEASE_SIGNING_KEY < release.key
```

- `release.key` holds the 32-byte secret seed (hex). It must never be committed
  and never be shared; keep it in a password manager or on an offline machine.
- `pin_release_key.py` rewrites `RELEASE_PUBKEY` in `arena/updater.py` after
  checking that the value really is a 32-byte Ed25519 public key, so a typo
  cannot quietly disable verification.
- `gh secret set` uploads only the secret seed, to the repository's Actions
  secrets, where the build job reads it as `RELEASE_SIGNING_KEY`.

Commit the `RELEASE_PUBKEY` change. From then on every build either signs or
fails.

## What the build does

1. `scripts/build.py` produces `dist/release/Arena-Desktop.exe`.
2. **Paketi imzala** writes the secret to a temporary file, runs
   `scripts/sign_release.py sign`, and deletes the file in a `finally` block.
   A tag build without the secret stops here.
3. **İmzayı uygulamanın pinlediği anahtarla doğrula** runs
   `scripts/check_release_signature.py`, which verifies the produced signature
   against the key the app itself pins. A key that does not match the pinned one
   fails the build instead of shipping an exe nobody can update into.
4. The artifact carries `Arena-Desktop.exe`, `Arena-Desktop-Setup.exe`,
   `Arena-Desktop.exe.sha256` and `Arena-Desktop.exe.sig`.
5. The install-smoke job repeats the signature check on a clean runner, on the
   exact files it just downloaded.

Exit codes of `check_release_signature.py`: `0` verified, `1` wrong signature
or no pinned key, `2` no `.sig` at all (unsigned build). CI treats `2` as a
warning on branches and `1` as a failure everywhere.

## Publishing a release

Upload `Arena-Desktop.exe`, `Arena-Desktop.exe.sig`, `Arena-Desktop.exe.sha256`
and `Arena-Desktop-Setup.exe` together. The updater looks for the asset named
`Arena-Desktop.exe` and then for `<that name>.sig` in the same release; if the
signature asset is missing, the update is refused rather than installed.

## Verifying by hand

```
python scripts/check_release_signature.py Arena-Desktop.exe
```

or, without this repository:

```
python -c "import base64, pathlib; from arena import signed_release; \
exe = pathlib.Path('Arena-Desktop.exe').read_bytes(); \
sig = base64.b64decode(pathlib.Path('Arena-Desktop.exe.sig').read_text().strip()); \
pub = base64.b64decode('YOUR-PUBLIC-KEY'); \
print(signed_release.verify(exe, sig, pub))"
```

The scheme is plain Ed25519 (RFC 8032) over the exact exe bytes, so any Ed25519
tool can check a signature.

## Key rotation

Generate a new key pair, pin the new public key in a release that is **still
signed with the old key**, let users land on that build, and switch signing to
the new key afterwards. Old builds only trust the old key, so a rotation without
a signed bridge release strands everyone in between.
