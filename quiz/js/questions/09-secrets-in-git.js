// Lab 9: Secrets in Git
window.Quiz.questionData.push({
  "id": "secrets-in-git",
  "title": "Lab 9: Secrets in Git",
  "short": "Secrets",
  "description": "Why base64 is not protection, Sealed Secrets, Kustomize components.",
  "questions": [
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Secrets",
      "source": "09-secrets-in-git/README.md",
      "prompt": "A Kubernetes Secret's `data` is encrypted, so committing the YAML to a private repo is safe.",
      "correct": false,
      "explanation": "It is base64, an encoding: `base64 -d` reads it. In Git, a committed password stays in every clone and backup forever."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Sealed Secrets",
      "source": "09-secrets-in-git/README.md",
      "prompt": "Which key does `kubeseal` use, and which one decrypts?",
      "options": [
        "kubeseal encrypts with the public key; only the controller's private key in the cluster decrypts",
        "Both use the same shared password",
        "kubeseal uses your SSH key; Argo CD decrypts",
        "The private key encrypts; anyone can decrypt with the public key"
      ],
      "correct": 0,
      "explanation": "The public certificate is safe to commit (`kubeseal --fetch-cert`); the private key never leaves the cluster."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "kubeseal",
      "source": "09-secrets-in-git/README.md",
      "prompt": "Seal the Secret YAML coming in on stdin with the certificate `pub-cert.pem`, as YAML.",
      "placeholder": "kubeseal ...",
      "acceptedAnswers": [
        "kubeseal --cert pub-cert.pem -o yaml",
        "kubeseal -o yaml --cert pub-cert.pem",
        "kubeseal --cert pub-cert.pem --format yaml",
        "kubeseal --format yaml --cert pub-cert.pem"
      ],
      "canonicalAnswer": "kubeseal --cert pub-cert.pem -o yaml",
      "explanation": "Piped from `kubectl create secret generic ... --dry-run=client -o yaml`, the plaintext never touches a file."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Scope",
      "source": "09-secrets-in-git/README.md",
      "prompt": "You copy dev's SealedSecret into `items-staging`. What happens?",
      "options": [
        "It cannot be decrypted: the namespace and name are part of the encryption",
        "Staging gets the same passwords",
        "The controller re-encrypts it for staging",
        "kubectl refuses to apply it"
      ],
      "correct": 0,
      "explanation": "Someone who can commit to staging's folder cannot reuse dev's or prod's secrets."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Backup",
      "source": "09-secrets-in-git/README.md",
      "prompt": "If the cluster is lost without a backup of the controller's key, every SealedSecret in Git becomes unreadable.",
      "correct": true,
      "explanation": "Back up the `sealed-secrets-key` Secret from `kube-system` somewhere safe that is not Git."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Helm source",
      "source": "09-secrets-in-git/deploy-changes/apps/sealed-secrets.yaml",
      "prompt": "The controller's Application has `chart: sealed-secrets` and `targetRevision: 2.22.0` instead of `path:`. What is its source?",
      "options": [
        "A Helm repository: Argo CD runs helm template on that chart version",
        "A folder in the deploy repo",
        "An OCI image of the controller",
        "The GitHub releases page"
      ],
      "correct": 0,
      "explanation": "Platform components belong in Git like the app; values go in `helm.valuesObject`."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Components",
      "source": "09-secrets-in-git/README.md",
      "prompt": "A Kustomize `Component` is a reusable piece of configuration an overlay opts into with `components:`.",
      "correct": true,
      "explanation": "The same `mongo-auth` component could be switched on in staging with one line."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Waves",
      "source": "09-secrets-in-git/README.md",
      "prompt": "Why does the component put the ConfigMaps and the SealedSecret in sync wave `-1`?",
      "options": [
        "MongoDB is in wave -1 and needs them; Argo CD waits for wave -1 to be healthy before applying wave 0",
        "Secrets must always be applied last",
        "To keep them from being pruned",
        "Wave -1 objects are encrypted"
      ],
      "correct": 0,
      "explanation": "Left in wave 0, MongoDB would wait for its ConfigMap forever, `ContainerCreating`, and the sync with it."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "MongoDB",
      "source": "09-secrets-in-git/README.md",
      "prompt": "After adding authentication, dev's app logs `Authentication failed`. What is the likely cause?",
      "options": [
        "MongoDB kept its old data folder, and creates users only on an empty one",
        "The SealedSecret is not decrypted yet",
        "The app needs a restart",
        "MONGO_DB is wrong"
      ],
      "correct": 0,
      "explanation": "The lab resets dev's database: delete the PVC and the pod."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Secrets",
      "source": "09-secrets-in-git/README.md",
      "prompt": "If a plain Secret named `items-mongodb-auth` already exists, the controller overwrites it with the decrypted SealedSecret.",
      "correct": false,
      "explanation": "It refuses: `already exists and is not managed by SealedSecret`. Delete the hand-made Secret first."
    }
  ]
});
