#!/bin/sh
set -eu

infrastructure_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
project_root=$(dirname -- "$infrastructure_dir")
venv="$project_root/.tools/cdk/venv"
node_dir=$(sh "$project_root/scripts/setup-node.sh")
mkdir -p "$project_root/.tools/cdk/tmp"
unset npm_config_cache npm_config_userconfig npm_config_globalconfig npm_config_update_notifier
export PATH="$venv/bin:$node_dir/bin:$PATH"
export TMPDIR="$project_root/.tools/cdk/tmp"
export PIP_CACHE_DIR="$project_root/.tools/cdk/pip-cache"
export PIP_DISABLE_PIP_VERSION_CHECK=1
export NPM_CONFIG_CACHE="$project_root/.tools/npm-cache"
export NPM_CONFIG_USERCONFIG="$project_root/.tools/npm-user.npmrc"
export NPM_CONFIG_GLOBALCONFIG="$project_root/.tools/npm-global.npmrc"
export NPM_CONFIG_UPDATE_NOTIFIER=false
export CDK_DISABLE_CLI_TELEMETRY=true
export CDK_HOME="$project_root/.tools/cdk/cli"
export JSII_RUNTIME_PACKAGE_CACHE_ROOT="$project_root/.tools/cdk/jsii-cache"

cd "$infrastructure_dir"
case "${1:-}" in
  setup)
    if [ ! -x "$venv/bin/python" ]; then
      "${PYTHON:-python3}" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 11) else "Python 3.11以上を用意して、必要に応じてPYTHONで実行ファイルを指定してください。")'
      "${PYTHON:-python3}" -m venv "$venv"
    fi
    "$venv/bin/python" -m pip install -r requirements.txt
    npm ci --no-audit --no-fund
    ;;
  test)
    if [ ! -x "$venv/bin/python" ]; then
      echo '先に ./infrastructure/cdk.sh setup を実行してください。' >&2
      exit 1
    fi
    "$venv/bin/python" -m unittest discover -s tests -p 'test_*.py'
    node --test tests/viewer-request.test.cjs
    ;;
  *)
    if [ ! -x "$venv/bin/python" ] || [ ! -x node_modules/.bin/cdk ]; then
      echo '先に ./infrastructure/cdk.sh setup を実行してください。' >&2
      exit 1
    fi
    exec node_modules/.bin/cdk "$@"
    ;;
esac
