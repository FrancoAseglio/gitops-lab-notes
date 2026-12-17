# Lab 5: Argo CD: the first Application

**Work from this directory:** `cd 05-argocd-install`

**Goal:** hand deployments over to **Argo CD**.  
You install it (pinned, with Kustomize), log in with the UI and the `argocd` CLI, put Lab 4's overlays into the deploy repo, give Argo CD the repo's credentials, and create the first **Application**: dev, deployed from Git.  
Then you change Git, watch Argo CD notice, review the diff and sync it.

**Starting state:** Lab 1's platform with the deploy repo (one commit); nothing from Lab 4 applied.  
**Ending state:** Argo CD in the namespace `argocd`; the deploy repo holding `items/base` and `items/overlays`; the Application `items-dev` `Synced` and `Healthy`, with two app pods.

| File | What it is |
|---|---|
| `argocd/kustomization.yaml` | Argo CD v3.6.6's official manifest, plus a patch |
| `argocd/argocd-cm.yaml` | The patch: check Git every 30 seconds instead of every 2 to 3 minutes |
| `argocd/namespace.yaml` | The `argocd` namespace |
| `apps/items-dev.yaml` | The Application: deploy `items/overlays/dev` from the deploy repo |

---

## Golden rule

**Git is the only way in.**  
From now on, a change to what runs is a commit to the deploy repo.  
`kubectl` is for looking, not for changing.

## Prerequisites

    argocd version --client --short     # argocd: v3.6.6 (match it to the server)
    kubectl config current-context      # kind-gitops

---

## Starting checks

    git -C ../deploy-repo log --oneline          # first commit
    kubectl get ns argocd items-dev              # both NotFound

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

    ../lab-env/up.sh
    for v in 1.0 1.1; do
      docker build --build-arg APP_VERSION=$v -t localhost:5001/items-app:$v ../app
      docker push localhost:5001/items-app:$v
    done

Then Lab 1, Step 4 (the deploy repo).

---

## Step 1: Install Argo CD

**Do**

Read `argocd/kustomization.yaml` and `argocd/argocd-cm.yaml`.  
Then:

    kubectl apply -k argocd --server-side --force-conflicts
    kubectl -n argocd rollout status deploy/argocd-server
    kubectl -n argocd get pods

**Expect**

- a long list of `serverside-applied` objects: CRDs, roles, ConfigMaps, Services, NetworkPolicies
- in about a minute, seven pods `Running`: `application-controller`, `applicationset-controller`, `dex-server`, `notifications-controller`, `redis`, `repo-server`, `server`

**Why**

Argo CD is itself a set of Kubernetes objects.  
The URL in the kustomization pins an exact version, and the patch changes one setting without copying the 30,000-line file: Lab 4's overlays, used on a third-party app.

`--server-side` lets the API server do the merge.  
Client-side apply keeps a copy of each object in an annotation, and Argo CD's CRDs are too big for that.

The pods to know: the **repo-server** clones Git and renders manifests (it runs `kustomize build` and `helm template`); the **application-controller** compares them with the cluster and syncs; the **server** is the API, UI and CLI endpoint.

---

## Step 2: Log in

**Do**

In a second terminal, and keep it running for Labs 5 to 8:

    kubectl -n argocd port-forward svc/argocd-server 8443:443

Back in the first:

    kubectl -n argocd get secret argocd-initial-admin-secret \
      -o jsonpath='{.data.password}' | base64 -d; echo
    argocd login localhost:8443 --username admin --insecure
    argocd version --short

Then open <https://localhost:8443> (accept the self-signed certificate) and sign in as `admin` with the same password.

**Expect**

- a 16-character password
- `'admin:login' logged in successfully`
- `argocd: v3.6.6` and `argocd-server: v3.6.6`
- an empty Applications page

**Why**

Argo CD generates the admin password at install and keeps it in a Secret.  
`--insecure` accepts the self-signed certificate of the port-forward; a real install gets a certificate and an Ingress.  
The CLI and the UI call the same API: everything you click can be scripted.

---

## Step 3: Fill the deploy repo

**Do**

    mkdir ../deploy-repo/items
    cp -R ../04-kustomize/base ../04-kustomize/overlays ../deploy-repo/items/
    cd ../deploy-repo
    git add items
    git commit -m "items: base and overlays from lab 4"
    git push
    cd ../05-argocd-install

**Expect**

- the push succeeds; Gitea shows `items/base` and `items/overlays/{dev,staging,prod}`

**Why**

Copying the overlays is the hand-over: from here, the deploy repo is the place they change, and `04-kustomize/` is only the lab that wrote them.  
One folder per app (`items/`) leaves room for more apps in Lab 8.

---

## Step 4: Give Argo CD the repo

**Do**

    argocd repo add http://gitops-gitea:3000/gitops/deploy.git \
      --username gitops --password gitops-lab
    argocd repo list
    kubectl -n argocd get secrets -l argocd.argoproj.io/secret-type=repository
    kubectl -n argocd get secret -l argocd.argoproj.io/secret-type=repository \
      -o json | jq -c '.items[0].data | keys'

**Expect**

