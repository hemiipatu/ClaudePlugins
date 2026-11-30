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
━━────── 21% context         ━━━━━━── 78% 5h · resets 2h         ━━────── 27% 7d · resets 4d · ~$1.84
```

### What It Does

1. **Shows context window fill** as a percentage of the current model's window
2. **Shows 5-hour and 7-day rate limits** with a live countdown to each reset (Claude subscriptions)
3. **Shows the session's estimated cost** on API billing, in US dollars, pounds or euros, marked with `~` as an estimate (hidden on a subscription, where it is not a charge)
4. **Colours each bar by level:** green below 70%, yellow from 70%, red from 90%
5. **Scales with the terminal:** the row takes 65% of the width (adjustable), with bars and gaps growing and shrinking together as you resize; on narrow screens it shortens reset times rather than cutting a bar off
6. **Offers an ASCII style** for terminals or fonts that draw box-drawing characters wrongly

## ⚙️ Requirements

- **Claude Code 2.1.332 or newer** (terminal)
- **A Claude subscription** for the 5h and 7d bars; on API billing the context bar and the cost appear instead
- **A font with box-drawing characters** (`━` and `─`), which almost every terminal font has; otherwise set **Bar style** to `ascii`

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

The bars appear once Claude Code has a usage reading. Until the first reply reports how full the context window is, the context bar is drawn empty with `--%`.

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
(skipped when nothing drawn changed, so no needless redraws)
        ↓
ui.render hook on AbovePrompt draws the bars
        ↓
Once a minute, reset times are checked; the bars redraw
only when a label changes (resets 2h → resets 1h)
```

## 📁 Directory Structure

```
usage-bars/
├── .claude-plugin/
│   └── plugin.json                     (Plugin manifest)
├── hooks/
│   ├── hooks.json                      (Names the hooks module)
│   ├── register.tsx                    (Hooks, layout and rendering)
│   └── register.test.tsx               (Layout and rendering tests)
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

### Where Settings Live

The plugin has six settings: **Bar style**, **Row width**, **Currency**, **Show resets**, **Show cost** and **Show cost on subscriptions**. Where you change them depends on how it is loaded:

| Loaded with | Change settings in |
|-------------|--------------------|
| `/plugin install` (marketplace) | `/plugin` → **usage-bars** → configure |
| `claude --plugin-dir` (local copy) | `/config`, or `~/.claude/settings.json` (below) |

A local copy loaded with `--plugin-dir` is not listed as installed in `/plugin`, so set it in `~/.claude/settings.json`:

```json
{
  "pluginConfigs": {
    "usage-bars": {
      "options": {
        "rowWidth": "50",
        "barStyle": "line",
        "showResets": true,
        "showCost": true,
        "currency": "USD",
        "showCostOnSubscription": false
      }
    }
  }
}
```

Values must be one of the listed choices, or the default is used. Restart Claude Code after editing the file.

### Showing or Hiding Resets and Cost

Set **Show resets** or **Show cost** to `false` (see Where Settings Live). A hidden part takes its `·` with it:

| Show resets | Show cost | Last bar reads |
|-------------|-----------|----------------|
| ✔ | ✔ | `35% 7d · resets 16h · ~$0.00` |
| ✘ | ✔ | `35% 7d · ~$0.00` |
| ✔ | ✘ | `35% 7d · resets 16h` |
| ✘ | ✘ | `35% 7d` |

Hiding them also leaves more room for the bars.

On a subscription the cost is hidden even with **Show cost** on; see Reading the Cost.

### Choosing the Bar Style

Set **Bar style** (see Where Settings Live):

| Value | Bars | Use when |
|-------|------|----------|
| `line` (default) | `━━━━━─────` | Your terminal font draws box-drawing characters at single width |
| `ascii` | `=====-----` | Bars look doubled, misaligned or show as boxes |

`ascii` also swaps `·` for `|` and the currency symbol for its code (`USD `, `GBP `, `EUR `), so the row is plain ASCII.

### Reading the Cost

The cost is Claude Code's own estimate, priced locally at list prices. It is not billing data.

| You see | It means |
|---------|----------|
| `~$1.84` | About $1.84 so far this session |
| `<$0.01` | More than nothing, but under a cent |
| `~$1.84?` | Part of the session used a model Claude Code has no price for, so it was costed at another model's rates; the real figure may differ (as `/cost` notes) |
| No cost | You are on a subscription (see below), **Show cost** is off, or there is no reading yet |

**On a subscription** (Pro or Max), usage inside your plan is not charged per dollar, so the figure would only be what the same usage would cost on the API. The plugin treats the session as a subscription once a 5-hour or 7-day limit is reported, and hides the cost. To see it anyway, as an "API value", turn on **Show cost on subscriptions**.

### Choosing the Currency

Set **Currency** (see Where Settings Live):

| Value | Shows | ascii style |
|-------|-------|-------------|
| `USD` (default) | `~$1.84` | `~USD 1.84` |
| `GBP` | `~£1.45` | `~GBP 1.45` |
| `EUR` | `~€1.69` | `~EUR 1.69` |

Claude Code reports cost in US dollars, so `USD` is shown as reported. `GBP` and `EUR` are converted at fixed rates, as the plugin makes no network requests to fetch live ones. Edit them to update:

**`hooks/register.tsx`:**
```ts
export const RATES: Record<Currency, number> = { USD: 1, GBP: 0.79, EUR: 0.92 }
```

### Changing Colour Thresholds

**`hooks/register.tsx`:**
```ts
function tone(p: number) {
  return p >= 90 ? 'error' : p >= 70 ? 'warning' : 'success'
}
```

### Changing the Row's Size

The row takes a fixed share of the terminal's width. Bars and gaps split what the text leaves equally, so they scale together as the terminal is resized.

Set **Row width** (see Where Settings Live) to `50`, `55`, `60`, `65`, `70`, `75`, `80`, `90` or `100` percent (default `65`). Lower values give shorter bars and gaps; the text keeps its size, so on narrow terminals the row can still be wider than the setting.

The default and the bar limits live in **`hooks/register.tsx`:**
```ts
const ROW_SHARE = 0.65 // Default when Row width is unset

