// Lab 6: Sync and drift
window.Quiz.questionData.push({
  "id": "sync-drift",
  "title": "Lab 6: Sync and drift",
  "short": "Sync",
  "description": "Automated sync, self-heal, prune, sync waves and hooks.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Sync policy",
      "source": "06-sync-and-drift/README.md",
      "prompt": "Match each sync option with what it reacts to or does:",
      "pairs": [
        {
          "left": "automated",
          "right": "Syncs when a new commit arrives"
        },
        {
          "left": "selfHeal: true",
          "right": "Syncs when the cluster changes away from Git"
        },
        {
          "left": "prune: true",
          "right": "Deletes objects that disappeared from Git"
        },
        {
          "left": "none (manual)",
          "right": "Only reports; a person syncs"
        }
      ],
      "explanation": "Self-heal reacts to cluster events, so it fixes a `kubectl scale` in about a second."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Drift",
      "source": "06-sync-and-drift/README.md",
      "prompt": "With `automated` but without `selfHeal`, a `kubectl scale` by hand is undone at the next poll.",
      "correct": false,
      "explanation": "Automated sync acts on new commits. The hand edit did not change Git, so it stays; the app just shows `OutOfSync`."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Drift",
      "source": "06-sync-and-drift/README.md",
      "prompt": "You add an annotation and an env variable to the Deployment by hand. Self-heal is on. What happens?",
      "options": [
        "Both stay, and the app is `Synced`: Git does not set those fields",
        "Both are removed within a second",
        "The env is removed, the annotation stays",
        "Argo CD marks the app Degraded"
      ],
      "correct": 0,
      "explanation": "Argo CD compares the fields Git sets. A field Git says nothing about is not a difference, so self-heal has nothing to undo."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Prune",
      "source": "06-sync-and-drift/README.md",
      "prompt": "Prune is off by default because a wrong commit, such as a deleted folder, would delete running things.",
      "correct": true,
      "explanation": "Without prune, objects missing from Git show `ignored (requires pruning)`. Turn prune on once you trust the deploy repo's review."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Waves",
      "source": "06-sync-and-drift/deploy-changes/items/base/mongodb.yaml",
      "prompt": "MongoDB's objects carry `argocd.argoproj.io/sync-wave: \"-1\"`, the rest none. What does Argo CD do?",
      "options": [
        "Applies MongoDB first and waits until it is healthy before applying wave 0",
        "Applies everything at once, MongoDB first in the list",
        "Skips MongoDB on later syncs",
        "Deletes MongoDB last"
      ],
      "correct": 0,
      "explanation": "Lowest wave first, waiting for health between waves. That is why the staging app pods start with 0 restarts."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Phases",
      "source": "06-sync-and-drift/README.md",
      "prompt": "Match each sync phase with a typical use:",
      "pairs": [
        {
          "left": "PreSync",
          "right": "A database migration or a backup"
        },
        {
          "left": "Sync",
          "right": "The app's normal objects"
        },
        {
          "left": "PostSync",
          "right": "A smoke test after every sync"
        },
        {
          "left": "SyncFail",
          "right": "Cleanup or a notification when a sync fails"
        }
      ],
      "explanation": "A failing PostSync hook marks the sync failed. Argo CD also understands Helm's hook annotations."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Hooks",
      "source": "06-sync-and-drift/deploy-changes/items/base/smoke-test.yaml",
      "prompt": "What does the lab's `items-smoke-test` check?",
      "options": [
        "`/healthz`, `/version` and `/items` through the Service",
        "MongoDB's replication",
        "The image signature",
        "The Ingress certificate"
      ],
      "correct": 0,
      "explanation": "A PostSync Job with `hook-delete-policy: BeforeHookCreation`, so its last logs stay readable."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Waves",
      "source": "06-sync-and-drift/README.md",
      "prompt": "Namespaces are applied before other objects, whatever their sync wave.",
      "correct": true,
      "explanation": "An object cannot be created in a namespace that does not exist yet."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "argocd CLI",
      "source": "06-sync-and-drift/README.md",
      "prompt": "Wait until `items-staging` is healthy.",
      "placeholder": "argocd ...",
      "acceptedAnswers": [
        "argocd app wait items-staging --health"
      ],
      "canonicalAnswer": "argocd app wait items-staging --health",
      "explanation": "`--sync` and `--operation` wait for the sync status and the running operation too."
    }
  ]
});
