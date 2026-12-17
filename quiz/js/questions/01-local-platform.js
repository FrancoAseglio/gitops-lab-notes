// Lab 1: The local platform
window.Quiz.questionData.push({
  "id": "local-platform",
  "title": "Lab 1: The local platform",
  "short": "Platform",
  "description": "kind, a local registry, Gitea, and how the cluster reaches them.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "kind",
      "source": "01-local-platform/README.md",
      "prompt": "How does kind run a Kubernetes node?",
      "options": [
        "As a Docker container",
        "As a virtual machine",
        "As a process on your Mac",
        "In the cloud"
      ],
      "correct": 0,
      "explanation": "Each node is a container (`gitops-control-plane`) running containerd and the kubelet. It sits on the Docker network `kind`."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Platform",
      "source": "01-local-platform/README.md",
      "prompt": "Match each container of the platform with what it is:",
      "pairs": [
        {
          "left": "gitops-control-plane",
          "right": "The Kubernetes node of the cluster `gitops`"
        },
        {
          "left": "gitops-registry",
          "right": "The image registry, on 127.0.0.1:5001"
        },
        {
          "left": "gitops-gitea",
          "right": "The Git server, on 127.0.0.1:3300"
        }
      ],
      "explanation": "All three are on the Docker network `kind`, so they reach each other by container name."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Registry",
      "source": "01-local-platform/README.md",
      "prompt": "Inside the kind node, `localhost` is the node itself. Why does pulling `localhost:5001/items-app:1.0` still work there?",
      "options": [
        "containerd's `hosts.toml` maps `localhost:5001` to `http://gitops-registry:5000`",
        "Docker Desktop forwards port 5001 into every container",
        "kind copies all your local images into the node",
        "The image is pulled from Docker Hub instead"
      ],
      "correct": 0,
      "explanation": "`up.sh` writes `/etc/containerd/certs.d/localhost:5001/hosts.toml`. The same image name works on your Mac and in the cluster."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Networking",
      "source": "01-local-platform/README.md",
      "prompt": "From a pod in the cluster, what is Gitea's address?",
      "options": [
        "http://gitops-gitea:3000",
        "http://localhost:3300",
        "http://127.0.0.1:3300",
        "http://gitea.default.svc"
      ],
      "correct": 0,
      "explanation": "`localhost:3300` exists only on your Mac. In the cluster, use the container name on the `kind` network and the port inside the container."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Registry",
      "source": "01-local-platform/README.md",
      "prompt": "Build the app as version 1.0 for the local registry, from `01-local-platform/` (the app is in `../app`).",
      "placeholder": "docker ...",
      "hint": "A build argument, and a tag that starts with the registry.",
      "acceptedAnswers": [
        "docker build --build-arg APP_VERSION=1.0 -t localhost:5001/items-app:1.0 ../app",
        "docker build -t localhost:5001/items-app:1.0 --build-arg APP_VERSION=1.0 ../app"
      ],
      "canonicalAnswer": "docker build --build-arg APP_VERSION=1.0 -t localhost:5001/items-app:1.0 ../app",
      "explanation": "`APP_VERSION` is baked into the image and served on `/version`: the tag says what you asked for, `/version` says what you got."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Credentials",
      "source": "01-local-platform/README.md",
      "prompt": "A pod running `git ls-remote` against the private deploy repo without credentials fails with `could not read Username`.",
      "correct": true,
      "explanation": "The repo is private. In Lab 5 Argo CD gets the credentials once, as a Secret, instead of putting them in a URL."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Deploy repo",
      "source": "01-local-platform/README.md",
      "prompt": "`deploy-repo/` is its own Git repository, so this repository's `.gitignore` leaves it out.",
      "correct": true,
      "explanation": "It plays the deploy repo, pushed to Gitea. The lab repo plays the app repo."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Security",
      "source": "01-local-platform/README.md",
      "prompt": "The registry and Gitea publish their ports on `127.0.0.1` only. What does that mean?",
      "options": [
        "Your Mac can reach them, the rest of your network cannot",
        "Only the cluster can reach them",
        "They are reachable from the internet",
        "They only accept HTTPS"
      ],
      "correct": 0,
      "explanation": "Binding to the loopback address keeps lab services with lab passwords off your network."
    }
  ]
});
