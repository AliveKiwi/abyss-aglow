// AA-089. Each name supplies five reel stops to the test server, never an award.
export const completeDive = [
  'base_trigger_3',
  'free_wild_no_win',
  'free_two_wilds_win',
  'free_retrigger',
  ...Array<string>(16).fill('free_no_win_no_wild'), // Free spins 4 through 19.
  'free_two_wilds_win',
  'base_no_win', // A fresh paid spin after acknowledgement.
]
