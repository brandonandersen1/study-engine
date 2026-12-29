# COE Forge: Spec and Cursor Prompt Pack

Dec 4, 2026 · Brandon

## Overview

COE Forge is a free, shareable web app for passing IT certification exams, built once and filled with swappable exam packs. CKA ships first; Avi, VCF and the rest of the Golden Kubestronaut path follow as new packs, not new apps.

**Goals**

- Pass the CKA on the first attempt, then reuse the same engine for every later exam.
- Anyone can use it from a link with no install for study features (quizzes, flashcards, SRS, mock exams).
- Hands-on practice that feels like the real CKA: a browser terminal, live clusters, automatic grading with partial credit.
- Content lives in plain YAML files so a new exam is a folder of content, not new code.

**How it is shared**

- The web app is static and hosted free (Cloudflare Pages). Each user's progress stays in their own browser, so there are no accounts, servers or costs at launch.
- Hands-on labs run on the learner's own machine through a small Lab Agent (one download, needs Docker). The hosted app talks to it on localhost. Nobody hosts shells for strangers, which keeps cost at zero and avoids a large security risk.
- The code and content packs live in a public GitHub repo so others can fork it, fix questions and add exams.
- Optional later: accounts and cloud sync (Supabase) so progress follows a user across devices, and instructor views for your classes.

## Architecture and stack

The app is two pieces: a static web app anyone opens from a link, and an optional Lab Agent that learners run locally for hands-on tasks.

```
                         +--------------------- Learner machine ---------------------+
+------------------+     |  +--------------------+  localhost  +-------------------+ |
| Cloudflare Pages | --> |  | Web app in browser | ----------> | Lab Agent         | |
| static app and   |     |  | quizzes, SRS, mock |             | Go binary,        | |
| compiled packs   |     |  | progress in        |             | 127.0.0.1:7420    | |
+------------------+     |  | IndexedDB          |             +-------------------+ |
                         |  +--------------------+               |             |     |
                         |                        creates, grades |             |     |
                         |  +------------------------+  <---------+             v     |
                         |  | kind cluster + jumpbox |             +-------------------+ |
                         |  | Docker, K8s v1.35      |             | kubeadm VMs       | |
                         |  | most labs, phases 4-6  |             | Multipass, phase 7| |
                         |  +------------------------+             +-------------------+ |
                         +-----------------------------------------------------------+
```

Study features need only the link; the Lab Agent is an optional download that unlocks hands-on tasks.

| Piece | Choice | Why |
| --- | --- | --- |
| Web app | Vite, React, TypeScript, Tailwind | Static build, hosts free, Cursor writes it well |
| Routing and state | React Router, Zustand | Simple, no server needed |
| Local storage | IndexedDB through Dexie | Progress, SRS schedule, flags and settings stay in the browser |
| Content | YAML packs compiled to JSON at build time | Easy to edit and review in GitHub pull requests |
| Terminal | xterm.js | Same feel as the browser terminal in the real exam |
| Hosting | Cloudflare Pages, deploy on every push to main | Free, fast, custom domain later |
| Lab Agent | Go, single binary for Windows, Mac and Linux | No runtime to install besides Docker; kind is a Go library |
| Lab clusters | kind (Kubernetes in Docker), pinned to the exam's Kubernetes version | Fast to create and throw away |
| Jumpbox | Ubuntu container on the kind network with kubectl, helm, etcdctl, vim, jq | Learners work from a box like the exam's, never their own laptop shell |
| Tests | Vitest for the app, Go tests for the agent, a pack linter in CI | Bad content fails the build, not the learner |

**Lab Agent contract** (localhost only, port 7420, origin locked to the hosted app and localhost dev):

