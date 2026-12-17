// GitOps fundamentals
window.Quiz.questionData.push({
  "id": "fundamentals",
  "title": "GitOps fundamentals",
  "short": "Fundamentals",
  "description": "The principles: desired state in Git, pulled and reconciled by an agent in the cluster.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Principles",
      "source": "README.md",
      "prompt": "Match each GitOps principle with what it means:",
      "pairs": [
        {
          "left": "Declarative",
          "right": "The system is described as the state it should be in, not the steps to get there"
        },
        {
          "left": "Versioned and immutable",
          "right": "The desired state is stored in Git: every change is a commit, with history"
        },
        {
          "left": "Pulled automatically",
          "right": "An agent fetches the desired state; nobody pushes it into the cluster"
        },
        {
          "left": "Continuously reconciled",
          "right": "The agent keeps comparing the cluster with Git and corrects the difference"
        }
      ],
      "explanation": "These are the four OpenGitOps principles. Argo CD implements the last two: its repo-server pulls, its application-controller reconciles."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Pull model",
      "source": "README.md",
      "prompt": "What is the main difference between push-based CD (a pipeline runs `kubectl apply`) and pull-based GitOps?",
      "options": [
        "In GitOps an agent inside the cluster pulls from Git, so the pipeline needs no cluster credentials",
        "GitOps deploys faster because it skips the build",
        "Push-based CD cannot use Kubernetes manifests",
        "GitOps needs no container registry"
      ],
      "correct": 0,
      "explanation": "With pull, the credentials to change the cluster stay inside the cluster. CI only builds and pushes images (Lab 10); a commit to the deploy repo is the deployment."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Repositories",
      "source": "01-local-platform/README.md",
      "prompt": "GitOps usually keeps two kinds of repository: the app repo (code, Dockerfile, tests) and the deploy repo (what runs where).",
      "correct": true,
      "explanation": "They change at different speeds and for different reasons, and the people allowed to change production are not the same as the people who change code."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Drift",
      "source": "06-sync-and-drift/README.md",
      "prompt": "Drift means the cluster differs from what Git describes, for example after a `kubectl scale` by hand.",
      "correct": true,
      "explanation": "Argo CD reports drift as `OutOfSync`; with self-heal it undoes it (Lab 6)."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Rollback",
      "source": "07-rollbacks-history/README.md",
      "prompt": "In GitOps, what is the normal way to undo a bad release?",
      "options": [
        "`git revert` of the bad commit, pushed like any other change",
        "`kubectl rollout undo` on the Deployment",
        "`helm rollback` to the previous revision",
        "Delete the Application and recreate it"
      ],
      "correct": 0,
      "explanation": "The fix travels the same path as every change: review, push, sync. Commands against the cluster would be undone by the next sync, or leave the cluster out of step with Git."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Tools",
      "source": "README.md",
      "prompt": "Which tool in these labs renders manifests from a template plus values?",
      "options": [
        "Helm",
        "Kustomize",
        "Argo Rollouts",
        "Sealed Secrets"
      ],
      "correct": 0,
      "explanation": "Helm templates (`{{ .Values.x }}`) plus values; Kustomize instead patches plain YAML with overlays. Argo CD can render both."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Tools",
      "source": "README.md",
      "prompt": "Match each tool with its job in these labs:",
      "pairs": [
        {
          "left": "Argo CD",
          "right": "Syncs the deploy repo into the clusters"
        },
        {
          "left": "Argo CD Image Updater",
          "right": "Commits newer image tags to the deploy repo"
        },
        {
          "left": "Argo Rollouts",
          "right": "Releases a new version step by step, as a canary"
        },
        {
          "left": "Sealed Secrets",
          "right": "Decrypts secrets that are stored encrypted in Git"
        },
        {
          "left": "Gitea",
          "right": "Hosts the deploy repo locally"
        },
        {
          "left": "kind",
          "right": "Runs Kubernetes clusters as Docker containers"
        }
      ],
      "explanation": "Each later lab adds one of these on top of the same deploy repo and the same app."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Promotion",
      "source": "12-multi-cluster/README.md",
      "prompt": "With GitOps, promoting a version to prod is a change to prod's folder in the deploy repo, and the merge of that pull request is the deployment.",
      "correct": true,
      "explanation": "Argo CD follows `main`; the pull request is the review. The history of prod is the Git log of one folder."
    }
  ]
});
