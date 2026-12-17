# Lab 2: Write a Helm chart

**Work from this directory:** `cd 02-helm-chart`

**Goal:** package the app as a **Helm chart**: templates with values, helpers for names and labels, notes printed after install.  
Check it with `helm lint` and `helm template` before anything touches the cluster, then install it, upgrade it, roll it back, and find out why a release's settings belong in a file and not in `--set` flags.

**Starting state:** Lab 1's platform running, `localhost:5001/items-app:1.0` pushed.  
**Ending state:** the release `items` in the namespace `items`: two app pods running `1.1`, and MongoDB with one item stored.  
Image `items-app:1.1` pushed.

| File | What it is |
|---|---|
| `items/Chart.yaml` | The chart's name, its own `version`, and `appVersion`, the app's default tag |
| `items/values.yaml` | The defaults: image, replicas, service, resources, MongoDB |
| `items/templates/_helpers.tpl` | Named templates: the full name, the labels, the image |
| `items/templates/deployment.yaml` | The app, with probes on `/healthz` and `/version` |
| `items/templates/configmap.yaml` | The app's settings: where MongoDB is |
| `items/templates/service.yaml` | The app's Service, port 80 to the pods' 3000 |
| `items/templates/mongodb.yaml` | MongoDB as a StatefulSet, only if `mongodb.enabled` |
| `items/templates/NOTES.txt` | What `helm install` prints at the end |
| `values-lab.yaml` | This release's settings (Step 5) |

---

## Golden rule

**Render before you install.** `helm template` shows exactly what Helm would send to the cluster.  
If you cannot read the output, do not install it.

## Prerequisites

    helm version --short            # v3.15 or later (these labs use v4)
    kubectl config current-context  # kind-gitops

---

## Starting checks

    kubectl get nodes                                   # gitops-control-plane Ready
    curl -s localhost:5001/v2/items-app/tags/list       # "1.0" among the tags
    kubectl get ns items                                # NotFound

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

    ../lab-env/up.sh
    docker build --build-arg APP_VERSION=1.0 -t localhost:5001/items-app:1.0 ../app
    docker push localhost:5001/items-app:1.0

---

## Step 1: Read the chart, lint it, render it

**Do**

Read `items/Chart.yaml`, `items/values.yaml` and `items/templates/deployment.yaml`.  
Then:

    helm lint items
    helm template demo items | less
    helm template demo items | grep -E '^kind:|^  name:'
    helm template demo items --set mongodb.enabled=false | grep -c '^kind:'

**Expect**

- `1 chart(s) linted, 0 chart(s) failed` (and an `[INFO]` that an icon is recommended)
- five objects: a ConfigMap, two Services, a Deployment, a StatefulSet, all named `demo-items...`
- `3` with MongoDB turned off: the StatefulSet and its Service are gone

**Why**

A chart is templates plus values.  
`{{ .Values.replicaCount }}` comes from `values.yaml`, `{{ .Release.Name }}` from the install command, `{{ .Chart.AppVersion }}` from `Chart.yaml`.  
`helm template` renders them on your Mac without a cluster: the same YAML that `helm install` would send.

The helpers in `_helpers.tpl` keep names and labels the same in every template.  
Two kinds of labels matter: `items.labels` go on every object and can change (the version does); `items.selectorLabels` pick the pods of a Deployment and **must never change** after the first install, because a Deployment's selector cannot be edited.

---

## Step 2: Install it

**Do**

    helm install items ./items -n items --create-namespace
    kubectl -n items rollout status deploy/items
    kubectl -n items get pods,svc,pvc
    helm list -n items

**Expect**

- the NOTES at the end: `items 1.0 is installed in namespace items.` and the port-forward command
- two pods `Running`: `items-...` and `items-mongodb-0`; a PVC `data-items-mongodb-0` `Bound`
- one release: `items`, `REVISION 1`, `STATUS deployed`, `CHART items-0.1.0`, `APP VERSION 1.0`

**Why**

The release is named `items`, like the chart, so the helper drops the repetition: objects are called `items`, not `items-items`.  
Helm keeps each revision of a release as a Secret in its namespace (`kubectl -n items get secrets`): that is its memory of what it installed.

---

## Step 3: Use it

**Do**

In a second terminal:

    kubectl -n items port-forward svc/items 8080:80

Back in the first:

    curl -s localhost:8080/version
    curl -s localhost:8080/healthz
    curl -s -X POST localhost:8080/items -H 'Content-Type: application/json' -d '{"name":"from helm"}'
    curl -s localhost:8080/items

**Expect**

