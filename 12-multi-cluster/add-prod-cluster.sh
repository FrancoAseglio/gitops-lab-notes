#!/usr/bin/env bash
# Creates the kind cluster "gitops-prod" and lets it pull from the lab
# registry, as ../lab-env/up.sh does for "gitops". Safe to run again.
# kind switches kubectl to the new cluster: this script switches it back.
set -euo pipefail
cd "$(dirname "$0")"

if ! kind get clusters 2>/dev/null | grep -qx gitops-prod; then
  kind create cluster --config kind-prod.yaml
fi
for node in $(kind get nodes --name gitops-prod); do
  docker exec "$node" mkdir -p /etc/containerd/certs.d/localhost:5001
  printf '[host."http://gitops-registry:5000"]\n' |
    docker exec -i "$node" cp /dev/stdin /etc/containerd/certs.d/localhost:5001/hosts.toml
done
kubectl config use-context kind-gitops >/dev/null
echo "cluster gitops-prod ready; kubectl is back on kind-gitops"
