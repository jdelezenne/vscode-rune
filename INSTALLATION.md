# Installation Guide

The Rune VS Code extension lives **only** in `vscode-extension/` at the repository root. There is no second copy, symlink, or workspace bundle elsewhere in the repo.

## Prerequisites

- Visual Studio Code 1.75.0 or higher
- Node.js and npm (to compile the extension)

## Use the extension (development)

This is the normal workflow when working in the Rune repository:

1. Open the extension folder:
   ```bash
   cd vscode-extension
   code .
   ```

2. Install dependencies and compile:
   ```bash
   npm install
   npm run compile
   ```

3. Press **F5** to open an **Extension Development Host** window. The extension is active in that window only.

4. In the Extension Development Host window, open any `.rune` file (for example `test-samples/hello-world.rune`).

## Install permanently (optional)

If you want the extension in every VS Code window without pressing F5:

1. From `vscode-extension/`:
   ```bash
   npm install
   npm run compile
   npm run package
   ```

2. In VS Code: **Extensions: Install from VSIX…** and select the generated `rune-language-*.vsix` in `vscode-extension/`.

3. Reload when prompted.

## Verification

1. Open a `.rune` file.
2. Confirm syntax highlighting and language mode **Rune** in the status bar.
3. Try snippet `func` + Tab.

Test samples: `vscode-extension/test-samples/`.

## Troubleshooting

### Extension not active

- After F5, use the **Extension Development Host** window, not the window where you pressed F5.
- After VSIX install, check **Extensions** for "Rune Language".

### Language server not working

- Set `rune.executablePath` to your built `rune` binary (must support `rune lsp`).
- Check **Output → Rune Language Server** for startup errors.

### Build errors

```bash
node --version   # need 16+
npm install
npm run compile
```

## Support

- GitHub Issues: https://github.com/jdelezenne/Rune/issues
- [README.md](README.md)
