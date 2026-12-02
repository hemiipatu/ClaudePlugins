# Claude Plugins

> A collection of Claude Code plugins. Add the marketplace once, then install whichever plugins you want with one line.

![GitHub issues](https://img.shields.io/github/issues/hemiipatu/claudeplugins?style=for-the-badge)
![GitHub closed issues](https://img.shields.io/github/issues-closed/hemiipatu/claudeplugins?style=for-the-badge)
[![License: GPL v3](https://img.shields.io/badge/license-gplv3-blue.svg?style=for-the-badge)](https://www.gnu.org/licenses/gpl-3.0)
[![Maintenance](https://img.shields.io/badge/maintained%3f-yes-green.svg?style=for-the-badge)](https://github.com/hemiipatu/claudeplugins/graphs/commit-activity)
![GitHub contributors](https://img.shields.io/github/contributors/hemiipatu/claudeplugins?style=for-the-badge)
![GitHub commit activity](https://img.shields.io/github/commit-activity/m/hemiipatu/claudeplugins?style=for-the-badge)
[![Check plugins](https://img.shields.io/github/actions/workflow/status/hemiipatu/ClaudePlugins/check-plugins.yml?branch=master&label=checks&style=for-the-badge)](https://github.com/hemiipatu/ClaudePlugins/actions/workflows/check-plugins.yml)

## 📋 Overview

**ClaudePlugins** is a Claude Code plugin marketplace. Each plugin lives in its own folder under `plugins/`, with its own README, and is listed in `.claude-plugin/marketplace.json` so it installs with a single command.

### What It Does

1. **Lists every plugin** in one marketplace you add once
2. **Installs plugins individually**, so you only get the ones you want
3. **Keeps each plugin self-contained** in its own folder with its own documentation
4. **Updates through Claude Code** with `claude plugin update`

## ⚙️ Requirements

- **Claude Code 2.1.332 or newer**
- **Internet connection** to add the marketplace from GitHub
- Each plugin may list further requirements in its own README

## 🚀 Quick Start

For detailed installation, verification, updating and uninstallation steps, see the [Installation Guide](docs/INSTALLATION_GUIDE.md).

### Adding the Marketplace

Add the marketplace once. This installs nothing by itself; it makes the plugins available to install.

```
/plugin marketplace add hemiipatu/ClaudePlugins
```

From a shell:

```bash
claude plugin marketplace add hemiipatu/ClaudePlugins
```

Then install any plugin by name, using the marketplace name `hemiipatu-plugins`:

```
/plugin install <plugin>@hemiipatu-plugins
```

You can also browse and install from the menu: run `/plugin`, open **Discover**, and pick a plugin.

### Installing in One Step

You can also skip the separate step above. This command adds the marketplace (if needed) and installs the plugin:

1. **At the Claude Code prompt, run:**
   ```
   /plugin install <plugin> --marketplace hemiipatu/ClaudePlugins
   ```

2. **Confirm the prompts:**
   - Answer `y` to add the marketplace (first time only)
   - Choose the **user** scope to load the plugin in every session

#### Using a Shell

```bash
claude plugin install <plugin> --marketplace hemiipatu/ClaudePlugins
```

#### Using the Desktop App

Click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `hemiipatu/ClaudePlugins`, then **Add plugin**.

### Available Plugins

| Plugin | Description | Install |
|--------|-------------|---------|
| [usage-bars](plugins/usage-bars/README.md) | Minimal usage bars above the prompt: context window, 5-hour and 7-day limits, session cost | `/plugin install usage-bars --marketplace hemiipatu/ClaudePlugins` |
| [alert-thresholds](plugins/alert-thresholds/README.md) | Toasts when the context window or the 5-hour or 7-day limit crosses a level you choose | `/plugin install alert-thresholds --marketplace hemiipatu/ClaudePlugins` |

## 🏗️ Architecture Diagram

```
User runs /plugin install <plugin> --marketplace hemiipatu/ClaudePlugins
        ↓
Claude Code fetches this repository
        ↓
Reads .claude-plugin/marketplace.json
        ↓
Finds the plugin's entry and its folder under plugins/
        ↓
Installs that plugin at the chosen scope
        ↓
Plugin loads in the current and future sessions
```

## 📁 Directory Structure

```
ClaudePlugins/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── config.yml                  (Issue chooser settings and support links)
│   │   └── issue.yml                   (Form for issues and suggestions)
│   ├── workflows/
│   │   ├── check-plugins.yml           (CI: validate and test every plugin)
│   │   └── codeql.yml                  (CodeQL security analysis)
│   └── dependabot.yml                  (Weekly GitHub Actions updates)
├── .claude-plugin/
│   └── marketplace.json                (Lists every plugin)
├── plugins/
│   ├── usage-bars/                     (Usage bars above the prompt)
│   │   ├── .claude-plugin/
│   │   │   └── plugin.json
│   │   ├── hooks/
│   │   ├── types/
│   │   └── README.md
│   └── alert-thresholds/               (Toasts at usage levels)
│       ├── .claude-plugin/
│       │   └── plugin.json
│       ├── hooks/
│       ├── types/
│       └── README.md
├── docs/
│   └── INSTALLATION_GUIDE.md           (Installation instructions)
├── scripts/
│   └── check-plugins.sh                (The checks CI runs; runnable locally)
├── LICENSE
└── README.md
```

## 🧩 Components

### 1. **marketplace.json** - Marketplace Listing
- **Platform:** Claude Code `/plugin install`
- **Features:**
  - Names the marketplace and its owner
  - Lists each plugin with its folder as `source`
- **Best for:** Adding a new plugin to the collection

### 2. **plugins/** - Plugin Folders
- **Platform:** Claude Code
- **Features:**
  - One self-contained folder per plugin
  - Each has its own `plugin.json` and README
- **Best for:** Reading about, changing or testing a single plugin

## ⚙️ Configuration

### Adding a New Plugin

1. Create a folder under `plugins/` with the plugin's files
2. Add an entry to `.claude-plugin/marketplace.json`:
   ```json
   { "name": "<plugin>", "source": "./plugins/<plugin>", "description": "<one line>" }
   ```
3. Check it (validation, type errors and tests):
   ```bash
   bash scripts/check-plugins.sh <plugin>
   ```
4. Add a row to the Available Plugins table above

### Checks (CI)

Every push to `master` and every pull request runs `.github/workflows/check-plugins.yml`. It installs Claude Code twice, once at **2.1.332** (the oldest supported version) and once at **latest**, and runs `scripts/check-plugins.sh`, which fails when:

- `claude plugin validate` fails for the marketplace or any plugin
- A plugin has TypeScript errors (validate reports these only as warnings)
- A plugin's tests fail (`claude plugin test`)
- `marketplace.json` and the `plugins/` folders disagree (a folder not listed, a listed plugin with no folder, or a name mismatch)

Run the same checks locally before pushing; no login is needed:

```bash
bash scripts/check-plugins.sh             # every plugin
bash scripts/check-plugins.sh usage-bars  # one plugin
```

## 🐛 Troubleshooting

### Marketplace not found

**Problem:** `Marketplace file not found at ...`

**Solution:** Check the repository name is exactly `hemiipatu/ClaudePlugins` and that it is public. Run `/plugin marketplace list` to see which marketplaces you have added.

### Plugin not found

**Problem:** `Plugin "<plugin>" not found in marketplace`

**Solution:** Check the plugin name against the Available Plugins table; names are lowercase.

### Getting the latest version

**Problem:** A fix was released but you still see the old behaviour

**Solution:**
```bash
claude plugin update <plugin>
```
If the new version still doesn't appear, refresh the marketplace first:
```bash
claude plugin marketplace update hemiipatu-plugins
```
Then run `/reload-plugins` in Claude Code.

## 🔒 Security

- **Readable source:** Every plugin's code is in this repository for you to review before installing
- **Installed per plugin:** Adding the marketplace installs nothing on its own
- **Per-plugin details:** Each plugin's README describes what it accesses

To report a vulnerability privately, see the [Security Policy](SECURITY.md).

### Automated Checks

- Check plugins runs on every push to `master` and every pull request, with the oldest supported and the latest Claude Code (see [Checks (CI)](#checks-ci)).
- CodeQL scans the plugins' TypeScript and the GitHub Actions workflows on pushes, pull requests, and weekly. Alerts appear in the repository's Security tab; code scanning must be enabled for the repository, and CodeQL default setup disabled when using this advanced workflow.
- Dependabot keeps the GitHub Actions up to date weekly.

## 📚 File Reference

| File | Purpose | Platform |
|------|---------|----------|
| `.claude-plugin/marketplace.json` | Marketplace listing | Claude Code |
| `plugins/usage-bars/` | Usage bars plugin | Claude Code |
| `plugins/alert-thresholds/` | Usage alerts plugin | Claude Code |
| `scripts/check-plugins.sh` | Validates and tests every plugin | Bash |
| `.github/workflows/check-plugins.yml` | Runs the checks on push and pull request | GitHub Actions |
| `.github/workflows/codeql.yml` | CodeQL security analysis | GitHub Actions |
| `.github/dependabot.yml` | Weekly GitHub Actions updates | GitHub Actions |
| `.github/ISSUE_TEMPLATE/config.yml` | Issue chooser settings and support links | All |
| `.github/ISSUE_TEMPLATE/issue.yml` | Form for issues and suggestions | All |
| `docs/INSTALLATION_GUIDE.md` | Installation instructions | All |
| `CONTRIBUTING.md` | Commit message conventions and checks to run | All |
| `SECURITY.md` | How to report a vulnerability privately | All |
| `.editorconfig` | Line endings, indentation and encoding for editors | All |
| `.gitignore` | Files Git does not track | All |
| `LICENSE` | GPL v3 License | All |
| `README.md` | This file | All |

## 📄 License

This project is licensed under the **GNU General Public License v3.0**. See [LICENSE](LICENSE) file for details.

## 🤝 Contributing

To report issues or suggest improvements:

1. **Check existing issues:** [https://github.com/hemiipatu/ClaudePlugins/issues](https://github.com/hemiipatu/ClaudePlugins/issues)
2. **Submit a new issue:** [https://github.com/hemiipatu/ClaudePlugins/issues/new/choose](https://github.com/hemiipatu/ClaudePlugins/issues/new/choose)
3. **Provide details:**
   - Plugin name
   - Operating system and terminal
   - Claude Code version (`claude --version`)
   - Description or screenshot of the unexpected behaviour
   - Steps to reproduce the issue

## 🔗 Related Resources

- [Claude Code Documentation](https://code.claude.com/docs)
- [Claude Code Plugins](https://code.claude.com/docs/en/plugins)
- [GNU GPL v3](https://www.gnu.org/licenses/gpl-3.0)

---

**Last Updated:** December 2026
