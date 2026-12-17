// Copy this file to a new module file, fill in the questions, and add it to index.html.
window.Quiz.questionData.push({
  "id": "my-topic",
  "title": "My topic",
  "short": "My topic",
  "description": "One line shown under the title on the start screen.",
  "questions": [
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "Topic name",
      "assessmentArea": "fundamentals",
      "source": "01-local-platform/README.md",
      "prompt": "A statement that is either true or false.",
      "correct": true,
      "explanation": "Why. Shown after answering and in the review list."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "prompt": "Question text?",
      "code": "optional code block shown under the prompt",
      "options": [
        "Wrong",
        "Right",
        "Wrong",
        "Wrong"
      ],
      "correct": 1,
      "explanation": "..."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "prompt": "Match each item with its description:",
      "pairs": [
        {
          "left": "term A",
          "right": "description of A"
        },
        {
          "left": "term B",
          "right": "description of B"
        }
      ],
      "explanation": "..."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "prompt": "Write the command that ...",
      "placeholder": "argocd ...",
      "hint": "Optional hint behind a button.",
      "acceptedAnswers": [
        "argocd app sync items-dev",
        "argocd app sync items-dev --prune"
      ],
      "canonicalAnswer": "argocd app sync items-dev",
      "explanation": "..."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "assessmentArea": "artifact-application",
      "category": "Artifact authoring",
      "prompt": "Write the complete artifact that ...",
      "placeholder": "# Write your artifact here",
      "checks": [
        {
          "label": "Uses the required base image",
          "pattern": "^FROM\\s+node:22-alpine\\s*$"
        },
        {
          "label": "Includes the required runtime user",
          "pattern": "^USER\\s+node\\s*$"
        },
        {
          "label": "Documents the application port",
          "pattern": "^EXPOSE\\s+3000\\s*$"
        }
      ],
      "canonicalAnswer": "FROM node:22-alpine\nUSER node\nEXPOSE 3000",
      "explanation": "..."
    }
  ]
});
