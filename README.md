# Rune Language for Visual Studio Code

Complete language support for the [Rune programming language](https://github.com/jdelezenne/Rune) in Visual Studio Code.

## Features

### Syntax Highlighting
- Full syntax highlighting for all Rune language constructs
- Support for keywords, operators, types, and literals
- String interpolation highlighting
- Raw multiline string support with `"""..."""`
- Nested block comment support
- Attribute and `#` macro highlighting

### Language Configuration
- Smart bracket matching and auto-closing
- Automatic indentation
- Comment toggling (line and block)
- Code folding support

### Code Snippets
Includes snippets for common Rune patterns:
- `func` - Function declaration
- `main` - Main function
- `struct` - Struct definition
- `openstruct`, `extends`, `implements` - Inheritance and interface patterns
- `enum` - Enum definition
- `flags` - `@flags enum` definition
- `union` - Union definition
- `interface` - Interface definition
- `extension` - Extension definition
- `literal` - Custom literal suffix
- `macro`, `assert` - Built-in `#` macro calls
- `throws`, `try`, `throw`, `defer` - Error handling and cleanup
- `make` - Manual allocation with disposal
- `if`, `iflet`, `guard`, `guardlet`, `while`, `for`, `loop` - Control flow
- `match` - Match expression
- `import`, `importwild`, `importscope`, `use` - Module import and use
- And many more!

### Run and Execute Files
- **Ctrl+Shift+R** (Cmd+Shift+R on Mac) keyboard shortcut
- Right-click menu: "Run Rune File"
- Play button in editor title bar
- Configurable Rune executable path
- Runs in integrated terminal

### Debugging
- Rune launch configuration type: `rune`
- Configurable backend selection (`vm`, `c`, `llvm`) via `rune.backend` or launch config
- Breakpoint gutter support for `.rune` files
- Debug console output from the Rune executable
- `stopOnEntry` support for checking launch configuration flow
- Source-line stops through `rune debug --breakpoint <file>:<line>`

Current scope: VM remains the supported backend for source-level runtime debugging.
LLVM/C backend debugging will require dedicated adapter/runtime integration.

## Rune Language Overview

Rune is a statically typed programming language for systems and application development. Key features include:

- **Strong Type System**: Static typing with type inference
- **Generics**: Full generic programming support
- **Interfaces**: Interfaces for polymorphism
- **Enums & Unions**: Rich algebraic data types
- **Flags**: `@flags enum` types with named bit values
- **Extensions**: Retroactive modeling of types
- **Distinct Types**: Strong names for values with existing representations
- **Properties**: Computed properties with getters/setters
- **Pattern Matching**: Powerful match expressions
- **String Interpolation**: Built-in string formatting
- **Raw Multiline Strings**: `"""..."""` literals preserve content across lines
- **Option Types**: Safe handling of nullable values
- **Optional Binding**: `if let` and `guard let` control-flow support
- **Manual Memory Control**: `make`, `dispose`, references, and allocator-aware code
- **Throwing Functions**: `throws`, `throw`, `try`, and `catch`
- **Macros**: Built-in macro calls use the required `#name(...)` form
- **Custom Literals**: Literal suffixes declared in extensions

### Example Code

```rune
// Function definition
func fibonacci(n: Int) -> Int {
    if n <= 1 {
        return n
    }
    return fibonacci(n - 1) + fibonacci(n - 2)
}

// Struct with generics
struct Box<T> {
    var value: T

    func get() -> T {
        return value
    }
}

// Interface
interface Drawable {
    func draw()
}

// Union (tagged union)
union Result<T, E> {
    success(value: T)
    error(err: E)
}

// Extension
extension Int {
    func isEven() -> Bool {
        return self % 2 == 0
    }
}

// Custom literal suffix
distinct Meters = Float

extension Float {
    literal km: Meters => Meters(self * 1000.0)
}

let distance: Meters = 1.5.km

// String interpolation
let name = "Rune"
let message = "Hello, ${name}!"

func main() -> Int {
    Console.printLine(message)
    return 0
}
```

## Installation

### Build and Install From This Repository

```bash
cd vscode-extension
npm install
npm run compile
npm run package
code --install-extension rune-language-*.vsix
```

The `code` command must be available on your PATH. If it is not, open Visual Studio Code, run `Shell Command: Install 'code' command in PATH` from the Command Palette, then run the install command again.

### Install an Existing VSIX

1. Open Visual Studio Code.
2. Open the Extensions view.
3. Select the `...` menu.
4. Choose `Install from VSIX...`.
5. Select the `rune-language-*.vsix` package.
6. Reload the editor if prompted.

For more installation and troubleshooting details, see [INSTALLATION.md](INSTALLATION.md).

## Building from Source

Prerequisites:
- Node.js (v16 or higher)
- npm

Steps:
```bash
cd vscode-extension
npm install
npm run compile
```

## Running Rune Files

### Quick Start

1. **Configure the Rune executable** (first time only):
   - Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac)
   - Type "Rune: Configure Rune Executable Path"
   - Enter the path to your Rune executable (e.g., `./Binaries/Darwin/Debug/Rune/rune`)

