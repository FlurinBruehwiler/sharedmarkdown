// Vim mode, loaded on demand: editor.ts imports this file dynamically, so it is its own chunk and only
// people who turn vim mode on download it.
import { Vim, getCM, vim } from '@replit/codemirror-vim'
import { Prec, type Extension } from '@codemirror/state'
import { EditorView, ViewPlugin } from '@codemirror/view'
import { escapeTable, tableArrow } from './table'

/** Normal mode with nothing typed yet: no count, operator or pending key. */
function idle(view: EditorView) {
  const state = getCM(view)?.state.vim
  if (!state || state.insertMode || state.visualMode) return false
  const input = state.inputState
  return !input.keyBuffer.length && !input.operator && !input.prefixRepeat.length && !input.motionRepeat.length
}

// A table is one widget, so vim's j and k would jump over it: step into its cells, as the arrow keys do
// without vim. Vim turns the arrow keys into j and k too, so they are caught here as well.
const down = new Set(['j', 'ArrowDown']), up = new Set(['k', 'ArrowUp'])
const tableKeys = Prec.highest(EditorView.domEventHandlers({
  keydown(e, view) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !(down.has(e.key) || up.has(e.key)) || !idle(view)) return false
    return tableArrow(down.has(e.key))(view)
  },
}))

// In a cell, keys type as usual (the cells aren't part of the editor's text); Escape goes back to the editor.
const cellEscape = ViewPlugin.define(view => {
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !(e.target instanceof Element) || !e.target.matches('.cm-tbl td, .cm-tbl th')) return
    // A cell can be entered in insert mode too (arrow keys, a click): Escape then also means normal mode.
    const cm = getCM(view)
    if (cm?.state.vim?.insertMode) Vim.handleKey(cm, '<Esc>', 'user')
    if (escapeTable(e.target)) { e.preventDefault(); e.stopPropagation() }
  }
  view.contentDOM.addEventListener('keydown', onKey, true)
  return { destroy: () => view.contentDOM.removeEventListener('keydown', onKey, true) }
})

export function vimMode(): Extension {
  return [tableKeys, cellEscape, vim({ status: true })]
}
