/** Things people in this city say, with how they sound (Jyutping) and what they mean. Each has a recording, the same one that is
 * heard from people in the street (station/voices.py). */
export interface Lesson { id: string; yue: string; jyut: string; en: string }
export const LESSONS: Lesson[] = [
  { id: 'excuse', yue: '唔該借借！', jyut: 'm4 goi1 ze3 ze3', en: 'Excuse me, coming through' },
  { id: 'eaten', yue: '食咗飯未呀？', jyut: 'sik6 zo2 faan6 mei6 aa3', en: 'Have you eaten yet?' },
  { id: 'bill', yue: '唔該，埋單！', jyut: 'm4 goi1, maai4 daan1', en: 'The bill, please' },
  { id: 'view', yue: '嘩，夜景好靚呀！', jyut: 'waa3, je6 ging2 hou2 leng3 aa3', en: 'Wow, what a night view' },
  { id: 'careful', yue: '小心呀！', jyut: 'siu2 sam1 aa3', en: 'Be careful' },
  { id: 'yumcha', yue: '聽日去飲茶囉！', jyut: 'ting1 jat6 heoi3 jam2 caa4 lo1', en: 'Let us go for dim sum tomorrow' },
  { id: 'raining', yue: '落雨喇，快啲行啦！', jyut: 'lok6 jyu5 laa3, faai3 di1 haang4 laa1', en: 'It is raining, walk faster' },
  { id: 'bump-fine', yue: '唔緊要，唔緊要！', jyut: 'm4 gan2 jiu3, m4 gan2 jiu3', en: 'Never mind, never mind' },
  { id: 'tired', yue: '好攰呀，想返屋企瞓覺。', jyut: 'hou2 gui6 aa3, soeng2 faan1 uk1 kei2 fan3 gaau3', en: 'So tired, I want to go home to bed' },
  { id: 'windy', yue: '好大風呀！', jyut: 'hou2 daai6 fung1 aa3', en: 'It is so windy' },
  { id: 'cold', yue: '冷氣好凍呀！', jyut: 'laang5 hei3 hou2 dung3 aa3', en: 'The air conditioning is freezing' },
  { id: 'typhoon', yue: '八號風球，唔使返工啦！', jyut: 'baat3 hou6 fung1 kau4, m4 sai2 faan1 gung1 laa1', en: 'Typhoon signal 8, no work today' },
  { id: 'come-on', yue: '快啲呀！跑呀！', jyut: 'faai3 di1 aa3! paau2 aa3', en: 'Hurry up, run' },
  { id: 'sunrise', yue: '嘩，日出呀！', jyut: 'waa3, jat6 ceot1 aa3', en: 'Look, the sunrise' },
]
/** Three meanings to pick from, the right one among them; the same three for the same line. */
export const choices = (n: number) => { const l = LESSONS.length, all = [n, (n + 3) % l, (n + 8) % l]; return [...all.slice(n % 3), ...all.slice(0, n % 3)].map((i) => LESSONS[i]) }
