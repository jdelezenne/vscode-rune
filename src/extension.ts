import * as vscode from 'vscode';
import type { LanguageClient } from 'vscode-languageclient/node';
import * as fs from 'fs';
import * as path from 'path';

let terminal: vscode.Terminal | undefined;
let languageClient: LanguageClient | undefined;

type RuneBackend = 'vm' | 'c' | 'llvm';

const BACKEND_VALUES: readonly RuneBackend[] = ['vm', 'c', 'llvm'];

function parseBackend(value: unknown): RuneBackend | undefined {
    if (typeof value !== 'string') {
        return undefined;
    }

    const normalized = value.trim().toLowerCase();
    if (BACKEND_VALUES.includes(normalized as RuneBackend)) {
        return normalized as RuneBackend;
    }

    return undefined;
}

function configuredBackend(): RuneBackend {
    const config = vscode.workspace.getConfiguration('rune');
    return parseBackend(config.get<string>('backend', 'vm')) ?? 'vm';
}

function effectiveBackend(launchArguments?: Record<string, unknown>): RuneBackend {
    return parseBackend(launchArguments?.backend) ?? configuredBackend();
}

function quoteShellArg(value: string): string {
    return `"${value.replace(/(["\\$`])/g, '\\$1')}"`;
}


function getModulePaths(): string[] {
    const config = vscode.workspace.getConfiguration('rune');
    const configuredPaths = config.get<string[]>('modulePath', []);
    return configuredPaths.filter(entry => entry.trim().length > 0);
}

function candidateWorkspaceModulePaths(workspaceFolderPath: string): string[] {
    const candidates = [
        path.join(workspaceFolderPath, 'Build', 'ninja-debug', 'modules'),
        path.join(workspaceFolderPath, 'Build', 'ninja-relwithdebinfo', 'modules'),
        path.join(workspaceFolderPath, 'Build', 'ninja-release', 'modules'),
        path.join(workspaceFolderPath, 'Build', 'xcode-debug', 'modules'),
        path.join(workspaceFolderPath, 'Build', 'xcode-relwithdebinfo', 'modules'),
        path.join(workspaceFolderPath, 'Build', 'xcode-release', 'modules'),
        path.join(workspaceFolderPath, 'Build', 'msvc-debug', 'modules'),
        path.join(workspaceFolderPath, 'Build', 'msvc-relwithdebinfo', 'modules'),
        path.join(workspaceFolderPath, 'Build', 'msvc-release', 'modules'),
        path.join(workspaceFolderPath, 'Binaries', 'Darwin', 'Debug', 'Rune', 'modules'),
        path.join(workspaceFolderPath, 'Binaries', 'Darwin', 'RelWithDebInfo', 'Rune', 'modules'),
        path.join(workspaceFolderPath, 'Binaries', 'Darwin', 'Release', 'Rune', 'modules'),
        path.join(workspaceFolderPath, 'Binaries', 'Linux', 'Debug', 'Rune', 'modules'),
        path.join(workspaceFolderPath, 'Binaries', 'Linux', 'RelWithDebInfo', 'Rune', 'modules'),
        path.join(workspaceFolderPath, 'Binaries', 'Linux', 'Release', 'Rune', 'modules'),
        path.join(workspaceFolderPath, 'Binaries', 'Windows', 'Debug', 'Rune', 'modules'),
        path.join(workspaceFolderPath, 'Binaries', 'Windows', 'RelWithDebInfo', 'Rune', 'modules'),
        path.join(workspaceFolderPath, 'Binaries', 'Windows', 'Release', 'Rune', 'modules')
    ];

    return candidates.filter(candidate => {
        try {
            return fs.statSync(candidate).isDirectory();
        } catch {
            return false;
        }
    });
}

function discoveredWorkspaceModulePaths(): string[] {
    const folders = vscode.workspace.workspaceFolders ?? [];
    const discovered: string[] = [];
    for (const folder of folders) {
        discovered.push(...candidateWorkspaceModulePaths(folder.uri.fsPath));
    }

    return dedupePaths(discovered);
}

function defaultModulePathFromExecutable(executablePath: string): string | undefined {
    if (!executablePath.includes('/') && !executablePath.includes('\\')) {
        return undefined;
    }

    return path.join(path.dirname(executablePath), 'modules');
}

function workspaceRootPath(): string | undefined {
    return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
}

