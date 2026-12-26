/** What people in the station say as he goes by: things anyone in Hong Kong has said this week. */
import { christmas } from './neon'

type Where = 'harbour' | 'hall' | 'stop' | 'car' | 'night' | 'ferry' | 'peak' | 'market' | 'court' | 'dawn' | 'races' | 'cafe' | 'floor' | 'city' | 'rooms' | 'landing' | 'drive'
export interface Line { id: string; yue: string; en: string; woman: boolean; where: Where[]; running?: boolean; at?: string; by?: string; wet?: boolean; xmas?: boolean }

export const CHATTER: Line[] = [
  { id: 'dragon', yue: '嘩，條龍好靚呀！', en: 'Wow, look at that dragon!', woman: true, where: ['harbour'] },
  { id: 'photo', yue: '快啲影相啦！', en: 'Quick, take a photo!', woman: true, where: ['harbour', 'peak', 'ferry', 'city'] },
  { id: 'eaten', yue: '食咗飯未呀？', en: 'Have you eaten yet?', woman: false, where: ['harbour', 'hall', 'stop', 'night', 'market', 'city'] },
  { id: 'supper', yue: '收工未呀？一齊去食宵夜啦！', en: 'Off work yet? Let\u2019s get a late-night bite.', woman: false, where: ['harbour', 'stop', 'night', 'market'] },
  { id: 'yumcha', yue: '聽日去飲茶囉！', en: 'Dim sum tomorrow!', woman: false, where: ['harbour', 'hall', 'city'] },
  { id: 'goon', yue: '加油呀！', en: 'Go, go, go!', woman: true, where: ['harbour', 'hall', 'stop', 'city'], running: true },
  { id: 'rush', yue: '趕時間呀，行快啲啦！', en: 'I\u2019m in a hurry, walk faster!', woman: false, where: ['hall', 'stop'] },
  { id: 'octopus', yue: '你張八達通增咗值未呀？', en: 'Did you top up your Octopus card?', woman: true, where: ['hall'] },
  { id: 'dog', yue: '嗰隻狗仔好得意呀！', en: 'That little dog is so cute!', woman: true, where: ['hall'] },
  { id: 'excuse', yue: '唔該借借！', en: 'Excuse me, coming through!', woman: true, where: ['hall', 'stop', 'car', 'night', 'market', 'city'] },
  { id: 'tea', yue: '我要凍檸茶，少甜。', en: 'Iced lemon tea, less sweet.', woman: true, where: ['stop', 'harbour'] },
  { id: 'late', yue: '死啦，又遲到呀！', en: 'Oh no, late again.', woman: true, where: ['stop', 'car'] },
  { id: 'cold', yue: '冷氣好凍呀！', en: 'This air con is freezing!', woman: true, where: ['car'] },
  { id: 'tired', yue: '好攰呀，想返屋企瞓覺。', en: 'So tired. I want to go home and sleep.', woman: false, where: ['car'] },
  { id: 'typhoon', yue: '八號風球，唔使返工啦！', en: 'Typhoon signal 8. No work today!', woman: false, where: ['car', 'stop'], at: 'highwater' },
  { id: 'fares', yue: '咩話？又加價呀？', en: 'What? The fares went up again?', woman: false, where: ['car', 'hall'] },
  { id: 'neon', yue: '嘩，好多霓虹燈呀！', en: 'Wow, so many neon signs!', woman: true, where: ['night', 'city'] },
  { id: 'dingding', yue: '叮叮嚟喇！', en: 'The tram is coming!', woman: true, where: ['night'] },
  { id: 'noodles', yue: '去食碗雲吞麵先啦！', en: 'Let\u2019s get a bowl of wonton noodles first.', woman: false, where: ['night', 'city'] },
  { id: 'view', yue: '嘩，夜景好靚呀！', en: 'Wow, the night view is beautiful!', woman: true, where: ['peak', 'city'] },
  { id: 'windy', yue: '好大風呀！', en: 'It\u2019s so windy!', woman: false, where: ['peak', 'ferry', 'city'] },
  { id: 'breeze', yue: '海風好舒服呀！', en: 'The sea breeze feels so good!', woman: true, where: ['ferry', 'city'] },
  { id: 'bill', yue: '唔該，埋單！', en: 'The bill, please!', woman: false, where: ['market', 'cafe'] },
  { id: 'wok-hei', yue: '好有鑊氣呀！', en: 'Now that is real wok flavour!', woman: true, where: ['market'] },
  { id: 'win', yue: '食糊！', en: 'Mahjong! I win!', woman: true, where: ['market'] },
  { id: 'goldfish', yue: '啲金魚好靚呀！', en: 'The goldfish are so pretty!', woman: true, where: ['market'] },
  { id: 'raining', yue: '落雨喇，快啲行啦！', en: 'It\u2019s raining. Walk faster!', woman: true, where: ['city'], wet: true },
  { id: 'share', yue: '一齊擔遮啦！', en: 'Let\u2019s share the umbrella!', woman: true, where: ['city'], wet: true },
  { id: 'pouring', yue: '嘩，落好大雨呀！', en: 'Wow, it\u2019s pouring!', woman: false, where: ['city'], wet: true },
  { id: 'merry', yue: '聖誕快樂呀！', en: 'Merry Christmas!', woman: true, where: ['harbour', 'hall', 'night', 'city'], xmas: true },
  { id: 'lights', yue: '一齊去睇燈飾囉！', en: 'Let\u2019s go and see the lights!', woman: false, where: ['harbour', 'night', 'city'], xmas: true },
  { id: 'packed', yue: '嘩，成街都係人呀！', en: 'Wow, the whole street is packed!', woman: true, where: ['night', 'city'], xmas: true },
  // the two friends, in English
  { id: 'sunrise', yue: '嘩，日出呀！', en: 'Wow, the sunrise!', woman: true, where: ['dawn'] },
  { id: 'pal-steps', by: 'f1', yue: '', en: 'Two hundred and sixty-eight steps. Whose idea was this?', woman: false, where: ['dawn'] },
  { id: 'pal-dawn', by: 'f0', yue: '', en: 'Okay. That was worth getting up for.', woman: false, where: ['dawn'] },
  { id: 'pal-number', by: 'f1', yue: '', en: 'I only picked it because of the colours.', woman: false, where: ['races'] },
  { id: 'pal-screen', by: 'f0', yue: '', en: 'Watch the big screen until they turn for home.', woman: false, where: ['races'] },
  { id: 'come-on', yue: '快啲呀！跑呀！', en: 'Faster! Run!', woman: true, where: ['races'] },
  { id: 'pal-bun', by: 'f0', yue: '', en: 'There is no pineapple in it. I checked.', woman: false, where: ['cafe'] },
  { id: 'pal-set', by: 'f1', yue: '', en: 'I will have set B. PyTorch, please.', woman: false, where: ['cafe'] },
  { id: 'sit-down', yue: '坐低先啦，飲咩呀？', en: 'Sit down first. What are you drinking?', woman: true, where: ['cafe'] },
  { id: 'less-sweet', yue: '凍檸茶，少甜，唔該！', en: 'Iced lemon tea, less sugar, please!', woman: true, where: ['cafe'] },
  { id: 'pal-luck', by: 'f0', yue: '', en: 'My fortune said to eat more.', woman: false, where: ['market'] },
  { id: 'pal-food', by: 'f1', yue: '', en: 'I could eat everything on this street.', woman: false, where: ['market'] },
  { id: 'pal-tram', by: 'f0', yue: '', en: 'We should have taken a taxi.', woman: false, where: ['night'] },
  { id: 'pal-noodles', by: 'f1', yue: '', en: 'One bowl of noodles, and then we go.', woman: false, where: ['night'] },
  { id: 'pal-seats', by: 'f0', yue: '', en: 'Best seats in the city, man.', woman: false, where: ['ferry'] },
  { id: 'pal-hair', by: 'f1', yue: '', en: 'My hair did not need this wind.', woman: false, where: ['ferry'] },
  { id: 'pal-view', by: 'f0', yue: '', en: 'Okay. This never gets old.', woman: false, where: ['peak'] },
  { id: 'pal-carry', by: 'f1', yue: '', en: 'Next time, you are carrying me up here.', woman: false, where: ['peak'] },
  { id: 'pal-street', by: 'f0', yue: '', en: 'Every building is where it should be. I checked.', woman: false, where: ['city'] },
  { id: 'pal-drive', by: 'f1', yue: '', en: 'You are not driving. I have seen you drive.', woman: false, where: ['city'] },
  { id: 'pal-late', by: 'f0', yue: '', en: 'There he is! Late again.', woman: false, where: ['harbour'] },
  { id: 'pal-icecream', by: 'f1', yue: '', en: 'You\u2019re buying the ice cream.', woman: false, where: ['harbour'] },
  { id: 'pal-minutes', by: 'f0', yue: '', en: 'We\u2019ve been standing here for twenty minutes, man.', woman: false, where: ['hall'] },
  { id: 'pal-jacket', by: 'f1', yue: '', en: 'Leather jacket? In this humidity?', woman: false, where: ['hall'] },
  { id: 'pal-stop', by: 'f0', yue: '', en: 'Wait, which stop is ours?', woman: false, where: ['car'] },
  { id: 'pal-wake', by: 'f1', yue: '', en: 'Wake me up at the last stop.', woman: false, where: ['car'] },
]
/** What is said over the ice creams. */
export const TREAT: Record<'thanks' | 'pal-finally' | 'pal-best', Line> = {
  thanks: { id: 'thanks', yue: '多謝晒！三個雪糕！', en: 'Many thanks! Three ice creams!', woman: false, where: [] },
  'pal-finally': { id: 'pal-finally', yue: '', en: 'Took you long enough. Thanks, man!', woman: false, where: [] },
  'pal-best': { id: 'pal-best', yue: '', en: 'Okay. You are the best.', woman: false, where: [] },
}

