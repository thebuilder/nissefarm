/** The code editor: Monaco with only TypeScript loaded and the farm API as its whole world. */
import * as monaco from "monaco-editor/editor.js"
import "monaco-editor/features/register.all.js"
import "monaco-editor/languages/definitions/typescript/register.js"
import * as typescript from "monaco-editor/languages/features/typescript/register.js"
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker"
import TypeScriptWorker from "monaco-editor/language/typescript/ts.worker.js?worker"
import apiTypes from "../runtime/api.d.ts?raw"
import type { Location } from "../runtime/execute.ts"
import { fitToScope } from "./scope.ts"
import { blocks } from "./snippets.ts"
import { sourceLookup, type SourceLookup } from "./sourcemap.ts"

Object.assign(globalThis, {
  MonacoEnvironment: {
    getWorker: (_id: string, label: string) => label === "typescript" || label === "javascript" ? new TypeScriptWorker() : new EditorWorker()
  }
})

typescript.typescriptDefaults.setCompilerOptions({
  target: typescript.ScriptTarget.ES2020,
  // No DOM: a farm program sees the language and the farm API, nothing else.
  lib: ["es2022"],
  strict: true,
  sourceMap: true,
  allowNonTsExtensions: true
})
typescript.typescriptDefaults.addExtraLib(apiTypes, "file:///farm-api.d.ts")

// The code blocks also show up while typing: "for", "grid", "forever", "if", "function".
monaco.languages.registerCompletionItemProvider("typescript", {
  provideCompletionItems(model, position) {
    const word = model.getWordUntilPosition(position)
    const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn)
    const before = model.getValueInRange(new monaco.Range(1, 1, position.lineNumber, word.startColumn))
    return {
      suggestions: blocks.filter((block) => block.kind === "code").map((block) => ({
        label: block.name,
        kind: monaco.languages.CompletionItemKind.Snippet,
        insertText: fitToScope(block.body, before),
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        detail: block.about,
        documentation: { value: "```ts\n" + block.shows + "\n```" },
        sortText: "0" + block.name,
        range
      }))
    }
  }
})

monaco.editor.defineTheme("nisse", {
  base: "vs-dark",
  inherit: true,
  rules: [
    { token: "comment", foreground: "6f86a8", fontStyle: "italic" },
    { token: "keyword", foreground: "ff8b7e" },
    { token: "string", foreground: "ffcf70" },
    { token: "number", foreground: "8fd9a8" },
    { token: "identifier", foreground: "f6ecd9" },
    { token: "type", foreground: "8fd0ff" },
    { token: "delimiter", foreground: "9fb2d0" }
  ],
  colors: {
    "editor.background": "#0f1a36",
    "editor.foreground": "#f6ecd9",
    "editorLineNumber.foreground": "#40557d",
    "editorLineNumber.activeForeground": "#9fb2d0",
    "editor.lineHighlightBackground": "#15244a",
    "editor.lineHighlightBorder": "#00000000",
    "editorCursor.foreground": "#ffcf70",
    "editor.selectionBackground": "#2c467a",
    "editorIndentGuide.background1": "#1b2a4a",
    "editorSuggestWidget.background": "#16233f",
    "editorSuggestWidget.border": "#2c467a",
    "editorSuggestWidget.selectedBackground": "#2c467a",
    "editorHoverWidget.background": "#16233f",
    "editorHoverWidget.border": "#2c467a",
    "scrollbarSlider.background": "#2c467a80",
    "menu.background": "#16233f",
    "menu.foreground": "#f6ecd9",
    "menu.selectionBackground": "#2c467a",
    "menu.selectionForeground": "#ffffff",
    "menu.separatorBackground": "#2c467a",
    "menu.border": "#2c467a",
    "editorWidget.background": "#16233f",
    "editorWidget.border": "#2c467a",
    "quickInput.background": "#16233f",
    "quickInput.foreground": "#f6ecd9",
    "quickInputList.focusBackground": "#2c467a",
    "list.hoverBackground": "#1d2d55",
    "input.background": "#0f1a36",
    "input.border": "#2c467a",
    "focusBorder": "#ffcf70"
  }
})

