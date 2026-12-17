// Lab 7: Rollbacks and history
window.Quiz.questionData.push({
  "id": "rollbacks",
  "title": "Lab 7: Rollbacks and history",
  "short": "Rollbacks",
  "description": "Failing fast, Synced and Degraded, the rollback button, git revert.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Fail fast",
      "source": "07-rollbacks-history/README.md",
      "prompt": "What does `progressDeadlineSeconds: 60` change?",
      "options": [
        "Kubernetes marks a stuck rollout failed after 60 s, and Argo CD shows it Degraded",
        "Pods are killed after 60 s",
        "The rollout is rolled back after 60 s",
        "Argo CD syncs every 60 s"
      ],
      "correct": 0,
      "explanation": "The default is 600 s: a long time to wait for bad news. The Deployment is not rolled back by it."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Status",
      "source": "07-rollbacks-history/README.md",
      "prompt": "During the bad release, the app is `Synced` because the cluster matches Git: Git is what is broken.",
      "correct": true,
      "explanation": "Sync status says nothing about whether the app works; health does."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Rolling update",
      "source": "07-rollbacks-history/README.md",
      "prompt": "The new pod crashes but `/version` keeps answering 1.1. Why?",
      "options": [
        "The rolling update stops while the new pod is not ready; the old pods keep serving",
        "Argo CD routes traffic to the old pods",
        "The Service caches responses",
        "MongoDB serves the old version"
      ],
      "correct": 0,
      "explanation": "The Deployment protects you, which is also why nobody notices without `progressDeadlineSeconds`."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Rollback",
      "source": "07-rollbacks-history/README.md",
      "prompt": "What does `argocd app rollback items-dev <id>` answer while auto-sync is on?",
      "options": [
        "`rollback cannot be initiated when auto-sync is enabled`",
        "It rolls back, then auto-sync re-syncs",
        "It reverts the Git commit",
        "It deletes the app"
      ],
      "correct": 0,
      "explanation": "The next auto-sync would go straight back to Git's newest commit, so Argo CD refuses."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Git",
      "source": "07-rollbacks-history/README.md",
      "prompt": "In the deploy repo, undo the last commit with a new commit, without opening an editor.",
      "placeholder": "git ...",
      "acceptedAnswers": [
        "git revert --no-edit HEAD",
        "git revert HEAD --no-edit"
      ],
      "canonicalAnswer": "git revert --no-edit HEAD",
      "explanation": "The history keeps both commits, with who and why; the fix goes through the same path as every change."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "argocd CLI",
      "source": "07-rollbacks-history/README.md",
      "prompt": "Stop the stuck sync of `items-dev` so Argo CD moves to the revert at once.",
      "placeholder": "argocd ...",
      "acceptedAnswers": [
        "argocd app terminate-op items-dev"
      ],
      "canonicalAnswer": "argocd app terminate-op items-dev",
      "explanation": "Without it, Argo CD keeps retrying the bad commit's sync for a few minutes before it moves on."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Rollback",
      "source": "07-rollbacks-history/README.md",
      "prompt": "After a rollback with the button, the cluster no longer matches Git, and the next sync silently undoes the rollback.",
      "correct": true,
      "explanation": "The button is for an emergency while you write the revert, not instead of it."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "History",
      "source": "07-rollbacks-history/README.md",
      "prompt": "Why is the bad commit missing from `argocd app history items-dev`?",
      "options": [
        "History lists successful syncs; that sync never completed",
        "Argo CD hides failed commits",
        "The revert removed it",
        "History shows only the last three entries"
      ],
      "correct": 0,
      "explanation": "Each line is a completed sync with the commit it deployed."
    }
  ]
});
