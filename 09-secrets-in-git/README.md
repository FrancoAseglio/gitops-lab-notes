# Lab 9: Secrets in Git, sealed

**Work from this directory:** `cd 09-secrets-in-git`

**Goal:** give dev's MongoDB real passwords, and keep them in the deploy repo without anyone being able to read them there.  
You see why a plain Kubernetes Secret must never go into Git, install the **Sealed Secrets** controller (with Argo CD, from its Helm chart), encrypt a Secret with the cluster's public key, and let the controller decrypt it inside the cluster.  
A Kustomize **component** switches MongoDB authentication on for dev.

**Starting state:** Lab 8: `root`, the ApplicationSet `items`, and `items-dev`, `items-staging`, `items-prod`, all `Synced` `Healthy`; the Argo CD port-forward on 8443.  
**Ending state:** the Sealed Secrets controller in `kube-system`; dev's MongoDB with a root user and an app user `items`, both passwords in a SealedSecret in the deploy repo; dev's database reset (empty).

| File | What it is |
|---|---|
| `deploy-changes/apps/sealed-secrets.yaml` | An Application for the controller: a Helm chart from a Helm repository |
| `deploy-changes/items/components/mongo-auth/kustomization.yaml` | The component: patches, sync waves, the init script's ConfigMap |
| `deploy-changes/items/components/mongo-auth/mongodb-auth.yaml` | MongoDB with a root user and the init script |
| `deploy-changes/items/components/mongo-auth/app-auth.yaml` | The app logs in as `items` |
| `deploy-changes/items/components/mongo-auth/create-app-user.js` | Creates `items`, with `readWrite` on the app's database only |

---

## Golden rule

**Git is forever.**  
A password committed once is in every clone and every backup of the repo, even after you delete the file.  
Only ciphertext goes into Git.

## Prerequisites

    brew install kubeseal
    kubeseal --version          # 0.41 or later

---

## Starting checks

    git -C ../deploy-repo pull
    argocd app list                                  # root, items-dev, items-staging, items-prod
    kubectl -n kube-system get deploy sealed-secrets-controller     # NotFound

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Lab 8, Bootstrap and Steps 1 to 4.

---

## Step 1: Why not a plain Secret

**Do**

    kubectl create secret generic demo --from-literal=password=s3cret \
      --dry-run=client -o yaml
    kubectl create secret generic demo --from-literal=password=s3cret \
      --dry-run=client -o jsonpath='{.data.password}' | base64 -d; echo

**Expect**

- `data: password: czNjcmV0`
- `s3cret`

**Why**

A Secret's `data` is **base64**: an encoding, not encryption.  
Anyone who can read the file can read the password, and in Git "anyone" means everyone with access to the repo, forever.  
Kubernetes protects Secrets in the cluster (RBAC, encryption at rest); nothing protects them in Git.

---

## Step 2: The controller, from a Helm chart

**Do**

Read `deploy-changes/apps/sealed-secrets.yaml`.  
Then:

    cp deploy-changes/apps/sealed-secrets.yaml ../deploy-repo/apps/
    cd ../deploy-repo && git add apps && git commit -m "apps: sealed-secrets controller" && git push && cd -
    argocd app list                  # repeat until sealed-secrets appears
    argocd app wait sealed-secrets --health --sync
    kubectl -n kube-system get deploy sealed-secrets-controller
    kubectl -n kube-system get secret -l sealedsecrets.bitnami.com/sealed-secrets-key

**Expect**

- `sealed-secrets` `Synced to 2.22.0`, `Healthy`
- the controller `1/1`, image `bitnami/sealed-secrets-controller:0.41.2`
- one Secret `sealed-secrets-key...`, type `kubernetes.io/tls`: the controller's key pair, generated at its first start

**Why**

Platform components belong in Git like the app: this Application's source is a **Helm repository** (`chart:` and a version instead of `path:`), and Argo CD runs `helm template` with the values in the file.  
`fullnameOverride` gives the controller the name `kubeseal` looks for.

The key pair is the heart of it: the **public** key encrypts, anyone may have it; the **private** key decrypts, and never leaves the cluster.

---

## Step 3: Seal a Secret

**Do**

Fetch the public key; it is safe to commit:

    kubeseal --fetch-cert > ../deploy-repo/pub-cert.pem
    head -1 ../deploy-repo/pub-cert.pem

