# 🔁 GitOps Lab Notes

Hands-on GitOps labs that run **entirely on your laptop**: no cloud
account, no GitHub access needed by the cluster. You take the same Node.js +
MongoDB app used in my Docker lab notes and stop deploying it with
`kubectl`: you package it with **Helm** and **Kustomize**, let **Argo CD**
keep the cluster in step with a Git repository, and build from there:
drift and self-heal, rollbacks by `git revert`, ApplicationSets, **sealed
secrets**, **image automation** from CI, **canary releases** with Argo
Rollouts, and a separate **prod cluster** that changes only through a
pull request.

Everything runs on [kind](https://kind.sigs.k8s.io/), with a local image
registry and a local Git server (Gitea), so every lab shows real output and
you can break anything without consequences.

Notes from my own learning path. Not perfect, but hopefully useful. Issues and PRs welcome!

## The labs

| # | Lab | What you learn |
|---|-----|----------------|
| 1 | [`01-local-platform`](01-local-platform/) | A kind cluster, a local registry and Gitea; how the cluster reaches both; the app repo vs. the deploy repo |
| 2 | [`02-helm-chart`](02-helm-chart/) | Templates, values and helpers, install, upgrade, rollback, why `--set` loses settings, values files |
| 3 | [`03-helm-advanced`](03-helm-advanced/) | A subchart and `Chart.lock`, a migration hook, `helm test`, a schema for the values |
| 4 | [`04-kustomize`](04-kustomize/) | A base and three overlays, generators and their hashes, strategic merge and JSON patches, prune, promotion |
| 5 | [`05-argocd-install`](05-argocd-install/) | Argo CD pinned with Kustomize, the CLI and UI, repository credentials, the first Application, sync vs. health |
| 6 | [`06-sync-and-drift`](06-sync-and-drift/) | Automated sync, drift and self-heal, what Argo CD does not see, prune, sync waves, a PostSync hook |
| 7 | [`07-rollbacks-history`](07-rollbacks-history/) | Failing fast, `Synced` and `Degraded`, why the rollback button is refused, `git revert`, `terminate-op` |
| 8 | [`08-app-of-apps`](08-app-of-apps/) | Applications in Git, a root app, an ApplicationSet with a git directory generator, finalizers |
| 9 | [`09-secrets-in-git`](09-secrets-in-git/) | Why base64 is not protection, Sealed Secrets from a Helm chart, `kubeseal`, a Kustomize component, the key to back up |
| 10 | [`10-image-automation`](10-image-automation/) | A CI script with immutable tags, Argo CD Image Updater writing back to Git, semver constraints |
| 11 | [`11-progressive-delivery`](11-progressive-delivery/) | Argo Rollouts: canary steps and pauses, promote, a canary that aborts itself, the pruned-ConfigMap trap |
| 12 | [`12-multi-cluster`](12-multi-cluster/) | A second cluster for prod, cluster Secrets, projects, RBAC, promotion by pull request |

Suggested order: follow the numbers. Labs 1 to 4 run tools by hand; from
Lab 5 on, Argo CD deploys from the **deploy repo**, which each lab changes a
little. Each README lists its **starting state**, and a **Bootstrap**
section that rebuilds it if you start there.

Test yourself afterwards with the [interactive quiz](quiz/): open
`quiz/index.html` in a browser.

## The lab platform

```text
                          your Mac
  ┌───────────────────────────────────────────────────────────────┐
  │  docker push            git push                argocd / UI   │
  │  localhost:5001         localhost:3300          localhost:8443│
  └──────┬───────────────────────┬─────────────────────────┬──────┘
         │                       │                         │ port-forward
  ┌──────▼─────────┐   ┌─────────▼────────┐   ┌────────────▼───────────────┐
  │ gitops-registry│   │ gitops-gitea     │   │ kind cluster "gitops"      │
  │ registry:5000  │   │ gitea:3000       │   │  argocd ── pulls ──► Gitea │
  │                │◄──┤ repo gitops/     │◄──┤  nodes  ── pull ───► reg. │
  │                │   │      deploy      │   │  items-dev, items-staging  │
  └────────────────┘   └──────────────────┘   └────────────┬───────────────┘
                     Docker network "kind"                 │ deploys to (Lab 12)
                                              ┌────────────▼───────────────┐
                                              │ kind cluster "gitops-prod" │
                                              │  items-prod                │
                                              └────────────────────────────┘
```

All containers sit on the Docker network `kind` and reach each other by
name: from the cluster, the registry is `gitops-registry:5000` and Gitea is
`http://gitops-gitea:3000`. The node's containerd maps `localhost:5001` to
the registry, so image names are the same on your Mac and in the cluster.

The shared pieces live in [`lab-env/`](lab-env/):

| File | What it is |
|---|---|
| `up.sh` | Starts the cluster, the registry and Gitea; safe to run again |
| `down.sh` | Deletes both clusters and the two containers; `--volumes` also deletes the images and the Git data |
| `kind-config.yaml` | The cluster, with containerd reading registry settings from `certs.d` |

## The two repositories

GitOps keeps two kinds of repository, and these labs play both:

- **This repository is the app repo**: the app's code in [`app/`](app/),
  and each lab's files.
- **`deploy-repo/` is the deploy repo**: what runs where. It is its own Git
  repository (`gitops/deploy` in Gitea), created in Lab 1, and is
  gitignored here. Labs change it by copying files from their
  `deploy-changes/` folder, then commit and push. From Lab 10 on, Argo CD
  Image Updater commits to it too: `git pull` before you change it.

## Ports

| Port | Service | From lab |
|---|---|---|
| 5001 | The image registry | 1 |
| 3300 | Gitea (gitops / gitops-lab) | 1 |
| 8080 | Port-forward to the app (Helm in Labs 2–3, dev from Lab 7) | 2 |
| 8081 | Port-forward to prod's app | 4 |
| 8443 | Port-forward to Argo CD's UI and API | 5 |
| 3100 | Argo Rollouts dashboard (`kubectl argo rollouts dashboard`) | 11 |

## Prerequisites

- [Docker Desktop](https://docs.docker.com/desktop/) (or Docker Engine).
  Give it at least **6 GB of memory**: Argo CD, three environments and, in
  Lab 12, a second cluster
- [kind](https://kind.sigs.k8s.io/) 0.30 or later, `kubectl` 1.33 or later
  (its built-in Kustomize is used; no separate `kustomize`), and
  [Helm](https://helm.sh/docs/intro/install/) 3.17 or 4
- the [Argo CD CLI](https://argo-cd.readthedocs.io/en/stable/cli_installation/)
- Lab 9: [`kubeseal`](https://github.com/bitnami/sealed-secrets#kubeseal);
  Lab 11: the [Argo Rollouts kubectl plugin](https://argoproj.github.io/argo-rollouts/installation/#kubectl-plugin-installation)
- `git`, `curl`, [`jq`](https://jqlang.org/), `openssl`

On a Mac:

```bash
brew install kind kubectl helm argocd jq kubeseal argoproj/tap/kubectl-argo-rollouts
```

Quick check:

```bash
kind version
kubectl version --client
helm version --short
argocd version --client --short
kubeseal --version                 # lab 9
kubectl argo rollouts version      # lab 11
```

Every component is pinned (Argo CD v3.6.6, Argo CD Image Updater v1.5.1,
Argo Rollouts v1.11.0, Sealed Secrets chart 2.22.0, Gitea 1.27.3,
registry 3.1.4, Kubernetes 1.37 through kindest/node v1.37.0), so the
labs show real output.

## Before you start

- **Run each lab from its own directory.** Paths like `../deploy-repo` and
  `../app` assume it.
- **Never commit a secret to the deploy repo.** Lab 9 shows why, and how
  to commit them sealed instead.
- **Passwords are lab passwords.** Gitea is `gitops` / `gitops-lab`; the
  registry and Gitea listen on `127.0.0.1` only.
- **Stop between sessions** with `../lab-env/down.sh`: the clusters go,
  the registry's images and Gitea's repo stay in Docker volumes, and
  `up.sh` plus a lab's Bootstrap bring everything back.

## Repository structure

```text
.
├── 01-local-platform/          # README only: the platform is in lab-env/
├── 02-helm-chart/              # the chart items/ and values-lab.yaml
├── 03-helm-advanced/           # the chart with a subchart, hooks, tests, schema
├── 04-kustomize/               # base/ and overlays/{dev,staging,prod}
├── 05-argocd-install/          # Argo CD's kustomization, the first Application
├── 06-sync-and-drift/
├── 07-rollbacks-history/
├── 08-app-of-apps/             # root.yaml, the ApplicationSet
├── 09-secrets-in-git/          # the controller's Application, the mongo-auth component
├── 10-image-automation/        # Image Updater, ci.sh
├── 11-progressive-delivery/    # Argo Rollouts, the staging Rollout
├── 12-multi-cluster/           # the prod cluster, projects, RBAC
├── app/                        # the Node.js + MongoDB app, with /version
├── lab-env/                    # up.sh, down.sh, kind-config.yaml
├── quiz/                       # interactive quiz on all twelve labs
├── LICENSE
└── README.md
```

Inside a lab, `deploy-changes/` mirrors the deploy repo's layout: a file at
`deploy-changes/items/base/x.yaml` goes to `../deploy-repo/items/base/x.yaml`.

The app in `app/` is the one from the Docker lab notes, plus a `GET
/version` endpoint that returns the `APP_VERSION` the image was built with:
the tag says what you asked for, `/version` says what you got.

## Remove everything

`lab-env/down.sh` deletes the clusters and the containers between
sessions; `--volumes` also deletes the registry's images and the deploy
repo in Gitea. Neither removes the images Docker keeps on your Mac. When
you finish the series, or need the disk space back, this removes
everything the labs created. Lab 1 builds it all again.

```bash
# both clusters, the registry and Gitea, with their volumes
lab-env/down.sh --volumes

# images the labs built
docker image ls --format '{{.Repository}}:{{.Tag}}' | grep '^localhost:5001/items-app' | xargs docker image rm

# images the labs pulled
docker image rm gitea/gitea:1.27.3 registry:3.1.4 node:22-alpine \
  kindest/node@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5

# build cache
docker builder prune -af

# the deploy repo's working copy: Lab 1 creates it again
rm -rf deploy-repo
```

Notes:

- An error such as `No such image` or `not found` only means that thing
  is already gone.
- `node:22-alpine` and `registry:3.1.4` are also used by my other lab
  repos: leave them if you go on with one.
- `docker builder prune` clears the build cache of the whole machine, not
  only these labs'.
- Everything else (Argo CD, MongoDB, Sealed Secrets, the canaries) ran
  inside the kind clusters, so it went with them.

Check: `kind get clusters` shows no `gitops` or `gitops-prod`, and
`docker ps -a --filter name=gitops` and `docker volume ls --filter name=gitops`
show nothing.

## License

[MIT](LICENSE)