const BAR_MIN = 3      // Smallest bar, in columns
const BAR_MAX = 40     // Largest bar, on very wide terminals
const GAP_MIN = 2
const GAP_MAX = 40
```

### How the Row Fits Narrow Terminals

The row is measured character by character against the width Claude Code gives it, leaving one spare column. When the full text no longer fits in the row width, the row uses the whole width; when it does not fit even then, detail goes in this order:

1. `5h · resets 2h` becomes `5h 2h`
2. Reset times are dropped
3. The cost is dropped
4. Below about 45 columns, bars wrap onto a second line instead of being clipped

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

### The cost doesn't show

**Problem:** The bars show but there is no cost after the last one

**Solutions:**
1. **On a subscription this is intended:** turn on **Show cost on subscriptions** to see what the usage would cost on the API
2. **Check Show cost is on** (see Where Settings Live)
3. **Send a message:** on API billing the cost appears with the first reading above $0.00

### Cost looks wrong

**Problem:** The cost figure differs from your bill

**Solution:** The cost is Claude Code's local estimate at list prices; in `GBP` or `EUR` it is also converted at a fixed rate (see Choosing the Currency). It is not billing data. On a subscription, usage inside your plan is not charged per dollar.

### Some bars are missing (e.g. only 5h and 7d show)

**Problem:** The context bar or cost is missing, often in a new session

**Solution:** Update to 0.2.0 or newer. Earlier versions had two causes:
- **No context fill yet:** a background request can report rate limits before your first reply reports the context fill, and the context bar was left out until then. It is now always drawn, as `--%` until a fill arrives, and keeps the last known fill between readings
- **Narrow terminals:** the row's width was guessed and centred, so on an 80-column window the first and last items were pushed off both edges

### Bars look doubled or show as boxes

**Problem:** `━` and `─` render two columns wide or as missing-glyph boxes

**Solution:** Set **Bar style** to `ascii` (see Configuration), or use a font with box-drawing characters.

### Bars wrap onto two lines

**Problem:** The row breaks on a very narrow terminal

**Solution:** Widen the terminal past about 45 columns, or lower `BAR_MIN` and `GAP_MIN` (see Changing the Row's Size).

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
| `hooks/register.tsx` | Usage hooks, layout and bar rendering | Claude Code |
| `hooks/register.test.tsx` | Tests, run with `claude plugin test .` | Claude Code |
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
