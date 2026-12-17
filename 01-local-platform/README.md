# Lab 1: The local platform

**Work from this directory:** `cd 01-local-platform`

**Goal:** build the three pieces every other lab stands on, all on your Mac: a **Kubernetes cluster** (kind), an **image registry** the cluster can pull from, and a **Git server** (Gitea) the cluster can read.  
Then push the app's image to the registry, run it in the cluster, and create the **deploy repo**: the Git repository that, from Lab 5 on, decides what runs.

**Starting state:** Docker running, nothing from this repo.  
**Ending state:** the kind cluster `gitops` (kubectl context `kind-gitops`), the containers `gitops-registry` and `gitops-gitea`, the image `localhost:5001/items-app:1.0` in the registry, and the private repo `gitops/deploy` in Gitea, cloned to `../deploy-repo/`.

| File | What it is |
|---|---|
| `../lab-env/up.sh` | Starts the cluster, the registry and Gitea; safe to run again |
| `../lab-env/down.sh` | Removes them (`--volumes` also deletes images and repos) |
| `../lab-env/kind-config.yaml` | The cluster: one node, Kubernetes 1.37 |

---

## Golden rule

**The cluster pulls; nothing pushes into it.**  
Images come from a registry and configuration comes from Git, both by name.  
If the cluster cannot reach them by that name, nothing in GitOps works.

## Prerequisites

    docker version --format '{{.Server.Version}}'
    kind version                    # v0.33 or later
    kubectl version --client        # v1.35 or later
    jq --version

Give Docker at least 6 GB of memory (Docker Desktop: Settings > Resources).  
If Docker Desktop's own Kubernetes is on, it can stay on: this lab creates a separate cluster and switches `kubectl` to it.

---

## Starting checks

    kind get clusters                                       # no "gitops"
    docker ps -a --filter name=gitops --format '{{.Names}}' # nothing
    lsof -i :5001 -i :3300 | head -3                        # nothing: both ports free

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Clusters or containers left from an earlier run:

    ../lab-env/down.sh --volumes

A port taken by something else: stop it (`lsof -i :5001` shows what it is).

---

## Step 1: Start the platform

**Do**

    ../lab-env/up.sh

Then look at what it made:

    kind get clusters
    kubectl config current-context
    kubectl get nodes
    docker ps --filter name=gitops --format '{{.Names}}  {{.Ports}}'

**Expect**

- about 20 seconds the first time (the node image is about 350 MB)
- the cluster `gitops`, context `kind-gitops`, one node `gitops-control-plane` `Ready`
- three containers: `gitops-control-plane` (the Kubernetes node), `gitops-registry` on `127.0.0.1:5001`, `gitops-gitea` on `127.0.0.1:3300`

**Why**

kind runs each Kubernetes node as a Docker container.  
All three containers sit on the Docker network `kind`, so they reach each other by container name.  
The registry and Gitea publish their ports on `127.0.0.1` only: your Mac can use them, the rest of your network cannot.

`kind create cluster` switched `kubectl` to `kind-gitops`.  
To go back to another cluster later: `kubectl config use-context <name>`.

---

## Step 2: Push the app's image to the registry

**Do**

    docker build --build-arg APP_VERSION=1.0 -t localhost:5001/items-app:1.0 ../app
    docker push localhost:5001/items-app:1.0
    curl -s localhost:5001/v2/_catalog

**Expect**

- `{"repositories":["items-app"]}`

**Why**

The app is the items API from the Docker labs (Node.js and MongoDB), in `../app`.  
The image name starts with the registry, `localhost:5001`, so `docker push` knows where to send it.

`APP_VERSION` is baked into the image and served on `/version`.  
From Lab 2 on, that is how you tell which release is running: the tag says what you asked for, `/version` says what you got.

---

## Step 3: Run it from the cluster

**Do**

The image's entrypoint is `node`, so a one-off pod can run a line of JavaScript:

    kubectl run items-test --image localhost:5001/items-app:1.0 --restart Never \
      --command -- node -e 'console.log("pulled from the local registry")'
    kubectl wait --for=jsonpath='{.status.phase}'=Succeeded pod/items-test --timeout 60s
    kubectl logs items-test
    kubectl describe pod items-test | grep Pulled
    kubectl delete pod items-test

Then see why `localhost:5001` works inside the node:

    docker exec gitops-control-plane cat /etc/containerd/certs.d/localhost:5001/hosts.toml

**Expect**

- `pulled from the local registry`
- `Successfully pulled image "localhost:5001/items-app:1.0" in 2s`
- `[host."http://gitops-registry:5000"]`

**Why**

Inside the node, `localhost` is the node itself, where no registry runs.  
`up.sh` writes a `hosts.toml` that tells the node's containerd: images named `localhost:5001/...` come from `http://gitops-registry:5000`.  
So the same image name works on your Mac and in the cluster, and the manifests of the next labs never need a different one.

