# Configuration: `.claude/nanoflow.json`

<sub>[nanoflow](../README.md) by [nanosite.ai](https://nanosite.ai)</sub>

One file, committed to your repo, read by both the Claude Code plugin and the CLI. Every field is optional;
with no file at all, the plugin still shows your worktrees from plain `git` + `gh`.

**Where it's read from** (first hit wins): the current checkout's `.claude/nanoflow.json`, the main
checkout's, then a personal `~/.claude/nanoflow/<repo-folder-name>.json` (to try nanoflow on a repo without
committing anything).

`nf init` writes a starter from what your repo already has. The JSON schema
([nanoflow.schema.json](../nanoflow.schema.json)) gives your editor completion.

## Fields

| Field | Default | What it does |
|---|---|---|
| `mainBranch` | `"main"` | The branch PRs merge into; "ahead" counts and PR titles are taken against it. |
| `github.repo` | from the `origin` remote | `owner/name`, when the remote isn't GitHub or there are several. |
| `github.board` | none | `{ "owner": "acme", "number": 3 }`: your GitHub Project (v2). Its ids are looked up once and cached in `.git/nanoflow/board.json`. Ignored with `ticket.tracker: "jira"`. |
| `github.board.statuses` | `Backlog`, `Ready`, `In progress`, `In review`, `Done` | Your Status column names per step, e.g. `{ "in-progress": "Doing" }`. |
| `ticket.tracker` | `"github"` | Where tickets live: `"github"` (issues) or `"jira"`; see [Tickets in Jira](#tickets-in-jira). |
| `jira.site` / `jira.project` | none / the `keyPattern` prefix | The Jira Cloud site (`https://acme.atlassian.net`) and the project new tickets go to. |
| `jira.statuses` | `Backlog`, `To Do`, `In Progress`, `In Review`, `Done` | Your workflow's status per step, e.g. `{ "in-review": "Code Review" }`. |
| `jira.issueTypes` | Bug for bug/fix, else Task | Jira issue type per `--type`, e.g. `{ "feat": "Story" }`. |
| `ticket.keyPattern` | `"\\d+"`; Jira: `"[A-Z][A-Z0-9]+-\\d+"` | Regex for one ticket key, e.g. `"ED-\\d+"`. |
| `ticket.branchPattern` | `"(?:^\|/)(<keyPattern>)-"` | Regex; its first group is the ticket key in a branch (`feat/712-x` → 712, `fix/ED-712-x` → ED-712). |
| `ticket.urlTemplate` | GitHub issue URL | Ticket links; `{ticket}` is the key: `"https://acme.atlassian.net/browse/{ticket}"`. |
| `ticket.types` | `feature`, `bug`, `chore`, `refactor` | What `--type` accepts. |
| `ticket.labels` | none | Label templates: `{ "type": "type:{type}", "area": "area:{area}" }`. |
| `ticket.sections` | Definition / Implementation plan / Test plan / Definition of Done; bugs: Symptom / Reproduction / Root cause / Fix / Testing | Body headings for `ticket new`; `--definition`, `--plan`, `--test-plan` fill the first three. |
| `slot.file` / `slot.key` | `.worktree.json` / `"slot"` | The per-worktree slot record (kept out of git via `.git/info/exclude`). |
| `slot.mainSlot` | `0` | The main checkout's slot. |
| `host` | `"localhost"` | Host in service URLs. |
| `services[]` | none | See below. |
| `env.export` | `{}` | Env for every process `nf up` starts. Values take placeholders. |
| `env.worktree` | `{}` | Like `export`, but only off the main slot (e.g. a queue prefix that must differ from main's). |
| `env.files` | `{}` | `{ "apps/api/.env": { "PORT": "{port:api}" } }`: keys written into a new worktree's files. |
| `worktree.dir` | `"../{repo}-{feature}"` | Where new worktrees go, relative to the main checkout. |
| `worktree.branch` | `"feat/{feature}"` | A new worktree's branch. `"{type}/{feature}"` names it by `--type`: `fix/ED-712-x`. |
| `worktree.copy` | `[".env"]` | Gitignored files copied from the main checkout (shared secrets, shared database). |
| `worktree.install` | none | Run in a new worktree, e.g. `"npm install"`. |
| `stack.before` | `[]` | Shell commands `nf up` runs first (e.g. build shared packages). |
| `stack.stateDir` | `".nanoflow"` | Per-checkout logs and pid of `nf up --bg`. |
| `stack.timeoutSeconds` | `180` | How long `nf up` waits for the services to answer. |
| `checks` | `{}` | `nf check`: `{ "typecheck": "npm run typecheck", "test": "npm test" }`. |
| `pr.conventional` | `true` | Refuse a PR title that isn't a Conventional Commit. |
| `pr.ticketRef` | `"suffix"` | Where the PR title names the ticket, when it doesn't already: `"suffix"` `feat: x (#712)`, `"scope"` `feat(ED-712): x`, `"none"`. |
| `pr.shotsBranch` | `"assets/pr-screenshots"` | Orphan branch for PR screenshots (created on first use). |
| `title.enabled` | `true` | Rename the Claude Code session and terminal tab at each step. Inside [herdr](https://herdr.dev), its workspace, tab and pane are renamed too, context first: `lease expiry · #712`. |
| `title.format` | `"{short} · {ref} · {branch}"` | The title. herdr's labels leave the branch out. |
| `teardown.checklist` | close the browser, delete local screenshots | Printed after every teardown, for what only the agent can do. |

### Plugin-only fields

| Field | Default | What it does |
|---|---|---|
| `provider.snapshot` / `provider.local` | none | A command printing the [provider contract](provider-contract.md) as JSON. With the CLI: `["nanoflow", "flow", "--json"]` and `[…, "--local"]`. Without one, the plugin scans with `git` + one `gh` GraphQL query. |
| `poll.localSeconds` | `15` | How often git state and ports are re-read. |
| `poll.githubSeconds` | `300` (min 60) | How often tickets, PRs and CI are re-read: one GraphQL query each time. |
| `rules[]` | none | Your own Bash command → toast rules, tried before the built-in ones. `{ "match": "\\bmake deploy\\b", "label": "deploy", "kind": "ship", "toast": { "ok": "Deployed 🚀", "fail": "Deploy failed" }, "rescan": "full", "important": true }` |
| `actions` | plain git / gh | The pane's buttons; see below. |

Personal settings (not in the repo) are in the plugin's options: `toasts` (`all` / `important` / `off`),
`desktopNotifications` (`all` / `important` / `off`, see below) and `openPaneOnStart`.

## Desktop notifications

nanoflow also sends native OS notifications, so you see them when you're not looking at the terminal: a
Windows toast in Action Center, or a banner in macOS Notification Center (`notify-send` on Linux, when it's
installed). Each notification has a category, which is its title (`nanoflow · CI`). The
`desktopNotifications` setting picks which categories are sent. It defaults to `all`.

| Category | When | `important` | `all` |
|---|---|:-:|:-:|
| Claude needs you | Claude waits for a permission or for your input | ✓ | ✓ |
| CI | CI turned green or red on a PR, a check went red → green | ✓ | ✓ |
| Pull request | PR opened, merged, closed without merge | ✓ | ✓ |
| Worktree | worktree created or removed, the teardown prompt after a merge | ✓ | ✓ |
| Failed | anything that failed: a check, an action, the provider | ✓ | ✓ |
| Claude finished | Claude finished replying in a session (the main loop, not subagents) | | ✓ |
| Service | a dev service came up or stopped | | ✓ |
| Ticket | a ticket closed | | ✓ |
| Activity | rules starting or passing, skills, the browser, pane actions | | ✓ |

A rule marked `"important": true` is sent at `important` as well, the same as with toasts. To avoid
duplicates:

- A repo-wide event, such as a PR merge or a CI result, is sent by only one of your open sessions.
- If the same notification comes again within 5 seconds, it is sent once.
- The "waiting for your input" reminder is skipped when "Claude finished" was just sent.
- Sessions with nobody at the prompt send nothing: `claude -p`, the SDK, scheduled runs.

Nothing needs installing:

- **Windows** shows them through PowerShell, which is built in. They appear under "Windows PowerShell".
- **macOS** shows them from a small app nanoflow builds for itself, so they appear under "nanoflow" (see
  below). The first time, macOS asks whether to allow them: the request is a banner that goes away by itself,
  and when it goes unanswered nanoflow's notifications stay off. Turn them on in System Settings →
  Notifications → nanoflow. Until then nanoflow sends them through `osascript` instead, under "Script
  Editor", where a click can't open the session, and says so once a session.

### Clicking a notification brings up its session

- "Claude needs you" and "Claude finished" switch to the tab of the session that sent them, even when
  several sessions share a folder.
- A worktree's event (CI, a PR, a service) opens the session working in that worktree.
- A session that has ended is resumed in a new tab, in the folder it ran in.

When it sends a notification, the session records where it runs: its process, and its terminal (the iTerm2
tab, the tty, the Windows Terminal tab). It saves these in `~/.claude/nanoflow/clicks.json` under a random
token, and the notification carries only that token, so the click goes straight back. An unknown token
does nothing. Notifications stay clickable for a week.

- **Windows**: Windows Terminal. The click opens a `nanoflow://` link, which nanoflow registers for your
  Windows user the first time it sends a notification (no admin needed).
- **macOS**: iTerm2 and Terminal.app. nanoflow builds itself a small app, `~/.claude/nanoflow/nanoflow.app`,
  with `osacompile`, which ships with macOS, and posts notifications from it. A click opens the app, and
  the app opens the session. Nothing to install. The first time, macOS asks to allow notifications from
  "nanoflow" (see above), and to let it control your terminal. The app can't tell which notification was clicked, so
  any click opens the session of the newest one. With
  [`terminal-notifier`](https://github.com/julienXX/terminal-notifier) installed
  (`brew install terminal-notifier`), nanoflow uses it instead, and each notification opens its own
  session. When the session runs in another app, such as VS Code, a click brings that app forward.

## Services

```json
{ "name": "api", "base": 3001, "step": 10, "path": "/healthz", "start": { "run": "npm start", "cwd": "apps/api" } }
```

| Key | What it does |
|---|---|
| `name` | Shown in the pane, `nf env`, `nf logs <name>`, and as `{port:<name>}` in templates. |
| `base` / `step` | Port = `base + slot × step`. Leave `base` out for a process without a port (a worker). |
| `path` | Health path probed for "is it up"; any HTTP answer counts. Default `/`. |
| `open` | The service "Open app" links to. |
| `start.run` / `start.cwd` | How `nf up` starts it (a shell command, in `cwd` relative to the checkout). |
| `optional` | Only started with `nf up --with <name>`. |
| `ready` | `false` = `nf up` doesn't wait for it to answer. |

## Placeholders

Templates in `env`, `worktree`, `title.format` and `actions` take:

| Placeholder | Value |
|---|---|
| `{slot}` | the worktree's slot |
| `{port:<service>}`, `{origin:<service>}` | that service's port / `http://host:port` on this slot |
| `{host}` | `host` |
| `{repo}` | the main checkout's folder name |
| `{feature}`, `{ticket}`, `{slug}` | the worktree's name `712-site-offline` (or `ED-712-site-offline`), and its parts |
| `{type}` | in `worktree`: the task's `--type`, else the first of `ticket.types` |
| `{branch}`, `{short}`, `{ref}` | in `title.format`; `{ref}` is the ticket as written: `#712`, or `ED-712` |

In the plugin's `actions`: `{ticket}` (the key) `{ref}` `{title}` `{name}` `{feature}` `{path}` `{branch}` `{pr}` `{mainRoot}`.

An unknown placeholder is an error in the CLI, so a typo fails loudly instead of writing an empty port.

## Tickets in Jira

With `"ticket": { "tracker": "jira" }` tickets are Jira keys (`ED-712`), and nanoflow reads, moves, comments
on and creates them in Jira the way it does GitHub issues. PRs and CI still come from GitHub.

```json
{
  "mainBranch": "develop",
  "ticket": { "tracker": "jira", "keyPattern": "ED-\\d+", "types": ["feat", "fix", "chore", "refactor"] },
  "jira": { "site": "https://acme.atlassian.net", "statuses": { "in-review": "Code Review" } },
  "worktree": { "branch": "{type}/{feature}" },
  "pr": { "ticketRef": "scope" }
}
```

**Log in once per machine.** nanoflow reaches Jira the way it reaches GitHub through `gh`: through
[acli](https://developer.atlassian.com/cloud/acli/guides/install-acli/), Atlassian's CLI, which keeps the login
itself. Install it, then run `nf jira login` **in your own terminal** (it runs `acli jira auth login --web`: sign
in in the browser, then pick your site in the terminal; an agent's shell can't answer that prompt).
nanoflow never holds a Jira secret. `nf jira whoami` and `nf doctor` show the site and account acli uses; acli
must be logged in to `jira.site` (`acli jira auth switch` when it has several).

| Step | GitHub issues | Jira |
|---|---|---|
| `nf task start ED-712 --type fix` | issue → In progress, comment | reads the title, → In Progress, comments the branch; worktree `../<repo>-ED-712-<slug>`, branch `fix/ED-712-<slug>` |
| `nf task start --new "…"` / `nf ticket new "…"` | creates the issue | creates it in `jira.project` (issue type from `jira.issueTypes`: Bug for bug/fix, else Task) |
| `nf pr create` | `… (#712)` + `Closes #712`, → In review | `fix(ED-712): …` + a link to the ticket, comments the PR link, → In Review |
| `nf task done` | → Done | → Done |
| `nf flow`, the dashboard | titles, columns | titles and workflow status; the Tickets tab (GitHub's open issues) stays empty |

- A move goes through whichever transition leads to the status `jira.statuses` names for the step (defaults:
  `To Do`, `In Progress`, `In Review`, `Done`). A workflow without one is reported, not an error.
- Not logged in, nothing breaks: `nf task start ED-712 --title "…"` still names the worktree, branch and PR,
  and tells you each move it couldn't make.
- `keyPattern` defaults to any Jira key (`[A-Z][A-Z0-9]+-\d+`); narrow it to your project's (`ED-\d+`) so other
  keys in branch names aren't mistaken for tickets. It also sets the default `jira.project` (`ED`).
- The `jira.site` gives ticket links `<site>/browse/ED-712`; `ticket.urlTemplate` overrides them.
- The dashboard reads Jira through `nanoflow flow --json` (its `provider`, which `nf init` sets up).

## Pane actions

```json
"actions": {
  "startDev":  { "label": "Start dev", "run": ["nanoflow", "up", "--bg"] },
  "stopDev":   { "label": "Stop", "run": ["nanoflow", "kill"], "confirm": true },
  "pickUp":    { "label": "Pick up", "prompt": "Pick up ticket #{ticket} ({title}) in the worktree at {path}: `nanoflow board set {ticket} in-progress`, then plan the work." },
  "teardown":  { "label": "Teardown", "run": ["nanoflow", "wt", "remove", "{feature}", "--delete-branch", "--yes"], "cwd": "main", "confirm": true },
  "startTask": { "label": "Start", "prompt": "Start ticket #{ticket} ({title}) with `nanoflow task start {ticket}`, then plan the work." },
  "newTicket": { "label": "Create", "run": ["nanoflow", "ticket", "new", "{title}"], "cwd": "main" }
}
```

`run` runs on your machine (no shell) in the selected worktree, or the main checkout with `"cwd": "main"`.
`prompt` hands the work to Claude instead. `confirm` asks first. `null` removes a button.
A worktree's buttons show when you expand its card; `pickUp` only while its ticket isn't In progress, In review or Done yet and has no PR.

## A full example

A monorepo with a web app, an API, a worker and a background queue:

```json
{
  "$schema": "https://raw.githubusercontent.com/nanosite-ai/nanoflow/main/nanoflow.schema.json",
  "github": { "board": { "owner": "acme", "number": 3 } },
  "ticket": { "labels": { "type": "type:{type}", "area": "area:{area}" } },
  "services": [
    { "name": "web", "base": 5173, "step": 10, "open": true, "start": { "run": "npm run dev", "cwd": "apps/web" } },
    { "name": "api", "base": 3001, "step": 10, "path": "/healthz", "start": { "run": "npm start", "cwd": "apps/api" } },
    { "name": "worker", "start": { "run": "npm run worker", "cwd": "apps/api" } }
  ],
  "env": {
    "export": { "VITE_PORT": "{port:web}", "VITE_API": "{origin:api}", "PORT": "{port:api}" },
    "worktree": { "QUEUE_PREFIX": "jobs-{feature}" },
    "files": { "apps/api/.env": { "PORT": "{port:api}", "APP_ORIGIN": "{origin:web}" } }
  },
  "worktree": { "copy": [".env", "apps/api/.env", "apps/web/.env"], "install": "npm install" },
  "stack": { "before": ["npm run build -w packages/shared"] },
  "checks": { "typecheck": "npm run typecheck", "lint": "npm run lint", "test": "npm test", "e2e": "npx playwright test" },
  "provider": { "snapshot": ["nanoflow", "flow", "--json"], "local": ["nanoflow", "flow", "--json", "--local"] }
}
```
