/** Kiosk copy: warm, short, never embarrassing. Keys match i18n. */
export const KIOSK_CLOCK_MESSAGES = {
  in_very_early: [
    'You are here nice and early',
    'Quiet morning. Plenty of time',
    'Early bird today',
    'Head start on the day',
  ],
  in_early: [
    'A little early. Settling in well',
    'Good timing. Room to breathe',
    'Here ahead of the rush',
    'Smooth start',
  ],
  in_on_time: [
    'Right on time',
    'Punctual as ever',
    'On schedule',
    'Steady start',
  ],
  in_slightly_late: [
    'Running a bit behind. You made it',
    'Slight delay. Welcome in',
    'Traffic happens. You are here',
    'A few minutes late. All good',
  ],
  in_late: [
    'Later than usual. Glad you are here',
    'Delayed start. Have a solid day',
    'Behind schedule. Still welcome',
    'Late arrival noted. Take a breath',
  ],
  in_very_late: [
    'Very late today. Check in with your lead',
    'Long delay. Please loop in your manager',
    'Arrival is quite late. Reach out if needed',
    'Far behind the clock. Talk to your lead',
  ],
  in_off_day: [
    'Not a scheduled day. Thanks for coming in',
    'Off-day visit. Appreciate the stop',
    'Outside your usual days. Welcome',
    'Extra day on site. Noted',
  ],
  out_left_early: [
    'Heading out a little early',
    'Early wrap. Safe trip home',
    'Leaving ahead of the usual time',
    'Short day. Take care',
  ],
  out_on_time: [
    'Clocked out on time',
    'Day complete. See you next shift',
    'Right on the close',
    'Solid finish',
  ],
  out_overtime: [
    'Staying late. Thank you',
    'Extra time today. Appreciated',
    'Overtime noted. Rest well later',
    'Long day. Thanks for covering',
  ],
} as const

/** Admin copy: dry and playful. English only. Use {name}. */
export const ADMIN_CLOCK_MESSAGES = {
  in_very_early: [
    '{name} beat the sun here',
    '{name} treated dawn like a deadline',
    '{name} claimed the building before coffee',
    '{name} arrived while the hallway was still echoing',
  ],
  in_early: [
    '{name} slipped in ahead of the crowd',
    '{name} bought a quiet head start',
    '{name} showed up fashionably early',
    '{name} made punctuality look optional, upward',
  ],
  in_on_time: [
    '{name} hit the mark on time',
    '{name} kept the schedule honest',
    '{name} arrived exactly as expected',
    '{name} made ordinary punctuality look good',
  ],
  in_slightly_late: [
    '{name} stretched the grace window',
    '{name} arrived with a polite delay',
    '{name} negotiated a few extra minutes',
    '{name} is fashionably almost on time',
  ],
  in_late: [
    '{name} is writing a new definition of morning',
    '{name} brought afternoon energy to the start time',
    '{name} and the schedule are in a soft disagreement',
    '{name} turned arrival into a plot twist',
  ],
  in_very_late: [
    '{name} is in for a conversation with HR',
    '{name} may owe the clock an apology',
    '{name} arrived so late the shift waved first',
    '{name} tested how elastic a workday can get',
  ],
  in_off_day: [
    '{name} crashed an off day like a cameo',
    '{name} ignored the roster and showed up anyway',
    '{name} made a guest appearance on a free day',
    '{name} treated a day off as optional',
  ],
  out_left_early: [
    '{name} slipped out before the closing credits',
    '{name} called an early curtain',
    '{name} left while the shift still had pages left',
    '{name} packed up ahead of the planned exit',
  ],
  out_on_time: [
    '{name} closed the day on schedule',
    '{name} timed the exit cleanly',
    '{name} signed off right on cue',
    '{name} left the building as planned',
  ],
  out_overtime: [
    '{name} is still accruing hero points after hours',
    '{name} stayed for an encore',
    '{name} refused to let the shift end alone',
    '{name} turned closing time into intermission',
  ],
} as const

export type ClockMessageTier = keyof typeof KIOSK_CLOCK_MESSAGES

export type KioskMessageKey = {
  [K in ClockMessageTier]: `${K}_${0 | 1 | 2 | 3}`
}[ClockMessageTier]

export function kioskMessageKey(
  tier: ClockMessageTier,
  variantIndex: number,
): KioskMessageKey {
  const index = (variantIndex % 4) as 0 | 1 | 2 | 3
  return `${tier}_${index}` as KioskMessageKey
}

/** Flattened English kiosk strings for i18n `en`. */
export function buildKioskI18nEntries(): Record<KioskMessageKey, string> {
  const entries = {} as Record<KioskMessageKey, string>
  for (const [tier, variants] of Object.entries(KIOSK_CLOCK_MESSAGES) as [
    ClockMessageTier,
    readonly [string, string, string, string],
  ][]) {
    variants.forEach((text, index) => {
      entries[kioskMessageKey(tier, index)] = text
    })
  }
  return entries
}