export interface Compiled {
  readonly js: string
  /** Maps a position in the compiled program back to the editor. */
  readonly toSource: SourceLookup
}

export interface FarmEditor {
  readonly value: () => string
  readonly focus: () => void
  readonly compile: () => Promise<Compiled>
  /** Writes a snippet at the cursor. A snippet with several lines starts on a line of its own. */
  readonly insert: (snippet: string) => void
  /** Marks the line the nisse is executing; null clears it. */
  readonly showRunning: (line: number | null) => void
  readonly showError: (error: { message: string; at: Location | null } | null) => void
  readonly onRun: (listener: () => void) => void
  readonly onChange: (listener: () => void) => void
}

export const createEditor = (host: HTMLElement, initial: string): FarmEditor => {
  const model = monaco.editor.createModel(initial, "typescript", monaco.Uri.parse("file:///farm.ts"))
  const editor = monaco.editor.create(host, {
    model,
    theme: "nisse",
    automaticLayout: true,
    minimap: { enabled: false },
    fontFamily: "'Geist Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
    fontSize: 14,
    lineHeight: 23,
    tabSize: 2,
    padding: { top: 14, bottom: 14 },
    scrollBeyondLastLine: false,
    renderLineHighlight: "line",
    overviewRulerLanes: 0,
    stickyScroll: { enabled: false },
    guides: { indentation: true },
    fixedOverflowWidgets: true,
    // The right-click menu is styled by the page's own stylesheet, which a shadow root would shut out.
    useShadowDOM: false,
    lineNumbersMinChars: 3,
    glyphMargin: false,
    folding: false
  })
  const running = editor.createDecorationsCollection()
  let runListener = (): void => {}
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runListener())

  return {
    value: () => model.getValue(),
    focus: () => editor.focus(),
    async compile() {
      const getClient = await typescript.getTypeScriptWorker()
      const client = await getClient(model.uri)
      const output = await client.getEmitOutput(model.uri.toString())
      const find = (ending: string) => output.outputFiles.find((file: { name: string }) => file.name.endsWith(ending))?.text
      return { js: find(".js") ?? "", toSource: sourceLookup(find(".js.map")) }
    },
    insert(snippet) {
      const position = editor.getPosition()
      if (position === null) return
      editor.focus()
      // A loop dropped inside a loop gets the next free letter: i, then j, then k.
      snippet = fitToScope(snippet, model.getValueInRange(new monaco.Range(1, 1, position.lineNumber, position.column)))
      const multiline = snippet.includes("\n")
      const line = model.getLineContent(position.lineNumber)
      if (multiline && line.trim() !== "") {
        // Keep whatever is on this line and start the block underneath it.
        editor.setPosition({ lineNumber: position.lineNumber, column: model.getLineMaxColumn(position.lineNumber) })
        snippet = `\n${snippet}`
      }
      const controller = editor.getContribution<monaco.editor.IEditorContribution & { insert(template: string): void }>("snippetController2")
      controller?.insert(snippet)
    },
    showRunning(line) {
      running.set(line === null ? [] : [{
        range: new monaco.Range(line, 1, line, 1),
        options: { isWholeLine: true, className: "running-line", linesDecorationsClassName: "running-gutter" }
      }])
    },
    showError(error) {
      const at = error?.at ?? null
      monaco.editor.setModelMarkers(model, "farm-run", error === null || at === null ? [] : [{
        severity: monaco.MarkerSeverity.Error,
        message: error.message,
        startLineNumber: at.line,
        startColumn: 1,
        endLineNumber: at.line,
        endColumn: model.getLineMaxColumn(Math.min(at.line, model.getLineCount()))
      }])
      if (at !== null) editor.revealLineInCenterIfOutsideViewport(at.line)
    },
    onRun(listener) {
      runListener = listener
    },
    onChange(listener) {
      model.onDidChangeContent(listener)
    }
  }
}
