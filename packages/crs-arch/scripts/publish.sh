#!/usr/bin/env bash
#
# Build crs-arch and publish a new version to npm.
#
# The script never creates git tags or commits: the "Publish" workflow in
# .github/workflows/publish.yml already publishes on v* tags, so pushing a
# tag after a manual publish would try to publish the same version twice.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PKG_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ROOT_DIR="$(cd "$PKG_DIR/../.." && pwd)"
PKG_JSON="$PKG_DIR/package.json"

BUMP="patch"
DO_BUILD=1
DO_TEST=0
DRY_RUN=0
DIST_TAG="latest"
REGISTRY=""
OTP=""

VERSION_BUMPED=0
PUBLISHED=0
CURRENT_VERSION=""
NEXT_VERSION=""

usage() {
  cat <<'EOF'
Build crs-arch and publish a new version to npm.

Usage:
  bash scripts/publish.sh [patch|minor|major|X.Y.Z] [options]

Options:
  --version <bump>   Version bump: patch, minor, major or an exact X.Y.Z. Default: patch
  --no-build         Skip typecheck and build, publish the existing dist/
  --test             Run the repository test suite before publishing
  --dry-run          Bump, build and pack, but do not publish; the version is restored
  --tag <name>       npm dist-tag. Default: latest
  --registry <url>   Target registry. Default: npm config
  --otp <code>       One-time password for two-factor auth
  -h, --help         Show this help

Environment:
  NODE_AUTH_TOKEN    Used automatically as the auth token for registry.npmjs.org

Examples:
  bash scripts/publish.sh patch
  bash scripts/publish.sh 0.1.0 --dry-run
  bash scripts/publish.sh minor --tag next
EOF
}

step() {
  printf '\n==> %s\n' "$*"
}

fail() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

require_value() {
  if [ -z "${2:-}" ]; then
    fail "option $1 requires a value"
  fi
}

run_in() {
  local dir="$1"
  shift
  ( cd "$dir" && "$@" )
}

file_size() {
  if stat -c '%s' "$1" >/dev/null 2>&1; then
    stat -c '%s' "$1"
  else
    wc -c < "$1" | tr -d ' '
  fi
}

read_pkg_field() {
  PKG_JSON="$PKG_JSON" FIELD="$1" node -e '
    const fs = require("fs");
    const pkg = JSON.parse(fs.readFileSync(process.env.PKG_JSON, "utf8"));
    process.stdout.write(String(pkg[process.env.FIELD] ?? ""));
  '
}

set_version() {
  NEW_VERSION="$1" PKG_JSON="$PKG_JSON" node -e '
    const fs = require("fs");
    const file = process.env.PKG_JSON;
    const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
    pkg.version = process.env.NEW_VERSION;
    fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  '
}

restore_version() {
  if [ "$VERSION_BUMPED" -eq 1 ] && [ "$PUBLISHED" -eq 0 ]; then
    printf '\n==> Restoring version to %s\n' "$CURRENT_VERSION" >&2
    set_version "$CURRENT_VERSION" || true
  fi
}

trap restore_version EXIT

while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    --version)
      require_value "$1" "${2:-}"
      BUMP="$2"
      shift
      ;;
    --no-build)
      DO_BUILD=0
      ;;
    --test)
      DO_TEST=1
      ;;
    --dry-run)
      DRY_RUN=1
      ;;
    --tag)
      require_value "$1" "${2:-}"
      DIST_TAG="$2"
      shift
      ;;
    --registry)
      require_value "$1" "${2:-}"
      REGISTRY="$2"
      shift
      ;;
    --otp)
      require_value "$1" "${2:-}"
      OTP="$2"
      shift
      ;;
    -*)
      fail "unknown option $1 (see --help)"
      ;;
    *)
      BUMP="$1"
      ;;
  esac
  shift
done

case "$BUMP" in
  patch|minor|major)
    ;;
  *)
    if ! printf '%s' "$BUMP" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$'; then
      fail "invalid version '$BUMP': expected patch, minor, major or X.Y.Z"
    fi
    ;;
esac

command -v node >/dev/null 2>&1 || fail "node is required but was not found"
command -v npm >/dev/null 2>&1 || fail "npm is required but was not found"
[ -f "$PKG_JSON" ] || fail "package.json not found at $PKG_JSON"

PKG_NAME="$(read_pkg_field name)"
CURRENT_VERSION="$(read_pkg_field version)"

[ -n "$PKG_NAME" ] || fail "could not read package name from $PKG_JSON"
[ -n "$CURRENT_VERSION" ] || fail "could not read package version from $PKG_JSON"

NEXT_VERSION="$(
  CURRENT="$CURRENT_VERSION" TARGET="$BUMP" node -e '
    const current = process.env.CURRENT;
    const target = process.env.TARGET;
    const match = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/.exec(current);
    if (!match) {
      throw new Error(`unsupported current version: ${current}`);
    }
    if (target === "patch" || target === "minor" || target === "major") {
      let [major, minor, patch] = [Number(match[1]), Number(match[2]), Number(match[3])];
      if (target === "major") {
        major += 1;
        minor = 0;
        patch = 0;
      } else if (target === "minor") {
        minor += 1;
        patch = 0;
      } else {
        patch += 1;
      }
      process.stdout.write(`${major}.${minor}.${patch}`);
    } else {
      process.stdout.write(target);
    }
  '
)"

