#!/bin/sh
# Install the pinned official Node.js distribution inside this checkout only.
set -eu

project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd -P)
node_version=$(tr -d '\r\n' < "$project_root/frontend/.nvmrc")
if ! printf '%s\n' "$node_version" | LC_ALL=C grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$'; then
  echo 'frontend/.nvmrcには固定バージョン（例: 24.22.1）を指定してください。' >&2
  exit 1
fi

case $(uname -s) in
  Darwin) node_os=darwin ;;
  Linux) node_os=linux ;;
  *) echo 'このセットアップはmacOS / Linux向けです。WindowsではWSLを使用してください。' >&2; exit 1 ;;
esac
case $(uname -m) in
  arm64|aarch64) node_arch=arm64 ;;
  x86_64|amd64) node_arch=x64 ;;
  *) echo '対応CPUはarm64 / x64です。' >&2; exit 1 ;;
esac

node_name="node-v$node_version-$node_os-$node_arch"
node_parent="$project_root/.tools/node"
node_dir="$node_parent/v$node_version-$node_os-$node_arch"
if [ -x "$node_dir/bin/node" ] && [ -f "$node_dir/lib/node_modules/npm/bin/npm-cli.js" ] &&
   [ "$("$node_dir/bin/node" --version)" = "v$node_version" ]; then
  printf '%s\n' "$node_dir"
  exit 0
fi
if [ -e "$node_dir" ]; then
  echo "Node.jsの配置が不完全です。次のPJ内フォルダを確認・削除して再実行してください: $node_dir" >&2
  exit 1
fi

for node_command in curl tar awk mktemp; do
  command -v "$node_command" >/dev/null 2>&1 || { echo "$node_command が必要です。" >&2; exit 1; }
done
if command -v shasum >/dev/null 2>&1; then
  hash_command=shasum
elif command -v sha256sum >/dev/null 2>&1; then
  hash_command=sha256sum
else
  echo 'SHA-256の検証にshasumまたはsha256sumが必要です。' >&2
  exit 1
fi

mkdir -p "$node_parent"
node_lock="$node_dir.lock"
if ! mkdir "$node_lock" 2>/dev/null; then
  echo "同じNode.jsのセットアップが進行中です。完了後に再実行してください: $node_lock" >&2
  exit 1
fi
node_temp=''
cleanup() {
  if [ -n "$node_temp" ]; then rm -rf -- "$node_temp"; fi
  rmdir "$node_lock"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
node_temp=$(mktemp -d "$node_parent/.download.XXXXXX")
node_archive="$node_name.tar.gz"
node_url="https://nodejs.org/dist/v$node_version"
echo "PJ内にNode.js $node_versionを準備しています（$node_os / $node_arch）..." >&2
curl --fail --silent --show-error --location --proto '=https' --tlsv1.2 \
  --connect-timeout 15 --max-time 300 --retry 2 \
  "$node_url/$node_archive" -o "$node_temp/$node_archive"
curl --fail --silent --show-error --location --proto '=https' --tlsv1.2 \
  --connect-timeout 15 --max-time 60 --retry 2 \
  "$node_url/SHASUMS256.txt" -o "$node_temp/SHASUMS256.txt"
expected_hash=$(awk -v file="$node_archive" '$2 == file {print $1}' "$node_temp/SHASUMS256.txt")
if [ "$hash_command" = shasum ]; then
  actual_hash=$(LC_ALL=C shasum -a 256 "$node_temp/$node_archive" | awk '{print $1}')
else
  actual_hash=$(sha256sum "$node_temp/$node_archive" | awk '{print $1}')
fi
if [ -z "$expected_hash" ] || [ "$expected_hash" != "$actual_hash" ]; then
  echo '公式SHA-256と一致しないため、展開せずに停止しました。' >&2
  exit 1
fi
LC_ALL=C tar -xzf "$node_temp/$node_archive" -C "$node_temp"
if [ "$("$node_temp/$node_name/bin/node" --version)" != "v$node_version" ]; then
  echo '取得したNode.jsのバージョンが一致しません。' >&2
  exit 1
fi
mv "$node_temp/$node_name" "$node_dir"
printf '%s\n' "$node_dir"
