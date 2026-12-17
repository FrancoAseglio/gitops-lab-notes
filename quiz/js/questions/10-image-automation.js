// Lab 10: Image automation
window.Quiz.questionData.push({
  "id": "image-automation",
  "title": "Lab 10: Image automation",
  "short": "Images",
  "description": "CI builds, Image Updater commits, Argo CD syncs.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Loop",
      "source": "10-image-automation/README.md",
      "prompt": "Put the loop in order: what happens after CI pushes `items-app:1.2`?",
      "options": [
        "Image Updater sees the tag, commits it to dev's kustomization.yaml, Argo CD syncs dev",
        "Argo CD pulls the image and restarts the pods",
        "CI runs kubectl set image",
        "The registry notifies the Deployment"
      ],
      "correct": 0,
      "explanation": "Every step is recorded: the registry has the image, Git has who changed dev and when, Argo CD has the sync."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "ImageUpdater",
      "source": "10-image-automation/items-dev-updater.yaml",
      "prompt": "Match each setting of the `ImageUpdater` with its meaning:",
      "pairs": [
        {
          "left": "method: git",
          "right": "Commit the change to the deploy repo"
        },
        {
          "left": "writeBackTarget: kustomization",
          "right": "Write to the images: field of the app's kustomization.yaml"
        },
        {
          "left": "imageName: ...items-app:1.x",
          "right": "Only tags matching 1.x are candidates"
        },
        {
          "left": "updateStrategy: semver",
          "right": "Take the highest version"
        },
        {
          "left": "namePattern: items-dev",
          "right": "Which Application to update"
        }
      ],
      "explanation": "The other method, `argocd`, changes the Application directly: faster, and invisible in Git."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Constraints",
      "source": "10-image-automation/README.md",
      "prompt": "With the constraint `1.x`, pushing `2.0` makes the updater move dev to 2.0.",
      "correct": false,
      "explanation": "A new major may break things, so it waits for a person. `1.2.x` would allow only patches, `*` anything."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Registries",
      "source": "10-image-automation/README.md",
      "prompt": "Why does Image Updater need a `registries.conf` entry for `localhost:5001`?",
      "options": [
        "In its pod, localhost is the pod itself; the entry maps it to http://gitops-registry:5000",
        "To store registry passwords",
        "To push images",
        "Because the registry uses HTTPS"
      ],
      "correct": 0,
      "explanation": "The same trick as the node's `hosts.toml` in Lab 1."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Immutable tags",
      "source": "10-image-automation/README.md",
      "prompt": "The lab's `ci.sh` refuses to push a tag that already exists in the registry.",
      "correct": true,
      "explanation": "A version, once published, must always mean the same image; a reused tag would also be invisible to the updater."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Writers",
      "source": "10-image-automation/README.md",
      "prompt": "Why must you `git pull` before changing the deploy repo from Lab 10 on?",
      "options": [
        "It has two writers now: you and the updater",
        "Gitea requires it",
        "Argo CD rewrites files",
        "To fetch the image"
      ],
      "correct": 0,
      "explanation": "Otherwise your push is rejected, or you rebase over the updater's commits."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Promotion",
      "source": "10-image-automation/README.md",
      "prompt": "Which environments does the updater change?",
      "options": [
        "Only dev; staging and prod move by pull request",
        "All three",
        "dev and staging",
        "Only prod"
      ],
      "correct": 0,
      "explanation": "The updater feeds the first environment; people promote."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Rollback",
      "source": "10-image-automation/README.md",
      "prompt": "To roll back an automatic update, reverting the updater's commit alone is enough: it will not bring the version back.",
      "correct": false,
      "explanation": "Add an `ignoreTags` entry too (or delete the tag), otherwise the next check takes it again."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "CI",
      "source": "10-image-automation/README.md",
      "prompt": "Run the lab's CI script to build and push version 1.2.",
      "placeholder": "./ci.sh ...",
      "acceptedAnswers": [
        "./ci.sh 1.2",
        "bash ci.sh 1.2",
        "sh ci.sh 1.2"
      ],
      "canonicalAnswer": "./ci.sh 1.2",
      "explanation": "It checks the code, builds with `APP_VERSION`, refuses an existing tag, and pushes."
    }
  ]
});