if [ "$NEXT_VERSION" = "$CURRENT_VERSION" ]; then
  fail "next version equals current version ($CURRENT_VERSION)"
fi

REGISTRY_ARGS=()
if [ -n "$REGISTRY" ]; then
  REGISTRY_ARGS+=(--registry "$REGISTRY")
fi

printf '\nPackage:   %s\n' "$PKG_NAME"
printf 'Version:   %s -> %s\n' "$CURRENT_VERSION" "$NEXT_VERSION"
printf 'Dist-tag:  %s\n' "$DIST_TAG"
printf 'Registry:  %s\n' "${REGISTRY:-npm config default}"
if [ "$DRY_RUN" -eq 1 ]; then
  printf 'Dry run:   yes\n'
else
  printf 'Dry run:   no\n'
fi

if [ -n "${NODE_AUTH_TOKEN:-}" ]; then
  step "Using NODE_AUTH_TOKEN from the environment"
elif [ "$DRY_RUN" -eq 0 ]; then
  step "Checking npm authentication"
  if ! npm whoami "${REGISTRY_ARGS[@]}"; then
    fail "not logged in to npm: run 'npm login' or export NODE_AUTH_TOKEN"
  fi
fi

if [ "$DO_TEST" -eq 1 ]; then
  step "Running tests"
  run_in "$ROOT_DIR" npm test
fi

if [ "$DO_BUILD" -eq 1 ]; then
  step "Type checking"
  run_in "$PKG_DIR" npm run typecheck

  step "Building"
  run_in "$PKG_DIR" npm run build
else
  step "Skipping typecheck and build (--no-build)"
fi

step "Verifying build artifacts"
ARTIFACTS=(
  "dist/index.js"
  "dist/index.mjs"
  "dist/index.d.ts"
  "dist/index.d.mts"
  "dist/types.js"
  "dist/types.mjs"
  "dist/types.d.ts"
  "dist/types.d.mts"
)
for artifact in "${ARTIFACTS[@]}"; do
  [ -e "$PKG_DIR/$artifact" ] || fail "missing artifact: $artifact"
  printf '  %-22s %8s bytes\n' "$artifact" "$(file_size "$PKG_DIR/$artifact")"
done

# The main entry points must not be empty. dist/types.js is intentionally empty
# because ./types only re-exports types, so it is not checked for content.
for artifact in "dist/index.js" "dist/index.mjs" "dist/index.d.ts" "dist/index.d.mts"; do
  [ -s "$PKG_DIR/$artifact" ] || fail "empty artifact: $artifact"
done

if [ "$DRY_RUN" -eq 0 ]; then
  step "Checking that ${PKG_NAME}@${NEXT_VERSION} is not published yet"
  if npm view "${PKG_NAME}@${NEXT_VERSION}" version "${REGISTRY_ARGS[@]}" >/dev/null 2>&1; then
    fail "${PKG_NAME}@${NEXT_VERSION} already exists on the registry"
  fi
fi

step "Bumping version: ${CURRENT_VERSION} -> ${NEXT_VERSION}"
set_version "$NEXT_VERSION"
VERSION_BUMPED=1

PUBLISH_ARGS=(publish --tag "$DIST_TAG")
if [ "${PKG_NAME#@}" != "$PKG_NAME" ]; then
  PUBLISH_ARGS+=(--access public)
fi
if [ "$DRY_RUN" -eq 1 ]; then
  PUBLISH_ARGS+=(--dry-run)
fi
if [ -n "$OTP" ]; then
  PUBLISH_ARGS+=(--otp "$OTP")
fi
if [ -n "$REGISTRY" ]; then
  PUBLISH_ARGS+=(--registry "$REGISTRY")
elif [ -n "${NODE_AUTH_TOKEN:-}" ]; then
  PUBLISH_ARGS+=("--//registry.npmjs.org/:_authToken=${NODE_AUTH_TOKEN}")
fi

step "Publishing ${PKG_NAME}@${NEXT_VERSION}"
status=0
run_in "$PKG_DIR" npm "${PUBLISH_ARGS[@]}" || status=$?

if [ "$DRY_RUN" -eq 1 ]; then
  step "Dry run finished, restoring version ${CURRENT_VERSION}"
  set_version "$CURRENT_VERSION"
  VERSION_BUMPED=0
fi

if [ "$status" -ne 0 ]; then
  fail "publish failed with exit code ${status}"
fi

if [ "$DRY_RUN" -eq 0 ]; then
  PUBLISHED=1
  step "Published ${PKG_NAME}@${NEXT_VERSION} with tag '${DIST_TAG}'"
  printf 'Package: https://www.npmjs.com/package/%s/v/%s\n' "$PKG_NAME" "$NEXT_VERSION"
fi

if [ "$DRY_RUN" -eq 0 ]; then
  cat <<EOF

Next steps:
  * Commit the version bump:
      git add packages/crs-arch/package.json
      git commit -m "chore(crs-arch): release v${NEXT_VERSION}"
  * This script does not create git tags. The "Publish" workflow runs on v* tags,
    so do not push a tag for ${NEXT_VERSION} - it is already on npm.
EOF
fi
