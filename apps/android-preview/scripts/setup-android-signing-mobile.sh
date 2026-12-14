#!/usr/bin/env bash
# Owner-only setup for Android/Termux. Never echo secrets or overwrite a key.
set -euo pipefail
umask 077
export GH_PROMPT_DISABLED=0
repo=Hamideghbal/photobridge
branch=android-preview-v1
alias_name=photobridge-android-release
folder="$HOME/.photobridge-android-signing"
key="$folder/photobridge-release.p12"
pin="$folder/certificate-sha256.txt"
names=(PB_ANDROID_KEYSTORE_B64 PB_ANDROID_STORE_PASSWORD PB_ANDROID_KEY_ALIAS PB_ANDROID_KEY_PASSWORD PB_ANDROID_CERT_SHA256)
trap 'unset PB_LOCAL_SIGN_PASS pass confirmation' EXIT
trap 'printf "\nSetup stopped. Existing key and secrets are preserved.\n" >&2' ERR
die(){ printf '%s\n' "$*" >&2; exit 1; }
dispatch(){
  if gh workflow run build-android-preview.yml --repo "$repo" --ref "$branch" -f release_required=true; then
    echo 'Official release build requested.'
  else
    echo 'Signing secrets are saved. Ask your developer to start the release build.'
  fi
  echo "https://github.com/$repo/actions"
}
command -v gh >/dev/null || die 'Install GitHub CLI in Termux: pkg install gh'
command -v keytool >/dev/null || die 'Install Java in Termux: pkg install openjdk-21'
gh auth status --hostname github.com >/dev/null 2>&1 || gh auth login --hostname github.com --web --git-protocol https
permissions="$(gh api "repos/$repo" --jq '.permissions.admin')"
[[ "$permissions" == true ]] || die 'Sign in as the repository owner/admin.'
existing="$(gh secret list --repo "$repo" --json name --jq '.[].name')"
has(){ grep -Fxq "$1" <<<"$existing"; }
count=0
for name in "${names[@]}"; do if has "$name"; then count=$((count+1)); fi; done
if [[ "$count" == "${#names[@]}" ]]; then
  echo 'All five signing secrets already exist. No keys will be changed.'
  dispatch
  exit 0
fi
mkdir -p "$folder"
chmod 700 "$folder"
if (( count > 0 )) && { [[ ! -s "$key" ]] || [[ ! -s "$pin" ]]; }; then
  die 'Partial signing configuration exists. Recover the original key and fingerprint first. No replacement was generated.'
fi
if [[ -f "$pin" && ! -s "$key" ]]; then die 'Existing certificate record but missing key. Recover the original key.'; fi
echo 'Choose a permanent password (16+ characters). Save it in your password manager.'
IFS= read -rs -p 'Keystore password: ' pass; echo
(( ${#pass} >= 16 )) || die 'Password is too short.'
export PB_LOCAL_SIGN_PASS="$pass"
if [[ ! -f "$key" ]]; then
  IFS= read -rs -p 'Repeat password: ' confirmation; echo
  [[ "$pass" == "$confirmation" ]] || die 'Passwords do not match.'
  keytool -genkeypair -storetype PKCS12 -keystore "$key" -alias "$alias_name" -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=PhotoBridge, O=PhotoBridge' -storepass:env PB_LOCAL_SIGN_PASS -keypass:env PB_LOCAL_SIGN_PASS
fi
[[ -s "$key" ]] || die 'Keystore missing.'
fingerprint="$(keytool -exportcert -storetype PKCS12 -keystore "$key" -alias "$alias_name" -storepass:env PB_LOCAL_SIGN_PASS | sha256sum | cut -d' ' -f1)"
[[ "$fingerprint" =~ ^[0-9a-f]{64}$ ]] || die 'Invalid certificate.'
if [[ -f "$pin" ]]; then [[ "$(cat "$pin")" == "$fingerprint" ]] || die 'Certificate changed. Refusing to replace key.'; fi
printf '%s\n' "$fingerprint" > "$pin"
echo 'Save a secure backup before uploading the secrets.'
echo 'Termux private key location:'
echo "$key"
if [[ ! -d "$HOME/storage/downloads" ]]; then
  echo 'Android will request file access. Allow it to export the encrypted backup.'
  termux-setup-storage
fi
if [[ ! -d "$HOME/storage/downloads" ]]; then
  echo 'Storage is not ready. Allow access in Android, then rerun this script.'
  exit 1
fi
backup="$HOME/storage/downloads/PhotoBridge-Android-Release-Backup.p12"
if [[ -e "$backup" ]]; then
  cmp -s "$key" "$backup" || die 'A different backup file exists. Move it to secure storage before continuing.'
else
  cp "$key" "$backup"
fi
echo 'Encrypted key backup is in Downloads/PhotoBridge-Android-Release-Backup.p12'
echo 'Move a copy to secure backup storage, keep the password separately, and do not send either in chat.'
IFS= read -r -p 'Type BACKEDUP after securing the backup: ' confirmed
[[ "$confirmed" == BACKEDUP ]] || die 'Stopped safely before uploading secrets.'
# Use standard input rather than command-line arguments or logs.
if ! has PB_ANDROID_KEYSTORE_B64; then base64 -w0 "$key" | gh secret set PB_ANDROID_KEYSTORE_B64 --repo "$repo"; fi
if ! has PB_ANDROID_STORE_PASSWORD; then printf '%s' "$pass" | gh secret set PB_ANDROID_STORE_PASSWORD --repo "$repo"; fi
if ! has PB_ANDROID_KEY_ALIAS; then printf '%s' "$alias_name" | gh secret set PB_ANDROID_KEY_ALIAS --repo "$repo"; fi
if ! has PB_ANDROID_KEY_PASSWORD; then printf '%s' "$pass" | gh secret set PB_ANDROID_KEY_PASSWORD --repo "$repo"; fi
if ! has PB_ANDROID_CERT_SHA256; then printf '%s' "$fingerprint" | gh secret set PB_ANDROID_CERT_SHA256 --repo "$repo"; fi
echo 'SUCCESS: Android signing secrets are saved. Windows keys were not touched.'
dispatch
