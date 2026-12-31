// What a project page and the lists say in plain words. The numbers are those of content.ts, which also has the
// detailed version for engineers; test/content.test.mts checks that every number here is said there too.

export const KINDS = ['Systems', 'Machine learning', 'AI applications', 'Data engineering'] as const
export type Kind = (typeof KINDS)[number]

export interface Page {
  /** what came of it, or the question it answers, in one sentence */
  headline: string
  kind: Kind[]
  /** the data it was built or tested on */
  data: string
  parts: [title: string, text: string][]
}

export const PAGES: Record<string, Page> = {
  tickforge: {
    headline: 'A full day of Nasdaq, 368 million messages, replayed without losing an order',
    kind: ['Systems'],
    data: 'One full Nasdaq day and 16 hours of Coinbase',
    parts: [
      ['What it does', 'An exchange matches buyers with sellers, best price first and then whoever came first. This engine does that for 12 to 14 million orders a second on one processor core, at about 110 nanoseconds for a typical order.'],
      ['Tested on real markets', 'I replayed a full day of Nasdaq messages in 132 seconds and no order was missing. I also recorded 16 hours of Coinbase over two connections at once, and no trade was missing.'],
      ['What the data showed', 'A backtest that looks only at prices credits a trading strategy with 1.8 times the volume. The surveillance caught 393 of 417 planted fake orders above its alert size and flagged none of the 600 decoys.'],
      ['When it crashes', 'Orders go into a checked journal and to a backup over the network. The backup takes over in about 10 ms, and its state was identical in all 64 crash tests.'],
    ],
  },
  highwater: {
    headline: 'Hurricane Idalia’s surge in Tampa Bay, modeled to within 9 cm of the tide gauges on average',
    kind: ['Systems'],
    data: '9 hurricanes, scored against NOAA tide gauges',
    parts: [
      ['What it does', 'A hurricane pushes the sea on to the land. highwater works out how high the water gets in the Gulf of Mexico and, in more detail, in Tampa Bay. It runs on your own graphics chip, in the browser.'],
      ['How it was checked', 'I tuned one number on Hurricane Helene, then ran the model once on each of eight other storms and compared it with the tide gauges. For the last five, the rules were fixed before I downloaded their data.'],
      ['How close it gets', 'In Hurricane Idalia the peaks in Tampa Bay were off by 0.09 m on average. Predicting no surge at all would have been off by 1.21 m.'],
      ['Look up a place', 'Click anywhere in Tampa Bay to see how deep the water gets there and when. Each answer covers a 150 m square and leaves out the tide.'],
    ],
  },
  splatforge: {
    headline: 'Photos turned into a 3D scene, scoring above the original paper on all four test scenes',
    kind: ['Systems', 'Machine learning'],
    data: '4 benchmark scenes',
    parts: [
      ['What it does', 'It learns a 3D scene from ordinary photos. The scene is made of up to 1.9 million soft points of color, and you can move through it in the browser or search it by typing what you are looking for.'],
      ['Written from scratch', 'I wrote the graphics code by hand in CUDA, the language for NVIDIA chips, without a splatting library. Every part is checked against a PyTorch reference, in 54 tests.'],
      ['The result', 'On all 4 benchmark scenes it scores above the original paper on two measures of image quality. It was trained on a graphics card with 4 GB of memory.'],
      ['Making it fast', 'One training step went from 1,156 to 172 ms after I joined three stages into one. The files sent to the browser are 13x smaller than the raw scene.'],
    ],
  },
  scholarlens: {
    headline: 'Which claims in these research papers contradict each other?',
    kind: ['AI applications'],
    data: 'Research papers that people upload',
    parts: [
      ['What it does', 'It splits research papers into single claims, compares them, and shows which ones contradict each other.'],
      ['Keeping the cost down', 'Ten papers can hold about 4,500 pairs of claims. A quick search picks out the likely ones, so a scan needs 50 calls to a language model by default.'],
      ['Running it for real', 'The site is live, keeps each person’s papers separate and stores API keys encrypted. 301 tests run it against a real database.'],
    ],
  },
  proteinbind: {
    headline: 'Where on a protein can a small molecule attach?',
    kind: ['Machine learning'],
    data: 'The published CLAPE-SMB benchmark',
    parts: [
      ['What it does', 'Many medicines work by attaching to a certain spot on a protein. This model predicts those spots from the protein’s sequence alone.'],
      ['How it was built', 'It starts from ESM-2, a language model for proteins, and fine-tunes it. It reaches an MCC of 0.665 on the published benchmark, against 0.699 for the published method.'],
      ['What I found in the benchmark', '46% of the test set is closely related to the training set, which can make a score look better than it is. I measured again with related proteins kept apart, and report both numbers.'],
    ],
  },
  jobhunt: {
    headline: 'A job search run by Claude, where every resume line traces back to a checked fact',
    kind: ['AI applications'],
    data: '28 company job boards, LinkedIn, Indeed and JobsDB',
    parts: [
      ['What it does', 'Claude searches job postings, drops the ones I am not eligible for and quotes the reason, scores the rest, and builds one-page resumes.'],
      ['No invented claims', 'Claude can only choose from resume lines that I have checked, and a rewording that adds a number is rejected. In a test the guard caught 16 of 24 overstatements, so a person still reads the result.'],
      ['Keeping it running', 'It goes through 4,770 postings in 91 s. When one job site put up a check against robots, the pipeline noticed on the first request and stopped asking, and I moved those listings to another source.'],
    ],
  },
  pokersim: {
    headline: 'An AI poker player whose decisions were legal and usable 814 times out of 815',
    kind: ['AI applications'],
    data: 'Hands and auctions it plays itself',
    parts: [
      ['What it does', 'AI agents play poker against each other and say why they make each move. The same program also runs a sealed-bid auction, where it arrives at the known best strategies.'],
      ['How an agent decides', 'It chooses which tools to use, such as its chance of winning or what it knows of an opponent, and then acts. Every action is checked against the rules before it counts.'],
      ['Scoring them fairly', 'Poker is partly luck, so hands are dealt in duplicate to cancel some of it, and every score comes with a 95% range. Runs that the model mostly did not play itself are marked as not trustworthy.'],
    ],
  },
  urbanflow: {
    headline: 'Three million New York taxi trips, and a daily query that reads 97% less data',
    kind: ['Data engineering'],
    data: '2.96M taxi trips and the weather',
    parts: [
      ['What it does', 'It collects a month of New York taxi trips and the weather, checks them, and arranges them in tables that are quick to ask questions of.'],
      ['Reading less', 'Storing the trips by day cut what a one-day query reads from 4.81 MB to 0.13 MB. On AWS, a query is billed by how much it reads.'],
      ['Safe to run again', 'Running the same month again leaves 2.87M trips and 0 duplicates. Bad data stops the pipeline before it reaches the final tables.'],
      ['Where it ran', 'It ran on AWS once, set up with Terraform, and was taken down afterwards. The same models run on a laptop.'],
    ],
  },
  tradepulse: {
    headline: 'A crash in the middle of live trading, and not one minute missing',
    kind: ['Data engineering'],
    data: 'Live trades from Coinbase',
    parts: [
      ['What it does', 'It listens to live crypto trades and turns them into one-minute candles: the first, highest, lowest and last price of each minute.'],
      ['Built to be interrupted', 'I killed it in the middle of the stream. When it came back, 0 minutes were missing, and writing a candle twice cannot create a second copy.'],
      ['A bug that only a restart showed', 'After a routine restart one part had lost its log while another still remembered its place, and the system crashed in a loop. I reproduced it and fixed it. 71 tests now run on every change.'],
    ],
  },
  fraudguard: {
    headline: 'Finding card fraud about 15 times better than chance, on payments the model had never seen',
    kind: ['Machine learning'],
    data: '590K card transactions (IEEE-CIS)',
    parts: [
      ['What it does', 'It gives each card payment a score for how likely it is to be fraud. In the data, 3.5% of payments were.'],
      ['Why the score can be trusted', 'It is easy to let a model see the future by accident. Here it learns only from what was known at the time, tests fail if that rule is broken, and the final data was scored once.'],
      ['The result', 'On that final data it caught 63% of the fraud.'],
      ['Fast enough to use', 'Scoring a payment inside the service went from 343 ms to 2.3 ms, with the same inputs to the model on 5,000 real payments.'],
    ],
  },
  newsrec: {
    headline: 'News recommendations that also work for a new article or a new reader',
    kind: ['Machine learning'],
    data: 'The MIND news dataset, 73,152 impressions',
    parts: [
      ['What it does', 'It recommends articles by what they say and not by who clicked on them before, so it has something to go on when an article or a reader is new.'],
      ['How much better', 'In a replay of recorded visits, readers had clicked its first pick 19.2% of the time, against 10.5% for ranking by popularity.'],
      ['Quick to answer', 'It finds candidates within 1.1 ms for 99 of 100 requests, tested with 3,000 different readers.'],
    ],
  },
  'agent-review-skills': {
    headline: 'Four AI reviewers read every file, and a fifth tries to prove them wrong',
    kind: ['AI applications'],
    data: '12 of my own repositories',
    parts: [
      ['What it does', 'It holds two sets of instructions for Claude Code. One audits a whole code repository, the other checks a resume.'],
      ['How an audit works', 'Four reviewers read every file, each looking for different kinds of problems. A separate one then tries to disprove each finding. Only what survives is fixed, with a test.'],
      ['What the first pass did', 'It went through 9 of my 12 repositories and led to 125 commits. One repository went from 108 to 196 tests.'],
      ['What it cannot promise', 'The reviewers are language models. How many defects they miss has not been measured, so a person still reads the result.'],
    ],
  },
  hongkong: {
    headline: 'Hong Kong in 3D on the government’s own map, to walk, drive and fly through in a browser',
    kind: ['Systems'],
    data: '3D map of the Lands Department, HKSAR Government',
    parts: [
      ['What it does', 'It is a 3D city that opens like any web page. You walk along the harbour, fly a helicopter, drive a red taxi, ride the ferry and the cable car, or sit out a typhoon.'],
      ['What is real', 'Buildings and ground come from the government’s 3D map, 7 by 6 km of it beyond the harbour front. The tide stays within 0.14 m of the Observatory’s tables. Shops, traffic and people are added.'],
      ['How it fits in a browser', 'The city is cut into blocks of 125 m, which are fetched as you come near and let go when they are far away. A slow computer gets a simpler picture by itself.'],
      ['The water', 'The typhoon and the big wave are worked out live on your graphics chip, with the equations for shallow water. The same code is checked on two cases whose exact answer is known.'],
    ],
  },
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
/** A small number as a word, so that a count in a sentence comes from the list and not from memory. */
export const word = (n: number) => WORDS[n] ?? String(n)
export const Word = (n: number) => word(n).replace(/^./, (c) => c.toUpperCase())