Make dev's two passwords, and seal them without ever writing them to a file:

    kubectl create secret generic items-mongodb-auth -n items-dev \
      --from-literal=root-password="$(openssl rand -base64 18)" \
      --from-literal=app-password="$(openssl rand -base64 18)" \
      --dry-run=client -o yaml \
      | kubeseal --cert ../deploy-repo/pub-cert.pem -o yaml \
      > ../deploy-repo/items/overlays/dev/mongodb-auth.sealed.yaml
    cat ../deploy-repo/items/overlays/dev/mongodb-auth.sealed.yaml

**Expect**

- `-----BEGIN CERTIFICATE-----`
- a `SealedSecret` named `items-mongodb-auth` in `items-dev`, with `encryptedData:` holding two long ciphertexts (`root-password`, `app-password`), and a `template:` for the Secret it will make

**Why**

`kubectl create ... --dry-run=client -o yaml` builds the Secret in memory; `kubeseal` encrypts each value with the public key and prints a SealedSecret.  
The plaintext existed only in the pipe.  
Nobody can decrypt the file, not even you: only the controller in this cluster can.

The name and namespace are part of the encryption: this SealedSecret can only become the Secret `items-mongodb-auth` in `items-dev` (Step 5).

---

## Step 4: MongoDB with authentication, in dev

**Do**

Read the four files of `deploy-changes/items/components/mongo-auth/`.  
Then copy the component, and switch it on in dev's overlay:

    mkdir -p ../deploy-repo/items/components
    cp -R deploy-changes/items/components/mongo-auth ../deploy-repo/items/components/

In `../deploy-repo/items/overlays/dev/kustomization.yaml`, add `- mongodb-auth.sealed.yaml` under `resources:`, and before `images:`:

    components:
      - ../../components/mongo-auth

Check, commit, push:

    cd ../deploy-repo
    kubectl kustomize items/overlays/dev | grep -E '^kind:|sync-wave'
    git add -A . && git commit -m "dev: mongodb with authentication, sealed passwords" && git push
    cd -

**Expect**

- the render: a `SealedSecret`, the new ConfigMap `items-mongodb-init-<hash>`, and `sync-wave: "-1"` on the SealedSecret, both ConfigMaps, and MongoDB

**Why**

A **component** is a piece of Kustomize an overlay opts into: the same `mongo-auth` could later be switched on in staging with one line.  
It patches MongoDB (root user and password from the Secret, the init script mounted) and the app (user `items`, password from the Secret).

The waves matter: Lab 6 put MongoDB in wave `-1`, and Argo CD waits for a wave to be healthy before it applies the next.  
If MongoDB's ConfigMaps and Secret stayed in wave `0`, MongoDB would wait for them forever, and the sync with it.

---

## Step 5: Reset dev's database, and check

**Do**

