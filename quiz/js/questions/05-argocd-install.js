// Lab 5: Argo CD
window.Quiz.questionData.push({
  "id": "argocd-install",
  "title": "Lab 5: Argo CD",
  "short": "Argo CD",
  "description": "Install, log in, repository credentials, the first Application, sync and health.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Architecture",
      "source": "05-argocd-install/README.md",
      "prompt": "Match each Argo CD component with its job:",
      "pairs": [
        {
          "left": "repo-server",
          "right": "Clones Git and renders manifests (kustomize build, helm template)"
        },
        {
          "left": "application-controller",
          "right": "Compares rendered manifests with the cluster and syncs"
        },
        {
          "left": "server",
          "right": "The API, UI and CLI endpoint"
        },
        {
          "left": "applicationset-controller",
          "right": "Generates Applications from templates"
        }
      ],
      "explanation": "Argo CD is itself a set of Kubernetes objects, installed in the namespace `argocd`."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Install",
      "source": "05-argocd-install/README.md",
      "prompt": "Why is Argo CD installed with `kubectl apply -k argocd --server-side`?",
      "options": [
        "Its CRDs are too big for client-side apply's last-applied annotation",
        "Server-side apply is faster",
        "It skips RBAC checks",
        "kustomize requires it"
      ],
      "correct": 0,
      "explanation": "Client-side apply keeps a copy of each object in an annotation; Argo CD's CRDs exceed its size limit."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Login",
      "source": "05-argocd-install/README.md",
      "prompt": "Read the generated admin password.",
      "placeholder": "kubectl ...",
      "acceptedAnswers": [
        "kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d",
        "kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath=\"{.data.password}\" | base64 -d",
        "kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 --decode",
        "argocd admin initial-password -n argocd"
      ],
      "canonicalAnswer": "kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d",
      "explanation": "Argo CD generates it at install. `argocd admin initial-password` prints the same value."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Repositories",
      "source": "05-argocd-install/README.md",
      "prompt": "What does `argocd repo add ... --username ... --password ...` create?",
      "options": [
        "A Secret in `argocd` with the label `argocd.argoproj.io/secret-type: repository`",
        "A ConfigMap entry in argocd-cm",
        "A file in the repo-server pod",
        "A deploy key in Gitea"
      ],
      "correct": 0,
      "explanation": "You could apply the same Secret as YAML. It must never be committed in plain text (Lab 9)."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Application",
      "source": "05-argocd-install/apps/items-dev.yaml",
      "prompt": "Match each part of an Application with what it says:",
      "pairs": [
        {
          "left": "source",
          "right": "Repo, revision and path to render"
        },
        {
          "left": "destination",
          "right": "Cluster and namespace to deploy to"
        },
        {
          "left": "project",
          "right": "Who may deploy what, where"
        },
        {
          "left": "syncPolicy",
          "right": "Whether syncs happen by themselves"
        }
      ],
      "explanation": "The project `default` allows everything; Lab 12 restricts it."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Status",
      "source": "05-argocd-install/README.md",
      "prompt": "An Application can be `Synced` and `Degraded` at the same time.",
      "correct": true,
      "explanation": "Sync status compares Git with the cluster; health looks at the objects themselves. Lab 7 shows exactly this."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Status",
      "source": "05-argocd-install/README.md",
      "prompt": "Right after you apply a manual-sync Application for a new namespace, what does `argocd app get` show?",
      "options": [
        "`OutOfSync` and `Missing`",
        "`Synced` and `Healthy`",
        "`Unknown` and `Progressing`",
        "`Synced` and `Missing`"
      ],
      "correct": 0,
      "explanation": "Nothing is deployed yet: every object is `OutOfSync` `Missing` until you sync."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "argocd CLI",
      "source": "05-argocd-install/README.md",
      "prompt": "Deploy what Git says for the Application `items-dev` now.",
      "placeholder": "argocd ...",
      "acceptedAnswers": [
        "argocd app sync items-dev"
      ],
      "canonicalAnswer": "argocd app sync items-dev",
      "explanation": "With a manual sync policy, Argo CD only reports differences; a person reviews `argocd app diff` and syncs."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Polling",
      "source": "05-argocd-install/argocd/argocd-cm.yaml",
      "prompt": "How often does this lab's Argo CD check Git for new commits?",
      "options": [
        "Every 30 seconds (`timeout.reconciliation: 30s`)",
        "Every 3 minutes, the default",
        "Only on webhooks",
        "Every second"
      ],
      "correct": 0,
      "explanation": "The patch shortens the default 120–180 s poll. `argocd app get --refresh` checks right away."
    },
    {
      "type": "artifact",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Application",
      "source": "05-argocd-install/apps/items-dev.yaml",
      "prompt": "Write an Argo CD Application `items-dev` (namespace `argocd`, project `default`) that deploys `items/overlays/dev` from `http://gitops-gitea:3000/gitops/deploy.git` at `main` to namespace `items-dev` of the cluster Argo CD runs in.",
      "placeholder": "# Write the YAML here",
      "checks": [
        {
          "label": "Is an Application",
          "pattern": "^kind:\\s*Application\\s*$"
        },
        {
          "label": "In the argocd namespace",
          "pattern": "namespace:\\s*argocd"
        },
        {
          "label": "The repo URL",
          "pattern": "repoURL:\\s*[\"']?http://gitops-gitea:3000/gitops/deploy\\.git"
        },
        {
          "label": "The path",
          "pattern": "path:\\s*[\"']?items/overlays/dev"
        },
        {
          "label": "The revision",
          "pattern": "targetRevision:\\s*[\"']?main"
        },
        {
          "label": "The in-cluster server",
          "pattern": "server:\\s*[\"']?https://kubernetes\\.default\\.svc"
        },
        {
          "label": "The destination namespace",
          "pattern": "namespace:\\s*items-dev"
        }
      ],
      "canonicalAnswer": "apiVersion: argoproj.io/v1alpha1\nkind: Application\nmetadata:\n  name: items-dev\n  namespace: argocd\nspec:\n  project: default\n  source:\n    repoURL: http://gitops-gitea:3000/gitops/deploy.git\n    targetRevision: main\n    path: items/overlays/dev\n  destination:\n    server: https://kubernetes.default.svc\n    namespace: items-dev",
      "explanation": "Without `syncPolicy`, sync is manual. `https://kubernetes.default.svc` is the cluster Argo CD runs in."
    }
  ]
});