- `GET /health` returns version, Docker status and installed tool versions.
- `POST /labs/{taskId}/start` creates or reuses the cluster, runs the task's setup script and returns a session id.
- `WS /terminal/{sessionId}` streams a shell inside the jumpbox.
- `POST /labs/{taskId}/grade` runs the grader and returns a list of checks, each with points earned and a message.
- `POST /labs/{taskId}/reset` and `DELETE /labs/{sessionId}` clean up.

The agent only runs scripts that ship inside signed, versioned packs it downloads from the official repo; it never runs code sent by a web page. That rule is what makes it safe to share.

**Data model** (IndexedDB tables)

- `attempts`: item id, pack id, mode, correct or score, optional guessed flag, time taken, timestamp.
- `srs`: item id, ease, interval, due date (SM-2 algorithm).
- `flags`, `notes`: per item.
- `sessions`: mock exam runs with per task scores.
- `settings`: daily goal, active pack, theme, agent URL.

Scored items are mcq, multi, and recite questions, plus flashcards and labs. A flashcard attempt counts correct for Good or Easy and wrong for Again or Hard. A lab attempt counts correct when its score is at least 0.8.

Each item is Unseen when it has no attempts, Learning when it has been attempted but is not Mastered, and Mastered when the last attempt is correct and not guessed and the attempt before it is correct. A guessed correct answer still counts toward accuracy. Practice Missed includes items whose latest attempt was wrong or guessed.

Coverage is items with at least one attempt over total items. Accuracy is correct attempts over all attempts. Mastery is Mastered items over total items, per pack and per domain. Levels use Mastery percent: Weak under 60%, Fair 60 to 74%, Good 75 to 89%, Mastered 90% and up. A group with no attempts is Not started.

## Features

Every screen in the Avi app carries over, and four new modes cover what a hands-on exam needs. Items marked Lab need the Lab Agent; everything else works from the link alone.

| Screen | What it does | Needs agent | Phase |
| --- | --- | --- | --- |
| Study | Pick category, topic, type, status, and count, then start a mixed study session | No | 3 |
| Dashboard | Streak, daily goal, SRS due count, mastery by domain, next suggested action | No | 2 |
| Category Overview | Mastery chart and table per domain with Start buttons (the screen in the reference screenshot) | No | 2 |
| Full Exam | Multiple choice mock for MCQ exams; timed 2 hour lab mock with 17 weighted tasks for CKA | Lab for CKA | 2, 6 |
| Category Exam | Quiz or lab drill limited to one domain | Lab for CKA | 2, 5 |
| Course | Short lessons per competency in Markdown, each ending in a quiz and a lab | No | 3 |
| Recite | Type the exact command (kubectl, etcdctl, kubeadm) from a prompt; checked by pattern | No | 3 |
| Path | Ordered study plan that unlocks domains by mastery | No | 3 |
| Tutor | Ask why an answer is right; uses the item's explanation and doc links (AI later, optional key) | No | 8 |
| Practice Missed, Review Flagged | Re-run items you missed or flagged | No | 3 |
| SRS Review, Flashcard Mode | Spaced repetition over flashcards and quiz items | No | 3 |
| Weak Areas, Weak Areas Report | Lowest mastery competencies with a drill button; exportable report | No | 3 |
| Quick Review | 10 item mixed sprint | No | 3 |
| Interview Sim | Spoken style scenario questions with model answers (useful for classes) | No | 8 |
| Item Optimizer | Flags items everyone misses or always gets right so content can be fixed | No | 8 |
| Settings | Daily goal, active pack, Lab Agent connection test, export and import progress | No | 2 |
| **New:** Lab Runner | Task on the left, browser terminal on the right, Check and Reset buttons, timer | Lab | 4, 5 |
| **New:** Break/Fix | Setup script breaks the cluster on purpose; you diagnose and repair it | Lab | 7 |
| **New:** Speed Drills | Timed imperative commands and YAML generation with dry run | Lab | 5 |
| **New:** Docs Hunt | Find the right kubernetes.io page and section fast, since docs are allowed in the exam | No | 3 |