MongoDB creates users only when it starts on an **empty** data folder: dev's has data and no users.  
Reset it (dev's items are lost):

    argocd app wait items-dev --sync
    kubectl -n items-dev delete pvc data-items-mongodb-0 --wait=false
    kubectl -n items-dev delete pod items-mongodb-0
    kubectl -n items-dev rollout status sts/items-mongodb
    kubectl -n items-dev rollout restart deploy/items
    kubectl -n items-dev rollout status deploy/items
    argocd app wait items-dev --health --sync --operation

Then check each part:

    kubectl -n items-dev get sealedsecret,secret items-mongodb-auth
    kubectl -n items-dev logs items-mongodb-0 | grep -o 'user "items" created on [a-z0-9]*'
    kubectl -n items-dev logs deploy/items | grep Connected
    kubectl -n items-dev exec items-mongodb-0 -- mongosh devdb2 --quiet \
      --eval 'db.items.find().toArray()'

The app user cannot leave its database:

    P=$(kubectl -n items-dev get secret items-mongodb-auth -o jsonpath='{.data.app-password}' | base64 -d)
    kubectl -n items-dev exec items-mongodb-0 -- mongosh admin --quiet \
      -u items -p "$P" --authenticationDatabase devdb2 --eval 'db.getUsers()'

**Expect**

- the SealedSecret, and the Secret it made (`Opaque`, 2 keys)
- `user "items" created on devdb2`
- `Connected to MongoDB database: devdb2`
- without a user: `MongoServerError: Command find requires authentication`
- as `items` on `admin`: `MongoServerError: not authorized on admin ...`

**Why**

The controller decrypted the SealedSecret into a normal Secret, which the pods read like any other.  
Git has the ciphertext; the cluster has the password; your terminal had it only for the moment of the pipe in Step 3, and here again because you are a cluster admin who asked for it.

The restart matters: a pod reads `secretKeyRef` variables **once, when it starts**.  
Pods that started before the new MongoDB (or before a password change) keep the old value and fail to log in until they are replaced.  
Argo CD does not restart them, because nothing in the Deployment changed; the `restartedAt` annotation the restart adds is not a field Git sets, so self-heal leaves it alone (Lab 6, Step 3).

---

## Step 6: Sealed for one place, and the key that matters

**Do**

Try to use dev's SealedSecret in staging:

    sed 's/namespace: items-dev/namespace: items-staging/' \
      ../deploy-repo/items/overlays/dev/mongodb-auth.sealed.yaml | kubectl apply -f -
    kubectl -n items-staging get sealedsecret items-mongodb-auth \
      -o jsonpath='{.status.conditions[0].message}{"\n"}'
    kubectl -n items-staging get secret items-mongodb-auth
    kubectl -n items-staging delete sealedsecret items-mongodb-auth

Then look at what would be lost with the cluster:

    kubectl -n kube-system get secret -l sealedsecrets.bitnami.com/sealed-secrets-key -o name

**Expect**

- the condition: `no key could decrypt secret` (with the reason); no Secret `items-mongodb-auth` in staging
- one `secret/sealed-secrets-key...`

**Why**

The namespace and name are mixed into the encryption, so a SealedSecret copied elsewhere is useless: someone who can commit to staging's folder cannot reuse dev's (or prod's) passwords.

The private key exists only in that Secret.  
Lose the cluster without a backup, and every SealedSecret in Git becomes unreadable: you would have to create every password again.  
Back it up (`kubectl -n kube-system get secret -l sealedsecrets.bitnami.com/sealed-secrets-key -o yaml`) somewhere safe that is **not** Git, such as a password manager or a vault.

---

## End of Lab 9: checkpoint

- [ ] `argocd app list` shows `sealed-secrets` `Synced` `Healthy`
- [ ] `items-dev` is `Synced` `Healthy`, and its app logs `Connected` as `items`
- [ ] `grep -r password ../deploy-repo` finds key names and ciphertext, no password

## Cleanup

Keep everything for Lab 10.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `kubeseal: cannot fetch certificate` | The controller's name or namespace: `kubectl -n kube-system get svc sealed-secrets-controller` |
| `items-dev` stuck `Progressing`, MongoDB `ContainerCreating`, `configmap ... not found` | A ConfigMap or the Secret is in a later sync wave than MongoDB: the component's wave patches |
| The app logs `Authentication failed`, smoke test fails with `500` | MongoDB kept its old data and has no `items` user (Step 5's reset), or the app pods started with an older password: `kubectl -n items-dev rollout restart deploy/items` |
| SealedSecret condition `no key could decrypt secret` | Sealed for another namespace or name, or with another cluster's certificate |
| `Resource "items-mongodb-auth" already exists and is not managed by SealedSecret` | A Secret of that name was made by hand: delete it, the controller then creates its own |
| Argo CD `ComparisonError ... not a valid chart repository` | The chart's `repoURL` (it moved to `https://bitnami.github.io/sealed-secrets`) |

## Done when you can, without looking

- [ ] explain why base64 is not protection, and why Git makes it worse
- [ ] install a component from a Helm repository with an Application
- [ ] seal a Secret without the plaintext ever touching a file
- [ ] explain what is bound into the encryption, and why
- [ ] write a Kustomize component, and switch it on in one overlay
- [ ] say what must be backed up, and where it must not go

## Stretch ideas

- **Rotate** a password: seal new values over the same file, push, and find out why MongoDB does not care (the users already exist).  
  What would a real rotation need?
- Try **SOPS with age** instead (`brew install sops age`): the encrypted file keeps its keys readable and only the values encrypted, and Argo CD needs a plugin (or KSOPS) to decrypt.
- Switch the component on in staging: seal a new Secret for `items-staging`, add two lines to its overlay, and reset staging's database.