function normalizeExecutablePath(configuredPath: string): string {
    const trimmed = configuredPath.trim();
    if (trimmed.length === 0) {
        return configuredPath;
    }

    if (path.isAbsolute(trimmed)) {
        return path.normalize(trimmed);
    }

    if (trimmed.includes('/') || trimmed.includes('\\')) {
        const root = workspaceRootPath();
        if (root) {
            return path.normalize(path.resolve(root, trimmed));
        }

        return path.normalize(path.resolve(trimmed));
    }

    return trimmed;
}

function requireConfiguredExecutablePath(): string | undefined {
    const config = vscode.workspace.getConfiguration('rune');
    const configuredPath = config.get<string>('executablePath', '').trim();
    if (configuredPath.length === 0 || configuredPath === 'rune') {
        void vscode.window.showErrorMessage(
            'Rune executable path is required. Set rune.executablePath to the built Rune binary path.'
        );
        return undefined;
    }

    return normalizeExecutablePath(configuredPath);
}

function resolveModulePath(executablePath: string, modulePath: string): string | undefined {
    const trimmed = modulePath.trim();
    if (trimmed.length === 0) {
        return undefined;
    }

    if (path.isAbsolute(trimmed)) {
        return path.normalize(trimmed);
    }

    const baseDir = path.isAbsolute(executablePath)
        ? path.dirname(executablePath)
        : workspaceRootPath();
    if (baseDir) {
        return path.normalize(path.resolve(baseDir, trimmed));
    }

    return path.normalize(path.resolve(trimmed));
}

function dedupePaths(paths: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const entry of paths) {
        const normalized = path.normalize(entry);
        if (!seen.has(normalized)) {
            seen.add(normalized);
            result.push(normalized);
        }
    }

    return result;
}

function resolveModulePaths(executablePath: string, paths: string[]): string[] {
    const resolved: string[] = [];
    for (const entry of paths) {
        const resolvedPath = resolveModulePath(executablePath, entry);
        if (resolvedPath) {
            resolved.push(resolvedPath);
        }
    }

    return dedupePaths(resolved);
}

function getEffectiveModulePaths(
    executablePath: string,
    launchArguments?: Record<string, unknown>
): string[] {
    const paths: string[] = [];

    const derivedPath = defaultModulePathFromExecutable(executablePath);
    if (derivedPath) {
        paths.push(derivedPath);
    }

    paths.push(...discoveredWorkspaceModulePaths());

    const launchExtras = launchArguments?.modulePath;
    if (Array.isArray(launchExtras)) {
        paths.push(
            ...launchExtras.filter(
                (entry): entry is string => typeof entry === 'string' && entry.trim().length > 0
            )
        );
    } else {
        paths.push(...getModulePaths());
    }

    return resolveModulePaths(executablePath, paths);
}

function appendModulePaths(processArgs: string[], executablePath: string, launchArguments?: Record<string, unknown>): void {
    for (const modulePath of getEffectiveModulePaths(executablePath, launchArguments)) {
        processArgs.push('--module-path', modulePath);
    }
}

function buildDebugAdapterArgs(
    executablePath: string,
    launchArguments?: Record<string, unknown>
): string[] {
    const processArgs = ['debug', '--backend', effectiveBackend(launchArguments)];
    appendModulePaths(processArgs, executablePath, launchArguments);
    return processArgs;
}

function debugAdapterCwd(launchArguments?: Record<string, unknown>): string {
    const cwd = launchArguments?.cwd;
    if (typeof cwd === 'string' && cwd.trim().length > 0) {
        return path.normalize(cwd);
    }

    return workspaceRootPath() ?? process.cwd();
}

class RuneDebugConfigurationProvider implements vscode.DebugConfigurationProvider {
    provideDebugConfigurations(folder: vscode.WorkspaceFolder | undefined): vscode.ProviderResult<vscode.DebugConfiguration[]> {
        const editor = vscode.window.activeTextEditor;
        if (!editor || editor.document.languageId !== 'rune') {
            return [];
        }

        const config = vscode.workspace.getConfiguration('rune');
        return [
            {
                type: 'rune',
                request: 'launch',
                name: 'Debug Current Rune File',
                program: editor.document.uri.fsPath,
                executablePath: normalizeExecutablePath(config.get<string>('executablePath', '')),
                backend: configuredBackend(),
                cwd: folder?.uri.fsPath ?? dirname(editor.document.uri.fsPath),
                stopOnEntry: false
            }
        ];
    }

