import type { Phase } from '../round/present'
import { symbolArt } from '../app/assets'
import { bindButton } from './button'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import { displayPays } from './paytable'

type Page = {
  heading: string
  body?: string[]
  lines?: { number: number, rows: number[] }[]
  pays?: ReturnType<typeof displayPays>
}

/** Created by AA-093. */
export function infoPages(bet: Parameters<typeof displayPays>[0]): Page[] {
  // Callback created by AA-093.
  const lines = math.paylines.map((rows, index) => ({ number: index + 1, rows }))
  // Callback created by AA-093.
  const rules = strings.rules.pages.map(page => ({
    heading: page.heading,
    // Callback created by AA-093.
    body: page.body.map(line => line.replace('{rtp}', math.game.theoreticalRtp)),
  }))
  return [
    { heading: strings.ui.paytable, pays: displayPays(bet) },
    { heading: strings.ui.paylines, lines },
    ...rules,
  ]
}

/** Created by AA-093. Modified by AA-114. */
function drawTable(pays: NonNullable<Page['pays']>, format: (value: number) => string) {
  const table = document.createElement('table')
  const header = table.createTHead().insertRow()
  for (const title of [strings.ui.symbol, '2', '3', '4', '5']) {
    const cell = document.createElement('th')
    cell.textContent = title
    header.append(cell)
  }
  const body = table.createTBody()
  for (const { id, asset, name } of math.symbols) {
    const row = body.insertRow()
    const image = new Image()
    image.src = symbolArt(asset)
    image.alt = name
    row.insertCell().append(image)
    for (const count of [2, 3, 4, 5]) {
      const amount = pays[id][count]
      row.insertCell().textContent = amount === undefined ? '–' : format(amount)
    }
  }
  return table
}

/** Created by AA-093. */
function drawLines(lines: NonNullable<Page['lines']>) {
  const grid = document.createElement('div')
  grid.className = 'paths'
  for (const { number, rows } of lines) {
    const line = document.createElement('div')
    line.textContent = String(number)
    line.ariaLabel = `${strings.ui.paylines} ${number}, ${rows.join(', ')}`
    const diagram = document.createElement('span')
    for (let row = 0; row < 3; row++) {
      for (const selected of rows) {
        diagram.append(document.createElement(row === selected ? 'b' : 'i'))
      }
    }
    line.append(diagram)
    grid.append(line)
  }
  return grid
}

/** Created by AA-093. */
export function connectInfo(root: HTMLElement, bet: Parameters<typeof displayPays>[0], format: (value: number) => string) {
  const button = root.querySelector<HTMLButtonElement>('#info')!
  const menuLink = root.querySelector<HTMLButtonElement>('#read-rules')!
  const dialog = root.querySelector<HTMLDialogElement>('#feature-info')!
  const previous = dialog.querySelector<HTMLButtonElement>('.previous')!
  const next = dialog.querySelector<HTMLButtonElement>('.next')!
  const content = dialog.querySelector('section')!
  button.ariaLabel = strings.ui.info
  menuLink.textContent = strings.ui.info
  previous.ariaLabel = strings.ui.previous
  next.ariaLabel = strings.ui.next
  dialog.querySelector('form button')!.textContent = strings.ui.close
  let pages: Page[] = []
  let index = 0
  let feature = false

  /** Created by AA-093. */
  function show(pageIndex: number) {
    index = (pageIndex + pages.length) % pages.length
    const page = pages[index]
    dialog.querySelector('h2')!.textContent = page.heading
    dialog.querySelector('output')!.value = `${index + 1} / ${pages.length}`
    content.replaceChildren()
    if (page.pays) content.append(drawTable(page.pays, format))
    if (page.lines) content.append(drawLines(page.lines))
    if (page.body) {
      if (page.heading === strings.rules.pages[3].heading) {
        const title = new Image()
        title.src = '/assets/art/lettering/title_free_spins.png'
        title.alt = strings.panels.featureIntroTitleAlt
        content.append(title)
      }
      const list = document.createElement('ul')
      for (const text of page.body) {
        const item = document.createElement('li')
        item.textContent = text
        list.append(item)
      }
      content.append(list)
    }
    content.scrollTop = 0
  }

  /** Created by AA-093. */
  function open() {
    if (dialog.open || button.disabled) return
    pages = infoPages(bet)
    // Callback created by AA-093.
    show(feature ? pages.findIndex(page => page.heading === strings.rules.pages[3].heading) : 0)
    dialog.showModal()
  }
  bindButton(button, open)
  // Callback created by AA-093.
  bindButton(menuLink, () => {
    menuLink.closest('dialog')!.close()
    open()
  })
  // Callback created by AA-093.
  bindButton(previous, () => show(index - 1))
  // Callback created by AA-093.
  bindButton(next, () => show(index + 1))
  // Callback created by AA-093.
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(index - 1)
    if (event.key === 'ArrowRight') show(index + 1)
  })
  let start: number | undefined
  // Callback created by AA-093.
  content.addEventListener('pointerdown', event => {
    if (!dialog.open || !event.isPrimary) return
    start = event.clientX
    content.setPointerCapture(event.pointerId)
  })
  // Callback created by AA-093.
  content.addEventListener('pointerup', event => {
    if (dialog.open && event.isPrimary && start !== undefined && Math.abs(event.clientX - start) >= 40) {
      show(index + (event.clientX < start ? 1 : -1))
    }
    start = undefined
  })
  // Callback created by AA-093.
  content.addEventListener('pointercancel', () => { start = undefined })
  return {
    /** Created by AA-093. */
    get open() { return dialog.open },
    /** Created by AA-093. */
    update(phase: Phase) {
      feature = phase === 'featurePending'
      button.hidden = phase !== 'idle' && !feature && root.querySelector<HTMLElement>('#feature-readouts')!.hidden
      button.disabled = phase !== 'idle' && !feature
    },
  }
}
