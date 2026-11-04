#!/bin/sh
# Keep Node.js, npm settings, cache and generated packages in this checkout.
set -eu
project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd -P)
node_dir=$(sh "$project_root/scripts/setup-node.sh")

mkdir -p "$project_root/.tools/npm-cache" "$project_root/.tools/npm-global" \
  "$project_root/.tools/tmp" "$project_root/.tools/cache" "$project_root/.tools/config"
touch "$project_root/.tools/npm-user.npmrc" "$project_root/.tools/npm-global.npmrc"

# These changes are limited to npm and its child processes, never the caller's shell.
# npm can prefer lowercase config inherited from another npm process.
unset npm_config_cache npm_config_prefix npm_config_userconfig npm_config_globalconfig \
  npm_config_update_notifier
export PATH="$node_dir/bin:$PATH"
export NPM_CONFIG_CACHE="$project_root/.tools/npm-cache"
export NPM_CONFIG_PREFIX="$project_root/.tools/npm-global"
export NPM_CONFIG_USERCONFIG="$project_root/.tools/npm-user.npmrc"
export NPM_CONFIG_GLOBALCONFIG="$project_root/.tools/npm-global.npmrc"
export NPM_CONFIG_UPDATE_NOTIFIER=false
export TMPDIR="$project_root/.tools/tmp"
export XDG_CACHE_HOME="$project_root/.tools/cache"
export XDG_CONFIG_HOME="$project_root/.tools/config"
export NEXT_TELEMETRY_DISABLED=1

cd "$project_root/frontend"
exec "$node_dir/bin/node" "$node_dir/lib/node_modules/npm/bin/npm-cli.js" "$@"
