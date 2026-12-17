# Lab 3: Chart features: dependencies, hooks, tests, a schema

**Work from this directory:** `cd 03-helm-advanced`

**Goal:** grow Lab 2's chart the way real charts grow.  
MongoDB moves into its own chart, which `items` declares as a **dependency**.  
A **hook** runs a migration Job after every install and upgrade.  
**`helm test`** checks the running release from inside the cluster.  
A **values schema** rejects bad settings before anything is rendered.

**Starting state:** Lab 2's release `items` running (`items-0.1.0`, app 1.1, two pods).  
**Ending state:** the same release, upgraded to `items-0.2.0`: MongoDB from the subchart, the same data, the Job `items-migrate` completed.

| File | What it is |
|---|---|
| `items/Chart.yaml` | Version 0.2.0, with `dependencies:` |
| `items/Chart.lock` | The exact dependency versions, written by `helm dependency update` |
| `items/values.schema.json` | What valid values look like (JSON Schema) |
| `items/templates/migrate-job.yaml` | The post-install / post-upgrade hook |
| `items/templates/tests/test-api.yaml` | The pod `helm test` runs |
| `mongodb/` | The MongoDB chart: a StatefulSet and a headless Service |
| `values-lab.yaml` | The same release settings as Lab 2 |

---

## Golden rule

**A release is only done when it works.** "Deployed" means Kubernetes accepted the objects; a hook that prepares the data and a test that calls the app are what tell you it actually runs.

## Prerequisites

    helm version --short     # v3.15 or later

---

## Starting checks

    helm list -n items                          # items  deployed  items-0.1.0
    kubectl -n items get pods                   # 2 x items, items-mongodb-0

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

    ../lab-env/up.sh
    for v in 1.0 1.1; do
      docker build --build-arg APP_VERSION=$v -t localhost:5001/items-app:$v ../app
      docker push localhost:5001/items-app:$v
    done
    helm upgrade --install items ../02-helm-chart/items -n items --create-namespace \
      -f ../02-helm-chart/values-lab.yaml

---

## Step 1: A chart that depends on another

**Do**

Read `items/Chart.yaml` and the `mongodb/` chart.  
Then:

    helm dependency update items
    ls items/charts
    cat items/Chart.lock
    helm template demo items | grep '^# Source'

**Expect**

- `Saving 1 charts`, and `items/charts/mongodb-0.1.0.tgz`
- `Chart.lock` with `mongodb`, `0.1.0`, `file://../mongodb` and a digest
- sources from both charts: `items/templates/...` and `items/charts/mongodb/templates/...`, and also the test pod and the Job

**Why**

A dependency is a chart inside a chart: `helm dependency update` copies it into `charts/` as an archive, and `Chart.lock` records exactly which version was used, like `package-lock.json`.  
Commit the lock file, not the archive (`.gitignore` drops `*.tgz`); `helm dependency build` recreates the archive from the lock.

The parent configures the child through its own values: everything under `mongodb:` in `items/values.yaml` becomes the subchart's `.Values`, and `condition: mongodb.enabled` switches it on or off.  
In real charts the repository is `https://...` or `oci://...`; `file://` keeps this lab offline.

---

## Step 2: Upgrade, and keep the data

**Do**

    kubectl -n items get pvc
    helm upgrade items ./items -n items -f values-lab.yaml
    kubectl -n items get pods,jobs,pvc
    kubectl -n items logs job/items-migrate
    kubectl -n items exec items-mongodb-0 -- mongosh testdb --quiet --eval 'db.items.countDocuments()'
    helm history items -n items | tail -2

**Expect**

- the same PVC before and after: `data-items-mongodb-0`, same volume
- `items-mongodb-0` not restarted (its age keeps growing); the app pods replaced
- `job.batch/items-migrate   Complete   1/1`
- `index name_1 on testdb.items: ok`
- `1`: the item from Lab 2
- the last revision: `deployed`, `items-0.2.0`

**Why**

The MongoDB templates moved to another chart, but they render the **same names and selector labels** as before (`items-mongodb`).  
For Kubernetes nothing was deleted, so the StatefulSet and its volume stayed.  
Rename them and Helm would delete the old StatefulSet and create an empty database.