/** What his friend thinks of the shot. */
export const SHOT: Record<'in' | 'three' | 'run' | 'out', Line> = {
  in: { id: 'pal-in', yue: '', en: 'Nice one!', woman: false, where: [] },
  three: { id: 'pal-three', yue: '', en: 'From there? No way!', woman: false, where: [] },
  run: { id: 'pal-run', yue: '', en: 'Okay, now you are just showing off.', woman: false, where: [] },
  out: { id: 'pal-out', yue: '', en: 'Nobody saw that. Go again.', woman: false, where: [] },
}

/** What people think of his driving. */
export const YELL: Line[] = [
  { id: 'careful', yue: '小心呀！', en: 'Watch out!', woman: true, where: [] },
  { id: 'slow-down', yue: '喂！使唔使咁快呀？', en: 'Hey! Do you have to go so fast?', woman: true, where: [] },
  { id: 'can-drive', yue: '喂！你識唔識揸車㗎？', en: 'Hey! Do you even know how to drive?', woman: false, where: [] },
  { id: 'mind-car', yue: '睇車呀！', en: 'Mind that car!', woman: false, where: [] },
]

/** What somebody says when he walks into them. */
export const BUMP: Line[] = [
  { id: 'bump-sorry', yue: '哎呀，唔好意思呀！', en: 'Oh! Sorry about that!', woman: true, where: [] },
  { id: 'bump-fine', yue: '唔緊要，唔緊要！', en: 'No worries, no worries!', woman: true, where: [] },
  { id: 'bump-cool', yue: '嘩，你件衫好有型呀！', en: 'Wow, that looks cool on you!', woman: true, where: [] },
  { id: 'bump-okay', yue: '唔好意思呀，你冇事嘛？', en: 'Sorry! Are you all right?', woman: false, where: [] },
  { id: 'bump-slow', yue: '慢慢行啦，後生仔！', en: 'Take your time, young man!', woman: false, where: [] },
  { id: 'bump-room', yue: '唔使逼呀，呢度咁闊！', en: 'No need to squeeze, there is plenty of room!', woman: false, where: [] },
  { id: 'pal-bump', by: 'f0', yue: '', en: 'Easy, man. I am on your side.', woman: false, where: [] },
  { id: 'pal-bump-hair', by: 'f1', yue: '', en: 'Watch the hair, man.', woman: false, where: [] },
]