The sidebar shows the active pack, total items, missed pool size, streak, daily goal progress and SRS due count, same as the Avi app. A pack switcher at the top of the sidebar moves between CKA, Avi, VCF and later packs.

## Exam pack format

A pack is one folder under `packs/`. The build validates it against a JSON Schema and compiles it to one JSON file the app loads.

```
packs/cka/
  pack.yaml            # exam metadata and domains
  questions/*.yaml     # multiple choice and recite items
  flashcards/*.yaml
  lessons/*.md         # Course content, front matter links to competencies
  labs/<task-id>/
    task.yaml          # prompt, weight, time, domain, cluster needs
    setup.sh           # runs in the jumpbox before the task starts
    grade.sh           # prints JSON checks, never changes the cluster
    solution.md        # shown after grading
```

**pack.yaml**

```yaml
id: cka
name: Certified Kubernetes Administrator
order: 1
version: 2026.12.0
format: performance        # mcq | performance | mixed
k8sVersion: "1.35"
durationMinutes: 120
passingScore: 66
domains:
  - id: arch
    name: Cluster Architecture, Installation and Configuration
    weight: 25
  - id: workloads
    name: Workloads and Scheduling
    weight: 15
  - id: networking
    name: Services and Networking
    weight: 20
  - id: storage
    name: Storage
    weight: 10
  - id: troubleshooting
    name: Troubleshooting
    weight: 30
```

**Question item**

```yaml
id: cka-q-0042
type: mcq                  # mcq | multi | recite
domain: storage
competency: pv-access-modes
prompt: A PVC requests ReadWriteOncePod. What does that guarantee?
choices:
  - Only one node can mount the volume
  - Only one pod in the cluster can mount the volume
  - The volume is read only for every pod but one
  - Pods on the same node share the volume
answer: 1
explanation: RWOP limits access to a single pod, stricter than RWO which limits to a single node.
docs: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes
```

**Recite item**

```yaml
id: cka-r-0007
type: recite
domain: workloads
prompt: Generate YAML for a deployment named web with image nginx:1.27 and 3 replicas, without creating it.
accept:
  - "^kubectl create deploy(ment)? web --image=nginx:1.27 --replicas=3 --dry-run=client -o yaml"
```

**Lab task**

```yaml
id: cka-lab-netpol-01
domain: networking
weight: 7                  # points in a mock exam
minutes: 8
cluster: kind-2node        # kind-1node | kind-2node | vm-kubeadm
prompt: |
  In namespace shop, allow ingress to pods labelled app=db on port 5432
  only from pods labelled app=api. Deny all other ingress to app=db.
```

**grade.sh output** (each check scores on its own, which gives partial credit):

```json
{"checks": [
  {"name": "NetworkPolicy exists in shop", "points": 2, "passed": true},
  {"name": "Selects app=db", "points": 2, "passed": true},
  {"name": "api pod can reach db:5432", "points": 2, "passed": false, "message": "connection timed out"},
  {"name": "other pods are blocked", "points": 1, "passed": true}
]}
```

## Cursor setup

This file (`docs/SPEC.md`) and `.cursor/rules/project.mdc` are already in the repo. Open the repo in Cursor and run Prompt 1. Use Agent mode with a strong model, one prompt per chat, and commit after each phase passes its checks.

## Cursor prompts

Run these in order. Each prompt is pasted as is; each phase ends with checks you verify yourself before committing. Phases 1 to 3 give you a working, shareable quiz app; phases 4 to 7 add the hands-on CKA labs.

### Prompt 1: Scaffold, pack schema and compiler

