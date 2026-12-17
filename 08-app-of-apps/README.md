# Lab 8: Many apps: app of apps, and ApplicationSets

**Work from this directory:** `cd 08-app-of-apps`

**Goal:** stop applying Applications by hand.  
The Applications move into the deploy repo, and one **root** Application deploys them (**app of apps**): a new environment is a new file in Git.  
Then one **ApplicationSet** replaces the files: it generates an Application for every folder in `items/overlays/`, so a new environment is a new folder, and removing the folder removes the environment.

**Starting state:** Lab 7: `items-dev` and `items-staging` automated, both `Synced` `Healthy`; the Argo CD port-forward on 8443.  
**Ending state:** the Application `root` (applied by hand, the last one), which deploys the ApplicationSet `items`, which generates `items-dev`, `items-staging` and `items-prod`.  
Prod running with three app pods.

| File | What it is |
|---|---|
| `root.yaml` | The root Application: deploys the folder `apps/` of the deploy repo |
| `deploy-changes/apps/items.yaml` | The ApplicationSet: one Application per overlay folder |

---

## Golden rule

**Bootstrap once, then only Git.**  
One object is applied by hand, the root; everything else, including the Applications themselves, comes from the deploy repo.

## Prerequisites

    argocd app list      # items-dev, items-staging: Synced, Healthy

---

## Starting checks

    ls ../deploy-repo                 # items/ and README.md, no apps/ yet

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Lab 7, Bootstrap and Steps 1 to 5.

---

## Step 1: The Applications, in Git

**Do**

    mkdir ../deploy-repo/apps
    cp ../06-sync-and-drift/apps/items-dev.yaml ../06-sync-and-drift/apps/items-staging.yaml ../deploy-repo/apps/
    cd ../deploy-repo && git add apps && git commit -m "apps: the Applications, in Git" && git push && cd -

Then read `root.yaml`, and apply it:

    kubectl apply -f root.yaml
    argocd app wait root --health --sync
    argocd app get root | sed -n '/^GROUP/,$p'

**Expect**

- `root` `Synced` `Healthy`, with two objects: the Applications `items-dev` and `items-staging`, `configured`
- the UI: `root` is a card next to the others, and its tree shows the two Applications

**Why**

An Application is a Kubernetes object like any other, so an Application can deploy Applications.  
The two already existed (you applied them in Lab 6); `root` found identical ones in Git and took them over, so nothing was redeployed.  
From now on, changing an Application's settings is a commit to `apps/`, reviewed like everything else.

---

## Step 2: Add prod with a file

**Do**

    cd ../deploy-repo
    sed 's/staging/prod/g' apps/items-staging.yaml > apps/items-prod.yaml
    git add apps && git commit -m "apps: prod" && git push
    cd -
    argocd app list            # repeat until items-prod appears
    argocd app wait items-prod --health --sync --operation
    kubectl -n items-prod get pods

**Expect**