The Job is a **hook**: its annotation `helm.sh/hook: post-install,post-upgrade` keeps it out of the release's normal objects, and Helm runs it after the others are applied and waits for it to finish.  
`hook-delete-policy: before-hook-creation` removes the previous run only when the next one starts, so you can still read its logs.  
`helm get hooks items -n items` lists them.

---

## Step 3: helm test

**Do**

    helm test items -n items --logs

Now break the app's database, and test again:

    kubectl -n items scale sts items-mongodb --replicas 0
    kubectl -n items wait --for=delete pod/items-mongodb-0 --timeout 60s
    helm test items -n items --logs

Then repair it:

    kubectl -n items scale sts items-mongodb --replicas 1
    kubectl -n items rollout status sts/items-mongodb
    helm test items -n items

**Expect**

- the first test: `Phase: Succeeded`, then `{"status":"ok"}` and `{"version":"1.1"}`
- the second: `Phase: Failed`, `wget: server returned error: HTTP/1.1 503 Service Unavailable`
- after the repair: `Succeeded` again

**Why**

A test is a pod with the annotation `helm.sh/hook: test`: it runs only when you ask, inside the cluster, through the app's Service, exactly like another service would call it.  
This one fails if `/healthz` is not 200, or if `/version` is not the tag this release asked for.  
In a pipeline, `helm test` after `helm upgrade` turns "deployed" into "deployed and working".

---

## Step 4: A schema for the values

**Do**

Read `items/values.schema.json`.  
Then try three bad values:

    helm template demo items --set replicaCount=two
    helm template demo items --set image.tag=latest
    helm upgrade items ./items -n items -f values-lab.yaml --set replicaCount=0

**Expect**

- `at '/replicaCount': got string, want integer`
- `at '/image/tag': 'latest' does not match pattern ...`
- `UPGRADE FAILED: ... at '/replicaCount': minimum: got 0, want 1`, and the release unchanged

**Why**

Without the schema, Lab 2's chart rendered `replicas: two` without a word, and Kubernetes rejected it only at install time.  
With `values.schema.json` next to `Chart.yaml`, `helm lint`, `template`, `install` and `upgrade` all check the values first.  
The tag pattern also refuses `latest`: a moving tag would make a release mean something different tomorrow (and Lab 2's troubleshooting showed what a reused tag does to a node's cache).

---

## End of Lab 3: checkpoint

- [ ] `helm list -n items` shows `items-0.2.0`, `deployed`
- [ ] `helm test items -n items` succeeds
- [ ] `items/Chart.lock` exists; `items/charts/` holds `mongodb-0.1.0.tgz`

## Cleanup

Keep the release for now; Lab 4 removes it.  
To remove it here:

    helm uninstall items -n items
    kubectl delete ns items

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `found in Chart.yaml, but missing in charts/ directory: mongodb` | Run `helm dependency update items`; and `.helmignore` must not list `*.tgz` |
| Upgrade hangs, then `context deadline exceeded`; history says `post-upgrade hooks failed` | The hook Job does not finish: `kubectl -n items logs job/items-migrate` |
| MongoDB data gone after the upgrade | The subchart's names or selector changed: compare `helm template` with the running StatefulSet |
| `helm test`: `pod items-test-api already exists` | An old test pod: `kubectl -n items delete pod items-test-api` |
| `values don't meet the specifications of the schema(s)` | Expected for bad values: the message names the field |

## Done when you can, without looking

- [ ] declare a dependency, and explain what `Chart.lock` and `charts/` hold
- [ ] pass values from a parent chart to its subchart
- [ ] explain when a `post-upgrade` hook runs, and what its delete policy does
- [ ] write a `helm test` pod, and say why it runs inside the cluster
- [ ] explain why moving templates between charts can delete data, and how to avoid it
- [ ] reject bad values with `values.schema.json`

## Stretch ideas

- Make the hook fail: `--set migration.image=mongo:no-such-tag --timeout 30s`.  
  Read `helm history`: the revision is `failed`, but the app's new objects were applied anyway.  
  Fix it with a normal upgrade.
- Add `"helm.sh/hook": pre-upgrade` to a second Job that dumps the database (`mongodump`) before every upgrade.
- Package both charts (`helm package mongodb items`) and push them to the local registry as OCI artifacts: `helm push items-0.2.0.tgz oci://localhost:5001/charts --plain-http` (the lab registry speaks HTTP, not HTTPS).