/** What a stall says when he orders. */
export const SOLD: Record<string, Line> = {
  waffle: { id: 'hot-waffle', yue: '新鮮熱辣雞蛋仔！', en: 'Egg waffles, fresh and hot!', woman: false, where: [] },
  dimsum: { id: 'har-gow', yue: '蝦餃燒賣，啱啱蒸好！', en: 'Prawn and pork dumplings, just steamed!', woman: false, where: [] },
  bun: { id: 'hot-bun', yue: '菠蘿油一個，趁熱食！', en: 'One pineapple bun with butter. Eat it hot!', woman: false, where: [] },
  fruit: { id: 'mango', yue: '芒果一杯，包甜！', en: 'One cup of mango. Sweet, guaranteed!', woman: false, where: [] },
  tea: { id: 'iced-tea', yue: '凍奶茶一杯，多謝！', en: 'One iced milk tea, thank you!', woman: true, where: [] },
}

interface Body { x: number; z: number }
/** Decides who speaks, and when: one person at a time, nobody twice in a row, no line again until the rest are used. */
export class Chatter {
  private quiet = 3
  private said: string[] = []
  private spoke = new Map<object, number>()
  private now = 0
  /** lines that no longer make sense */
  done = new Set<string>()

  /** He has walked into somebody: now and then they say something about it, and never the same thing twice in a row. */
  bump(who: { woman: boolean; file: string }, luck = Math.random()) {
    if (luck > 0.5) return null
    const fits = BUMP.filter((l) => (l.by ? l.by === who.file : !who.file.startsWith('f') && l.woman === who.woman)), last = this.said.findLast((id) => BUMP.some((l) => l.id === id))
    const line = fits.length > 1 ? fits.filter((l) => l.id !== last)[Math.floor(luck * 2 * 0.999 * (fits.length - (fits.some((l) => l.id === last) ? 1 : 0)))] : fits[0]
    if (!line || (fits.length < 2 && line.id === last)) return null
    this.said.push(line.id); this.quiet = Math.max(this.quiet, 6)
    return line
  }