    resolveDebugConfiguration(folder: vscode.WorkspaceFolder | undefined, debugConfiguration: vscode.DebugConfiguration): vscode.ProviderResult<vscode.DebugConfiguration> {
        if (debugConfiguration.type !== 'rune') {
            return debugConfiguration;
        }

        const editor = vscode.window.activeTextEditor;
        if (!debugConfiguration.program && editor?.document.languageId === 'rune') {
            debugConfiguration.program = editor.document.uri.fsPath;
        }

        const config = vscode.workspace.getConfiguration('rune');
        if (!debugConfiguration.executablePath) {
            debugConfiguration.executablePath = normalizeExecutablePath(config.get<string>('executablePath', ''));
        } else {
            debugConfiguration.executablePath = normalizeExecutablePath(String(debugConfiguration.executablePath));
        }

        if (!debugConfiguration.executablePath || String(debugConfiguration.executablePath).trim() === 'rune') {
            void vscode.window.showErrorMessage(
                'Rune executable path is required. Set rune.executablePath to the built Rune binary path.'
            );
            return undefined;
        }

        if (!debugConfiguration.backend) {
            debugConfiguration.backend = configuredBackend();
        }

        if (!debugConfiguration.cwd) {
            debugConfiguration.cwd = folder?.uri.fsPath ?? (debugConfiguration.program ? dirname(String(debugConfiguration.program)) : process.cwd());
        }

        return debugConfiguration;
    }
}

function dirname(filePath: string): string {
    const separator = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
    return separator >= 0 ? filePath.slice(0, separator) : filePath;
}

function buildLanguageServerArgs(executablePath: string): string[] {
    const args = ['lsp'];
    appendModulePaths(args, executablePath);
    return args;
}

async function startLanguageClient(context: vscode.ExtensionContext): Promise<void> {
    const outputChannel = vscode.window.createOutputChannel('Rune Language Server');
    try {
        const { LanguageClient, TransportKind } = await import('vscode-languageclient/node');
        const executablePath = requireConfiguredExecutablePath();
        if (!executablePath) {
            outputChannel.appendLine('Rune language server not started: rune.executablePath is not configured.');
            return;
        }
        const serverArgs = buildLanguageServerArgs(executablePath);
        outputChannel.appendLine(
            `Starting: ${quoteShellArg(executablePath)} ${serverArgs.map(quoteShellArg).join(' ')}`
        );

        const serverOptions = {
            run: {
                command: executablePath,
                args: serverArgs,
                transport: TransportKind.stdio,
            },
            debug: {
                command: executablePath,
                args: serverArgs,
                transport: TransportKind.stdio,
            },
        };

        const clientOptions = {
            documentSelector: [{ scheme: 'file', language: 'rune' }],
            synchronize: {
                fileEvents: vscode.workspace.createFileSystemWatcher('**/*.rune'),
            },
            outputChannel,
        };

        languageClient = new LanguageClient(
            'runeLanguageServer',
            'Rune Language Server',
            serverOptions,
            clientOptions
        );

        context.subscriptions.push(languageClient);
        await languageClient.start();
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        outputChannel.appendLine(`Failed to start language server: ${message}`);
        void vscode.window.showErrorMessage(`Rune language server failed to start: ${message}`);
        console.error('Rune LSP failed to start:', error);
    }
}

