# Claude Alert Thresholds

> Know before you run out. A short toast when your context window or your 5-hour or 7-day limit crosses a level you choose, once per level.

![GitHub issues](https://img.shields.io/github/issues/hemiipatu/claudeplugins?style=for-the-badge)
![GitHub closed issues](https://img.shields.io/github/issues-closed/hemiipatu/claudeplugins?style=for-the-badge)
[![License: GPL v3](https://img.shields.io/badge/license-gplv3-blue.svg?style=for-the-badge)](https://www.gnu.org/licenses/gpl-3.0)
[![Maintenance](https://img.shields.io/badge/maintained%3f-yes-green.svg?style=for-the-badge)](https://github.com/hemiipatu/claudeplugins/graphs/commit-activity)
![GitHub contributors](https://img.shields.io/github/contributors/hemiipatu/claudeplugins?style=for-the-badge)
![GitHub commit activity](https://img.shields.io/github/commit-activity/m/hemiipatu/claudeplugins?style=for-the-badge)

## 📋 Overview

**alert-thresholds** is a Claude Code plugin (mod), part of the [ClaudePlugins](../../README.md) marketplace, that raises a toast when your usage crosses a level you set. It pairs with [usage-bars](../usage-bars/README.md): the bars show where you are, the alerts tell you when it matters.

```
5-hour limit at 91% · resets in 1h 20m
Context window at 92% · consider /compact
```

### What It Does

1. **Alerts at your levels** (70% and 90% by default) for the context window, the 5-hour limit and the 7-day limit
2. **Alerts once per level:** a level that has fired stays quiet until the limit resets
3. **Alerts at the highest level reached:** jumping from 60% to 95% gives one alert, not two
4. **Remembers across sessions:** a limit that already alerted does not alert again in a new session before it resets
5. **Re-arms the context alerts** after a compaction, or when the context drops back below your lowest level
6. **Suggests `/compact`** on the context alert at your highest level
7. **Plays a chime** with each alert, and a more urgent one at your highest level (on WSL, Linux and macOS)
8. **Shows the state on demand** with `/alert-thresholds`

## ⚙️ Requirements

- **Claude Code 2.1.332 or newer** (terminal)
- **A Claude subscription** for the 5-hour and 7-day alerts; on API billing only the context alert fires

## 🚀 Quick Start

### Installation

#### Adding the Marketplace First

1. **Add the marketplace** (once):
   ```
   /plugin marketplace add hemiipatu/ClaudePlugins
   ```

2. **Install the plugin:**
   ```
   /plugin install alert-thresholds@hemiipatu-plugins
   ```

   Or run `/plugin`, open **Discover**, and choose **alert-thresholds**.

#### Installing in One Step

1. **At the Claude Code prompt, run this.** It adds the marketplace and installs the plugin in one command:
   ```
   /plugin install alert-thresholds --marketplace hemiipatu/ClaudePlugins
   ```

2. **Confirm the prompts:**
   - Answer `y` to add the marketplace
   - Choose the **user** scope to load it in every session

   Claude Code replies `Installed alert-thresholds. Plugin is now active.`

#### Using a Shell

```bash
claude plugin marketplace add hemiipatu/ClaudePlugins
claude plugin install alert-thresholds@hemiipatu-plugins
```

#### Running From a Local Copy

1. **Clone the repository:**
   ```bash
   git clone https://github.com/hemiipatu/ClaudePlugins.git
   ```

2. **Start Claude Code with the plugin loaded:**
   ```bash
   claude --plugin-dir ./ClaudePlugins/plugins/alert-thresholds
   ```

### Usage

Alerts appear on their own after Claude Code's replies, whenever a reading crosses a level.

| Action | Command |
|--------|---------|
| See levels, readings and what has alerted | `/alert-thresholds` |
| Hear the two alert sounds | `/alert-thresholds sound` |
| Change levels or what is watched | `/plugin` → **alert-thresholds** → configure |
| Uninstall | `/plugin uninstall alert-thresholds` |

`/alert-thresholds` replies like this:

```
Alert levels: 70%, 90% · watching context, 5h, 7d · sound: all
Context: 42%
5-hour limit: 91% · resets in 1h 20m · alerted at 90%
7-day limit: 35% · resets in 16h · next alert at 70%
```

## 🏗️ Architecture Diagram

```
Each API response raises session.measure
        ↓
Context fill compared with the level already alerted this session
        ↓
Each rate limit compared with what fired for its window ($.store)
        ↓
Highest new level reached → toast, and the level is recorded
        ↓
One chime per reading, played after the hook returns
(WSL: Windows player · Linux: paplay/pw-play/aplay · macOS: Claude Code)
        ↓
session.compact → context levels re-armed
        ↓
Windows past their reset time are pruned from the store
```

## 📁 Directory Structure

```
alert-thresholds/
├── .claude-plugin/
│   └── plugin.json                     (Plugin manifest and settings)
├── hooks/
│   ├── hooks.json                      (Names the hooks module)
│   ├── register.ts                     (Hooks, toasts and command)
│   ├── alerts.ts                       (Pure alert logic)
│   ├── sound.ts                        (Finds a player and plays the chimes)
│   └── register.test.ts                (Tests)
├── sounds/
│   ├── alert.wav                       (Two-note chime)
│   └── alert-top.wav                   (Three-note chime, highest level)
├── types/
│   └── index.d.ts                      (State type contract)
├── tsconfig.json                       (Type-checking config)
└── README.md
```

## 🧩 Components

### 1. **register.ts** - Hooks Module
- **Platform:** Claude Code terminal
- **Features:**
  - Reads every usage reading on `session.measure`
  - Raises toasts with `$.ui.toast`
  - Re-arms context alerts on `session.compact`
  - Registers the `/alert-thresholds` command
- **Best for:** Changing when or how alerts appear

### 2. **alerts.ts** - Alert Logic
- **Platform:** Any (no Claude Code calls)
- **Features:**
  - Works out which level a reading has crossed
  - Decides what alerts, and words each toast
  - Prunes records for windows that have reset
- **Best for:** Changing the rules, with tests that need no engine

### 3. **sound.ts** - Alert Sounds
- **Platform:** WSL, Linux and macOS
- **Features:**
  - Finds a player once per session: Windows' own on WSL, `paplay`, `pw-play` or `aplay` on Linux, Claude Code's on macOS
  - Plays the chime after the alert hook returns, so it never delays Claude Code
  - Never fails a hook: no player means no sound
- **Best for:** Supporting another player or platform

### 4. **index.d.ts** - State Contract
- **Platform:** Claude Code plugin validator
- **Features:**
  - Declares the `contextLevel` session state value
- **Best for:** Type-checking with `tsc -p .`

## ⚙️ Configuration

### Where Settings Live

| Loaded with | Change settings in |
|-------------|--------------------|
| `/plugin install` (marketplace) | `/plugin` → **alert-thresholds** → configure |
| `claude --plugin-dir` (local copy) | `/config`, or `~/.claude/settings.json` (below) |

```json
{
  "pluginConfigs": {
    "alert-thresholds": {
      "options": {
        "levels": "70,90",
        "watchContext": true,
        "watchFiveHour": true,
        "watchSevenDay": true,
        "compactHint": true,
        "sound": "all"
      }
    }
  }
}
```

### Settings

| Setting | Values | Default | What it does |
|---------|--------|---------|--------------|
| **Alert levels** | `50,75,90` · `70,90` · `75,90` · `80,95` · `90` | `70,90` | Percentages that raise an alert |
| **Watch context window** | `true` / `false` | `true` | Alert as the context window fills |
| **Watch 5-hour limit** | `true` / `false` | `true` | Alert as the 5-hour limit fills |
| **Watch 7-day limit** | `true` / `false` | `true` | Alert as the 7-day limit fills |
| **Suggest /compact** | `true` / `false` | `true` | Add `· consider /compact` to the top context alert |
| **Alert sound** | `all` · `top` · `off` | `all` | Chime with every alert, only at your highest level, or never |

A gateway's spend limit, where there is one, is always watched.

### Alert Sounds

Each reading that raises alerts plays one chime: `sounds/alert.wav` (two notes), or `sounds/alert-top.wav` (three quicker, higher notes) when any alert is at your highest level. Run `/alert-thresholds sound` to hear both.

| Platform | Played with |
|----------|-------------|
| WSL | Windows' own player, through `powershell.exe` |
| Linux | The first of `paplay`, `pw-play` or `aplay` found |
| macOS | Claude Code (`afplay`) |

To use your own sounds, replace the two `.wav` files (keep the names).

### Changing How Long Toasts Stay

**`hooks/register.ts`:**
```ts
const TOAST_MS = 6000      // Lower levels
const TOP_TOAST_MS = 12000 // Your highest level
```

## 🐛 Troubleshooting

### No alerts appear

**Problem:** Usage is past a level but nothing shows

**Solutions:**
1. **Run `/alert-thresholds`:** it shows whether that level has already alerted for the current window
2. **Check what is watched:** a watch setting may be off
3. **Send a message:** readings arrive with Claude Code's replies
4. **Check the plugin is installed and enabled:**
   ```
   /plugin
   ```

### No sound

**Problem:** Toasts appear but there is no chime

**Solutions:**
1. **Check Alert sound is not `off`**, and that it is `all` if you expect a chime below your highest level
2. **Run `/alert-thresholds sound`** to test it
3. **On Linux (not WSL),** install a player:
   ```bash
   sudo apt install pulseaudio-utils   # provides paplay
   ```
4. **On WSL,** check `powershell.exe` runs from your shell and Windows sound is not muted

### An alert did not repeat in a new session

**Problem:** The 5-hour limit is still at 92% but no alert appeared after restarting

**Solution:** This is intended. Each limit alerts once per level per window, across sessions. It alerts again after the limit resets.

### No 5-hour or 7-day alerts

**Problem:** Only context alerts appear

**Solution:** Rate-limit windows are reported only on a Claude subscription. API billing has none.

## 🔒 Security

- **No network access:** The plugin makes no requests; every figure comes from Claude Code itself
- **No files written:** It keeps one small record in the plugin's own store: which level fired for which limit window
- **No tool changes:** It never blocks, rewrites or runs tools
- **Local sound only:** For the chime it runs `sh -c "command -v <player>"` once to find a player, then that player (or `wslpath` and `powershell.exe` on WSL) with the plugin's own `.wav` file; nothing else
- **Never compacts for you:** It only suggests `/compact`

## 📚 File Reference

| File | Purpose | Platform |
|------|---------|----------|
| `.claude-plugin/plugin.json` | Plugin manifest and settings | Claude Code |
| `hooks/hooks.json` | Hooks module entry | Claude Code |
| `hooks/register.ts` | Hooks, toasts and command | Claude Code |
| `hooks/alerts.ts` | Alert logic | Any |
| `hooks/sound.ts` | Finds a player and plays the chimes | WSL, Linux, macOS |
| `sounds/alert.wav` | Alert chime | All |
| `sounds/alert-top.wav` | Highest-level chime | All |
| `hooks/register.test.ts` | Tests, run with `claude plugin test .` | Claude Code |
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
   - Plugin name (`alert-thresholds`)
   - Operating system and terminal
   - Claude Code version (`claude --version`)
   - Subscription or API billing
   - The output of `/alert-thresholds`
   - Steps to reproduce the issue

## 🔗 Related Resources

- [usage-bars](../usage-bars/README.md) - Usage bars above the prompt
- [Claude Code Documentation](https://code.claude.com/docs)
- [Claude Code Plugins](https://code.claude.com/docs/en/plugins)
- [GNU GPL v3](https://www.gnu.org/licenses/gpl-3.0)

---

**Last Updated:** November 2026