---

## Step 4: The deploy repo

**Do**

Open <http://localhost:3300> and sign in as `gitops` / `gitops-lab`.  
Then create a private repository with Gitea's API:

    curl -s -u gitops:gitops-lab -X POST localhost:3300/api/v1/user/repos \
      -H 'Content-Type: application/json' \
      -d '{"name":"deploy","private":true,"default_branch":"main"}' \
      | jq -c '{full_name, private, clone_url}'

Create its working copy next to the labs, and push a first commit:

    mkdir ../deploy-repo && cd ../deploy-repo
    git init -b main
    echo "# deploy: what runs in the gitops cluster" > README.md
    git add README.md && git commit -m "first commit"
    git remote add origin http://gitops:gitops-lab@localhost:3300/gitops/deploy.git
    git push -u origin main
    cd ../01-local-platform

**Expect**

- `{"full_name":"gitops/deploy","private":true,"clone_url":"http://localhost:3300/gitops/deploy.git"}`
- the push succeeds; the repo page in Gitea shows the README

**Why**

GitOps keeps **two kinds of repository**: the app repo (code, Dockerfile, tests) and the deploy repo (what runs where: charts, manifests, versions).  
They change at different speeds and for different reasons, and the people who can change production are not the people who can change code.  
This repository plays the app repo; `deploy-repo/` is the deploy repo.  
It is its own Git repository, so this repository's `.gitignore` leaves it out.

The password in the remote URL is stored in `deploy-repo/.git/config`.  
That is acceptable for a lab password on a server only your Mac can reach; anywhere else, use a token and a credential helper.

---

## Step 5: Read the repo from the cluster

**Do**

Try to read it as the cluster would, first without credentials:

    kubectl run git-check --restart Never --image alpine/git:v2.56.1 -- \
      ls-remote http://gitops-gitea:3000/gitops/deploy.git
    kubectl wait --for=jsonpath='{.status.phase}'=Failed pod/git-check --timeout 60s
    kubectl logs git-check
    kubectl delete pod git-check

Then with them:

    kubectl run git-check --rm -i --restart Never --image alpine/git:v2.56.1 -- \
      ls-remote http://gitops:gitops-lab@gitops-gitea:3000/gitops/deploy.git

**Expect**

- the first: `fatal: could not read Username for 'http://gitops-gitea:3000'`
- the second: one commit hash, twice: `HEAD` and `refs/heads/main`

**Why**

From the cluster, Gitea is `gitops-gitea:3000`: the container name on the `kind` network, and the port inside the container.  
`localhost:3300` only exists on your Mac.  
A private repo needs credentials; in Lab 5 you give them to Argo CD once, as a Kubernetes Secret, instead of putting them in a URL.

---

## End of Lab 1: checkpoint

- [ ] `kubectl get nodes` shows `gitops-control-plane` `Ready`
- [ ] `curl -s localhost:5001/v2/items-app/tags/list` lists `1.0`
- [ ] `git -C ../deploy-repo log --oneline` shows the first commit, and Gitea shows it too

## Cleanup

Keep everything: Lab 2 uses the cluster and the image.  
To stop for the day, `docker stop gitops-control-plane gitops-registry gitops-gitea`, and `docker start` them again later.  
To remove it all:

    ../lab-env/down.sh --volumes
    rm -rf ../deploy-repo

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `up.sh`: `port is already allocated` | Something else uses 5001 or 3300 (`lsof -i :5001`): for example the Docker labs' registry. Stop it |
| Pod `ErrImagePull`, `connection refused` to `localhost:5001` | The `hosts.toml` is missing, for example after recreating the node: run `../lab-env/up.sh` again |
| Pod `ErrImagePull`, `not found` | The tag was not pushed: `curl -s localhost:5001/v2/items-app/tags/list` |
| `kubectl` talks to the wrong cluster | `kubectl config use-context kind-gitops` |
| `git push`: `Authentication failed` | The user or password in the remote URL: `git remote -v` |
| `could not resolve host: gitops-gitea` from a pod | Gitea is not on the `kind` network: `docker network connect kind gitops-gitea` |

## Done when you can, without looking

- [ ] explain what kind runs as a Docker container, and what the `kind` network is for
- [ ] explain why `localhost:5001` works on the Mac and inside the node, for two different reasons
- [ ] push an image to a local registry and run it in the cluster
- [ ] explain why the deploy repo is separate from the app repo
- [ ] tell the address of Gitea from your Mac and from inside the cluster

## Stretch ideas

- Push `items-app:1.1` after changing `public/index.html`, and run both tags side by side as two pods.
- Add a second worker node in `kind-config.yaml`, recreate the cluster, and check that `up.sh` writes `hosts.toml` on every node.
- Look at the ConfigMap `local-registry-hosting` in `kube-public`: tools such as Tilt read it to find the registry on their own.
