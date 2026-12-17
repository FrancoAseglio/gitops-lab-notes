# Lab 6: The GitOps loop: auto-sync, drift, self-heal, prune

**Work from this directory:** `cd 06-sync-and-drift`

**Goal:** close the loop.  
Argo CD now applies every commit by itself (**automated sync**), puts back what someone changed by hand (**self-heal**), and deletes what left Git (**prune**).  
You also find the changes it does **not** see, order a sync with **waves**, and check every sync with a **PostSync hook**.  
Then a second environment, staging, comes up from nothing, in the right order.

**Starting state:** Lab 5: Argo CD running, the port-forward on 8443, the Application `items-dev` (manual sync) `Synced` with two app pods.  
**Ending state:** `items-dev` with automated sync, self-heal and prune; `items-staging` the same; the deploy repo's base with sync waves and a smoke test.

| File | What it is |
|---|---|
| `apps/items-dev.yaml` | Lab 5's Application with `syncPolicy.automated`; you switch on `selfHeal` and `prune` |
| `apps/items-staging.yaml` | Staging, fully automated from the start |
| `deploy-changes/items/base/` | Three files to copy over the deploy repo's base (Step 5) |

---

## Golden rule

**If it is not in Git, it is temporary.**  
A change made with `kubectl` is either undone within seconds, or survives unseen until someone trips on it.  
Both are reasons to make every change through Git.

## Prerequisites

    argocd account get-user-info | head -1     # Logged In: true

---

## Starting checks

    argocd app get items-dev | grep -E 'Sync Policy|Sync Status|Health Status'
    # Manual, Synced, Healthy

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Lab 5, Bootstrap and Steps 1 to 6.

---

## Step 1: Automated sync

**Do**

Read `apps/items-dev.yaml`, then apply it:

    kubectl apply -f apps/items-dev.yaml

Change a setting in Git: in `../deploy-repo/items/overlays/dev/kustomization.yaml`, `MONGO_DB=devdb` becomes `MONGO_DB=devdb2`.

    cd ../deploy-repo && git commit -am "dev: database devdb2" && git push && cd -
    kubectl -n items-dev get cm -w        # Ctrl-C when the new one appears
    argocd app get items-dev | grep -E 'Sync Status|ConfigMap'

**Expect**

- within about a minute, with no command from you: a new `items-config-<hash>` and the app pods replaced
- the old ConfigMap still there, `OutOfSync`, `ignored (requires pruning)`; so the app stays `OutOfSync`

**Why**

With `automated`, Argo CD syncs as soon as it sees a new commit: the review moves from `argocd app sync` to the pull request.  
Without `prune`, it never deletes anything, so the old ConfigMap (Lab 4, Step 5 again) is reported and left alone.

---

## Step 2: Drift, and self-heal

**Do**

Change the cluster by hand, and wait a minute:

    kubectl -n items-dev scale deploy items --replicas 4
    sleep 60
    kubectl -n items-dev get deploy items
    argocd app get items-dev | grep Deployment

Now in `apps/items-dev.yaml`, set `selfHeal: true`, and apply it.  
Then drift again:

    kubectl apply -f apps/items-dev.yaml
    kubectl -n items-dev scale deploy items --replicas 4
    kubectl -n items-dev get deploy items -w     # Ctrl-C after a few seconds

**Expect**

- without self-heal: still `4/4` after a minute, the Deployment `OutOfSync`
- with it: `replicas` back to 2 about one second after the scale

**Why**

Automated sync acts on **new commits**; the hand edit did not change Git, so nothing happened, apart from the app showing `OutOfSync`.  
Self-heal acts on **the cluster**: Argo CD watches the objects it manages, and any difference from Git triggers a sync.  
It is fast because it reacts to events, not to the 30-second poll.

---

## Step 3: What Argo CD does not see

**Do**

    kubectl -n items-dev annotate deploy items lab/note=by-hand
    kubectl -n items-dev set env deploy/items DEBUG=1
    sleep 10
    kubectl -n items-dev get deploy items \
      -o jsonpath='{.metadata.annotations.lab/note} {.spec.template.spec.containers[0].env}{"\n"}'
    argocd app get items-dev | grep Deployment

Then remove them yourself:

    kubectl -n items-dev annotate deploy items lab/note-
    kubectl -n items-dev set env deploy/items DEBUG-

**Expect**

- `by-hand [{"name":"DEBUG","value":"1"}]`: both survived, and the Deployment is `Synced`

**Why**

Argo CD compares **the fields Git sets**.  
Git says nothing about that annotation or an `env` list, so adding them is not a difference, and self-heal has nothing to undo.  
Changing `replicas` was caught because Git sets `replicas`.  
A debug variable added "for five minutes" can stay for months this way: the reason to keep `kubectl` changes out of shared clusters altogether (Lab 12 takes the permission away).

---

## Step 4: Prune

**Do**

In `apps/items-dev.yaml`, set `prune: true`, and apply it:

    kubectl apply -f apps/items-dev.yaml
    argocd app get items-dev | grep 'Sync Status'
    kubectl -n items-dev get cm