export function activate(context: vscode.ExtensionContext) {
    console.log('Rune language extension is now active');

    // Register command to run Rune file
    const runFileCommand = vscode.commands.registerCommand('rune.runFile', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('No active editor found');
            return;
        }

        const document = editor.document;
        if (document.languageId !== 'rune') {
            vscode.window.showErrorMessage('Current file is not a Rune file');
            return;
        }

        // Save the file before running
        if (document.isDirty) {
            await document.save();
        }

        const filePath = document.fileName;
        const config = vscode.workspace.getConfiguration('rune');
        const executablePath = requireConfiguredExecutablePath();
        if (!executablePath) {
            return;
        }
        const runInTerminal = config.get<boolean>('runInTerminal', true);
        const backend = configuredBackend();

        if (runInTerminal) {
            if (!terminal || terminal.exitStatus !== undefined) {
                terminal = vscode.window.createTerminal('Rune');
            }
            terminal.show();
            const runArgs = ['run', '--backend', backend];
            appendModulePaths(runArgs, executablePath);
            runArgs.push(filePath);
            terminal.sendText(`${quoteShellArg(executablePath)} ${runArgs.map(quoteShellArg).join(' ')}`);
        } else {
            const runArgs = ['run', '--backend', backend];
            appendModulePaths(runArgs, executablePath);
            runArgs.push(filePath);
            const execution = new vscode.ShellExecution(
                executablePath,
                runArgs
            );

            const task = new vscode.Task(
                { type: 'rune', task: 'run' },
                vscode.TaskScope.Workspace,
                'Run Rune File',
                'rune',
                execution
            );
            vscode.tasks.executeTask(task);
        }
    });

    const configureExecutableCommand = vscode.commands.registerCommand('rune.configureExecutablePath', async () => {
        const config = vscode.workspace.getConfiguration('rune');
        const currentPath = config.get<string>('executablePath', '');

        const newPath = await vscode.window.showInputBox({
            prompt: 'Enter the path to the Rune executable',
            value: currentPath,
            placeHolder: 'e.g., ./Binaries/Darwin/Debug/Rune/rune',
            validateInput: (value) => {
                if (!value || value.trim() === '') {
                    return 'Path cannot be empty';
                }

                if (value.trim() === 'rune') {
                    return 'Provide an explicit path to the Rune binary';
                }

                return null;
            }
        });

        if (newPath) {
            await config.update('executablePath', newPath, vscode.ConfigurationTarget.Global);
            vscode.window.showInformationMessage(`Rune executable path set to: ${newPath}`);
        }
    });

    const debugCurrentFileCommand = vscode.commands.registerCommand('rune.debugCurrentFile', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('No active editor found');
            return;
        }

        const document = editor.document;
        if (document.languageId !== 'rune') {
            vscode.window.showErrorMessage('Current file is not a Rune file');
            return;
        }

        if (document.isDirty) {
            await document.save();
        }

        const executablePath = requireConfiguredExecutablePath();
        if (!executablePath) {
            return;
        }
        const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
        const cwd = workspaceFolder?.uri.fsPath ?? dirname(document.uri.fsPath);

        await vscode.debug.startDebugging(workspaceFolder, {
            type: 'rune',
            request: 'launch',
            name: 'Debug Current Rune File',
            program: document.uri.fsPath,
            executablePath,
            backend: configuredBackend(),
            cwd,
            stopOnEntry: false
        });
    });

    const debugAdapterFactory = vscode.debug.registerDebugAdapterDescriptorFactory('rune', {
        createDebugAdapterDescriptor: (session: vscode.DebugSession) => {
            const launchArguments = session.configuration as Record<string, unknown>;
            const configuredPath = String(launchArguments.executablePath ?? '').trim();
            const executablePath = configuredPath.length > 0
                ? normalizeExecutablePath(configuredPath)
                : requireConfiguredExecutablePath();
            if (!executablePath) {
                return undefined;
            }

            return new vscode.DebugAdapterExecutable(
                executablePath,
                buildDebugAdapterArgs(executablePath, launchArguments),
                { cwd: debugAdapterCwd(launchArguments) }
            );
        }
    });

    const debugConfigurationProvider = vscode.debug.registerDebugConfigurationProvider(
        'rune',
        new RuneDebugConfigurationProvider(),
        vscode.DebugConfigurationProviderTriggerKind.Dynamic);

    context.subscriptions.push(runFileCommand, configureExecutableCommand, debugCurrentFileCommand, debugAdapterFactory, debugConfigurationProvider);

    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(event => {
            if (!event.affectsConfiguration('rune.executablePath') &&
                !event.affectsConfiguration('rune.modulePath')) {
                return;
            }

            if (!languageClient) {
                return;
            }

            void (async () => {
                try {
                    await languageClient?.stop();
                } catch {
                    // Ignore stop failures; we'll still attempt restart.
                }

                languageClient = undefined;
                await startLanguageClient(context);
            })();
        })
    );

    // Clean up terminal on deactivation
    context.subscriptions.push({
        dispose: () => {
            if (terminal) {
                terminal.dispose();
            }
        }
    });

    void startLanguageClient(context);
}

export function deactivate() {
    if (languageClient) {
        void languageClient.stop();
        languageClient = undefined;
    }

    console.log('Rune language extension is now deactivated');
}
