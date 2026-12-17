// Lab 2: A Helm chart
window.Quiz.questionData.push({
  "id": "helm-chart",
  "title": "Lab 2: A Helm chart",
  "short": "Helm",
  "description": "Templates and values, install, upgrade, rollback, and settings in a file.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Templates",
      "source": "02-helm-chart/README.md",
      "prompt": "Match each template expression with where its value comes from:",
      "pairs": [
        {
          "left": "{{ .Values.replicaCount }}",
          "right": "values.yaml, or -f / --set"
        },
        {
          "left": "{{ .Release.Name }}",
          "right": "The name given to helm install"
        },
        {
          "left": "{{ .Chart.AppVersion }}",
          "right": "Chart.yaml"
        },
        {
          "left": "{{ include \"items.labels\" . }}",
          "right": "A named template in _helpers.tpl"
        }
      ],
      "explanation": "A chart is templates plus values; `helm template` renders them without a cluster."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Helm CLI",
      "source": "02-helm-chart/README.md",
      "prompt": "Render the chart in `items/` as a release called `demo`, without a cluster.",
      "placeholder": "helm ...",
      "acceptedAnswers": [
        "helm template demo items",
        "helm template demo ./items",
        "helm template demo items/"
      ],
      "canonicalAnswer": "helm template demo items",
      "explanation": "`helm template` produces the same YAML `helm install` would send. Pipe it to `grep` or `less` to review."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Labels",
      "source": "02-helm-chart/README.md",
      "prompt": "The selector labels of a Deployment can be changed freely in a later chart version.",
      "correct": false,
      "explanation": "A Deployment's selector is immutable. `items.selectorLabels` must never change after the first install; the other labels (like the version) may."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Upgrade",
      "source": "02-helm-chart/README.md",
      "prompt": "You ran `helm upgrade --set image.tag=1.1`, then `helm upgrade --set app.database=otherdb`. Which image runs now?",
      "options": [
        "1.0: each upgrade starts from the defaults plus only that command's flags",
        "1.1: Helm remembers earlier --set values",
        "The upgrade fails because the tag is missing",
        "latest"
      ],
      "correct": 0,
      "explanation": "The second upgrade did not mention the tag, so it fell back to `appVersion`, silently. `--reuse-values` exists, but then the real settings live only in the cluster."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Rollback",
      "source": "02-helm-chart/README.md",
      "prompt": "`helm rollback items 2` deletes revisions 3 and 4 from the history.",
      "correct": false,
      "explanation": "A rollback creates a **new** revision with revision 2's settings. The history only grows."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Releases",
      "source": "02-helm-chart/README.md",
      "prompt": "Where does Helm keep its record of each revision of a release?",
      "options": [
        "As Secrets in the release's namespace",
        "In ~/.helm on your Mac",
        "In Chart.lock",
        "In an annotation on the Deployment"
      ],
      "correct": 0,
      "explanation": "`kubectl -n items get secrets` shows them. That history lives in the cluster, not where people review changes."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Values",
      "source": "02-helm-chart/README.md",
      "prompt": "Why does Lab 2 end with `helm upgrade -f values-lab.yaml` instead of `--set` flags?",
      "options": [
        "A values file holds the whole intent of the release and can be reviewed, diffed and committed",
        "Flags are slower",
        "--set cannot change nested keys",
        "Only files are allowed in production"
      ],
      "correct": 0,
      "explanation": "Running the same command tomorrow gives the same result: the step from \"commands someone ran\" to \"a file that says what should run\"."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Images",
      "source": "02-helm-chart/README.md",
      "prompt": "With `imagePullPolicy: IfNotPresent`, pushing a new image under an existing tag makes nodes that already have the old one pull it again.",
      "correct": false,
      "explanation": "The node reuses its cached image for that tag. Never reuse a tag: tags should be immutable (Lab 10's CI enforces it)."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Access",
      "source": "02-helm-chart/README.md",
      "prompt": "The Service `items` is `ClusterIP`. How do the labs reach it from your Mac?",
      "options": [
        "`kubectl -n items port-forward svc/items 8080:80`",
        "Its NodePort",
        "A LoadBalancer IP",
        "Directly on localhost:80"
      ],
      "correct": 0,
      "explanation": "A ClusterIP Service is reachable only inside the cluster; port-forward opens a tunnel for testing."
    }
  ]
});
