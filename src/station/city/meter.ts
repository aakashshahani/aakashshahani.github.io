/** Yellow-taxi pickups an hour over the whole of New York, averaged over January 2024: UrbanFlow's own table
 * (public/demos/urbanflow/zone_hours.json), all zones added up. Weekdays first, then weekends, from midnight on. */
const RATE = [
  [1636, 920, 591, 432, 374, 627, 1488, 3148, 4320, 4490, 4545, 4755, 5054, 5232, 5772, 5997, 5947, 6657, 6954, 5947, 5224, 5216, 4472, 3124],
  [4714, 3680, 2679, 1631, 839, 386, 656, 1067, 1779, 2800, 3865, 4676, 5469, 5633, 5668, 5764, 6030, 5914, 5821, 5270, 4436, 4509, 4446, 4115],
]
/** What the hour is in New York now, and how many pickups an hour are usual at it. */
export function newYork(now = new Date()) {
  const part = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', hour: 'numeric', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]))
  const h = Number(part.hour) % 24, off = part.weekday === 'Saturday' || part.weekday === 'Sunday'
  return { rate: RATE[off ? 1 : 0][h], when: `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'} on a ${off ? 'weekend' : 'weekday'}` }
}
