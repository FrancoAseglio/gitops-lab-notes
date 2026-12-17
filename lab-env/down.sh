#!/usr/bin/env bash
# Removes the lab platform. The registry's images and Gitea's repos are kept
# in volumes unless you pass --volumes.
set -euo pipefail
kind delete cluster --name gitops
kind delete cluster --name gitops-prod     # Lab 12's second cluster, if it exists
docker rm -f gitops-registry gitops-gitea
if [ "${1:-}" = "--volumes" ]; then
  docker volume rm gitops-registry-data gitops-gitea-data
fi
