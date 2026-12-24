# Contributing

## Commit messages

This repo uses [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <short imperative summary>

<optional body: what changed and why>
```

Types:

| Type | Use for |
| --- | --- |
| `init` | the very first commit |
| `feat` | a new feature or user-visible capability |
| `fix` | a bug fix |
| `style` | look and layout (no behaviour change) |
| `perf` | speed or smoothness improvements |
| `refactor` | code changes that don't change behaviour |
| `docs` | README, guides, comments |
| `test` | adding or changing tests |
| `build` | build, packaging and tooling |
| `ci` | GitHub workflows and repository automation (`.github/workflows/`, `dependabot.yml`) |
| `chore` | everything else (version bumps, housekeeping) |

Scopes in use: the plugin's folder name (`usage-bars`, `alert-thresholds`), or none for the marketplace and docs.
Keep the subject lowercase, under ~72 characters, without a trailing full stop.
Write in British English (behaviour, colour, licence) and dates as 1 December 2026.

## Pull requests

Open a pull request against `master` and fill in the template: summary, changed files, why, impact and testing.
Tick only the checks you actually ran.

Pull requests are squash-merged, so the title becomes the commit message: write it as a Conventional Commit too. Keep a
bug fix in its own `fix:` pull request.

## Before committing

Run the same checks as CI (needs `claude` and `python3`):

```bash
bash scripts/check-plugins.sh            # every plugin
bash scripts/check-plugins.sh usage-bars # one plugin
```

## Releases

There are no packaged releases: the marketplace installs plugins straight from `master`. When a plugin's behaviour
changes, bump `version` in its `.claude-plugin/plugin.json`.