2. **Open a `.rune` file**

3. Use **Ctrl+Shift+R** / **Cmd+Shift+R** to run it without debugging, or use **Run and Debug** for breakpoints.

### Ways to Run

- **Ctrl+Shift+R** / **Cmd+Shift+R** - Run current file
- **Right-click** → "Run Rune File"
- **Play button** (▶) in editor title bar
- **Command Palette** → "Rune: Run Rune File"

### Debug Configuration

With a `.rune` file open, press **F5** to start VS Code debugging.

- If you have a `launch.json` configuration selected, VS Code uses that configuration.
- If no launch configuration exists, choose `Rune: Debug Current Rune File` from the generated debug configurations.
- You can also run `Rune: Debug Current Rune File` from the Command Palette to debug the active editor file directly.

Breakpoints set in the active file are passed to the Rune executable.
Step in, step over, and step out are line-based and use the VM's source-location
metadata.
The Call Stack view shows Rune frames reported by the VM, with the current
source line first and callers beneath it.
The Variables view shows named parameters and initialized source locals for each
Rune stack frame.
Primitive local variables and parameters can be edited while stopped.
The Loaded Modules view reports Rune module identities carried in bytecode debug
metadata.

You can also create `.vscode/launch.json` for a named debug configuration:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "rune",
      "request": "launch",
      "name": "Run Rune File",
      "program": "${file}",
      "executablePath": "${config:rune.executablePath}",
            "backend": "${config:rune.backend}",
      "cwd": "${workspaceFolder}",
      "stopOnEntry": false
    }
  ]
}
```

Set breakpoints in `.rune` files from the editor gutter. The extension sends breakpoint locations to the Rune executable and stops when the VM reaches matching source lines.

The plain run command intentionally uses `execute` and does not stop at breakpoints.

### Configuration

Set the Rune executable path in VS Code settings:

```json
{
  "rune.executablePath": "./Binaries/Darwin/Debug/Rune/rune",
    "rune.backend": "vm",
  "rune.runInTerminal": true
}
```

For detailed instructions, see [RUNNING_RUNE_FILES.md](RUNNING_RUNE_FILES.md).

## Language Features

### Keywords
- **Declarations**: `struct`, `func`, `let`, `var`, `const`, `enum`, `union`, `interface`, `extension`, `alias`, `distinct`, `operator`, `literal`
- **Control Flow**: `if`, `else`, `while`, `loop`, `for`, `in`, `break`, `continue`, `return`, `match`, `defer`
- **Errors**: `throws`, `throw`, `try`, `catch`
- **Type System**: `extends`, `implements`, `as`, `is`, `Self`
- **Modifiers**: `static`, `mutating`, `open`, `override`, `public`, `internal`, `private`, `final`
- **Memory**: `make`, `dispose`
- **Special**: `self`, `super`, `import`, `use`, `init`, `nil`, `true`, `false`

### Types
- **Integers**: `Int8`, `Int16`, `Int32`, `Int64`, `Int`, `UInt8`, `UInt16`, `UInt32`, `UInt64`, `UInt`
- **Floating Point**: `Float32`, `Float`, `Float64`, `Double`
- **Other primitives**: `Bool`, `Char`, `String`, `Void`
- **Collections and wrappers**: `Option<T>`, `Array<T>`, `[T]`, `[T, N]`, `HashSet<T>`, `HashMap<K, V>`, `Slice<T>`, `StringSlice`
- **Function aliases**: `alias Callback = (Int) -> Void`

### Operators
- **Arithmetic**: `+`, `-`, `*`, `/`, `%`
- **Comparison**: `==`, `!=`, `<`, `<=`, `>`, `>=`, `<=>`
- **Logical**: `and`/`&&`, `or`/`||`, `not`/`!`
- **Bitwise**: `&`, `|`, `^`, `~`, `<<`, `>>`
- **Range**: `..` (exclusive), `..=` (inclusive)
- **Option and casts**: `?`, `!`, `??`, `as?`, `as!`
- **Other**: `->`, `=>`, `...`, `@`

## Contributing

Contributions are welcome! Please feel free to submit issues or pull requests on the [GitHub repository](https://github.com/jdelezenne/Rune).

## License

MIT License

## Support

For issues, questions, or feature requests, please visit the [GitHub repository](https://github.com/jdelezenne/Rune).
