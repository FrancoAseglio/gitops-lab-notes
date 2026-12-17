# Lab 7: Rollbacks: git revert, not a button

**Work from this directory:** `cd 07-rollbacks-history`

**Goal:** ship a bad release through Git, watch how it fails, and undo it two ways: with Argo CD's history, and with `git revert`.  
You see why only the second one works in a GitOps setup, and why the first one, the obvious button, is a trap.

**Starting state:** Lab 6: `items-dev` and `items-staging` automated (self-heal, prune), both `Synced` `Healthy`; the Argo CD port-forward on 8443.  
**Ending state:** the same, plus `progressDeadlineSeconds: 60` in the base.  
The deploy repo's history holds the bad commit and its revert.

| File | What it is |
|---|---|
| `deploy-changes/items/base/deployment.yaml` | The base Deployment with `progressDeadlineSeconds: 60` |

---

## Golden rule

**Undo with a commit.**  
In GitOps the deploy repo is the truth.  
A rollback that does not change Git is a change the next sync throws away.

## Prerequisites

    argocd app list      # items-dev, items-staging: Synced, Healthy, Auto-Prune

---

## Starting checks

    git -C ../deploy-repo log --oneline | head -3     # last: "base: mongodb first, smoke test after every sync"

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Lab 6, Bootstrap and Steps 1 to 6.

---

## Step 1: Fail fast

**Do**

    diff ../deploy-repo/items/base/deployment.yaml deploy-changes/items/base/deployment.yaml
    cp deploy-changes/items/base/deployment.yaml ../deploy-repo/items/base/
    cd ../deploy-repo && git commit -am "base: report stuck rollouts after 60s" && git push && cd -

Within a minute:

    kubectl -n items-dev get deploy items -o jsonpath='{.spec.progressDeadlineSeconds}{"\n"}'

**Expect**

- the diff: three lines, the setting and its comment
- `60`, in dev and in staging (the base is shared)

**Why**

A Deployment whose new pods never become ready keeps trying, quietly, while the old pods keep serving.  
`progressDeadlineSeconds` is how long Kubernetes waits before it marks the rollout as failed; Argo CD turns that into **Degraded**.  
The default, 10 minutes, is a long time to wait for bad news.

---

## Step 2: A bad release

**Do**

In a second terminal, keep the app reachable:

    kubectl -n items-dev port-forward svc/items 8080:80

In `../deploy-repo/items/overlays/dev/kustomization.yaml`, add a line under `MONGO_DB=devdb2`:

          - MONGO_PORT=27018

Commit, push, and watch for two minutes:

    cd ../deploy-repo && git commit -am "dev: mongodb on port 27018" && git push && cd -
    for i in $(seq 12); do
      sleep 10
      echo "$(argocd app get items-dev -o json | jq -r '"\(.status.sync.status) \(.status.health.status)"') $(curl -s -m 2 localhost:8080/version)"
    done
    kubectl -n items-dev get pods

**Expect**

- `Synced Progressing` for about a minute, then `Synced Degraded`
- `{"version":"1.1"}` all along
- one new pod in `CrashLoopBackOff` with restarts; the two old pods `Running`

**Why**

MongoDB listens on 27017; the new pods cannot connect and exit after 30 seconds.  
Three things to notice:

- **Synced and Degraded at once.**  
  Sync status only says the cluster matches Git, and it does: Git is what is broken.
- **Nobody noticed.**  
  The rolling update starts one new pod and stops there while it is not ready; the old pods keep serving.  
  That is the Deployment protecting you, and the reason the app looked fine.
- **The sync never finishes.** `argocd app get items-dev` shows the operation `Running`, retrying: it waits for the app to become healthy before the PostSync smoke test.

---

## Step 3: The rollback button

**Do**

    argocd app history items-dev
    argocd app rollback items-dev <the ID of the last line>

**Expect**

- the history: one line per successful sync, with its commit.  
  The bad commit is not there: its sync never completed
- `rollback cannot be initiated when auto-sync is enabled`

**Why**

