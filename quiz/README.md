# 🧠 GitOps Lab Quiz

An interactive quiz on the twelve labs of this repo: true/false, multiple choice, matching, CLI commands,
and full manifest authoring (kustomizations, Applications, ApplicationSets, Rollouts). Plain HTML, CSS and JavaScript. **No build step, no npm install.**

## Run it

Open [`index.html`](index.html) directly in a browser. The quiz and its question data use
classic JavaScript files, so no Python server, build step, or npm install is needed. It also
works unchanged on **GitHub Pages** (Settings → Pages → `main` branch, `/` root →
`https://<user>.github.io/gitops-lab-notes/quiz/`).

An internet connection is only needed for the two Google Fonts; without it the page falls back
to system fonts.

On the start screen, select the difficulty levels and lab topics to include. During an active
quiz, use the top-left icon to return home; you'll be asked to confirm before your progress is
discarded.

## Structure

```text
quiz/
├── index.html                 # markup only
├── README.md
├── css/
│   ├── main.css               # the only file index.html links; @imports the rest
│   ├── tokens.css             # colours, fonts, radii (change the theme here)
│   ├── base.css               # reset, page background, scrollbar, animation
│   ├── layout.css             # header, main column, footer
│   ├── window.css             # the "terminal window" card
│   ├── components.css         # buttons, tags, alerts
│   ├── start.css              # start screen + topic picker
│   ├── study.css              # searchable question index + answer reveals
│   ├── question.css           # progress, prompt, hint, feedback, footer
│   ├── answers.css            # choices, matching, CLI and artifact inputs
│   └── results.css            # results dashboard + review list
└── js/
    ├── main.js                # entry point
    ├── events.js              # wires buttons to handlers
    ├── keyboard.js            # 1-4 / Enter shortcuts
    ├── config.js              # repo owner/name/branch, constants
    ├── state.js               # shared state + question pool
    ├── dom.js                 # element references
    ├── utils.js               # small helpers
    ├── data/
    │   ├── loader.js          # builds modules from bundled question data
    │   ├── build.js           # assigns ids, defaults, drops invalid questions
    │   └── validate.js        # per-type validation rules
    ├── screens/
    │   ├── start.js           # topic picker
    │   ├── quiz.js            # question flow
    │   ├── feedback.js        # buttons + explanation box
    │   ├── results.js         # score, breakdown, review
    │   ├── study.js           # searchable index built from question data
    │   └── header.js          # score badge, Instant Check toggle
    ├── answers/
    │   ├── index.js           # type → renderer
    │   ├── true-false.js
    │   ├── multiple-choice.js
    │   ├── match.js
    │   ├── command.js
    │   ├── artifact.js
    │   ├── shared.js
    │   └── format.js
    └── questions/             # ← question data as classic JavaScript
        ├── 00-fundamentals.js
        ├── 01-local-platform.js … 12-multi-cluster.js   # one per lab
        └── _template.js       # copy this to start a new module
```

## Add or enrich questions

**A new question in an existing module:** add an object to the module's `questions` array.
Ids are assigned automatically. See [`js/questions/_template.js`](js/questions/_template.js)
for all five types.

**A new module (e.g. a Lab 13):**

1. Copy `js/questions/_template.js` to `js/questions/13-something.js` and fill it in.
2. Add a `<script src="js/questions/13-something.js"></script>` to `index.html` after the
   existing question scripts and before `js/main.js`.

The module shows up on the start screen as a selectable topic.

## Study mode

Every run shows the questions in a new random order, and shuffles the
multiple-choice answers and the matching pairs, so you learn the content
rather than the positions.

Choose **Browse Question Index** from the start screen to search all loaded questions and filter
by module or knowledge type. Answers and explanations are collapsed until opened. Full-artifact
entries also show their rubric and model solution. The index reads the same bundled question data
as the quiz, so answer content is maintained in one place.

### Question fields

| Field | Types | Notes |
|---|---|---|
| `type` | all | `tf`, `mcq`, `match`, `command`, `artifact` |
| `difficulty` | all | `Easy`, `Intermediate`, `Advanced` |
| `assessmentArea` | all | `fundamentals`, `artifact-application`, or `repo-recall`; powers the knowledge-type score breakdown |
| `prompt`, `explanation` | all | Required |
| `category` | all | Optional. Groups the results breakdown; defaults to the module's `short` name |
| `source` | all | Optional. Repo-relative path of the file the question is based on; becomes a GitHub link in the review |
| `code` | all | Optional command or artifact snippet shown under the prompt |
| `hint` | all | Optional, shown behind a button |
| `correct` | `tf`, `mcq` | `true`/`false`, or the 0-based option index |
| `options` | `mcq` | 2–9 strings |
| `pairs` | `match` | 2–6 `{ "left", "right" }` objects; the right side is shuffled automatically |
| `acceptedAnswers`, `canonicalAnswer` | `command` | Every accepted spelling; the canonical one is shown as the expected answer and must be in the list |
| `checks`, `canonicalAnswer` | `artifact` | 3–12 `{ "label", "pattern" }` rubric checks and a complete model artifact; patterns are tested case-insensitively across lines |

### Data errors

A malformed question (wrong `correct` index, missing `explanation`, …) is skipped, and the start
screen shows an amber banner listing what to fix. A syntax error in a question script is reported
in the browser console; fix it there before refreshing the page.

Use `fundamentals` for transferable GitOps knowledge, `artifact-application` for interpreting or
applying a chart, kustomization, Argo CD resource or other manifest, and `repo-recall` for this repository's
specific names, settings, or procedures. Results show separate scores for each area, as well as the
existing breakdown by lab. Full-artifact questions also show per-exercise rubric progress;
all checks must pass for the question to count as correct. These checks are pattern-based, not a
YAML parser, so the model solution is provided for comparing valid alternative syntax.

## Writing good questions for this repo

- Anchor questions to something actually in a lab (a command in a README step, a line in a
  manifest, a row of a *Troubleshooting* table) and set `source` to that file.
- Prefer the labs' real names (`items-dev`, `gitops-gitea`, `items-rollout`).
- For `command` questions, list reasonable equivalent spellings (`-n` / `--namespace`).
- Explain *why* in `explanation`; that text is the main learning value.

## Changing the look

Colours, fonts and radii are CSS variables in [`css/tokens.css`](css/tokens.css). Each screen has
its own small stylesheet, so a visual change rarely touches more than one file.