**Expect**

- within seconds: `Synced`
- one `items-config-...` left: the old one was deleted

**Why**

With prune, an object that disappears from Git disappears from the cluster: what `kubectl apply --prune` did in Lab 4, without the label tricks, because Argo CD knows exactly which objects belong to the app.  
It is off by default because a wrong commit (a deleted folder, a broken path) would delete running things.  
Turn it on once you trust the review of the deploy repo.

---

## Step 5: Sync waves, and a hook

**Do**

Read the three files in `deploy-changes/items/base/`.  
Then copy them over the deploy repo's base, and push:

    cp deploy-changes/items/base/* ../deploy-repo/items/base/
    cd ../deploy-repo
    git diff --stat
    git add -A items && git commit -m "base: mongodb first, smoke test after every sync" && git push
    cd -

Wait for the sync, then read the hook's output:

    kubectl -n items-dev wait --for=condition=complete job/items-smoke-test --timeout 120s
    kubectl -n items-dev logs job/items-smoke-test

**Expect**

- `git diff --stat`: `kustomization.yaml` and `mongodb.yaml` changed; `smoke-test.yaml` is new (`git add -A` adds it)
- `job.batch/items-smoke-test condition met` within about a minute
- `{"status":"ok"}`, `{"version":"1.1"}`, `items: ok`

**Why**

A sync applies objects in **phases** (PreSync, Sync, PostSync) and, within a phase, in **waves**: lowest `sync-wave` first, and Argo CD waits until a wave is healthy before the next one.  
MongoDB is in wave `-1`, everything else in `0`, so the app never starts before its database.

The smoke test is a **hook**: not part of the app's state, but run at a moment of every sync.  
A failing PostSync hook marks the sync failed.  
A PreSync hook is the place for a database migration or a backup.  
(Argo CD also understands Helm's `helm.sh/hook` annotations from Lab 3.)

---

## Step 6: A new environment, in order

**Do**

    kubectl apply -f apps/items-staging.yaml
    argocd app wait items-staging --health
    argocd app get items-staging --show-operation | sed -n '/^GROUP/,$p'
    kubectl -n items-staging get pods

**Expect**

- the operation, in this order: the Namespace, MongoDB's Service and StatefulSet, then the ConfigMap, the app's Service and Deployment, then the `items-smoke-test` Job (`PostSync`, `Succeeded`)
- two app pods with `0` restarts, MongoDB, and the completed smoke test

**Why**

Staging came up from an empty namespace with one `kubectl apply` of an Application: everything else came from Git.  
The waves are why the app pods have no restarts: in Lab 2 the app could start before MongoDB and crash once.  
Namespaces are always applied first, whatever their wave.

---

## End of Lab 6: checkpoint

- [ ] `argocd app list` shows `items-dev` and `items-staging`, both `Synced` `Healthy`, policy `Auto-Prune`
- [ ] scaling `items-dev` by hand is undone within seconds
- [ ] `kubectl -n items-staging logs job/items-smoke-test` ends with `items: ok`

## Cleanup

Keep everything for Lab 7, and the port-forward.  
To remove staging only:

    kubectl delete -f apps/items-staging.yaml

(Deleting the Application object does not delete what it deployed unless it carries the `resources-finalizer.argocd.argoproj.io` finalizer; `argocd app delete` adds it for you.)

---

## Troubleshooting

| Symptom | Check |
|---|---|
| A commit is not applied after a minute | `argocd app get items-dev --refresh`; check the push reached Gitea |
| App stays `OutOfSync`, objects `requires pruning` | Expected without `prune: true` |
| Self-heal undoes your fix during an incident | Commit the fix to Git, or `argocd app set items-dev --sync-policy none` for the duration, and say so |
| Sync stuck `Running`, waiting for a wave | An object of the earlier wave never becomes healthy: `argocd app get items-dev` shows which |
| Sync `Failed` after the PostSync hook | `kubectl -n items-dev logs job/items-smoke-test` |
| `the server could not find the requested resource` for the hook | A typo in `argocd.argoproj.io/hook`: it must be `PreSync`, `Sync`, `PostSync` or `SyncFail` |

## Done when you can, without looking

- [ ] explain what automated sync, self-heal and prune each react to
- [ ] predict whether a hand edit is reverted, kept, or flagged
- [ ] explain why prune is off by default
- [ ] order objects with sync waves, and say what Argo CD waits for between waves
- [ ] write a PostSync hook, and say what a failing one does
- [ ] create a new environment with nothing but an Application

## Stretch ideas

- Add a `SyncFail` hook: a Job that only runs when a sync fails (in real life, it would page someone).
- Add `syncOptions: [ApplyOutOfSyncOnly=true]` to the Application: a sync then touches only the objects that differ, useful for big apps.
- Make the smoke test fail (check for `"version":"9.9"`), push, and read `argocd app get items-dev`: the sync is `Failed`, but the new pods are running.  
  A hook reports; Lab 11's canaries can stop.
