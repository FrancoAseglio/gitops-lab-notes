# Lab 10: From a new image to a new pod, without touching the cluster

**Work from this directory:** `cd 10-image-automation`

**Goal:** connect CI to CD.  
A CI script builds and pushes a new version of the app; **Argo CD Image Updater** sees the new tag in the registry and **commits** it to the deploy repo; Argo CD syncs that commit.  
Nobody runs `kubectl`, and nobody edits the deploy repo by hand: the new version arrives in dev within a few minutes, with a commit that says so.

**Starting state:** Lab 8: `root`, the ApplicationSet `items`, and `items-dev` (1.1), `items-staging` (1.1), `items-prod` (1.0), all `Synced` `Healthy`.  
**Ending state:** Image Updater running; `items-dev` at `1.2`, set by the updater's own commit; the updater's configuration in the deploy repo's `apps/`.  
Images `1.2` and `2.0` in the registry.

| File | What it is |
|---|---|
| `image-updater/kustomization.yaml` | Image Updater v1.5.1's official manifest, plus a patch |
| `image-updater/registries.yaml` | The patch: where `localhost:5001` really is, from inside the cluster |
| `items-dev-updater.yaml` | An `ImageUpdater`: which app, which image, which versions, where to write |
| `ci.sh` | The CI half: test, build, push one version (refuses to overwrite a tag) |

---

## Golden rule

**CI never touches the cluster.**  
It builds and publishes an artifact; the deploy repo decides where that artifact runs.  
The two halves meet in the registry and in Git, never with credentials to production in a pipeline.

## Prerequisites

    argocd app list         # with the 8443 port-forward running (Lab 5, Step 2)

---

## Starting checks

    kubectl -n argocd get applications            # root, items-dev, items-staging, items-prod
    kubectl -n items-dev get deploy items -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'
    # localhost:5001/items-app:1.1

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Lab 8, Bootstrap and Steps 1 to 4.

---

## Step 1: Install Image Updater

**Do**

Read the two files in `image-updater/`.  
Then:

    kubectl apply -k image-updater --server-side --force-conflicts
    kubectl -n argocd rollout status deploy/argocd-image-updater-controller
    kubectl get crd imageupdaters.argocd-image-updater.argoproj.io

**Expect**

- the CRD `imageupdaters.argocd-image-updater.argoproj.io`, and one pod, `argocd-image-updater-controller`, `Running` in `argocd`

**Why**

Image Updater is a controller next to Argo CD.  
It reads Applications, asks registries for tags, and writes changes back.  
It runs in the cluster, so `localhost:5001` would point at its own pod: `registries.conf` maps that name to `http://gitops-registry:5000`, the same trick as the node's `hosts.toml` in Lab 1.

---

## Step 2: Tell it what to watch

**Do**

Read `items-dev-updater.yaml`.  
Then:

    kubectl apply -f items-dev-updater.yaml
    sleep 20
    kubectl -n argocd logs deploy/argocd-image-updater-controller | grep 'Processing results'

**Expect**

- `applications=1 images_considered=1 images_skipped=0 images_updated=0 errors=0`

**Why**

The `ImageUpdater` says: for the Application `items-dev`, the image `localhost:5001/items-app` may move to the newest tag matching `1.x` (**semver** strategy).  
Today the newest is `1.1`, which dev already runs: nothing to do.  
It checks again every 2 minutes.

`method: git` means "commit the change", using the credentials Argo CD already has for the deploy repo (Lab 5, Step 4); `writeBackTarget: kustomization` means "in the `images:` field of the app's `kustomization.yaml`".  
The other method, `argocd`, changes the Application object directly: faster, and invisible in Git.

---

## Step 3: CI builds a new version

**Do**

Read `ci.sh`.  
Then release 1.2, and try to release it again:

    ./ci.sh 1.2
    ./ci.sh 1.2

**Expect**

- the first: a build, a push, `pushed localhost:5001/items-app:1.2`
- the second: `items-app:1.2 is already in the registry; pick a new version`

**Why**

This script is the part a CI system runs on every merge: test, build, push.  
Its last check makes tags **immutable**: a version, once published, always means the same image.  
Lab 2 showed what a reused tag does to a node's cache; here it would also mean Image Updater sees no change.

A real pipeline would also scan and sign the image (the supply-chain series); none of it needs access to the cluster.

---

## Step 4: Watch the loop close

**Do**

