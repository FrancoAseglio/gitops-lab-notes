// Lab 12: Multi-cluster and promotion
window.Quiz.questionData.push({
  "id": "multi-cluster",
  "title": "Lab 12: Multi-cluster and promotion",
  "short": "Clusters",
  "description": "A prod cluster, projects, RBAC, promotion by pull request.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Clusters",
      "source": "12-multi-cluster/README.md",
      "prompt": "For Argo CD, what is a cluster it can deploy to?",
      "options": [
        "A Secret labelled `argocd.argoproj.io/secret-type: cluster` with an address, a CA and a token",
        "An entry in your kubeconfig",
        "An Application of kind Cluster",
        "A ConfigMap in kube-system"
      ],
      "correct": 0,
      "explanation": "Like a repository in Lab 5. `argocd cluster add` writes the same Secret."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Addressing",
      "source": "12-multi-cluster/README.md",
      "prompt": "Why is the prod cluster registered as `https://gitops-prod-control-plane:6443`, not the kubeconfig address?",
      "options": [
        "The kubeconfig's 127.0.0.1:<port> exists only on your Mac; Argo CD runs in the gitops cluster",
        "Port 6443 is faster",
        "kind forbids localhost",
        "TLS needs a hostname"
      ],
      "correct": 0,
      "explanation": "The node's container name resolves on the Docker network `kind`."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Guard rails",
      "source": "12-multi-cluster/README.md",
      "prompt": "Match each guard rail with what it limits:",
      "pairs": [
        {
          "left": "AppProject destinations",
          "right": "Which clusters and namespaces an Application may deploy to"
        },
        {
          "left": "AppProject sourceRepos",
          "right": "Which repos an Application may read"
        },
        {
          "left": "clusterResourceWhitelist",
          "right": "Which cluster-wide kinds an Application may create"
        },
        {
          "left": "RBAC policy.csv",
          "right": "What a person may do in Argo CD"
        }
      ],
      "explanation": "The project checks the Application whoever wrote it; RBAC checks the person."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Projects",
      "source": "12-multi-cluster/README.md",
      "prompt": "With the `prod` project, a dev overlay pointed at the prod cluster by a typo is refused.",
      "correct": true,
      "explanation": "The Application fails with `InvalidSpecError`: its destination is not permitted."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Migration",
      "source": "12-multi-cluster/README.md",
      "prompt": "Moving prod to its own cluster kept its MongoDB data.",
      "correct": false,
      "explanation": "Prod left the ApplicationSet; its Application was deleted and the finalizer deleted its objects, data included. Moving a database is a migration of its own."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Destination",
      "source": "12-multi-cluster/deploy-changes/apps/items-prod.yaml",
      "prompt": "How does `items-prod` name its target cluster?",
      "options": [
        "`destination.name: gitops-prod`, the name in the cluster Secret",
        "A kubeconfig context",
        "The node's IP",
        "The project name"
      ],
      "correct": 0,
      "explanation": "`destination.server` with the URL works too; one of the two."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "RBAC",
      "source": "12-multi-cluster/argocd/rbac.yaml",
      "prompt": "What does `policy.default: \"\"` mean?",
      "options": [
        "A user without a matching role gets nothing",
        "Everyone is admin",
        "Everyone is read-only",
        "RBAC is off"
      ],
      "correct": 0,
      "explanation": "The `developer` role can read everything and sync outside prod, nothing more."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Promotion",
      "source": "12-multi-cluster/README.md",
      "prompt": "Argo CD follows `main`. When does a prod change in a pull request reach the cluster?",
      "options": [
        "When the pull request is merged",
        "When the branch is pushed",
        "When the review is approved",
        "When CI passes"
      ],
      "correct": 0,
      "explanation": "The branch changes nothing; the merge is the deployment. Branch protection would require a review."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Git",
      "source": "12-multi-cluster/README.md",
      "prompt": "Show the one-line history of prod: commits that touched `items/overlays/prod`.",
      "placeholder": "git ...",
      "acceptedAnswers": [
        "git log --oneline -- items/overlays/prod",
        "git log --oneline items/overlays/prod",
        "git log --oneline -- items/overlays/prod/"
      ],
      "canonicalAnswer": "git log --oneline -- items/overlays/prod",
      "explanation": "The whole history of prod is the history of one folder."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Access",
      "source": "12-multi-cluster/README.md",
      "prompt": "In a real setup, people get at most read-only `kubectl` access to prod; the change path is Git.",
      "correct": true,
      "explanation": "The only powerful credential is the token Argo CD holds, written straight into its Secret and never to a file."
    }
  ]
});
