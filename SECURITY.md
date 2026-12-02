# Security Policy

## 🛡️ Supported Versions

Only the latest release of Claude Plugins receives security fixes. Please update to it before reporting a problem.

| Version | Supported |
|---------|-----------|
| Latest release | ✅ |
| Older releases | ❌ |

## 📣 Reporting a Vulnerability

**Please do not report security problems in public issues, discussions or pull requests.**

Report them privately through GitHub instead:

1. Go to the [Security tab](https://github.com/hemiipatu/ClaudePlugins/security) of this repository
2. Choose **Report a vulnerability** ([direct link](https://github.com/hemiipatu/ClaudePlugins/security/advisories/new))
3. Describe the problem, the affected version, and the steps to reproduce it

Only the maintainer can see the report. You will get a reply as soon as possible, and you will be kept informed while a fix is prepared. Once a fix is released, the advisory is published and you are credited unless you ask not to be.

## 🔒 Scope

Please report anything in a plugin that lets someone:
- Run commands or code they should not be able to run
- Read or send data, files or credentials the plugin does not need
- Change Claude Code settings or files outside what the plugin describes

Not in scope: problems in Claude Code itself (report those to its developer), and plugins from other marketplaces.
