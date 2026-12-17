#!/usr/bin/env bash
# Starts the lab platform; safe to run again (each part is skipped if it exists):
#   - registry  gitops-registry   localhost:5001 from the Mac, gitops-registry:5000 from kind
#   - git       gitops-gitea      http://localhost:3300 from the Mac, http://gitops-gitea:3000 from kind
#   - cluster   kind "gitops"     kubectl context kind-gitops
set -euo pipefail
cd "$(dirname "$0")"

REGISTRY=gitops-registry
GITEA=gitops-gitea
GITEA_USER=gitops
GITEA_PASSWORD=gitops-lab          # a lab password: Gitea only listens on your machine

running() { [ "$(docker inspect -f '{{.State.Running}}' "$1" 2>/dev/null)" = "true" ]; }

# 1. The cluster first: it creates the Docker network "kind" the others join.
if ! kind get clusters 2>/dev/null | grep -qx gitops; then
  kind create cluster --config kind-config.yaml
fi

# 2. The registry.
if ! running "$REGISTRY"; then
  docker rm -f "$REGISTRY" >/dev/null 2>&1 || true
  docker run -d --name "$REGISTRY" --restart unless-stopped \
    -p 127.0.0.1:5001:5000 -v gitops-registry-data:/var/lib/registry \
    registry:3.1.4 >/dev/null
fi
docker network connect kind "$REGISTRY" 2>/dev/null || true

# Tell the node's containerd: "localhost:5001" is http://gitops-registry:5000.
for node in $(kind get nodes --name gitops); do
  docker exec "$node" mkdir -p /etc/containerd/certs.d/localhost:5001
  printf '[host."http://%s:5000"]\n' "$REGISTRY" |
    docker exec -i "$node" cp /dev/stdin /etc/containerd/certs.d/localhost:5001/hosts.toml
done

# Documents the registry for tools that look for it (KEP-1755).
kubectl --context kind-gitops apply -f - >/dev/null <<YAML
apiVersion: v1
kind: ConfigMap
metadata:
  name: local-registry-hosting
  namespace: kube-public
data:
  localRegistryHosting.v1: |
    host: "localhost:5001"
    help: "https://kind.sigs.k8s.io/docs/user/local-registry/"
YAML

# 3. Gitea, with an admin user and no setup wizard.
if ! running "$GITEA"; then
  docker rm -f "$GITEA" >/dev/null 2>&1 || true
  docker run -d --name "$GITEA" --restart unless-stopped --network kind \
    -p 127.0.0.1:3300:3000 -v gitops-gitea-data:/data \
    -e GITEA__security__INSTALL_LOCK=true \
    -e GITEA__server__ROOT_URL=http://localhost:3300/ \
    -e GITEA__service__DISABLE_REGISTRATION=true \
    gitea/gitea:1.27.3 >/dev/null
fi
until curl -sf localhost:3300/api/healthz >/dev/null; do sleep 1; done
if ! docker exec -u git "$GITEA" gitea admin user list | grep -q " $GITEA_USER "; then
  docker exec -u git "$GITEA" gitea admin user create --admin \
    --username "$GITEA_USER" --password "$GITEA_PASSWORD" \
    --email "$GITEA_USER@gitops.local" --must-change-password=false >/dev/null
fi

echo "registry  localhost:5001        (in the cluster: localhost:5001 too)"
echo "gitea     http://localhost:3300 ($GITEA_USER / $GITEA_PASSWORD; in the cluster: http://$GITEA:3000)"
echo "cluster   kubectl context kind-gitops"
