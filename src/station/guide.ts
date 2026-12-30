import { REELS, STATIONS } from './data.ts'
import { PLACES } from './places.ts'

/** What the cards say: beside a big wall, a shop window, a sign over the water, a board or a lantern. */
export interface Card {
  id: string
  name: string
  zh: string
  text: string
  /** one figure, large, and the words after it */
  fig?: [string, string]
  /** where its button leads, as an address, and what the button says */
  go?: [string, string]
  pic?: string
}

const CARDS: Card[] = [
  // the big walls in the city
  { id: 'chess', ...REELS.chess, text: 'The game on this wall is being played on the table down by the water. Sit down and play it yourself.' },
  { id: 'prices', ...REELS.prices, text: 'Eight invented shares. The old exchange is just inside, with red jackets, shouting and a market you can trade on.' },
  { id: 'tides', ...REELS.tides, text: 'The real tide in the harbour today, worked out from the Hong Kong Observatory\u2019s tables. The sea can also be made to come up here.' },
  { id: 'oldfilm', ...REELS.oldfilm, text: 'Junks, trams, the ferry, and a plane coming in low over the rooftops. An old lorry is parked on the square below.' },
  { id: 'racing', ...REELS.racing, text: 'Ten horses go round every half minute. At the racecourse you can pick one yourself.' },
  { id: 'lesson', ...REELS.lesson, text: 'Things you hear people say around here. Listen to them, and see how many you understand.' },
  // the shops on the neon street
  { id: 'changer', name: 'Golden Bridge Exchange', zh: '金橋找換', text: 'A money changer. The rates on the board change by the minute, and gold bars sit in the window.' },
  { id: 'locksmith', name: 'Open Sesame Locks', zh: '芝麻鎖匠', text: 'A locksmith. Keys cut while you wait, and safes from floor to ceiling.' },
  { id: 'newsstand', name: 'Good Morning News', zh: '早晨報攤', text: 'Papers stacked on the pavement, magazines on every inch of the wall. The first ones come in before dawn.' },
  { id: 'herbal', name: 'Bittersweet Herbal Tea', zh: '甘苦涼茶', text: 'Bitter tea from big brass urns, sold by the bowl. People drink it standing up, in one go, against the heat.' },
  // the information boards
  { id: 'about-market', name: 'Night market', zh: '夜市', fig: ['1950s', 'is when egg waffles are said to have started, as a use for cracked eggs'], text: 'Stalls open in the late afternoon and close around midnight. Eat first, then ask the temple for a fortune.' },
  { id: 'about-court', name: 'The rainbow flats', zh: '彩虹', fig: ['1962', 'was when the first families moved in'], text: 'The flats behind the court are painted in the colours of the rainbow. The basketball courts are for whoever comes first.' },
  { id: 'about-races', name: 'Horse racing', zh: '賽馬', fig: ['1846', 'was the year of the first races in Hong Kong'], text: 'Races are run on turf, on Wednesday nights and at weekends from September to July. Watch the big screen when they are on the far side.' },
  { id: 'about-peak', name: 'The Peak', zh: '山頂', fig: ['552 m', 'is the height of the summit above the sea'], text: 'The highest hill on Hong Kong Island. The tram up here has been running since 1888.' },
  // the top of the steps
  { id: 'about-buddha', name: 'The Big Buddha', zh: '天壇大佛', fig: ['268', 'steps, and you climbed them all'], text: 'The bronze figure is 34 metres high with its base and was finished in 1993. It faces north.' },
  // the lanterns on the steps
  { id: 'wish-peace', name: 'Peace', zh: '平安', text: 'Safe and sound. People write it for whoever is far from home.' },
  { id: 'wish-health', name: 'Health', zh: '健康', text: 'The first thing anybody here wishes anybody else.' },
  { id: 'wish-luck', name: 'Good fortune', zh: '福', text: 'At New Year this one is hung upside down: the word for upside down sounds like the word for arrive.' },
  { id: 'wish-years', name: 'Long life', zh: '長壽', text: 'For grandparents, on a birthday, with noodles that must not be cut.' },
  { id: 'wish-marks', name: 'Good marks', zh: '金榜題名', text: 'Your name on the golden list. It is written before exams, often by parents.' },
  { id: 'wish-dreams', name: 'Wishes come true', zh: '心想事成', text: 'What the heart thinks of, gets done.' },
  // what the signs across the water stand for
  ...STATIONS.map((s): Card => ({ id: s.id, name: s.name, zh: s.zh, text: TEXT()[s.id], go: [s.id === 'seawall' ? 'typhoon' : PLACES.find((p) => p.pic === s.pic)?.id ?? 'trading', s.act!.replace(/^(Go up|Walk).*/, 'Go there')], pic: `/station/wait/${s.pic}.webp` })),
]
function TEXT(): Record<string, string> {
  return {
    exchange: 'The trading floor as it was before screens took over: red jackets, telephones, and prices shouted across the room.',
    stalls: 'Egg waffles, noodles from a roaring wok, goldfish in bags, mahjong, and a temple that tells fortunes.',
    neon: 'A street of glass tubes and rain, with shops at the bottom and a tram to the Peak.',
    teahouse: 'Milk tea, pineapple buns and a menu of set meals. Sit where you are told.',
    summit: 'Up the hill by tram, for the whole harbour at night from above.',
    seawall: 'Signal No. 10 is up. See the wind and the sea come over the promenade, computed live.',
  }
}
const BY = new Map(CARDS.map((c) => [c.id, c]))
export const card = (id: string) => BY.get(id)!

