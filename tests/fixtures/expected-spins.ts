// Expected calls are written from the playtest cases, independently of the presenter and scoring code.
type ExpectedSpin = { win: string, balance: string, cues: readonly string[] }

const stop1 = 'sound reel_stop_1'
const stop2 = 'sound reel_stop_2'
const stop3 = 'sound reel_stop_3'
const stop4 = 'sound reel_stop_4'
const stop5 = 'sound reel_stop_5'
const wild = 'sound wild_land'
const scatter1 = 'sound scatter_land_1'
const scatter2 = 'sound scatter_land_2'
const scatter3 = 'sound scatter_land_3'
const scatter4 = 'sound scatter_land_4'
const scatter5 = 'sound scatter_land_5'

/** Created by AA-111. */
function hold(reel: number) {
  return [`glow ${reel}`, 'sound reel_anticipation', 'stop reel_anticipation']
}

const start = ['sound ui_spin', 'sound reel_spin_loop']
const paid = ['phase requesting', 'message GOOD LUCK!', ...start]
const free = [
  'meter x1', 'counter 1/10', 'sound payline_tick', 'message FREE SPIN 1 OF 10', 'phase requesting', ...start,
]
const count = ['phase counting', 'sound countup_loop', 'sound countup_end']
const pending = ['message DEEP DIVE · 9 FREE SPINS PENDING', 'phase featurePending']

// Each line appears once in the initial display, then gets its own message and tick.
type OrdinaryWin = {
  win: string
  balance: string
  reels: string[]
  highlight: string
  tier: 'small' | 'medium' | 'large'
  lines: [line: number, amount: string][]
}

/** Created by AA-111. */
function ordinary({ win, balance, reels, highlight, tier, lines }: OrdinaryWin): ExpectedSpin {
  const cues = [...paid, ...reels, 'phase presenting', `highlight ${highlight}`, `sound win_${tier}`]
  for (const [line] of lines) cues.push(`line ${line}`)
  cues.push(`message YOU WON ${win}`, ...count, 'phase idle')
  for (const [line, amount] of lines) cues.push(`message LINE ${line} PAYS ${amount}`, 'sound payline_tick')
  return { win, balance, cues }
}

/** Created by AA-111. */
function dive(award: number) {
  return [
    'sound fs_trigger', `intro ${award}`, 'sound fs_intro_dive', 'scene freeSpins', 'music mus_freespins_loop',
    'meter x1', `counter 0/${award}`, `message DEEP DIVE · ${award} FREE SPINS PENDING`, 'phase featurePending',
  ]
}

const big = [
  'title big', 'message BIG WIN', 'sound mus_bigwin_loop', 'sound coin_shower_loop',
  'sprite coin', 'sound bigwin_start',
]
const endBig = ['sound bigwin_end', 'stop mus_bigwin_loop', 'stop coin_shower_loop']

const lure1 = ['sound multiplier_wisp', 'sprite lure 1']
const lure2 = ['sound multiplier_wisp', 'sprite lure 2']
const lure3 = ['sound multiplier_wisp', 'sprite lure 3']
const step2 = ['sprite bump', 'meter x2', 'sound multiplier_up_1']
const step3 = ['sprite bump', 'meter x3', 'sound multiplier_up_2']

// With five Wilds, a bump and the next release coincide at 780 ms and again at 940 ms.
const fiveLures = [
  ...lure1, ...lure2, ...lure3,
  'sprite bump', 'sound multiplier_wisp', 'sprite lure 4',
  'meter x2', 'sound multiplier_up_1',
  'sprite bump', 'sound multiplier_wisp', 'sprite lure 5',
  'meter x3', 'sound multiplier_up_2',
  'sprite bump', 'meter x4', 'sound multiplier_up_3',
  'sprite bump', 'meter x5', 'sound multiplier_up_4',
  'sprite bump', 'meter x6', 'sound multiplier_up_5',
]

export const twoWilds = [
  'phase presenting', ...lure1, ...lure2, ...step2, ...step3,
  'message $0.50 x3 = $1.50',
  'highlight 0,1,7', 'sound win_medium', 'line 8',
  ...count, ...pending,
] as const

