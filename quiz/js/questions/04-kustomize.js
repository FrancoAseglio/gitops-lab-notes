// Lab 4: Kustomize
window.Quiz.questionData.push({
  "id": "kustomize",
  "title": "Lab 4: Kustomize",
  "short": "Kustomize",
  "description": "A base and overlays, generators, patches, prune, promotion.",
  "questions": [
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Basics",
      "source": "04-kustomize/README.md",
      "prompt": "Kustomize starts from complete, valid YAML with no template syntax.",
      "correct": true,
      "explanation": "A `kustomization.yaml` lists the files and transforms them; nothing to learn before you can read the base."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Generators",
      "source": "04-kustomize/README.md",
      "prompt": "Why is the generated ConfigMap called `items-config-<hash>`?",
      "options": [
        "The hash is the content's fingerprint: a new value means a new name, so the pods roll",
        "To avoid name clashes between namespaces",
        "Kubernetes requires unique ConfigMap names",
        "The hash is the Git commit"
      ],
      "correct": 0,
      "explanation": "Kustomize rewrites every reference to the new name. Helm needs a `checksum/config` annotation for the same effect."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Overlays",
      "source": "04-kustomize/README.md",
      "prompt": "Match each overlay feature with an example from the labs:",
      "pairs": [
        {
          "left": "images:",
          "right": "Set prod's tag to 1.0"
        },
        {
          "left": "configMapGenerator behavior: merge",
          "right": "Change MONGO_DB in dev, keep the other keys"
        },
        {
          "left": "Strategic merge patch",
          "right": "app-resources.yaml: a partial Deployment, merged by name"
        },
        {
          "left": "JSON patch",
          "right": "Replace volumeClaimTemplates/0 storage with 5Gi"
        },
        {
          "left": "namespace:",
          "right": "Put every object into items-prod"
        }
      ],
      "explanation": "A JSON patch is one exact operation at one exact path, for places a merge cannot reach well, like a list."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Namespaces",
      "source": "04-kustomize/README.md",
      "prompt": "Setting `namespace: items-prod` in a kustomization also creates the namespace.",
      "correct": false,
      "explanation": "It only sets `metadata.namespace` on objects. Each overlay adds its own `Namespace` object."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "kubectl",
      "source": "04-kustomize/README.md",
      "prompt": "Show what applying the dev overlay (`overlays/dev`) would change, without applying it.",
      "placeholder": "kubectl ...",
      "acceptedAnswers": [
        "kubectl diff -k overlays/dev",
        "kubectl diff -k overlays/dev/",
        "kubectl diff -k ./overlays/dev"
      ],
      "canonicalAnswer": "kubectl diff -k overlays/dev",
      "explanation": "The API server computes the change. Review it like a pull request."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Prune",
      "source": "04-kustomize/README.md",
      "prompt": "After changing `MONGO_DB` and `kubectl apply -k`, two `items-config-...` ConfigMaps exist. Why?",
      "options": [
        "The new name is a new object; plain apply never deletes the old one",
        "Kustomize keeps a backup",
        "The Deployment still uses both",
        "apply failed halfway"
      ],
      "correct": 0,
      "explanation": "`--prune` with a label and an allowlist deletes it; Argo CD does that job from Lab 6 on."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Labels",
      "source": "04-kustomize/base/kustomization.yaml",
      "prompt": "The base uses `labels` with `includeSelectors: false`, so the added labels never become part of the immutable selectors.",
      "correct": true,
      "explanation": "`includeTemplates: true` still puts them on the pods. Selectors should only hold labels that never change."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Promotion",
      "source": "04-kustomize/README.md",
      "prompt": "What does a promotion of 1.1 to prod look like in Lab 4?",
      "options": [
        "A one-line change of `newTag` in prod's overlay; the diff proves nothing else came with it",
        "A copy of dev's folder to prod",
        "A new image built for prod",
        "helm upgrade in prod"
      ],
      "correct": 0,
      "explanation": "From Lab 5 on, that same line is what a pull request to the deploy repo contains."
    },
    {
      "type": "artifact",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Overlays",
      "source": "04-kustomize/overlays/prod/kustomization.yaml",
      "prompt": "Write a kustomization for prod: based on `../../base` plus `namespace.yaml`, namespace `items-prod`, 3 replicas of `items`, and image `localhost:5001/items-app` at tag `1.1`.",
      "placeholder": "# Write the YAML here",
      "checks": [
        {
          "label": "Is a Kustomization",
          "pattern": "^kind:\\s*Kustomization"
        },
        {
          "label": "Sets the namespace",
          "pattern": "^namespace:\\s*items-prod"
        },
        {
          "label": "Uses the base",
          "pattern": "-\\s*\\.\\./\\.\\./base"
        },
        {
          "label": "Includes namespace.yaml",
          "pattern": "-\\s*namespace\\.yaml"
        },
        {
          "label": "Three replicas of items",
          "pattern": "replicas:[\\s\\S]*name:\\s*items[\\s\\S]*count:\\s*3"
        },
        {
          "label": "Sets the tag",
          "pattern": "newTag:\\s*[\"']?1\\.1[\"']?"
        }
      ],
      "canonicalAnswer": "apiVersion: kustomize.config.k8s.io/v1beta1\nkind: Kustomization\nnamespace: items-prod\nresources:\n  - ../../base\n  - namespace.yaml\nreplicas:\n  - name: items\n    count: 3\nimages:\n  - name: localhost:5001/items-app\n    newTag: \"1.1\"",
      "explanation": "Quote the tag: `1.10` unquoted would become the number 1.1."
    }
  ]
});