A rollback in Argo CD deploys an **older commit** and leaves Git as it is.  
With automated sync on, the next sync would go straight back to Git's newest commit, so Argo CD refuses.  
To use the button you would have to switch off auto-sync first, and then the cluster no longer follows Git (Step 5 shows it).

---

## Step 4: Roll back with Git

**Do**

    cd ../deploy-repo
    git revert --no-edit HEAD
    git push
    git log --oneline | head -3
    cd -
    argocd app terminate-op items-dev
    argocd app wait items-dev --health --sync --operation
    kubectl -n items-dev get pods
    argocd app history items-dev | tail -1

**Expect**

- the log: `Revert "dev: mongodb on port 27018"` on top of the bad commit
- `operation terminating`, then, in under a minute, `Synced` `Healthy`
- two app pods, the crashing one gone, and a completed smoke test
- the newest history line: the revert's commit

**Why**

`git revert` adds a commit that undoes the bad one: the history keeps both, with who and why, and the fix goes through the same path as every other change (review, push, sync).

`terminate-op` stops the stuck sync of the bad commit.  
Without it, Argo CD keeps retrying that sync for a few minutes before it moves to the revert; the fix still arrives, just later.

---

## Step 5: What the button really does

**Do**

Try it on staging, with auto-sync switched off:

    argocd app set items-staging --sync-policy none
    argocd app history items-staging
    argocd app rollback items-staging 0
    argocd app get items-staging | grep -E 'Sync Status|Health Status'
    kubectl -n items-staging get deploy items -o jsonpath='{.spec.progressDeadlineSeconds}{"\n"}'

Now switch auto-sync back on:

    argocd app set items-staging --sync-policy automated --self-heal --auto-prune
    sleep 10
    kubectl -n items-staging get deploy items -o jsonpath='{.spec.progressDeadlineSeconds}{"\n"}'

**Expect**

- the rollback: `successfully synced`, then `OutOfSync from main`, `Healthy`
- `600`: the cluster is back at the commit before Step 1
- after auto-sync is back: `60` again, within seconds

**Why**

The rollback worked, and the result is a cluster that **does not match Git**, with nothing in Git saying so or why.  
The moment someone turns auto-sync back on, or another app change syncs, the rollback silently disappears, and the bug it was hiding comes back.  
The button is for an emergency while you write the revert, not instead of it.

---

## End of Lab 7: checkpoint

- [ ] `argocd app list`: both apps `Synced`, `Healthy`, `Auto-Prune`
- [ ] `git -C ../deploy-repo log --oneline | head -2` shows the revert on top of the bad commit
- [ ] `kubectl -n items-dev get pods` shows no crashing pod

## Cleanup

Keep everything for Lab 8.  
Stop the port-forward on 8080 (Ctrl-C); keep the one on 8443.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| Still `Progressing` after two minutes | Step 1 not synced: `kubectl -n items-dev get deploy items -o jsonpath='{.spec.progressDeadlineSeconds}'` |
| The revert takes minutes to arrive | The bad sync is still retrying: `argocd app terminate-op items-dev` |
| `git revert`: conflict | Another commit changed the same lines since: resolve it like any merge, or revert that one too |
| `rollback cannot be initiated when auto-sync is enabled` | Expected (Step 3) |
| Staging stays at `600` after auto-sync is back | `argocd app get items-staging --refresh` |

## Done when you can, without looking

- [ ] explain how an app can be Synced and Degraded at the same time
- [ ] explain why a bad rollout did not take the app down
- [ ] roll back with `git revert`, and get a stuck sync out of the way
- [ ] explain what `argocd app rollback` changes, and what it leaves out of date
- [ ] say when the rollback button is still acceptable

## Stretch ideas

- Make the bad release a bad image tag (`newTag: "9.9"`) instead: the pod is `ImagePullBackOff`, and Argo CD shows it the same way.
- Add `syncPolicy.retry` to `apps/items-dev.yaml` in Lab 6's folder with `limit: 1`: a failing sync gives up sooner, and the revert lands sooner.
- Protect `main` in Gitea (Settings > Branches) so that a commit to the deploy repo needs a pull request: the bad release would have needed a reviewer too.
