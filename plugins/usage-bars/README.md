# Claude Usage Bars

> See your Claude Code usage at a glance. Minimal bars for context window, 5-hour and 7-day limits, and session cost, sitting right above the prompt.

![GitHub issues](https://img.shields.io/github/issues/hemiipatu/claudeplugins?style=for-the-badge)
![GitHub closed issues](https://img.shields.io/github/issues-closed/hemiipatu/claudeplugins?style=for-the-badge)
[![License: GPL v3](https://img.shields.io/badge/license-gplv3-blue.svg?style=for-the-badge)](https://www.gnu.org/licenses/gpl-3.0)
[![Maintenance](https://img.shields.io/badge/maintained%3f-yes-green.svg?style=for-the-badge)](https://github.com/hemiipatu/claudeplugins/graphs/commit-activity)
![GitHub contributors](https://img.shields.io/github/contributors/hemiipatu/claudeplugins?style=for-the-badge)
![GitHub commit activity](https://img.shields.io/github/commit-activity/m/hemiipatu/claudeplugins?style=for-the-badge)

## 📋 Overview

**usage-bars** is a Claude Code plugin (mod), part of the [ClaudePlugins](../../README.md) marketplace, that adds a single, centred row of usage bars directly above the prompt box in the terminal. Instead of running `/cost` or `/context` to check where you stand, the figures are always in view while you work.

```
━━──────── 21% context        ━━━━━━━━── 78% 5h · resets 2h        ━━━────── 27% 7d · resets 4d · ~£1.45
```

### What It Does

1. **Shows context window fill** as a percentage of the current model's window
2. **Shows 5-hour and 7-day rate limits** with a live countdown to each reset (Claude subscriptions)
3. **Shows the session's estimated cost** in pounds, marked with `~` as an estimate
4. **Colours each bar by level:** green below 70%, yellow from 70%, red from 90%
5. **Fits any terminal width** by shrinking bars and spacing on narrow screens

## ⚙️ Requirements

- **Claude Code 2.1.332 or newer** (terminal)
- **A Claude subscription** for the 5h and 7d bars; on API billing only the context bar and cost appear
- **A font with box-drawing characters** (`━` and `─`), which almost every terminal font has

## 🚀 Quick Start

### Installation

#### Adding the Marketplace First

1. **Add the marketplace** (once):
   ```
   /plugin marketplace add hemiipatu/ClaudePlugins
   ```

2. **Install the plugin:**
   ```
   /plugin install usage-bars@hemiipatu-plugins
   ```

   Or run `/plugin`, open **Discover**, and choose **usage-bars**.

#### Installing in One Step

1. **At the Claude Code prompt, run this.** It adds the marketplace and installs the plugin in one command:
   ```
   /plugin install usage-bars --marketplace hemiipatu/ClaudePlugins
   ```

2. **Confirm the prompts:**
   - Answer `y` to add the marketplace
   - Choose the **user** scope to load it in every session

   Claude Code replies `Installed usage-bars. Plugin is now active.`

#### Using a Shell

```bash
claude plugin marketplace add hemiipatu/ClaudePlugins
claude plugin install usage-bars@hemiipatu-plugins
```

Or in one step:

```bash
claude plugin install usage-bars --marketplace hemiipatu/ClaudePlugins
```

#### Running From a Local Copy

1. **Clone the repository:**
   ```bash
   git clone https://github.com/hemiipatu/ClaudePlugins.git
   ```

2. **Start Claude Code with the plugin loaded:**
   ```bash
   claude --plugin-dir ./ClaudePlugins/plugins/usage-bars
   ```

### Usage

The bars appear after Claude Code's first reply in a session, once a usage reading exists.

| Action | Command |
|--------|---------|
| Hide or show the bars | `/usage-bars` |
| Uninstall | `/plugin uninstall usage-bars` |

## 🏗️ Architecture Diagram

```
Claude Code session starts
        ↓
session.start hook reads $.session.usage()
        ↓
Each API response raises session.measure
        ↓
Context %, rate limits and cost stored in session state
        ↓
ui.render hook on AbovePrompt draws the bars
        ↓
Reset countdowns recomputed on every redraw
```

## 📁 Directory Structure

```
usage-bars/
├── .claude-plugin/
│   └── plugin.json                     (Plugin manifest)
├── hooks/
│   ├── hooks.json                      (Names the hooks module)
│   └── register.tsx                    (Hooks and rendering)
├── types/
│   └── index.d.ts                      (State type contract)
├── tsconfig.json                       (Type-checking config)
└── README.md
```

## 🧩 Components

### 1. **register.tsx** - Hooks Module
- **Platform:** Claude Code terminal
- **Features:**
  - Reads usage on `session.start` and every `session.measure`
  - Draws the band through a `ui.render` hook on `AbovePrompt`
  - Registers the `/usage-bars` toggle command
- **Best for:** Changing what is shown or how it looks

### 2. **index.d.ts** - State Contract
- **Platform:** Claude Code plugin validator
- **Features:**
  - Declares the `usage` and `isHidden` session state values
- **Best for:** Type-checking with `tsc -p .`

## ⚙️ Configuration

### Changing the Currency Rate

Claude Code reports cost in US dollars. The plugin converts it with a fixed rate:

**`hooks/register.tsx`:**
```ts
const USD_TO_GBP = 0.79  // Change to the current rate
```

### Changing Colour Thresholds

**`hooks/register.tsx`:**
```ts
function tone(p: number) {
  return p >= 90 ? 'error' : p >= 70 ? 'warning' : 'success'
}
```

### Changing Bar Width and Spacing

Bars range from 5 to 10 characters and gaps from 3 to 18 spaces. Edit the `Math.max` / `Math.min` limits on `barW` and `gap` in `hooks/register.tsx`.

## 🐛 Troubleshooting

### Bars don't appear

**Problem:** Nothing shows above the prompt

**Solutions:**
1. **Send a message first:** the bars need a usage reading from Claude Code's first reply
2. **Check they aren't hidden:** run `/usage-bars` to toggle them back on
3. **Check the plugin is installed:**
   ```
   /plugin
   ```

### Only the context bar shows

**Problem:** No 5h or 7d bars

**Solution:** Rate-limit windows are reported only on a Claude subscription. API billing has none.

### Cost looks wrong

**Problem:** The pound figure differs from your bill

**Solution:** The cost is Claude Code's local estimate at list prices, converted at a fixed rate. It is not billing data. On a subscription, usage inside your plan is not charged per dollar.

### Bars wrap onto two lines

**Problem:** The row breaks on a narrow terminal

**Solution:** Widen the terminal, or lower the `gap` and `barW` maximums (see Configuration).

## 🔒 Security

- **No network access:** The plugin makes no requests; every figure comes from Claude Code itself
- **No files written:** Values live only in the session's state
- **No tool changes:** It never blocks, rewrites or runs tools
- **Read-only:** It observes usage and draws; it changes nothing about how Claude works

## 📚 File Reference

| File | Purpose | Platform |
|------|---------|----------|
| `.claude-plugin/plugin.json` | Plugin manifest | Claude Code |
| `hooks/hooks.json` | Hooks module entry | Claude Code |
| `hooks/register.tsx` | Usage hooks and bar rendering | Claude Code |
| `types/index.d.ts` | State type contract | Claude Code |
| `tsconfig.json` | Type-checking config | TypeScript |
| `README.md` | This file | All |

## 📄 License

This project is licensed under the **GNU General Public License v3.0**. See [LICENSE](../../LICENSE) file for details.

## 🤝 Contributing

To report issues or suggest improvements:

1. **Check existing issues:** [https://github.com/hemiipatu/ClaudePlugins/issues](https://github.com/hemiipatu/ClaudePlugins/issues)
2. **Submit a new issue:** [https://github.com/hemiipatu/ClaudePlugins/issues/new](https://github.com/hemiipatu/ClaudePlugins/issues/new)
3. **Provide details:**
   - Plugin name (`usage-bars`)
   - Operating system and terminal
   - Claude Code version (`claude --version`)
   - Subscription or API billing
   - Description or screenshot of the unexpected behaviour
   - Steps to reproduce the issue

## 🔗 Related Resources

- [Claude Code Documentation](https://code.claude.com/docs)
- [Claude Code Plugins](https://code.claude.com/docs/en/plugins)
- [GNU GPL v3](https://www.gnu.org/licenses/gpl-3.0)

---

**Last Updated:** November 2026
