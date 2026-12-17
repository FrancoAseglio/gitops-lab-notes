# Lab 4: Kustomize: one base, three environments

**Work from this directory:** `cd 04-kustomize`

**Goal:** describe the app once, as plain YAML, and each environment as **only its differences**: dev, staging and prod overlays with their own namespace, replicas, image tag, settings, resources and volume size.  
You render them, compare them, apply two, change a generated ConfigMap, prune what it leaves behind, and promote a version to prod by changing one line.

**Starting state:** Lab 3's Helm release `items` running.  
**Ending state:** no Helm release.  
The namespaces `items-dev` (app 1.1, database `devdb2`) and `items-prod` (three pods, app 1.1), applied from the overlays.

| File | What it is |
|---|---|
| `base/kustomization.yaml` | The base: its resources, common labels, the ConfigMap generator, the default tag |
| `base/deployment.yaml`, `service.yaml`, `mongodb.yaml` | The app and MongoDB, as plain YAML |
| `overlays/dev/` | Namespace `items-dev`: tag 1.1, database `devdb` |
| `overlays/staging/` | Namespace `items-staging`: two pods, tag 1.1 |
| `overlays/prod/` | Namespace `items-prod`: three pods, tag 1.0, more memory, a 5 Gi volume |

---

## Golden rule

**An overlay says only what is different.**  
If an overlay repeats the base, the two will drift apart; if it is short, a reviewer can see in seconds what makes prod prod.

## Prerequisites

    kubectl version --client | grep -i kustomize     # Kustomize Version: v5 or later

Kustomize is built into `kubectl` (`kubectl kustomize`, `kubectl apply -k`): nothing to install.

---

## Starting checks

    helm list -n items                              # items, deployed (Lab 3)
    curl -s localhost:5001/v2/items-app/tags/list   # 1.0 and 1.1

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

    ../lab-env/up.sh
    for v in 1.0 1.1; do
      docker build --build-arg APP_VERSION=$v -t localhost:5001/items-app:$v ../app
      docker push localhost:5001/items-app:$v
    done

(No Helm release then: skip Step 1.)

---

## Step 1: Hand over from Helm

**Do**

    helm uninstall items -n items
    kubectl delete ns items

**Expect**

- `release "items" uninstalled`, then `namespace "items" deleted` (it takes a few seconds: the pods stop first)

**Why**

From here the app is described by Kustomize instead.  
Two tools managing the same objects would undo each other's changes, so one has to let go first.  
Deleting the namespace also deletes the PVC, and the data with it: these environments start empty.

---

## Step 2: Render the base

**Do**

Read the four files in `base/`.  
Then:

    kubectl kustomize base
    kubectl kustomize base | grep -E '^kind:|^  name:|items-config|image:'

**Expect**

- five objects: a ConfigMap, two Services, a Deployment, a StatefulSet
- the ConfigMap is called `items-config-<hash>`, for example `items-config-82dh8m8md2`, and the Deployment refers to that exact name
- `image: localhost:5001/items-app:1.0`, though `deployment.yaml` has no tag

**Why**

Kustomize starts from complete, valid YAML: no `{{ }}`, nothing to learn before you can read it.  
`kustomization.yaml` lists the files and **transforms** them: `labels` adds `app.kubernetes.io/part-of: items` to every object and pod, `images` sets the tag, and `configMapGenerator` builds the ConfigMap.

The hash in its name is the content's fingerprint.  
Change a value, and the name changes, so the Deployment's pod template changes, so the pods roll: a new setting is never half applied.  
Helm needed a `checksum/config` annotation for the same effect (Lab 2).

---

## Step 3: Compare the environments

**Do**

Read the three `overlays/*/kustomization.yaml` and `overlays/prod/app-resources.yaml`.  
Then:

    kubectl kustomize overlays/prod | less
    diff <(kubectl kustomize overlays/dev) <(kubectl kustomize overlays/prod)

**Expect**

In the diff, only what the overlays set:

- namespaces `items-dev` / `items-prod`, and the label `env`
- `MONGO_DB: devdb` / `testdb`, so two different ConfigMap hashes
- `replicas: 1` / `3`, image `1.1` / `1.0`
- memory `256Mi` / `512Mi`, requests `50m, 64Mi` / `100m, 128Mi`
- volume `storage: 1Gi` / `5Gi`

**Why**

Each overlay points at `../../base` and changes it in a different way:

- **fields of the kustomization**: `namespace`, `labels`, `replicas`, `images`, for the common cases
- **`configMapGenerator` with `behavior: merge`**: dev changes one key of the base's ConfigMap and keeps the others
- **a strategic merge patch** (`app-resources.yaml`): a partial Deployment, merged into the base's by name; containers are matched by their `name`
- **a JSON patch**: one exact operation at one exact path, for places a merge cannot reach well, like the list of `volumeClaimTemplates`

Each overlay also adds its `Namespace` object: `namespace:` puts objects into a namespace, it does not create it.

---

## Step 4: Apply dev and prod

**Do**

    kubectl apply -k overlays/dev
    kubectl apply -k overlays/prod
    kubectl -n items-prod rollout status deploy/items
    kubectl get pods -A -l app.kubernetes.io/part-of=items -L env
    kubectl -n items-prod get pvc