export const expectedSpins: Record<string, ExpectedSpin> = {
  base_no_win: {
    win: '$0.00', balance: '$1,249.00',
    cues: [...paid, stop1, stop2, stop3, stop4, stop5, 'phase presenting', 'phase idle'],
  },

  // Ordinary paid wins count up and then cycle through their lines.
  base_wild_substitutes: ordinary({
    win: '$0.50', balance: '$1,249.50', tier: 'small',
    reels: [stop1, wild, stop3, stop4, stop5], highlight: '2,5,6',
    lines: [[16, '$0.50']],
  }),
  base_win_below_bet: ordinary({
    win: '$0.50', balance: '$1,249.50', tier: 'small',
    reels: [stop1, stop2, stop3, stop4, scatter1], highlight: '0,6,7',
    lines: [[12, '$0.50']],
  }),
  base_win_medium: ordinary({
    win: '$2.75', balance: '$1,251.75', tier: 'medium',
    reels: [stop1, scatter1, stop3, wild, scatter2], highlight: '0,3,5,6,7,11,12',
    lines: [
      [1, '$0.25'], [4, '$0.25'], [7, '$0.25'], [10, '$1.25'],
      [12, '$0.25'], [17, '$0.25'], [20, '$0.25'],
    ],
  }),
  base_win_large: ordinary({
    win: '$5.00', balance: '$1,254.00', tier: 'large',
    reels: [stop1, wild, stop3, stop4, stop5], highlight: '0,5,6,7,8,10,12',
    lines: [[12, '$2.00'], [15, '$1.50'], [17, '$1.50']],
  }),
  base_win_19_75x: ordinary({
    win: '$19.75', balance: '$1,268.75', tier: 'large',
    reels: [stop1, stop2, stop3, stop4, wild], highlight: '2,3,5,6,7,8,9,10,11,14',
    lines: [
      [1, '$3.75'], [5, '$3.75'], [9, '$0.75'], [10, '$3.75'],
      [13, '$3.75'], [16, '$3.75'], [19, '$0.25'],
    ],
  }),

  // At 20× the title and coins replace the ordinary count and line cycle.
  base_win_20x: {
    win: '$20.00', balance: '$1,269.00',
    cues: [
      ...paid, stop1, stop2, wild, stop4, stop5, 'phase presenting',
      'highlight 0,1,2,3,4,5,6,8,9', 'line 2', 'line 6', 'line 14', 'line 16',
      ...big, ...endBig, 'close $20.00', 'message YOU WON $20.00', 'phase idle',
    ],
  },
  base_big_win: {
    win: '$20.25', balance: '$1,269.25',
    cues: [
      ...paid, stop1, stop2, wild, stop4, scatter1, 'phase presenting',
      'highlight 2,5,6,8,12', 'line 1', 'line 16', 'line 17',
      ...big, ...endBig, 'close $20.25', 'message YOU WON $20.25', 'phase idle',
    ],
  },
  base_mega_win: {
    win: '$53.00', balance: '$1,302.00',
    cues: [
      ...paid, stop1, wild, stop3, stop4, scatter1, 'phase presenting',
      'highlight 2,5,6,7,8,9,10,12', 'line 5', 'line 13', 'line 15', 'line 16', 'line 17',
      ...big, 'title mega', 'message MEGA WIN', 'sound bigwin_tier_up',
      ...endBig, 'close $53.00', 'message YOU WON $53.00', 'phase idle',
    ],
  },

  // Later reels hold only after the second Scatter has landed.
  base_tease_12: {
    win: '$0.00', balance: '$1,249.00',
    cues: [
      ...paid, scatter1, scatter2, ...hold(3), stop3, ...hold(4), wild, ...hold(5), stop5,
      'phase presenting', 'phase idle',
    ],
  },
  base_tease_34: ordinary({
    win: '$0.75', balance: '$1,249.75', tier: 'small',
    reels: [stop1, wild, scatter1, scatter2, ...hold(5), stop5], highlight: '1,2,5,6,10',
    lines: [[5, '$0.25'], [6, '$0.25'], [16, '$0.25']],
  }),
  base_tease_15: ordinary({
    win: '$2.00', balance: '$1,251.00', tier: 'medium',
    reels: [scatter1, stop2, wild, stop4, scatter2], highlight: '6,10,12',
    lines: [[15, '$2.00']],
  }),
  base_trigger_3: {
    win: '$2.00', balance: '$1,249.00',
    cues: [
      ...paid, scatter1, stop2, scatter2, ...hold(4), stop4, ...hold(5), scatter3, 'phase presenting',
      'highlight 0,2,4', 'message 3 SCATTERS PAY $2.00', ...dive(10),
    ],
  },
  base_trigger_3_early: {
    win: '$2.00', balance: '$1,249.00',
    cues: [
      ...paid, scatter1, scatter2, ...hold(3), scatter3, ...hold(4), stop4, ...hold(5), stop5, 'phase presenting',
      'highlight 0,6,12', 'message 3 SCATTERS PAY $2.00', ...dive(10),
    ],
  },
  base_trigger_4: {
    win: '$10.00', balance: '$1,249.00',
    cues: [
      ...paid, scatter1, wild, scatter2, ...hold(4), scatter3, ...hold(5), scatter4, 'phase presenting',
      'highlight 0,2,3,9', 'message 4 SCATTERS PAY $10.00', ...dive(15),
    ],
  },

  // Each first free spin inherits the $2 trigger. The balance waits for the end of the round.
  free_no_win_no_wild: {
    win: '$2.00', balance: '$1,249.00',
    cues: [...free, stop1, stop2, stop3, stop4, stop5, 'phase presenting', ...pending],
  },
  free_wild_no_win: {
    win: '$2.00', balance: '$1,249.00',
    cues: [
      ...free, stop1, stop2, wild, stop4, stop5, 'phase presenting', ...lure1, ...step2, ...pending,
    ],
  },
  free_two_wilds_win: {
    win: '$3.50', balance: '$1,249.00',
    cues: [...free, scatter1, wild, stop3, wild, stop5, ...twoWilds],
  },
  free_three_wilds: {
    win: '$3.00', balance: '$1,249.00',
    cues: [
      ...free, stop1, wild, stop3, wild, wild, 'phase presenting',
      ...lure1, ...lure2, ...lure3, ...step2, ...step3, 'sprite bump', 'meter x4', 'sound multiplier_up_3',
      'message $0.25 x4 = $1.00', 'highlight 1,5,7', 'sound win_medium', 'line 11', ...count, ...pending,
    ],
  },
  free_tease: {
    win: '$4.75', balance: '$1,249.00',
    cues: [
      ...free, scatter1, stop2, scatter2, ...hold(4), stop4, ...hold(5), stop5, 'phase presenting',
      'message $2.75 x1 = $2.75', 'highlight 1,5,7', 'sound win_medium', 'line 6', 'line 11', ...count, ...pending,
    ],
  },
  free_retrigger: {
    win: '$4.00', balance: '$1,249.00',
    cues: [
      ...free, stop1, stop2, scatter1, scatter2, ...hold(5), scatter3, 'phase presenting',
      'message $2.00 x1 = $2.00', 'highlight 3,7,14', 'sound win_medium', ...count,
      'meter x1', 'counter 1/20', 'phase presenting', 'message +10 FREE SPINS', 'sound fs_retrigger',
      'message DEEP DIVE · 19 FREE SPINS PENDING', 'phase featurePending',
    ],
  },
  free_retrigger_5: {
    win: '$52.00', balance: '$1,249.00',
    cues: [
      ...free, scatter1, scatter2, ...hold(3), scatter3, ...hold(4), scatter4, ...hold(5), scatter5, 'phase presenting',
      'message $50.00 x1 = $50.00', 'highlight 0,1,2,3,4', 'sound win_large', ...count,
      'meter x1', 'counter 1/35', 'phase presenting', 'message +25 FREE SPINS', 'sound fs_retrigger',
      'message DEEP DIVE · 34 FREE SPINS PENDING', 'phase featurePending',
    ],
  },
  free_largest_screen: {
    win: '$1,088.00', balance: '$1,249.00',
    cues: [
      ...free, wild, wild, wild, wild, wild, 'phase presenting', ...fiveLures,
      'message $181.00 x6 = $1,086.00', 'highlight 0,2,3,4,5,6,7,8,10,11,12,14', 'sound win_large',
      'line 1', 'line 4', 'line 5', 'line 9', 'line 12', 'line 13', 'line 15', 'line 19', ...count, ...pending,
    ],
  },
  free_five_wilds_line: {
    win: '$1,080.50', balance: '$1,249.00',
    cues: [
      ...free, wild, wild, wild, wild, wild, 'phase presenting', ...fiveLures,
      'message $179.75 x6 = $1,078.50', 'highlight 0,1,2,3,4,5,6,7,8,9,10,11,12,14', 'sound win_large',
      'line 1', 'line 8', 'line 10', 'line 11', 'line 12', 'line 13', 'line 16', 'line 17', ...count, ...pending,
    ],
  },
}
