# Lab 11: Canary releases with Argo Rollouts

**Work from this directory:** `cd 11-progressive-delivery`

**Goal:** stop releasing all at once.  
Staging switches from a Deployment to an **Argo Rollouts canary**: a new version gets one pod in four, waits for a person to promote it, then grows in steps.  
A canary that cannot become ready is **aborted** by itself, and the old version keeps all the traffic.  
On the way you find, and fix, a trap that only shows up when a canary is aborted.

**Starting state:** Lab 10: `items-staging` at 1.1 (two pods, a Deployment), all apps `Synced` `Healthy`.  
**Ending state:** Argo Rollouts installed; staging run by the Rollout `items-rollout` (four pods) at 1.2; generated ConfigMaps never pruned.

| File | What it is |
|---|---|
| `argo-rollouts/kustomization.yaml` | Argo Rollouts v1.11.0's official manifest, in the namespace `argo-rollouts` |
| `deploy-changes/items/overlays/staging/kustomization.yaml` | Staging with the Rollout, and the Deployment at 0 replicas |
| `deploy-changes/items/overlays/staging/rollout.yaml` | The Rollout: canary steps, and the abort after 60 seconds |
| `deploy-changes/items/base/kustomization.yaml` | The base, keeping old generated ConfigMaps (Step 5) |

---

## Golden rule

**Let a few users find the bug, not all of them.**  
A release is an experiment until the new version has served real traffic; a canary limits who takes part.

## Prerequisites

    brew install argoproj/tap/kubectl-argo-rollouts
    kubectl argo rollouts version          # v1.10 or later

---

## Starting checks

    git -C ../deploy-repo pull                  # the image updater may have committed
    kubectl -n items-staging get deploy items   # 2/2
    kubectl get ns argo-rollouts                # NotFound

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Lab 10, Bootstrap and Steps 1 to 5 (`items-app:1.2` must exist).

---

## Step 1: Install Argo Rollouts

**Do**

    kubectl apply -k argo-rollouts --server-side --force-conflicts
    kubectl -n argo-rollouts rollout status deploy/argo-rollouts
    kubectl get crd rollouts.argoproj.io analysistemplates.argoproj.io

**Expect**

- the controller `Running` in `argo-rollouts`, and the CRDs `Rollout`, `AnalysisTemplate`, `AnalysisRun`, `Experiment`

**Why**

A Deployment knows one strategy: replace pods a few at a time, as soon as they are ready.  
A **Rollout** is a Deployment with a plan: steps, pauses, weights, checks.  
Argo CD already knows how to read its health, so nothing else is needed.

---

## Step 2: Staging on a Rollout

**Do**