**Expect**

- `namespace/items-dev created`, the ConfigMap with its hash, two Services, a Deployment, a StatefulSet; the same for prod
- 1 app pod and MongoDB in `items-dev`, 3 app pods and MongoDB in `items-prod`, each with its `ENV` column filled
- the prod PVC: `5Gi`

**Why**

`apply -k` is `kubectl kustomize | kubectl apply -f -` in one command.  
Staging is left out to save memory: rendering it was enough to review it.

---

## Step 5: Change a setting, and clean up after it

**Do**

In `overlays/dev/kustomization.yaml`, change `MONGO_DB=devdb` to `MONGO_DB=devdb2`.  
Preview, then apply:

    kubectl diff -k overlays/dev
    kubectl apply -k overlays/dev
    kubectl -n items-dev rollout status deploy/items
    kubectl -n items-dev get cm

The old ConfigMap is still there.  
Apply again, with pruning:

    kubectl apply -k overlays/dev --prune -l app.kubernetes.io/part-of=items \
      --prune-allowlist=core/v1/ConfigMap
    kubectl -n items-dev get cm

**Expect**

- the diff: a new `items-config-<new hash>` with `MONGO_DB: devdb2`, and the Deployment's reference changing from the old name to the new one
- after the apply, two `items-config-...` ConfigMaps
- after the prune: `configmap/items-config-<old hash> pruned`, and one left

**Why**

`kubectl diff` asks the API server what would change: review it the way you would review a pull request.  
A new ConfigMap name is a new object, so the old one is not replaced but **orphaned**: nothing refers to it, and plain `kubectl apply` never deletes anything.  
`--prune` deletes objects with that label that are no longer in the output.  
It needs a label and an allowlist to stay safe, which is why it is rarely used by hand.  
Argo CD does the same job (Lab 6), for every kind of object.

---

## Step 6: Promote a version to prod

**Do**

In `overlays/prod/kustomization.yaml`, change `newTag: "1.0"` to `newTag: "1.1"`.  
Then:

    kubectl diff -k overlays/prod
    kubectl apply -k overlays/prod
    kubectl -n items-prod rollout status deploy/items

In a second terminal: `kubectl -n items-prod port-forward svc/items 8081:80`.  
Then:

    curl -s localhost:8081/version

**Expect**

- the diff: one line, `image: localhost:5001/items-app:1.0` becomes `1.1` (plus the Deployment's `generation`)
- `{"version":"1.1"}`

**Why**

A promotion is a one-line change to the overlay of the next environment, and the diff proves nothing else came with it.  
That one line is exactly what a pull request to the deploy repo will contain from Lab 5 on: the same change, but reviewed, recorded in Git, and applied by Argo CD instead of by you.

---

## End of Lab 4: checkpoint

- [ ] `helm list -A` shows no `items` release
- [ ] `kubectl get pods -A -l app.kubernetes.io/part-of=items -L env` shows dev (2 pods) and prod (4 pods)
- [ ] `kubectl -n items-dev get cm` shows one `items-config-...`
- [ ] prod answers `{"version":"1.1"}`

## Cleanup

Lab 5 deploys the same overlays with Argo CD, from the deploy repo.  
Remove what you applied by hand, and put the files back as they were:

    kubectl delete -k overlays/dev
    kubectl delete -k overlays/prod
    git restore overlays/            # MONGO_DB=devdb and prod at 1.0 again

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `namespaces "items-dev" not found` | The overlay must list `namespace.yaml` in `resources:` |
| `StatefulSet ... spec.volumeClaimTemplates ... field is immutable` | A label change reached the volume claim templates (`includeTemplates: true` does that). Delete only the StatefulSet, keeping its pod and volume: `kubectl -n <ns> delete sts items-mongodb --cascade=orphan`, then apply again |
| `statefulset.apps/items-mongodb configured` on every apply | Harmless: `kubectl diff -k` is empty and `.metadata.generation` does not change |
| `no matches for Id ...; failed to find unique target for patch` | The patch names an object the base does not have: check `kind` and `name` |
| The pods keep the old setting | The value was changed in a ConfigMap without the generator (no new name, no roll): `kubectl -n <ns> rollout restart deploy/items` |
| `error: unable to find one of 'kustomization.yaml'` | The path must be a folder with a `kustomization.yaml` in it |

## Done when you can, without looking

- [ ] explain what a base and an overlay are, and what belongs in each
- [ ] tell when to use a strategic merge patch and when a JSON patch
- [ ] explain why the generated ConfigMap has a hash in its name, and what that triggers
- [ ] preview a change with `kubectl diff -k`
- [ ] explain why the old ConfigMap stays behind, and what removes it
- [ ] promote a version by editing one overlay
- [ ] say when you would pick Helm, and when Kustomize

## Stretch ideas

- Put Lab 3's chart into an overlay: a `helmCharts:` entry renders it, and patches then apply on top (`kubectl kustomize --enable-helm` needs the standalone `kustomize` binary: `brew install kustomize`).
- Add `overlays/prod/pdb.yaml`, a PodDisruptionBudget with `minAvailable: 2`, only in prod.
- Make a `components/` folder with a reusable "debug" piece (an extra env variable, lower probes) that dev includes with `components:` and prod does not.