```text
Read docs/SPEC.md, sections Architecture and Exam pack format.
Set up the monorepo: npm workspaces with apps/web (Vite, React, TypeScript strict, Tailwind, React Router, Zustand, Dexie) and tools/packc.
Write a JSON Schema in packs/schema for pack.yaml, question items (mcq, multi, recite), flashcards and lab task.yaml exactly as the spec shows.
Build tools/packc: reads every folder in packs/, validates against the schema, checks ids are unique, domains exist, mcq answers are in range and recite regexes compile, then writes apps/web/public/packs/<id>.json and an index.json.
Create packs/cka/pack.yaml from the spec with 3 sample questions, 2 flashcards and 1 recite item.
Add npm scripts: dev, build (runs packc first), test, lint. Add a GitHub Actions workflow that runs packc and tests on every push.
```

Checks: `npm run build` passes; breaking a sample answer index makes packc fail with a clear message; the CI workflow is green on GitHub.

### Prompt 2: Shell, Dashboard, Category Overview and MCQ exams

```text
Build the app shell to match the reference screenshot in docs/reference-ui.png: dark navy left sidebar with nav links, a pack switcher at the top, and stats at the bottom (total items, domains, missed pool, streak, daily goal bar, SRS due). Blue header bar with the screen title.
Implement the Dexie database with tables attempts, srs, flags, notes, sessions, settings as in the spec.
Screens: Dashboard, Category Overview (Full Exam Mastery card, Category Mastery Chart with horizontal bars and "83% (18 tried)" labels, sortable table with Start Exam buttons), Full Exam and Category Exam for mcq and multi items, Settings (daily goal, active pack, export and import progress as JSON, reset progress).
Quiz runner: one question at a time, flag button, submit shows correct answer, explanation and docs link, results screen with score by domain.
Mastery and level math lives in src/lib/mastery.ts with unit tests.
```

Checks: answering questions updates the chart and table; progress survives a page reload; export then import restores it in a fresh browser profile.

### Prompt 3: Retention modes and deploy

```text
Add SRS using SM-2 in src/lib/srs.ts with tests. Every answered item and flashcard gets an srs record.
Screens: SRS Review, Flashcard Mode (flip card, rate Again, Hard, Good, Easy), Practice Missed, Review Flagged, Quick Review (10 mixed items), Weak Areas (lowest mastery competencies with Drill buttons), Weak Areas Report (printable), Recite (type the command, regex check, show the accepted answer), Course (render lessons/*.md with a quiz at the end), Path (domains unlock at 70% mastery of the previous one), Docs Hunt (show a task, learner pastes the kubernetes.io URL, accept if it matches the item's docs URL path).
Streak and daily goal tracking on the Dashboard.
Add a Cloudflare Pages config and a README section on deploying. The app must be fully static.
```

Checks: a missed item shows up in Practice Missed and as due in SRS; the site is live on a pages.dev link and works on your phone.

### Prompt 4: Lab Agent and browser terminal

```text
Create agent/ in Go. It binds to 127.0.0.1:7420, allows Origin only from the hosted app domain and localhost dev, and implements the endpoints in SPEC.md: health, start, terminal websocket, grade, reset, delete.
Use the kind Go library to create clusters named se-kind-1node and se-kind-2node pinned to the pack's k8sVersion. Start a jumpbox container (Dockerfile in agent/jumpbox: Ubuntu, kubectl, helm, etcdctl, vim, jq, bash completion, alias k=kubectl) on the kind network with the cluster's kubeconfig mounted.
The terminal websocket runs docker exec -it into the jumpbox with a PTY.
The agent loads lab scripts only from installed pack files, never from request bodies.
In the web app add a Lab Runner screen: task text on the left, xterm.js terminal on the right, Start, Check and Reset buttons, and a Connect Agent card with download links when /health fails.
Add goreleaser config to build Windows, Mac and Linux binaries on tagged releases.
```

Checks: with Docker running, Start opens a working shell where `k get nodes` shows the cluster; with the agent stopped the app shows the Connect Agent card and everything else still works.

### Prompt 5: Grading, partial credit and drills