- `{"version":"1.0"}` and `{"status":"ok"}`
- the item you posted, with an `_id`

**Why**

The Service is `ClusterIP`: reachable only inside the cluster.  
`port-forward` opens a tunnel from your Mac to it, for testing.  
The app found MongoDB at `items-mongodb`, the name the ConfigMap gave it, because the headless Service of the same name points at the MongoDB pod.

Leave the port-forward running for the next steps; restart it if a step replaces the pods and it stops.

---

## Step 4: Upgrade, roll back, and lose a setting

**Do**

Build version 1.1 and upgrade to it:

    docker build --build-arg APP_VERSION=1.1 -t localhost:5001/items-app:1.1 ../app
    docker push localhost:5001/items-app:1.1
    helm upgrade items ./items -n items --set image.tag=1.1
    kubectl -n items rollout status deploy/items
    helm get values items -n items

Now change a different setting, the same way:

    helm upgrade items ./items -n items --set app.database=otherdb
    helm get values items -n items
    kubectl -n items get deploy items -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'

Go back to revision 2:

    helm rollback items 2 -n items
    helm history items -n items

**Expect**

- after the first upgrade: `image: tag: "1.1"`
- after the second: only `app: database: otherdb`, and the image is `localhost:5001/items-app:1.0` again
- the history: revisions 1 to 3 `superseded`, revision 4 `deployed`, `Rollback to 2`

**Why**

Each `helm upgrade` starts from the chart's defaults plus **only the flags of that command**.  
The second upgrade did not mention the tag, so it went back to `appVersion`, 1.0, and nobody was warned.  
(`--reuse-values` exists, but then the release's real settings live only inside the cluster.)

A rollback makes a **new** revision with the old one's settings: history only grows.  
Helm's history is useful, but it lives in the cluster, not where people review changes.

---

## Step 5: Settings in a file

**Do**

Read `values-lab.yaml`.  
Then:

    helm upgrade items ./items -n items -f values-lab.yaml
    kubectl -n items rollout status deploy/items
    kubectl -n items get pods -l app.kubernetes.io/name=items
    curl -s localhost:8080/version
    curl -s localhost:8080/items

**Expect**

- two app pods, both `Running`
- `{"version":"1.1"}`
- the item from Step 3: MongoDB kept its data through five revisions

**Why**

A values file holds the **whole** intent of a release: it can be reviewed, diffed and committed.  
Run the same command again tomorrow and you get the same result.  
This is the step from "commands someone ran" to "a file that says what should run", and it is half of GitOps.  
The other half, a tool in the cluster applying that file whenever it changes, comes in Lab 5.

---

## End of Lab 2: checkpoint

- [ ] `helm list -n items` shows `items`, `deployed`
- [ ] `curl -s localhost:8080/version` answers `1.1`, from two pods
- [ ] `helm get values items -n items` shows the content of `values-lab.yaml`

## Cleanup

Keep the release: Lab 3 upgrades it.  
Stop the port-forward (Ctrl-C).  
To remove it:

    helm uninstall items -n items
    kubectl delete ns items           # also deletes the PVC, and the data

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Error: INSTALLATION FAILED: cannot re-use a name that is still in use` | The release exists: `helm upgrade`, or `helm uninstall` first |
| App pod `CrashLoopBackOff`, logs `MongoDB connection error` | MongoDB not ready yet, or `mongodb.enabled=false`: `kubectl -n items get pods` |
| `/version` answers `Cannot GET` | The node runs an older image under the same tag (`IfNotPresent`): push a new tag instead of reusing one |
| `parse error` from `helm template` | A template's `{{ }}` or its indentation: render with `--debug` to see the broken YAML |
| `port-forward` stops with `lost connection to pod` | The pod it pointed at was replaced: start it again |
| `spec.selector: field is immutable` | The selector labels changed between revisions: they must not |

## Done when you can, without looking

- [ ] explain what `version` and `appVersion` in `Chart.yaml` are each for
- [ ] render a chart with different values, without a cluster
- [ ] explain why selector labels must never change
- [ ] install, upgrade and roll back a release, and read its history
- [ ] explain how a setting was lost in Step 4, and how a values file avoids it

## Stretch ideas

- `helm package items` makes `items-0.1.0.tgz`; `helm show values items-0.1.0.tgz` reads it back.  
  A chart is just that archive.
- Add an Ingress template behind `ingress.enabled`, with the host as a value.
- Change `app.database` in `values-lab.yaml` and upgrade: the `checksum/config` annotation changes, so the pods roll even though the Deployment itself did not change.  
  Remove the annotation and try again.
