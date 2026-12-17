#!/usr/bin/env bash
# Tells Argo CD (in kind-gitops) about the prod cluster: one Secret with
# the cluster's address, CA certificate and the argocd-manager token.
# The token is read from the prod cluster and never written to a file.
set -euo pipefail

PROD=kind-gitops-prod
TOKEN=$(kubectl --context $PROD -n kube-system get secret argocd-manager-token -o jsonpath='{.data.token}' | base64 -d)
CA=$(kubectl --context $PROD -n kube-system get secret argocd-manager-token -o jsonpath='{.data.ca\.crt}')

kubectl --context kind-gitops apply -f - <<YAML
apiVersion: v1
kind: Secret
metadata:
  name: cluster-gitops-prod
  namespace: argocd
  labels:
    argocd.argoproj.io/secret-type: cluster   # this Secret is a cluster
    env: prod                                 # for generators and projects
type: Opaque
stringData:
  name: gitops-prod
  # The address from Argo CD's side: the node's name on the Docker network
  # "kind", not the 127.0.0.1 port in your kubeconfig.
  server: https://gitops-prod-control-plane:6443
  config: |
    {
      "bearerToken": "$TOKEN",
      "tlsClientConfig": { "caData": "$CA" }
    }
YAML
