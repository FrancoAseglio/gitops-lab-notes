// Lab 3: Helm, further
window.Quiz.questionData.push({
  "id": "helm-advanced",
  "title": "Lab 3: Helm, further",
  "short": "Helm+",
  "description": "Dependencies and Chart.lock, hooks, helm test, values schemas.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Dependencies",
      "source": "03-helm-advanced/README.md",
      "prompt": "Match each file or command with its role in chart dependencies:",
      "pairs": [
        {
          "left": "Chart.yaml dependencies:",
          "right": "Declares the subchart, its version range and repository"
        },
        {
          "left": "Chart.lock",
          "right": "Records exactly which version was used, with a digest"
        },
        {
          "left": "helm dependency update",
          "right": "Resolves the dependencies and downloads them into charts/"
        },
        {
          "left": "helm dependency build",
          "right": "Recreates charts/ from the lock file"
        }
      ],
      "explanation": "Commit the lock file, not the `.tgz` archive: `.gitignore` drops `*.tgz`."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Subcharts",
      "source": "03-helm-advanced/README.md",
      "prompt": "How does the parent chart configure the `mongodb` subchart?",
      "options": [
        "Through its own values: everything under `mongodb:` becomes the subchart's `.Values`",
        "By editing the subchart's values.yaml in charts/",
        "With a separate helm install",
        "Through environment variables"
      ],
      "correct": 0,
      "explanation": "`condition: mongodb.enabled` on the dependency also switches it on or off."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Upgrades",
      "source": "03-helm-advanced/README.md",
      "prompt": "Moving MongoDB's templates into a subchart kept the data, because the objects render the same names and selector labels as before.",
      "correct": true,
      "explanation": "For Kubernetes nothing was deleted, so the StatefulSet and its PVC stayed. Rename them and Helm would delete the old ones: an empty database."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Hooks",
      "source": "03-helm-advanced/README.md",
      "prompt": "What does `helm.sh/hook: post-install,post-upgrade` on the migrate Job do?",
      "options": [
        "Keeps it out of the release's normal objects; Helm runs it after the others are applied and waits for it",
        "Runs it before every install",
        "Runs it only when you type helm test",
        "Deletes it after the upgrade"
      ],
      "correct": 0,
      "explanation": "`hook-delete-policy: before-hook-creation` removes the previous run only when the next one starts, so its logs stay readable."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Testing",
      "source": "03-helm-advanced/README.md",
      "prompt": "Run the tests of the release `items` in namespace `items`, and print their logs.",
      "placeholder": "helm ...",
      "acceptedAnswers": [
        "helm test items -n items --logs",
        "helm test items --namespace items --logs",
        "helm test -n items items --logs",
        "helm test --logs items -n items"
      ],
      "canonicalAnswer": "helm test items -n items --logs",
      "explanation": "A test is a pod with `helm.sh/hook: test`; it runs only on request, through the Service, like another service would."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Testing",
      "source": "03-helm-advanced/README.md",
      "prompt": "With MongoDB scaled to 0, the lab's helm test fails because `/healthz` returns 503.",
      "correct": true,
      "explanation": "`/healthz` checks the database. In a pipeline, `helm test` after `helm upgrade` turns \"deployed\" into \"deployed and working\"."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Schema",
      "source": "03-helm-advanced/README.md",
      "prompt": "What happens with `helm upgrade ... --set replicaCount=0` when `values.schema.json` has `minimum: 1`?",
      "options": [
        "`UPGRADE FAILED`, and the release is unchanged",
        "The app is scaled to zero",
        "Helm prints a warning and continues",
        "Only `helm lint` notices"
      ],
      "correct": 0,
      "explanation": "lint, template, install and upgrade all validate values against the schema first."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Schema",
      "source": "03-helm-advanced/README.md",
      "prompt": "The lab's schema refuses `image.tag=latest`.",
      "correct": true,
      "explanation": "Its pattern allows version numbers only: a moving tag would make a release mean something different tomorrow."
    }
  ]
});
