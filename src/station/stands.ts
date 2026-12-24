/** The one thing to stop at in the tea café: the counter, under a menu of what he works with. */
export const COUNTER = { id: 'bun', zh: '今日餐牌', en: 'Today\u2019s menu', act: 'Order a pineapple bun' }
/** What there is to stop at. */
export const STOPS: { id: string; x: number; z: number; zh: string; en: string; note: string; act?: string }[] = [
  { id: 'waffle', x: -13, z: 1.9, zh: '雞蛋仔', en: 'Egg waffles', note: 'Batter cooked between two irons full of small round hollows, then folded hot into a paper bag.', act: 'Order one' },
  { id: 'tea', x: -7.5, z: -1.9, zh: '港式奶茶', en: 'Milk tea', note: 'Strong black tea, poured again and again through a cloth bag, then over evaporated milk.', act: 'Order one' },
  { id: 'dimsum', x: -7.7, z: 1.9, zh: '點心', en: 'Dim sum', note: 'Prawn dumplings, pork dumplings and buns, steamed in bamboo baskets and shared.', act: 'Order one' },
  { id: 'fish', x: -2.4, z: 1.9, zh: '金魚', en: 'Goldfish', note: 'Sold in bags of water, hung up on the wall. People keep them for luck.' },
  { id: 'fruit', x: 2.8, z: 1.9, zh: '生果', en: 'Fruit', note: 'Mangoes, dragon fruit and durian. The red lampshades make everything look riper, and markets all over the city use them.', act: 'Get a cup of mango' },
  { id: 'wok', x: 3.6, z: -1.9, zh: '大牌檔', en: 'Dai pai dong', note: 'A kitchen in the open air: folding tables, plastic stools and a very hot wok.' },
  { id: 'mahjong', x: 7.6, z: 1.9, zh: '麻雀', en: 'Mahjong', note: 'Four players and 144 tiles. Hong Kong lists the carving of the tiles among its traditions.' },
  { id: 'lion', x: 7.9, z: -1.5, zh: '舞獅', en: 'Lion dance', note: 'Two dancers under one lion. The drum tells them what to do, and the lion brings luck.' },
  { id: 'temple', x: 12.4, z: 0, zh: '求籤', en: 'Fortune sticks', note: 'Shake the cup until one stick falls out. The number on it is your answer.', act: 'Shake the cup' },
]