```text
Implement grading: the agent runs grade.sh in the jumpbox with a 60 second timeout and returns its JSON checks. Validate the JSON shape and return a clear error if a grader is broken.
The Lab Runner shows each check with pass or fail, points and message, then the solution.md.
Store lab attempts in attempts with score as earned over total points so mastery math works for labs too.
Add Category Exam in lab mode for performance packs and a Speed Drills screen: a timed list of short tasks, each graded on Check, with a best time per drill.
Write 5 real CKA labs in packs/cka/labs covering one per domain, each with setup.sh, grade.sh and solution.md.
```

Checks: a half finished task earns partial points; a deliberately broken grade.sh shows an error instead of crashing; mastery bars move after lab attempts.

### Prompt 6: Timed mock exam

```text
Build the CKA Full Exam in lab mode: pick 17 tasks weighted to match domain weights, one shared cluster set, a 120 minute countdown, a task list with flags and jump navigation, and a per task context banner showing which cluster to use, like the real exam.
At the end grade every task, show total score against the 66% pass mark, score by domain and time spent per task.
Save the run in sessions and add a history table on the Dashboard.
```

Checks: a full run grades all 17 tasks; the timer survives a page reload; history shows past attempts.

### Prompt 7: Break/Fix and the VM backend

```text
Add a Break/Fix screen. Break/Fix tasks are normal lab tasks with tag breakfix whose setup.sh damages the cluster (examples in SPEC.md CKA labs).
Add a vm-kubeadm cluster type to the agent for tasks kind cannot simulate well: kubeadm upgrade, etcd backup and restore, kubelet repair. Use Multipass to create one control plane and one worker VM with kubeadm at the pack's k8sVersion. The jumpbox for these sessions is the control plane VM over SSH.
The Connect Agent card shows which cluster types are available on this machine.
```

Checks: a stopped kubelet task is detected, fixed and graded; an etcd snapshot and restore task passes end to end on the VM backend.

### Prompt 8: Second pack and the extras

```text
Add packs/avi (format mcq) with the 9 domains from the reference screenshot and 10 sample questions to prove multi pack support works with no code changes.
Add Interview Sim (scenario prompt, reveal model answer, self grade), Item Optimizer (items with under 30% or over 95% correct across attempts), and Tutor (shows explanation and docs; optional field in Settings for the user's own Claude API key to ask follow up questions).
Add a CONTRIBUTING.md explaining how to add questions and labs and run packc locally.
```

Checks: switching packs changes every screen; nothing in the code mentions CKA or Avi outside packs/.

## CKA domains and starter labs

The CKA is a 2 hour hands-on exam of 15 to 20 tasks on Kubernetes v1.35, passing at 66%. The February 2025 revision added Helm, Kustomize, operators and CRDs, the extension interfaces (CNI, CSI, CRI) and Gateway API. Confirm weights on the [official CKA page](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) before each pack release; they live only in pack.yaml.

| Domain | Weight | Key competencies |
| --- | --- | --- |
| Troubleshooting | 30% | Cluster and node failures, kubelet, control plane components, services and networking faults, logs and events, resource usage |
| Cluster Architecture, Installation and Configuration | 25% | RBAC, kubeadm install and upgrade, etcd backup and restore, HA control plane, Helm, Kustomize, CRDs and operators, CNI, CSI, CRI |
| Services and Networking | 20% | Pod networking, Services, NetworkPolicy, Gateway API, Ingress, CoreDNS |
| Workloads and Scheduling | 15% | Deployments, rollouts and rollbacks, ConfigMaps and Secrets, autoscaling, resource limits, probes, node affinity, taints and tolerations |
| Storage | 10% | StorageClasses and dynamic provisioning, PV and PVC, access modes, reclaim policies |

**Starter lab list** (24 tasks; Phase 5 builds the first 5, then fill out the rest as content work)