Within about 2 minutes, a new commit appears in the deploy repo:

    git -C ../deploy-repo fetch
    git -C ../deploy-repo log origin/main -1 --stat --format='%an <%ae>%n%s%n%b'

Bring your copy up to date, and look at the change:

    git -C ../deploy-repo pull
    git -C ../deploy-repo show --format= HEAD

Then, within about a minute more:

    kubectl -n items-dev get deploy items -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'
    kubectl -n items-dev logs job/items-smoke-test

**Expect**

- the commit: author `argocd-image-updater <noreply@argoproj.io>`, `build: automatic update of items-dev`, `updates image items-app tag '1.1' to '1.2'`, one file: `items/overlays/dev/kustomization.yaml`
- the change: `newTag: "1.1"` becomes `"1.2"`; the updater also rewrote the file's inline comments (one space before `#`), as it re-serializes the YAML
- `localhost:5001/items-app:1.2`, and the smoke test printing `{"version":"1.2"}`

**Why**

The loop: a push to the registry, a commit to Git, a sync to the cluster.  
Every step is recorded: the registry has the image, Git has who changed dev and when, Argo CD has the sync.  
Rolling back is still Lab 7's `git revert` of the updater's commit (and an `ignoreTags` entry, or the updater would bring 1.2 back).

From now on the deploy repo has **two writers**: you and the updater.  
Always `git pull` before you change it.

---

## Step 5: Configuration in Git, and a version it must not take

**Do**

Put the updater's configuration with the other Applications, so `root` manages it:

    cp items-dev-updater.yaml ../deploy-repo/apps/
    cd ../deploy-repo && git add apps && git commit -m "apps: the image updater for dev, in Git" && git push && cd -

Then release a major version:

    ./ci.sh 2.0

Wait 3 minutes, then:

    kubectl -n argocd get application root -o json | jq -r '.status.resources[] | "\(.kind) \(.name) \(.status)"'
    git -C ../deploy-repo fetch && git -C ../deploy-repo log origin/main --oneline -1
    kubectl -n items-dev get deploy items -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'

**Expect**

- `root` manages `ImageUpdater items-dev Synced` and `ApplicationSet items Synced`
- the last commit is still yours: no update to 2.0
- dev still runs `1.2`

**Why**

`1.x` lets the updater take new minor and patch versions, never a new major: `2.0` may break things, so it waits for a person.  
The constraint is the policy: `1.2.x` would allow only patches, `*` anything.

Only dev is automated.  
Staging and prod move when someone opens a pull request changing their overlay (Lab 12): the updater feeds the first environment, people promote.

---

## End of Lab 10: checkpoint

- [ ] the deploy repo's history has a commit by `argocd-image-updater`
- [ ] `items-dev` runs `1.2`; staging `1.1`; prod `1.0`
- [ ] `curl -s localhost:5001/v2/items-app/tags/list` lists `1.0`, `1.1`, `1.2`, `2.0`

## Cleanup

Keep everything for Lab 11.  
The updater keeps watching dev: it only commits when a new `1.x` tag appears.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `images_considered=0` | The `namePattern` does not match an Application name: `kubectl -n argocd get applications` |
| Logs: `connection refused` to `localhost:5001` | `registries.conf` is missing or wrong: `kubectl -n argocd get cm argocd-image-updater-config -o yaml` |
| Logs: `authentication required` when committing | Argo CD has no credentials for the repo URL: `argocd repo list` |
| `git push`: `rejected (fetch first)` in the deploy repo | The updater committed since your last pull: `git pull --rebase`, then push |
| It updated to a version you did not want | The constraint in `imageName`; add `ignoreTags`, then revert its commit |
| `./ci.sh`: `already in the registry` | Expected for a reused version: pick the next one |

## Done when you can, without looking

- [ ] explain the two halves of the loop, and where they meet
- [ ] configure an `ImageUpdater`: app, image, constraint, write-back
- [ ] explain the difference between the `git` and `argocd` write-back methods
- [ ] explain why tags should be immutable, and how `ci.sh` enforces it
- [ ] say why only the first environment is updated automatically
- [ ] roll back an automatic update

## Stretch ideas

- Run `ci.sh` from a real pipeline: a GitHub Actions workflow with the same three steps, run locally with `act` (`brew install act`).
- Add an `ImageUpdater` for staging with `imageName: localhost:5001/items-app:1.1.x` (patches only), push `1.1.1`, and see which environments move.
- Make the updater open a branch instead of committing to `main` (`gitConfig.branch: "main:image-updates"`): the update then waits for a pull request.