- `Repository 'http://gitops-gitea:3000/gitops/deploy.git' added`
- `STATUS Successful`, `CREDS true`
- one Secret, `repo-<number>`, with `["password","type","url","username"]`

**Why**

The URL is the one **the cluster** uses: Lab 1, Step 5 proved `gitops-gitea:3000` resolves there, and the repo is private.  
The CLI only wrote a Secret with a special label; you could apply the same Secret as YAML instead.  
That Secret must never be committed in plain text: Lab 9 deals with secrets in Git.

---

## Step 5: The first Application

**Do**

Read `apps/items-dev.yaml`.  
Then:

    kubectl apply -f apps/items-dev.yaml
    argocd app get items-dev

The cluster does not match Git yet.  
Deploy it:

    argocd app sync items-dev
    argocd app wait items-dev --health
    kubectl -n items-dev get pods

**Expect**

- `Sync Policy: Manual`, `Sync Status: OutOfSync from main (<commit>)`, `Health Status: Missing`; six objects, all `OutOfSync` `Missing`
- the sync: each object `created`, `successfully synced (all tasks run)`
- `Synced to main (<commit>)`, `Healthy`; two pods `Running`
- in the UI: the app's tree, from the Deployment down to its pods

**Why**

An Application ties three things together: a **source** (repo, revision, path), a **destination** (cluster, namespace) and a **project** (who may deploy what where; `default` allows everything).  
Argo CD saw a `kustomization.yaml` in the path and rendered it, as `kubectl kustomize` did in Lab 4.

Two separate statuses: **sync** compares Git with the cluster (does it match?), **health** looks at the objects themselves (are the pods ready?).  
An app can be Synced and Degraded, or OutOfSync and Healthy.

---

## Step 6: Change Git, then sync

**Do**

In `../deploy-repo/items/overlays/dev/kustomization.yaml`, add before `images:`:

    replicas:
      - name: items
        count: 2

Then commit, push, and wait:

    cd ../deploy-repo && git commit -am "dev: two app pods" && git push && cd -
    argocd app get items-dev --refresh | grep -E 'Sync Status|OutOfSync'
    argocd app diff items-dev
    argocd app sync items-dev
    argocd app history items-dev

**Expect**

- within about 30 seconds (`--refresh` checks right away): `OutOfSync from main (<new commit>)`, only the Deployment `OutOfSync`
- the diff: `replicas: 1` becomes `replicas: 2`
- after the sync: two app pods; the history lists two syncs, one per commit

**Why**

Argo CD polls the repo (every 30 seconds here, because of the patch) and compares.  
With a manual sync policy it only **reports**: a person reviews the diff and decides.  
Each sync is recorded with the commit it deployed, so "what was running at 14:23?" has an answer.

Lab 6 turns on automatic sync, and the person reviews the pull request instead.

---

## End of Lab 5: checkpoint

- [ ] `kubectl get applications -n argocd` shows `items-dev` `Synced` `Healthy`
- [ ] `kubectl -n items-dev get deploy items` shows `2/2`
- [ ] the deploy repo's last commit is `dev: two app pods`

## Cleanup

Keep everything for Lab 6, and keep the port-forward running.  
To remove the app (by default this also deletes everything it deployed; `--cascade=false` would leave the objects running) and Argo CD:

    argocd app delete items-dev --yes
    kubectl delete -k argocd

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `metadata.annotations: Too long` during the install | Use `--server-side` |
| `argocd login`: `connection refused` | The port-forward is not running, or it stopped: start it again |
| `argocd: ... the server version is ...` warnings | The CLI and server versions differ: install the matching CLI |
| `repo add`: `authentication required` | The username or password; the repo is private |
| `repo add`: `dial tcp: lookup gitops-gitea ... no such host` | Gitea is not on the `kind` network: `docker network connect kind gitops-gitea` |
| App `Unknown`, `ComparisonError` | Argo CD could not render the path: `argocd app get items-dev` shows the message; try `kubectl kustomize` on the same folder |
| Pods `ErrImagePull` | The image tag is not in the registry: `curl -s localhost:5001/v2/items-app/tags/list` |

## Done when you can, without looking

- [ ] name Argo CD's main components and what each does
- [ ] install a pinned version with a patch, and explain `--server-side`
- [ ] add a private repo, and say where Argo CD keeps its credentials
- [ ] write an Application: source, destination, project
- [ ] tell sync status from health status
- [ ] change an app through Git, review the diff, and sync it

## Stretch ideas

- Create `items-prod` from the CLI instead of YAML: `argocd app create items-prod --repo http://gitops-gitea:3000/gitops/deploy.git --path items/overlays/prod --dest-server https://kubernetes.default.svc --dest-namespace items-prod`, then `argocd app get items-prod -o yaml`: the same Application object.
- Change the admin password (`argocd account update-password`) and delete `argocd-initial-admin-secret`, as the docs recommend.
- Copy `../03-helm-advanced/items` and `mongodb` into the deploy repo, and point an Application at `items`: Argo CD recognizes `Chart.yaml` and runs `helm template` instead (with `helm.valueFiles` for a values file).
