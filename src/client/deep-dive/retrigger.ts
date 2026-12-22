import type { FreeSpin } from '../../protocol/round'
import strings from '../data/strings.en.json' with { type: 'json' }
import { playTrigger, type TriggerView } from './trigger'

type Banner = Pick<HTMLElement, 'textContent'> & { classList?: Pick<DOMTokenList, 'add' | 'remove'> }

/** Created by AA-085. */
export async function playRetrigger(
  view: TriggerView, message: Banner, scatter: NonNullable<FreeSpin['scatter']>, award: number,
) {
  message.textContent = strings.messages.retrigger.replace('{count}', String(award))
  message.classList?.add('retrigger')
  try {
    await playTrigger(view, scatter, 'retrigger')
  } finally {
    message.classList?.remove('retrigger')
  }
}