- within about a minute: `items-prod` in the list, then `Synced` `Healthy`
- three app pods (prod's overlay), MongoDB, and a completed smoke test

**Why**

Nobody ran a command against the cluster to create prod: a file in Git did it, through `root`.  
Prod runs `1.0` (its overlay) while dev and staging run `1.1`: each Application deploys its own overlay.

Three almost identical files are a smell, though.  
Step 3 replaces them with a generator.

---

## Step 3: An ApplicationSet

**Do**

Read `deploy-changes/apps/items.yaml`.  
Then swap the three files for it:

    cd ../deploy-repo
    git rm apps/items-dev.yaml apps/items-staging.yaml apps/items-prod.yaml
    mkdir -p apps          # git rm removed the empty folder
    cp ../08-app-of-apps/deploy-changes/apps/items.yaml apps/
    git add apps && git commit -m "apps: one ApplicationSet instead of three Applications" && git push
    cd -

Wait a minute, then:

    argocd app get root | sed -n '/^GROUP/,$p'
    kubectl -n argocd get applications \
      -o custom-columns='NAME:.metadata.name,OWNER:.metadata.ownerReferences[0].kind,FINALIZERS:.metadata.finalizers'
    kubectl get pods -A -l app.kubernetes.io/part-of=items

**Expect**

- `root`: the three Applications `Pruned`, the ApplicationSet `items` `created`
- `items-dev`, `items-staging`, `items-prod` again, now with owner `ApplicationSet` and the finalizer `resources-finalizer.argocd.argoproj.io`
- the same pods as before, not restarted

**Why**

The **git directory generator** lists the folders matching `items/overlays/*` and fills the template once per folder: `{{ .path.basename }}` is `dev`, `staging`, `prod`.  
Other generators take a fixed list, the clusters Argo CD knows (Lab 12), or pull requests.

The handover was safe because of a detail.  
`root` pruned the old Applications, and they had no finalizer, so their objects stayed.  
The ApplicationSet created Applications with the same names, which found their objects already in place.  
The new ones **do** carry the finalizer: from now on, deleting one of them deletes what it deployed (Step 4).

---

## Step 4: A folder is an environment

**Do**

Make a `qa` environment, a copy of dev:

    cd ../deploy-repo
    cp -R items/overlays/dev items/overlays/qa
    sed -i '' 's/items-dev/items-qa/; s/env: dev/env: qa/' items/overlays/qa/*.yaml
    kubectl kustomize items/overlays/qa | grep -E 'namespace: |env:' | sort | uniq -c
    git add items && git commit -m "qa: a new environment" && git push
    cd -
    argocd app list           # repeat until items-qa appears, up to a minute
    argocd app wait items-qa --health --sync --operation

Then remove it:

    cd ../deploy-repo && git rm -r items/overlays/qa && git commit -m "qa: removed" && git push && cd -
    kubectl get ns items-qa -w      # Ctrl-C when it is gone

**Expect**

- the render: every object in `items-qa`, every label `env: qa`
- `items-qa` appears and becomes `Healthy` with its own MongoDB
- after the removal: the namespace `Terminating`, then gone, within about a minute; `argocd app list` without `items-qa`

**Why**

The generator checks Git every 30 seconds (`requeueAfterSeconds`; the default, 3 minutes, is why the first try in a real setup feels slow).  
A new folder became an Application, and a removed folder deleted it; the finalizer then deleted the namespace and everything in it.  
That is the power and the danger of an ApplicationSet: a careless `git rm` of a prod folder would do the same.  
Lab 12 adds projects and policies against it; `syncPolicy.preserveResourcesOnDeletion: true` on the ApplicationSet is the safety catch for prod.

---

## End of Lab 8: checkpoint

- [ ] `argocd app list` shows `root`, `items-dev`, `items-staging`, `items-prod`, all `Synced` `Healthy`
- [ ] `kubectl -n argocd get applicationset items` exists
- [ ] `ls ../deploy-repo/apps` shows only `items.yaml`

## Cleanup

Keep everything: Labs 9 to 12 build on it.  
To stop for the day, stop the port-forward and `docker stop gitops-control-plane gitops-registry gitops-gitea`.

To remove all the apps and what they deployed (in this order: the ApplicationSet's finalizers delete the namespaces):

    kubectl -n argocd delete applicationset items
    kubectl delete -f root.yaml

---

## Troubleshooting

| Symptom | Check |
|---|---|
| A new folder gives no app after a minute | The generator's path pattern, and `kubectl -n argocd describe applicationset items` (events, conditions) |
| The ApplicationSet reports an error about a missing key | A typo in a `{{ .path... }}` field: `missingkey=error` makes it fail loudly instead of rendering an empty name |
| Two Applications fight over the same objects | Two sources produce the same Application name: an old file in `apps/` and the generator |
| Deleting an app left its pods running | It had no finalizer: delete the objects, or use `argocd app delete` |
| `root` does not list `items-dev` and the others | Expected: `root` owns only the ApplicationSet; the ApplicationSet owns the apps |

## Done when you can, without looking

- [ ] explain the app-of-apps pattern, and what stays applied by hand
- [ ] add an environment with a file, then with a folder
- [ ] write an ApplicationSet with a git directory generator
- [ ] explain what the resources finalizer changes when an Application is deleted
- [ ] explain why the handover in Step 3 did not restart anything
- [ ] name the risk of a folder-based generator, and one safety catch

## Stretch ideas

- Replace the git generator with a **list** generator (`elements:` with `env` and `tag`), and move the image tag into the ApplicationSet.  
  Which one would you rather review in a pull request?
- Add `syncPolicy.preserveResourcesOnDeletion: true` to the ApplicationSet, make and delete a `qa` folder again, and see what stays.
- Put Argo CD's own install (`../05-argocd-install/argocd`) in the deploy repo with an Application: Argo CD then upgrades itself from Git.
