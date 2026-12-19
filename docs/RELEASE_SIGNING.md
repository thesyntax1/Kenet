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

## When an antivirus flags the build

This is expected for this package, and it is not a sign that the download was
tampered with. Four things pile up:

1. **No Authenticode signature.** The file is published by nobody as far as
   Windows is concerned, so every reputation system starts at zero.
2. **Prevalence is zero.** Avast, Defender and friends decide partly on "how
   many people already run this exact file". A build from an hour ago has none.
3. **PyInstaller packs a program into a program.** The installer carries the app
   inside itself, and at start it unpacks to a temporary folder — behaviour that
   droppers also have.
4. **The version and the hash change every release,** so the reputation that was
   slowly building is thrown away each time.

### What to tell someone who hits it

- Compare the checksum first: `Arena-Desktop-Setup.exe.sha256` ships next to the
  file in the release, and `BUILD.txt` repeats both hashes. In PowerShell:
  `(Get-FileHash .\Arena-Desktop-Setup.exe -Algorithm SHA256).Hash.ToLower()`.
  If it matches, the bytes are the ones the build produced.
- Then choose **"Yine de aç"** (Avast) or **More info → Run anyway**
  (SmartScreen). If the file was already quarantined: Avast → *Karantina* →
  *Geri yükle* → then add an exclusion for the folder it lives in.
- Anything else — a different hash, a warning about a *different* file, or the
  app asking for permissions it never asked for before — stop and treat it as
  real.

### Report it as a false positive, so the next person does not see it

Both vendors take reports and whitelist the hash within days:

- Avast: <https://www.avast.com/false-positive-file-form.php> — pick *I believe
  this file is a false positive*, attach the setup, and say it is an unsigned
  PyInstaller build of an open-source desktop client
  (`https://github.com/thesyntax1/Kenet`).
- Microsoft Defender: <https://www.microsoft.com/en-us/wdsi/filesubmission> —
  choose *Software developer*, then *I believe this file is incorrectly
  detected*.

A single report only covers that one hash. Signing is what stops the cycle,
because a valid signature is evidence the reputation systems can keep.

## Free signing for an open-source project

A commercial certificate costs money and now requires a hardware token or cloud
HSM, which complicates an automated build. **SignPath Foundation** signs
open-source projects at no cost: the key lives in their HSM, the certificate is
issued to the foundation, and each release is approved by hand.

Requirements, in short (check <https://signpath.org/terms.html> for the current
text): an OSI-approved licence with no commercial dual-licensing, no proprietary
components, builds produced by public CI from this repository, multi-factor
authentication on the accounts involved, a published **code signing policy**
(see [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md)), product name and
version metadata in the binaries (this build sets both), and an uninstaller
(it ships one).

Apply at <https://signpath.org/apply>. After acceptance, the Windows job gains a
signing request step between the build and the release upload, and
`RELEASE_PUBKEY` gets pinned so the updater can verify what it downloads.