/** What falls out of the cup at the temple. The good ones are commoner, as they are in the real cups. */
export interface Stick { grade: string; en: string; zh: string; say: string }
export const STICKS: Stick[] = [
  { grade: '上上籤', en: 'The best', zh: '順風順水', say: 'Wind and water are with you. Start today.' },
  { grade: '上籤', en: 'Good', zh: '苦盡甘來', say: 'The bitter part is over. Something sweet comes next, possibly a waffle.' },
  { grade: '上籤', en: 'Good', zh: '貴人相助', say: 'Somebody will help you. Say thank you twice.' },
  { grade: '中籤', en: 'Fair', zh: '細水長流', say: 'A thin stream runs a long way. Do not hurry.' },
  { grade: '中籤', en: 'Fair', zh: '知足常樂', say: 'You have enough. Look at the harbour.' },
  { grade: '中籤', en: 'Fair', zh: '三思而行', say: 'Think three times, then go.' },
  { grade: '下籤', en: 'Poor', zh: '欲速不達', say: 'Whoever rushes arrives late. Take the next train.' },
  { grade: '上籤', en: 'Good', zh: '柳暗花明', say: 'Behind the dark willows there are flowers. Turn one more corner.' },
]

/** The set meals of the tea café, as on the board over its counter: two short lines each. */
export const SETS: { zh: string; en: string; items: string[] }[] = [
  { zh: '早餐', en: 'Breakfast', items: ['Macaroni with ham in soup', 'Fried egg and toast', 'Milk tea'] },
  { zh: '快餐', en: 'Quick lunch', items: ['Rice with barbecued pork', 'Soup of the day', 'Lemon tea'] },
  { zh: '常餐', en: 'All-day set', items: ['Noodles with satay beef', 'Scrambled eggs', 'Buttered bun', 'Coffee'] },
  { zh: '特餐', en: 'Special', items: ['Baked pork chop rice', 'Borscht', 'Iced lemon tea'] },
  { zh: '下午茶', en: 'Afternoon tea', items: ['Pineapple bun with butter', 'Egg tart', 'Milk tea'] },
]

/** Three things to know about the ferry, told on the way over. */
export const FERRY: [string, string][] = [
  ['Since 1888', 'Ferries have crossed the harbour here for well over a century.'],
  ['Named after stars', 'Morning Star, Evening Star, Twinkling Star: every boat has one.'],
  ['The same at both ends', 'The boats never turn round. The seat backs flip over instead.'],
]