  /** He stands before somebody, and they have noticed. What one says to somebody one does not know, and not that he is in the way. */
  meet(who: { file: string }, woman: boolean, where: Where, stop = '', wet = false) {
    if (this.quiet > 5) return null
    const first = woman ? BUMP.find((l) => l.id === 'bump-cool')! : CHATTER.find((l) => l.id === 'eaten')!
    if (!who.file.startsWith('f') && !this.said.slice(-12).includes(first.id)) { this.said.push(first.id); this.spoke.set(who, this.now); this.quiet = Math.max(this.quiet, 6); return first }
    const line = this.pick(who, woman, false, where, stop, wet); if (!line || line.id === 'excuse' || line.id === 'rush') return null
    this.quiet = Math.max(this.quiet, 6); return line
  }

  step(dt: number, him: Body & { running: boolean }, people: { who: { file: string }; pos: Body; woman: boolean }[], where: Where, stop: string, wet = false) {
    this.now += dt
    if ((this.quiet -= dt) > 0) return null
    let best: (typeof people)[number] | null = null, near = 2.3
    for (const p of people) {
      const d = Math.hypot(p.pos.x - him.x, p.pos.z - him.z)
      if (d < near && this.now - (this.spoke.get(p.who) ?? -99) > 24) { near = d; best = p }
    }
    if (!best) return null
    const line = this.pick(best.who, best.woman, him.running, where, stop, wet)
    if (!line) return null
    this.quiet = 7 + Math.random() * 5
    return { line, by: best }
  }

  /** Somebody he turns to on purpose has something to say, however quiet it was meant to be. */
  greet(who: { file: string }, woman: boolean, where: Where, stop = '', wet = false) { this.quiet = Math.max(this.quiet, 6); return this.pick(who, woman, false, where, stop, wet) }

  private pick(who: { file: string }, woman: boolean, running: boolean, where: Where, stop: string, wet: boolean) {
    const fits = CHATTER.filter((l) => !this.done.has(l.id) && (l.by ? l.by === who.file : !who.file.startsWith('f') && l.woman === woman) && l.where.includes(where) && (!l.running || running) && (!l.at || l.at === stop) && (!l.wet || wet) && (!l.xmas || christmas()))
    if (!fits.length) return null
    const fresh = fits.filter((l) => !this.said.includes(l.id))
    const pool = fresh.length ? fresh : fits.filter((l) => l.id !== this.said.at(-1))
    const line = pool.find((l) => l.running || l.at || l.wet) ?? pool[Math.floor(Math.random() * pool.length)]
    if (!line) return null
    if (!fresh.length) this.said = this.said.filter((id) => !fits.some((l) => l.id === id))
    this.said.push(line.id)
    this.spoke.set(who, this.now)
    return line
  }
}
