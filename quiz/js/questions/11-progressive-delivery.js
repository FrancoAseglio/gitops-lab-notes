// Lab 11: Progressive delivery
window.Quiz.questionData.push({
  "id": "progressive-delivery",
  "title": "Lab 11: Progressive delivery",
  "short": "Rollouts",
  "description": "Argo Rollouts, canary steps, pauses, promote and abort.",
  "questions": [
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Rollout",
      "source": "11-progressive-delivery/README.md",
      "prompt": "A Rollout is a Deployment with a plan: steps, pauses, weights and checks.",
      "correct": true,
      "explanation": "A Deployment knows one strategy: replace pods as soon as they are ready."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "workloadRef",
      "source": "11-progressive-delivery/deploy-changes/items/overlays/staging/rollout.yaml",
      "prompt": "What does `workloadRef` to the Deployment `items` do, and why is the Deployment scaled to 0?",
      "options": [
        "The Rollout reads the pod template from the Deployment; the Deployment runs no pods itself",
        "The Rollout deletes the Deployment",
        "Both run pods, half each",
        "The Deployment becomes the canary"
      ],
      "correct": 0,
      "explanation": "Everything Kustomize does to the Deployment (tag, ConfigMap hash) still applies to the Rollout's pods."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Weights",
      "source": "11-progressive-delivery/README.md",
      "prompt": "Without a traffic router, what does `setWeight: 25` with 4 replicas mean?",
      "options": [
        "One of four pods is the canary, so about a quarter of requests reach it",
        "Exactly 25% of requests, by header",
        "25 canary pods",
        "The canary gets 25 seconds"
      ],
      "correct": 0,
      "explanation": "The Service spreads requests over all ready pods; a mesh or Ingress controller would allow exact weights."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Steps",
      "source": "11-progressive-delivery/README.md",
      "prompt": "Match each canary step with what it does:",
      "pairs": [
        {
          "left": "setWeight: 50",
          "right": "Make half the pods the new version"
        },
        {
          "left": "pause: {}",
          "right": "Wait until a person promotes"
        },
        {
          "left": "pause: {duration: 30s}",
          "right": "Wait 30 seconds, then continue"
        },
        {
          "left": "progressDeadlineAbort: true",
          "right": "Abort when the canary gets stuck"
        }
      ],
      "explanation": "Argo CD shows a paused Rollout as Suspended: Git and the cluster agree, and the release waits."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Rollouts CLI",
      "source": "11-progressive-delivery/README.md",
      "prompt": "Promote the paused Rollout `items-rollout` in `items-staging` with the plugin.",
      "placeholder": "kubectl ...",
      "acceptedAnswers": [
        "kubectl argo rollouts promote items-rollout -n items-staging",
        "kubectl argo rollouts -n items-staging promote items-rollout",
        "kubectl-argo-rollouts promote items-rollout -n items-staging",
        "kubectl argo rollouts promote items-rollout --namespace items-staging"
      ],
      "canonicalAnswer": "kubectl argo rollouts promote items-rollout -n items-staging",
      "explanation": "Without the plugin, a status patch that clears `pauseConditions` does the same."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Abort",
      "source": "11-progressive-delivery/README.md",
      "prompt": "The canary cannot reach MongoDB. What happens to users?",
      "options": [
        "Nothing: the pod never becomes ready, so it never gets traffic; then the Rollout aborts",
        "A quarter of requests fail",
        "All requests fail until abort",
        "MongoDB is restarted"
      ],
      "correct": 0,
      "explanation": "A Service only sends to ready pods. The abort scales stable back to 100%."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Trap",
      "source": "11-progressive-delivery/README.md",
      "prompt": "After the abort, a stable pod is stuck in `CreateContainerConfigError`. Why?",
      "options": [
        "Its old ConfigMap hash was pruned by Argo CD when it left Git",
        "The image was deleted",
        "MongoDB refused the connection",
        "The Rollout deleted the Secret"
      ],
      "correct": 0,
      "explanation": "Fix: generator annotations `Prune=false` and `IgnoreExtraneous` so old ConfigMaps survive."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Abort",
      "source": "11-progressive-delivery/README.md",
      "prompt": "An aborted Rollout retries the broken revision on its own after a while.",
      "correct": false,
      "explanation": "It stays aborted, and Argo CD shows `Synced Degraded`. The fix is a commit (Lab 7)."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Canary",
      "source": "11-progressive-delivery/README.md",
      "prompt": "The first version a Rollout ever sees goes straight to 100%.",
      "correct": true,
      "explanation": "There is nothing to compare it with."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "assessmentArea": "artifact-application",
      "category": "Rollout",
      "source": "11-progressive-delivery/deploy-changes/items/overlays/staging/rollout.yaml",
      "prompt": "Write a Rollout `items-rollout` with 4 replicas that takes its pod template from the Deployment `items`, and a canary: 25%, pause for a person, 50%, pause 30s.",
      "placeholder": "# Write the YAML here",
      "checks": [
        {
          "label": "Is a Rollout",
          "pattern": "^kind:\\s*Rollout"
        },
        {
          "label": "Four replicas",
          "pattern": "replicas:\\s*4"
        },
        {
          "label": "workloadRef to the Deployment",
          "pattern": "workloadRef:[\\s\\S]*kind:\\s*Deployment[\\s\\S]*name:\\s*items\\b"
        },
        {
          "label": "A canary strategy",
          "pattern": "canary:[\\s\\S]*steps:"
        },
        {
          "label": "25% first",
          "pattern": "setWeight:\\s*25"
        },
        {
          "label": "An indefinite pause",
          "pattern": "pause:\\s*\\{\\s*\\}"
        },
        {
          "label": "50% next",
          "pattern": "setWeight:\\s*50"
        },
        {
          "label": "A 30 s pause",
          "pattern": "duration:\\s*[\"']?30s"
        }
      ],
      "canonicalAnswer": "apiVersion: argoproj.io/v1alpha1\nkind: Rollout\nmetadata:\n  name: items-rollout\nspec:\n  replicas: 4\n  selector:\n    matchLabels:\n      app.kubernetes.io/name: items\n  workloadRef:\n    apiVersion: apps/v1\n    kind: Deployment\n    name: items\n  strategy:\n    canary:\n      steps:\n        - setWeight: 25\n        - pause: {}\n        - setWeight: 50\n        - pause: {duration: 30s}",
      "explanation": "The lab adds a 75% step and `progressDeadlineSeconds: 60` with `progressDeadlineAbort: true`."
    }
  ]
});
