# Rune Language for Visual Studio Code

VS Code extension for the [Rune programming language](https://github.com/jdelezenne/Rune). Provides editor integration through Rune's built-in language server.

## Features

### Language Server

- Diagnostics (errors and warnings as you type)
- Hover documentation
- Go to definition
- Completions

### Syntax Highlighting

- Keywords, operators, types, and literals
- String interpolation
- Raw multiline strings (`"""..."""`)
- Nested block comments
- Attributes and `#` macro calls

### Editor Integration

- Bracket matching and auto-closing
- Automatic indentation
- Comment toggling (line and block)
- Code folding

### Run and Debug

- **Cmd+Shift+R** / **Ctrl+Shift+R** — run the current file
- Right-click → "Run Rune File" and play button in the editor title bar
- Debug adapter with breakpoints, step in/over/out, call stack, and locals
- Configurable backend (`vm`, `c`, `llvm`) — VM is the supported backend for source-level debugging

## Requirements

- Visual Studio Code 1.85 or later
- A Rune executable (see [jdelezenne/Rune](https://github.com/jdelezenne/Rune))

## Installation

### From VSIX

1. Open the Extensions view.
2. Select **...** → **Install from VSIX...**.
3. Select the `rune-language-*.vsix` file.

### Build from source

```bash
cd vscode-extension
npm install
npm run package
code --install-extension rune-language-*.vsix
```

The `code` command must be on your PATH. If it isn't, run **Shell Command: Install 'code' command in PATH** from the Command Palette first.

## Configuration

Set the Rune executable path in VS Code settings:

```json
{
  "rune.executablePath": "./Binaries/Darwin/Debug/Rune/rune",
  "rune.backend": "vm"
}
```

Or run **Rune: Configure Rune Executable Path** from the Command Palette.

## Running and Debugging

Open a `.rune` file and press **Cmd+Shift+R** / **Ctrl+Shift+R** to run it in the integrated terminal.

Press **F5** to start a debug session. Breakpoints set in the editor gutter are passed to the Rune executable. The call stack, locals, and step controls reflect Rune VM source-location metadata.

You can create `.vscode/launch.json` for a named configuration:

```json
{
  "version": "1.0.0",
  "configurations": [
    {
      "type": "rune",
      "request": "launch",
      "name": "Debug Rune File",
      "program": "${file}",
      "executablePath": "${config:rune.executablePath}",
      "backend": "${config:rune.backend}",
      "cwd": "${workspaceFolder}",
      "stopOnEntry": false
    }
  ]
}
```

## License

Source available. See [LICENSE](LICENSE) for terms.