| Id | Domain | Task | Cluster |
| --- | --- | --- | --- |
| ts-01 | Troubleshooting | Worker NotReady: kubelet stopped and disabled | vm-kubeadm |
| ts-02 | Troubleshooting | Static pod manifest for kube-scheduler has a typo; pods stay Pending | vm-kubeadm |
| ts-03 | Troubleshooting | Service has no endpoints because of a selector mismatch | kind-2node |
| ts-04 | Troubleshooting | CoreDNS scaled to zero; fix DNS resolution | kind-2node |
| ts-05 | Troubleshooting | Pod CrashLoopBackOff from a bad command; save the error log to a file | kind-1node |
| ts-06 | Troubleshooting | Find the pod using the most CPU in a namespace and write its name to a file | kind-1node |
| ts-07 | Troubleshooting | kubelet points at the wrong CA file after a config change | vm-kubeadm |
| ar-01 | Architecture | Create a ServiceAccount, Role and RoleBinding; verify with kubectl auth can-i | kind-1node |
| ar-02 | Architecture | Upgrade the control plane and a worker by one minor version with kubeadm | vm-kubeadm |
| ar-03 | Architecture | Take an etcd snapshot, then restore it to a new data directory | vm-kubeadm |
| ar-04 | Architecture | Install a chart with Helm at a set version and values file | kind-1node |
| ar-05 | Architecture | Apply a Kustomize overlay that changes replicas and an image tag | kind-1node |
| ar-06 | Architecture | Install a CRD and create a custom resource from it | kind-1node |
| nw-01 | Networking | NetworkPolicy allowing only app=api to reach app=db on 5432 | kind-2node |
| nw-02 | Networking | Default deny all ingress in a namespace | kind-2node |
| nw-03 | Networking | Expose a deployment as NodePort on a fixed port | kind-2node |
| nw-04 | Networking | Gateway and HTTPRoute splitting traffic between two services | kind-2node |
| nw-05 | Networking | Ingress with path routing to two services | kind-2node |
| wl-01 | Workloads | Rolling update to a new image, then roll back to the previous revision | kind-1node |
| wl-02 | Workloads | Pod with requests, limits, liveness and readiness probes | kind-1node |
| wl-03 | Workloads | Schedule a pod only on nodes labelled disk=ssd; taint a node and add a toleration | kind-2node |
| wl-04 | Workloads | Mount a ConfigMap as files and a Secret as environment variables | kind-1node |
| st-01 | Storage | PV and PVC with RWO, mount in a pod, write a file that survives pod deletion | kind-1node |
| st-02 | Storage | Create a StorageClass with reclaim policy Retain and use it from a PVC | kind-1node |

Phase 5 starter five: ts-03, ar-01, nw-01, wl-01, st-01 (all run on kind, so they work before the VM backend exists).

## Open decisions and next steps

**Open decisions**

- App name and domain before Phase 3 deploys (the repo name is a placeholder).
- Repo public from day one, or private until the first pack is solid?
- Whether the VM backend uses Multipass on each learner's laptop or a home lab for personal practice only.
- Content licensing for shared packs (suggest CC BY-SA for content, MIT for code). Packs must use original questions, never recalled real exam items, which would break the exam agreement.

**Next steps**

- [x] Create the repo, add docs/SPEC.md and the Cursor rules
- [ ] Run Prompt 1
- [ ] Claude writes the full CKA question bank (about 150 MCQ and recite items) and flashcards in pack format
- [ ] Claude writes setup.sh, grade.sh and solution.md for the 24 starter labs
- [ ] Run Prompts 2 and 3, deploy, share the link with a few students for feedback
- [ ] Run Prompts 4 to 7 for hands-on labs

**Sources**

- [CNCF: Certified Kubernetes Administrator](https://www.cncf.io/training/certification/cka/)
- [Linux Foundation: CKA exam page](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/)
- [CNCF Kubestronaut FAQ](https://www.cncf.io/training/kubestronaut/kubestronaut-faq/)