Read the two files in `deploy-changes/items/overlays/staging/`.  
Then:

    cp deploy-changes/items/overlays/staging/* ../deploy-repo/items/overlays/staging/
    cd ../deploy-repo
    kubectl kustomize items/overlays/staging | grep -E '^kind:|replicas:'
    git add -A items && git commit -m "staging: release with an Argo Rollouts canary" && git push
    cd -

Within a minute:

    kubectl -n items-staging get rollout,deploy,pods

**Expect**

- the render: the Deployment with `replicas: 0`, a `Rollout` with `replicas: 4`
- `rollout.argoproj.io/items-rollout   4   4   4   4`, the Deployment `0/0`, four pods `items-rollout-...` `Running`

**Why**

The Rollout does not repeat the pod template: `workloadRef` reads it from the Deployment, which stays in Git (and keeps everything Kustomize does to it: the image tag, the ConfigMap hash) but runs no pods.  
The Service selects pods by `app.kubernetes.io/name: items`, so it does not care who created them.

The first version a Rollout sees is not a canary: there is nothing to compare it with, so it goes straight to 100%.

---

## Step 3: A canary, and a person who promotes it

**Do**

In `../deploy-repo/items/overlays/staging/kustomization.yaml`, change `newTag: "1.1"` to `"1.2"`.  
Then:

    cd ../deploy-repo && git commit -am "staging: 1.2" && git push && cd -
    kubectl argo rollouts get rollout items-rollout -n items-staging --watch

Stop watching (Ctrl-C) when it shows `Paused`.  
Then ask the Service 40 times:

    kubectl -n items-staging run probe --rm -i --restart Never --image alpine:3.25 -- \
      sh -c 'for i in $(seq 40); do wget -qO- http://items/version; echo; done | sort | uniq -c'
    kubectl -n argocd get application items-staging

Promote it, and watch it finish:

    kubectl argo rollouts promote items-rollout -n items-staging
    kubectl argo rollouts get rollout items-rollout -n items-staging --watch

**Expect**

- within a minute: `Paused`, `CanaryPauseStep`, step `1/6`, weight `25`: one pod of the new revision, three of the old
- about one answer in four or five is `{"version":"1.2"}` (8 of 40 here), the rest `1.1`
- the Application `Synced`, health `Suspended`
- after the promotion: weight 50, a 30-second pause, 75, another 30 seconds, then `Healthy` with four new pods: about a minute

**Why**

Without a traffic router (an Ingress controller or a service mesh), the weight is the share of **pods**: 25% of four replicas is one.  
The Service spreads requests over all ready pods, so about a quarter of the users get the canary.

`pause: {}` waits for a person; `pause: {duration: 30s}` waits for the clock.  
Argo CD shows a paused Rollout as **Suspended**: Git and the cluster agree, and the release is waiting.

(Without the plugin, `promote` is this patch: `kubectl -n items-staging patch rollout items-rollout --subresource status --type merge -p '{"status":{"pauseConditions":null}}'`.)

---

## Step 4: A canary that fails by itself

**Do**

In the staging `kustomization.yaml`, add before `images:`:

    configMapGenerator:
      - name: items-config
        behavior: merge
        literals:
          - MONGO_PORT=27018

Then:

    cd ../deploy-repo && git commit -am "staging: mongodb on port 27018" && git push && cd -
    kubectl argo rollouts get rollout items-rollout -n items-staging --watch

Wait for `Degraded` (about two minutes), then Ctrl-C and:

    kubectl -n items-staging get pods -l app.kubernetes.io/name=items
    kubectl -n items-staging run probe --rm -i --restart Never --image alpine:3.25 -- \
      sh -c 'for i in $(seq 20); do wget -qO- http://items/version; echo; done | sort | uniq -c'

**Expect**

- `Progressing`, then `Degraded`: `RolloutAborted: Rollout aborted update to revision ... has timed out progressing`
- every answer `{"version":"1.2"}`: the canary never served a request
- and one surprise: an old pod in `CreateContainerConfigError`, only three of the four `Running`

**Why**

The canary pod cannot reach MongoDB, so it never becomes ready, so it never receives traffic (a Service only sends requests to ready pods).  
`progressDeadlineSeconds: 60` with `progressDeadlineAbort: true` turns "stuck" into **aborted**: the Rollout scales the stable version back to 100% and stops.

The surprise: at 25%, the Rollout had scaled the stable version down to three pods.  
The abort scaled it back to four, and the new stable pod looks for **its** ConfigMap, the old hash.  
Lab 6 switched on prune, so Argo CD deleted that ConfigMap as soon as it left Git.  
Step 5 fixes it.

---

## Step 5: Fix the trap, then roll back

**Do**

First the rollback: Git still asks for the broken setting.

    cd ../deploy-repo && git revert --no-edit HEAD && git push && cd -
    argocd app terminate-op items-staging
    kubectl argo rollouts get rollout items-rollout -n items-staging --watch    # until Healthy

Now the fix.  
Read `deploy-changes/items/base/kustomization.yaml` (`generatorOptions`), then:

    cp deploy-changes/items/base/kustomization.yaml ../deploy-repo/items/base/
    cd ../deploy-repo && git commit -am "base: never prune generated ConfigMaps" && git push && cd -

Repeat Step 4 (the same broken setting), wait for `Degraded`, and look again:

    kubectl -n items-staging get pods -l app.kubernetes.io/name=items
    kubectl -n items-staging get cm

Then revert it again, as above.

**Expect**

- after the first revert: `Healthy`, four pods `Running` at 1.2
- after the second abort: four old pods `Running`, none in error; two `items-config-...` ConfigMaps
- after the second revert: the app `Synced` `Healthy`, even with an extra ConfigMap left in the namespace

**Why**

An aborted Rollout stays aborted: the controller will not retry a broken revision by itself, and Argo CD shows `Synced Degraded` because Git still asks for it.  
The fix is a commit, as always (Lab 7).

The annotations on generated ConfigMaps tell Argo CD: never prune them (`Prune=false`), and do not report them as extra (`IgnoreExtraneous`).  
Old ConfigMaps pile up, a few hundred bytes each; in exchange, any old pod can always start again.  
It matters as soon as two versions run side by side, which is the whole point of a canary.

---

## End of Lab 11: checkpoint

- [ ] `kubectl argo rollouts get rollout items-rollout -n items-staging` shows `Healthy`, four pods, image `1.2`
- [ ] `kubectl -n argocd get applications` shows all apps `Synced` `Healthy`
- [ ] the base's `kustomization.yaml` has `generatorOptions` with `Prune=false`

## Cleanup

Keep everything for Lab 12.  
The UI shows the Rollout as a node in `items-staging`'s tree; `kubectl argo rollouts dashboard` opens the Rollouts' own UI on <http://localhost:3100>.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `kubectl: unknown command "argo"` | The plugin is not installed (Prerequisites) |
| The Rollout has no pods, the Deployment still runs them | The Deployment's `replicas: 0` did not reach Git, or `workloadRef.name` is wrong |
| Stuck `Paused` | Expected after `pause: {}`: promote it |
| `Degraded`, `RolloutAborted` | The canary did not become ready in 60s: its pod's logs, then revert the commit |
| Old pods `CreateContainerConfigError` after an abort | Their ConfigMap was pruned: Step 5's `generatorOptions` |
| The app stays `OutOfSync` after a revert | The sync of the broken commit is still retrying: `argocd app terminate-op items-staging` |

## Done when you can, without looking

- [ ] explain what a Rollout adds to a Deployment, and what `workloadRef` does
- [ ] write canary steps with a manual and a timed pause
- [ ] explain what weight means without a traffic router
- [ ] promote and abort a canary, and say why an aborted one stays aborted
- [ ] explain why an abort can break the old version, and how to prevent it

## Stretch ideas

- Add an **analysis** step: an `AnalysisTemplate` with a `web` metric that calls `http://items/healthz` from inside the cluster, run at weight 25.  
  A failed analysis aborts without waiting 60 seconds.
- Switch to **blue-green**: `strategy.blueGreen` with an `activeService` and a `previewService`, and test the new version on the preview Service before promoting it.
- Use the canary for prod instead, and leave staging on a Deployment.  
  Which environment needs it more?
