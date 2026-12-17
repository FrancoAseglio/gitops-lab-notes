#!/usr/bin/env bash
# The CI half of the loop, as a script: test, build and push one version of
# the app. A real pipeline (GitHub Actions, GitLab CI) runs the same steps
# on every merge to main; it never touches the cluster or the deploy repo.
#
#   ./ci.sh 1.2
set -euo pipefail
cd "$(dirname "$0")"

VERSION=${1:?usage: ./ci.sh <version, for example 1.2>}
IMAGE=localhost:5001/items-app:$VERSION

# 1. Test: the cheapest check that the app still loads (a real pipeline runs the test suite).
docker run --rm -v "$PWD/../app:/src:ro" -w /src node:22-alpine \
  node --check server.js

# 2. Build, with the version baked in (served on /version).
docker build --build-arg APP_VERSION="$VERSION" -t "$IMAGE" ../app

# 3. Refuse to overwrite a version that already exists: tags are immutable here.
if curl -sf "localhost:5001/v2/items-app/manifests/$VERSION" \
     -H 'Accept: application/vnd.oci.image.index.v1+json' >/dev/null; then
  echo "items-app:$VERSION is already in the registry; pick a new version" >&2
  exit 1
fi

# 4. Push.
docker push "$IMAGE"
echo "pushed $IMAGE"
