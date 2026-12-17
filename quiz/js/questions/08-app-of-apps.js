// Lab 8: App of apps and ApplicationSets
window.Quiz.questionData.push({
  "id": "app-of-apps",
  "title": "Lab 8: App of apps and ApplicationSets",
  "short": "AppSets",
  "description": "Applications in Git, a root app, the git directory generator, finalizers.",
  "questions": [
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "App of apps",
      "source": "08-app-of-apps/README.md",
      "prompt": "An Application can deploy other Applications, because an Application is a Kubernetes object.",
      "correct": true,
      "explanation": "`root` points at `apps/`; changing an Application is then a commit, reviewed like everything else."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Adoption",
      "source": "08-app-of-apps/README.md",
      "prompt": "When `root` first synced, `items-dev` and `items-staging` already existed. What happened?",
      "options": [
        "root found identical objects in Git and took them over; nothing was redeployed",
        "They were deleted and recreated",
        "root failed with \"already exists\"",
        "Two copies of each app now exist"
      ],
      "correct": 0,
      "explanation": "Apply is idempotent: same name, same content, no change."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Generators",
      "source": "08-app-of-apps/deploy-changes/apps/items.yaml",
      "prompt": "With the git directory generator on `items/overlays/*`, what is `{{ .path.basename }}` for the folder `items/overlays/staging`?",
      "options": [
        "staging",
        "items/overlays/staging",
        "overlays",
        "items-staging"
      ],
      "correct": 0,
      "explanation": "`.path.path` is the full path; the template builds `items-{{ .path.basename }}` as the name and namespace."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Generators",
      "source": "08-app-of-apps/README.md",
      "prompt": "Match each ApplicationSet generator with what it produces one Application per:",
      "pairs": [
        {
          "left": "git directories",
          "right": "Folder in a repo matching a pattern"
        },
        {
          "left": "list",
          "right": "Element of a fixed list in the ApplicationSet"
        },
        {
          "left": "clusters",
          "right": "Cluster Argo CD knows, optionally by label"
        },
        {
          "left": "pullRequest",
          "right": "Open pull request"
        }
      ],
      "explanation": "Lab 12 mentions the clusters generator for a fleet of prod clusters."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Finalizer",
      "source": "08-app-of-apps/README.md",
      "prompt": "The ApplicationSet's Applications carry `resources-finalizer.argocd.argoproj.io`, so deleting one of them deletes what it deployed.",
      "correct": true,
      "explanation": "Removing a folder therefore deletes its namespace, data included. `preserveResourcesOnDeletion: true` is the safety catch for prod."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Handover",
      "source": "08-app-of-apps/README.md",
      "prompt": "Swapping three Applications for the ApplicationSet restarted no pods. Why?",
      "options": [
        "The old Applications had no finalizer, so pruning them left their objects; the new ones with the same names adopted them",
        "Argo CD pauses pods during a swap",
        "The ApplicationSet copies the old Applications",
        "Prune was off"
      ],
      "correct": 0,
      "explanation": "A detail that matters: with the finalizer, pruning the old ones would have deleted everything."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Requeue",
      "source": "08-app-of-apps/deploy-changes/apps/items.yaml",
      "prompt": "Why does the lab set `requeueAfterSeconds: 30` on the git generator?",
      "options": [
        "The default is 3 minutes, so new folders would take long to become apps",
        "To avoid Gitea rate limits",
        "It is required with goTemplate",
        "To match the sync timeout"
      ],
      "correct": 0,
      "explanation": "A webhook from the Git server is the production answer."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Environments",
      "source": "08-app-of-apps/README.md",
      "prompt": "After the ApplicationSet, a new environment is a new folder under `items/overlays/`, and nothing else.",
      "correct": true,
      "explanation": "The qa folder became `items-qa` within a minute; `git rm -r` of it deleted the namespace."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "assessmentArea": "artifact-application",
      "category": "ApplicationSet",
      "source": "08-app-of-apps/deploy-changes/apps/items.yaml",
      "prompt": "Write an ApplicationSet `items` in `argocd` that creates one Application `items-<folder>` per folder in `items/overlays/*` of `http://gitops-gitea:3000/gitops/deploy.git`, deploying to namespace `items-<folder>` in the local cluster with Go templates.",
      "placeholder": "# Write the YAML here",
      "checks": [
        {
          "label": "Is an ApplicationSet",
          "pattern": "^kind:\\s*ApplicationSet"
        },
        {
          "label": "Go templates on",
          "pattern": "goTemplate:\\s*true"
        },
        {
          "label": "A git directory generator",
          "pattern": "-\\s*git:[\\s\\S]*directories:"
        },
        {
          "label": "The folder pattern",
          "pattern": "path:\\s*[\"']?items/overlays/\\*"
        },
        {
          "label": "Name from the basename",
          "pattern": "name:\\s*[\"']?items-\\{\\{\\s*\\.path\\.basename\\s*\\}\\}"
        },
        {
          "label": "Source path from the folder",
          "pattern": "path:\\s*[\"']?\\{\\{\\s*\\.path\\.path\\s*\\}\\}"
        },
        {
          "label": "Namespace from the basename",
          "pattern": "namespace:\\s*[\"']?items-\\{\\{\\s*\\.path\\.basename\\s*\\}\\}"
        }
      ],
      "canonicalAnswer": "apiVersion: argoproj.io/v1alpha1\nkind: ApplicationSet\nmetadata:\n  name: items\n  namespace: argocd\nspec:\n  goTemplate: true\n  generators:\n    - git:\n        repoURL: http://gitops-gitea:3000/gitops/deploy.git\n        revision: main\n        directories:\n          - path: items/overlays/*\n  template:\n    metadata:\n      name: \"items-{{ .path.basename }}\"\n    spec:\n      project: default\n      source:\n        repoURL: http://gitops-gitea:3000/gitops/deploy.git\n        targetRevision: main\n        path: \"{{ .path.path }}\"\n      destination:\n        server: https://kubernetes.default.svc\n        namespace: \"items-{{ .path.basename }}\"",
      "explanation": "Quote template values: YAML would read a bare `{{` as the start of a map."
    }
  ]
});
