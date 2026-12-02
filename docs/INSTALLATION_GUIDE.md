# 📘 Installation Guide - Claude Plugins

A step-by-step guide to add the marketplace, install, verify, update and remove the plugins in this collection.

## 📋 Table of Contents

1. [Requirements](#️-requirements)
2. [Installation](#-installation)
3. [Verification Steps](#-verification-steps)
4. [Updating](#-updating)
5. [Troubleshooting](#-troubleshooting)
6. [Uninstallation](#️-uninstallation)
7. [Security Notes](#-security-notes)
8. [Support and Related Resources](#-support-and-related-resources)

---

## ⚙️ Requirements

### Prerequisites Checklist

- [ ] **Claude Code 2.1.332 or newer** (`claude --version`)
- [ ] **Internet connection** to add the marketplace from GitHub
- [ ] Any extra requirements listed in the plugin's own README

### What Gets Installed

This installation will:
- ✅ Add the `hemiipatu-plugins` marketplace to Claude Code (this alone installs nothing)
- ✅ Install only the plugins you choose, at the scope you choose (user, project or local)
- ✅ **NOT** change any of your Claude Code settings beyond enabling the chosen plugins

---

## 🚀 Installation

### Method 1: One Step (Recommended)

#### Step 1: Install a Plugin

At the Claude Code prompt, run (replace `<plugin>` with a name from the README's Available Plugins table):

```
/plugin install <plugin> --marketplace hemiipatu/ClaudePlugins
```

From a shell:

```bash
claude plugin install <plugin> --marketplace hemiipatu/ClaudePlugins
```

#### Step 2: Confirm the Prompts

- Answer `y` to add the marketplace (first time only)
- Choose the **user** scope to load the plugin in every session

### Method 2: Add the Marketplace First

#### Step 1: Add the Marketplace

```
/plugin marketplace add hemiipatu/ClaudePlugins
```

#### Step 2: Install Plugins by Name

```
/plugin install <plugin>@hemiipatu-plugins
```

Or run `/plugin`, open **Discover**, and pick a plugin.

### Method 3: Desktop App

Click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `hemiipatu/ClaudePlugins`, then **Add plugin**.

---

## ✅ Verification Steps

### Check 1: Marketplace Added

```
/plugin marketplace list
```

`hemiipatu-plugins` is listed.

### Check 2: Plugin Installed

Run `/plugin` and open **Installed**; the plugin is listed and enabled.

### Check 3: Plugin Working

Start a new session (or run `/reload-plugins`) and check the behaviour described in the plugin's README.

---

## 🔄 Updating

```bash
claude plugin update <plugin>
```

If the new version doesn't appear, refresh the marketplace first, then run `/reload-plugins`:

```bash
claude plugin marketplace update hemiipatu-plugins
```

---

## 🐛 Troubleshooting

### Issue 1: "Marketplace file not found"

**Cause:** The repository name is wrong or the marketplace wasn't added.

**Solution:** Use exactly `hemiipatu/ClaudePlugins`, and check `/plugin marketplace list`.

---

### Issue 2: "Plugin not found in marketplace"

**Cause:** The plugin name is misspelled.

**Solution:** Check the name against the README's Available Plugins table; names are lowercase.

---

### Issue 3: The Old Behaviour Is Still There After an Update

**Solution:** Refresh the marketplace, update the plugin and run `/reload-plugins` (see [Updating](#-updating)).

More problems and answers: [README Troubleshooting](../README.md#-troubleshooting) and each plugin's README.

---

## 🗑️ Uninstallation

### Remove a Plugin

```bash
claude plugin uninstall <plugin>
```

Or run `/plugin`, open **Installed**, select the plugin and choose **Uninstall**.

### Remove the Marketplace

```bash
claude plugin marketplace remove hemiipatu-plugins
```

Removing the marketplace also stops updates for its plugins.

---

## 🔒 Security Notes

- **Readable source:** Every plugin's code is in this repository; review it before installing.
- **Installed per plugin:** Adding the marketplace installs nothing on its own.
- **Per-plugin access:** Each plugin's README describes what it reads and shows.

---

## 📚 Support and Related Resources

If you encounter issues not covered here:

1. **Check the main [README.md](../README.md)** and the plugin's own README
2. **Search GitHub issues:** https://github.com/hemiipatu/ClaudePlugins/issues
3. **Create a new issue** with:
   - Plugin name and version
   - Claude Code version (`claude --version`), operating system and terminal
   - Description or screenshot of the unexpected behaviour
   - Steps to reproduce the issue

- [Claude Code Documentation](https://code.claude.com/docs)
- [Claude Code Plugins](https://code.claude.com/docs/en/plugins)

---

**Last Updated:** December 2026
