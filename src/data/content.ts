// -----------------------------------------------------------------------------
// Single source of truth for the site. Edit here and every section updates.
// -----------------------------------------------------------------------------

export interface Project {
  id: string
  name: string
  tagline: string
  blurb: string // 1–2 sentence plain-English summary
  highlights: string[] // resume-grade bullet points
  metrics: { value: string; label: string }[] // headline numbers shown on the row
  stack: string[]
  period: string
  repo?: string
  /** a site of its own, or an address here */
  demo?: string
  /** one part of the live site worth opening on its own */
  feature?: { label: string; href: string }
  image?: string // real screenshot / GIF
  featured: boolean
}

export interface Experience {
  role: string
  org: string
  location: string
  period: string
  bullets: string[]
  current?: boolean
}

export const profile = {
  name: 'Aakash Shahani',
  initials: 'AS',
  pronouns: 'he/him',
  role: 'Software & ML Engineer',
  tagline: 'Software and ML engineer.',
  headline: 'I build trading systems, machine learning models and data pipelines.',
  intro:
    'I’m Aakash Shahani, a software and ML engineer in Tampa. I test what I build on real data and publish what I measured. B.S. in Computer Science from USF, December 2025.',
  location: 'Tampa, FL',
  email: 'aakashshahani76@gmail.com',
  github: 'https://github.com/aakashshahani',
  githubUser: 'aakashshahani',
  linkedin: 'https://linkedin.com/in/aakash-shahani',
  availability: 'I am open to roles in software engineering, AI and machine learning, data, and trading systems, and I would be glad to hear from you.',
  // drop a portrait in public/ and set its path here; the intro shows it when present
  photo: undefined as string | undefined,
}

// A single one-page resume, downloadable from /public/resumes.
export const resumes = [
  {
    id: 'resume',
    label: 'Resume',
    file: '/resumes/Aakash_Shahani_Resume.pdf',
    blurb: 'One-page overview.',
  },
] as const

export const experience: Experience[] = [
  {
    role: 'AI/ML Engineer',
    org: 'Bellini College of AI, Cybersecurity & Computing, USF',
    location: 'Tampa, FL',
    period: 'Jan 2026 to Present',
    current: true,
    bullets: [
      'Built an evaluation pipeline that compares three LLMs (GPT-4.1, Gemini 2.5 Flash, Claude Sonnet 4.6) with six trained models on two tasks: detecting negotiation strategies, and detecting cues, in dialogue.',
      'For strategies, the best LLM setup reached 0.79 macro-F1 and 0.81 accuracy, significantly ahead of every trained model (XGBoost, fine-tuned DistilBERT), measured with grouped cross-validation and bootstrapped significance tests.',
    ],
  },
  {
    role: 'Machine Learning Research Intern',
    org: 'University of South Florida',
    location: 'Tampa, FL',
    period: 'Aug 2024 to Apr 2025',
    bullets: [
      'Trained an LSTM that predicts protein binding sites, reaching 0.65 AUPRC and 0.61 MCC on the standard test set, and compared it with the published CLAPE-SMB and SCRIBER methods.',
      'Found that the benchmark’s test set overlaps its training set (MMseqs2 clustering) and re-measured with cluster-grouped cross-validation: 0.57 AUPRC.',
    ],
  },
]

export const publications = [
  {
    authors: 'R. A. Baten, M. A. Urmi, A. Shahani',
    title:
      'Strategic Adaptability Under Changing Contexts: Behavioral Reorganization in Negotiation',
    venue: 'Computers in Human Behavior (Elsevier)',
    status: 'Under review',
    year: '2026',
  },
]

/** Changes to other people's projects that their maintainers have merged. */
export const contributions = [
  {
    project: 'JobSpy',
    what: 'a Python library that collects job postings, with about 5,200 stars on GitHub',
    did: 'I found and fixed salaries that it could not read on JobsDB, the Hong Kong job board. On six live searches with 87 salary labels, the unread ones went from 16 to 3, and those three do not state a salary.',
    when: 'Merged in December 2026',
    href: 'https://github.com/speedyapply/JobSpy/pull/491',
  },
]

export const education = {
  school: 'University of South Florida',
  degree: 'B.S. in Computer Science',
  location: 'Tampa, FL',
  period: 'Graduated Dec 2025',
  coursework: [
    'Data Structures & Algorithms',
    'Operating Systems',
    'Computer Architecture',
    'Distributed Systems',
    'Database Design',
    'Big Data Storage & Analysis',
    'Software Testing',
    'Probability & Statistics',
  ],
}

// Only what a project on this site actually uses.
export const skills: { group: string; items: string[] }[] = [
  { group: 'Languages', items: ['Python', 'C++20', 'CUDA', 'TypeScript', 'SQL', 'WGSL', 'Bash'] },
  {
    group: 'ML',
    items: ['PyTorch', 'Hugging Face', 'LoRA', 'scikit-learn', 'XGBoost', 'LightGBM', 'SHAP', 'CLIP', 'Segment Anything', 'FAISS', 'RAG and LLM APIs'],
  },
  {
    group: 'Systems and streaming',
    items: ['Kafka', 'Spark Structured Streaming', 'FastAPI', 'WebSockets', 'Next.js', 'WebGPU', 'WebAssembly'],
  },
  {
    group: 'Data',
    items: ['Airflow', 'dbt', 'Apache Iceberg', 'Athena and Glue', 'Trino', 'Great Expectations', 'PostgreSQL and pgvector', 'Parquet'],
  },
  {
    group: 'Infrastructure',
    items: ['AWS', 'Terraform', 'Docker', 'GitHub Actions', 'Prometheus and Grafana', 'Linux'],
  },
]

export const projects: Project[] = [
  {
    id: 'tickforge',
    name: 'tickforge',
    tagline: 'An exchange and matching engine in C++, tested on real market data.',
    blurb:
      'A C++20 matching engine validated on a full Nasdaq ITCH day, a live Coinbase order-book terminal, a queue-aware backtester, spoofing surveillance, and crash recovery with replication, all measured on real 2026 data.',
    highlights: [
      'Built a price-time-priority matching engine in C++20 handling 12-14M orders/s on one core at ~110 ns median, 1.3-1.4x the throughput of a textbook std::map book with a lower p99, and replayed a full Nasdaq ITCH 5.0 day (368M messages) in 132 s with no missing orders.',
      'Recorded 16 hours of Coinbase BTC/ETH/SOL over A/B websocket lines with failover and dedup: 0 sequence gaps, 0 missing trades, volume matching the exchange candles on a spot check.',
      'Showed a price-only backtest credits a market maker with 1.8x the volume and hides adverse selection; caught 393 of the 417 planted spoofs above the alert size, with 0 of 600 decoys flagged.',
      'Crash recovery with a CRC-checked journal and TCP replication: a backup takes over in ~10 ms with identical state in all 64 crash tests; fuzzed with libFuzzer under ASan/UBSan in CI.',
      'Compiled the engine to WebAssembly for a bot lab: write a trading bot in the browser, practice on 40 simulated markets, then get a score with a 95% range on 200 markets it has not seen. The bot\u2019s code runs with no network access.',
    ],
    metrics: [
      { value: '~110 ns', label: 'median time to match an order' },
      { value: '368M', label: 'ITCH messages replayed' },
      { value: '0', label: 'missing trades in 16 hours of recording' },
    ],
    stack: ['C++20', 'Python / pybind11', 'TypeScript', 'WebAssembly', 'libFuzzer'],
    period: 'Dec 2026',
    repo: 'https://github.com/aakashshahani/tickforge',
    demo: 'https://tickforge-exchange.vercel.app',
    feature: { label: 'Write a trading bot', href: 'https://tickforge-exchange.vercel.app/lab' },
    image: '/projects/tickforge.webp',
    featured: true,
  },
  {
    id: 'highwater',
    name: 'highwater',
    tagline: 'A hurricane storm-surge model that runs in your browser, checked against tide gauges.',
    blurb:
      'A shallow-water model of the Gulf of Mexico and Tampa Bay, computed live on the visitor\u2019s GPU with WebGPU. Tuned on one hurricane, then run once on eight other storms and scored against NOAA tide gauges, next to what predicting no surge would score.',
    highlights: [
      'Built a storm-surge model in WebGPU on two nested grids (2.5 km for the Gulf, 150 m for Tampa Bay), driven by the hurricane track or by NOAA\u2019s analyzed winds.',
      'Tuned one number on Hurricane Helene, then ran three held-out storms once: in Idalia, Tampa Bay peaks were off by 0.09 m on average, against 1.21 m for predicting no surge.',
      'Ran a final test on five more storms, once each, with the rules fixed before downloading their data: Tampa Bay peaks were off by 0.11 to 0.20 m on average, against 0.54 to 0.99 m for predicting no surge.',
      'Published where it is weak: it predicts too little drainage when the wind blows water out of the bay (0.47 m off in Ian), and for Milton\u2019s small peaks it is no better than predicting none.',
      'The site runs the same model that was checked: a replayed storm matches the validated run in all 294,336 bay cells. 38 GPU tests, 61 Python tests.',
      'Click anywhere in Tampa Bay to see how deep the water gets there and when. Each answer covers a 150 m square and leaves out the tide.',
    ],
    metrics: [
      { value: '0.09 m', label: 'peak error in Idalia (no surge: 1.21 m)' },
      { value: '9', label: 'storms scored, 8 of them not tuned on' },
      { value: '294,336', label: 'bay cells identical to the checked run' },
    ],
    stack: ['WebGPU / WGSL', 'TypeScript', 'Python', 'NumPy'],
    period: 'Dec 2026',
    repo: 'https://github.com/aakashshahani/highwater',
    demo: 'https://highwater-brown.vercel.app',
    feature: { label: 'See the depth at one place', href: 'https://highwater-brown.vercel.app/?storm=helene-2024&pin=27.811,-82.6045' },
    image: '/projects/highwater.webp',
    featured: true,
  },
  {
    id: 'splatforge',
    name: 'splatforge',
    tagline: '3D Gaussian splatting written from scratch in CUDA, with a WebGPU viewer.',
    blurb:
      'Hand-written CUDA forward and backward rasterization kernels, training that beats the original paper on PSNR and SSIM on all four benchmark scenes, and a WebGPU viewer where you can search the 3D scene by text.',
    highlights: [
      'Built 3D Gaussian Splatting from scratch with hand-written CUDA kernels (tile binning, blending, analytic gradients), beating the paper\'s PSNR and SSIM on all 4 benchmark scenes (Truck 25.46 vs 25.19 dB) on a 4 GB GPU.',
      'Cut training step time 6.7x (1,156 to 172 ms at 1.8M splats) by fusing projection, covariance and color into one kernel with a hand-derived backward pass.',
      'Verified every kernel against a PyTorch reference (gradients within ~1e-6 to 1e-5) in 54 tests, and found a pruning rule in the reference code that never fires (+2.3 dB at step 7,000 once matched).',
      'Shipped a live WebGPU viewer with a WGSL radix sort and a streaming format 13x smaller than raw, plus text search via CLIP and Segment Anything features lifted onto 1.9M splats.',
    ],
    metrics: [
      { value: '4 of 4', label: 'scenes above the paper on PSNR and SSIM' },
      { value: '6.7x', label: 'faster training step' },
      { value: '1.9M', label: 'splats rendered in the browser' },
    ],
    stack: ['CUDA', 'C++', 'PyTorch', 'WebGPU / WGSL', 'TypeScript', 'CLIP'],
    period: 'Dec 2026',
    repo: 'https://github.com/aakashshahani/splatforge',
    demo: 'https://splatforge3d.vercel.app',
    image: '/projects/splatforge.webp',
    featured: true,
  },
  {
    id: 'scholarlens',
    name: 'ScholarLens',
    tagline: 'Finds contradictions between research papers with retrieval and an LLM judge.',
    blurb:
      'A full-stack research platform that decomposes papers into claims and flags contradictions using a two-stage retriever plus an LLM judge, deployed live with multi-user isolation.',
    highlights: [
      'Architected an agentic RAG platform that decomposes papers into claims and flags contradictions via a two-stage BM25 + dense pre-filter and an LLM judge, so 10 papers with ~4,500 possible claim pairs need 50 LLM calls per scan by default. 301 tests run it against a real pgvector database.',
      'Eliminated ~400MB of torch memory that was OOM-crashing a 512MB host by selecting the embedding model on measured class separation and migrating to a hosted embedding API.',
      'Ran 6 analyses per paper at once, at the same API cost as one after another; served pgvector (HNSW) search behind a cross-encoder reranker at nDCG@5 0.98 on a small 25-query test, with Fernet-encrypted keys.',
    ],
    metrics: [
      { value: '0.98', label: 'nDCG@5 on a 25-query test' },
      { value: '50', label: 'LLM calls per scan by default, of ~4,500 claim pairs' },
      { value: '301', label: 'tests, on a real pgvector database' },
    ],
    stack: ['FastAPI', 'Next.js', 'pgvector', 'Anthropic API', 'BM25', 'Docker'],
    period: 'May 2026 to Present',
    repo: 'https://github.com/aakashshahani/ScholarLens',
    demo: 'https://scholarlens-research.vercel.app',
    image: '/projects/scholarlens.webp',
    featured: true,
  },
  {
    id: 'proteinbind',
    name: 'ProteinBind',
    tagline: 'Predicts where small molecules bind on a protein, from its sequence.',
    blurb:
      'A per-residue protein binding-site predictor built on ESM-2 embeddings and LoRA fine-tuning, benchmarked against the published CLAPE-SMB method on its own split, where I caught 46% train–test homology and re-measured generalization honestly.',
    highlights: [
      'Built a modeling ladder on ESM-2 650M embeddings (a BiLSTM baseline, a frozen-encoder token head, and LoRA fine-tuning), reaching test AUPRC 0.715 / MCC 0.665, within 0.034 MCC of the published CLAPE-SMB benchmark (0.699).',
      'Caught 46% train–test sequence homology in the published split via MMseqs2 clustering at 30% identity, then re-scored on a homology-reduced test set and with cluster-grouped 5-fold CV of the BiLSTM (AUPRC 0.567 ± 0.028), the honest number reported next to the headline.',
      'Handled 2.7% class imbalance with focal loss; fine-tuned the 650M encoder with LoRA on a free Colab T4 (it won’t train on a 4 GB laptop GPU) and a 150M variant locally, with zero-retuning transfer to a separate IDP set at AUPRC 0.799.',
      'Shipped a FastAPI + Docker per-residue inference service with cached embeddings, offline W&B tracking, unit tests, and GitHub Actions CI.',
    ],
    metrics: [
      { value: '0.715', label: 'test AUPRC' },
      { value: '0.665', label: 'MCC (published CLAPE-SMB: 0.699)' },
      { value: '46%', label: 'of the benchmark test set overlaps training' },
    ],
    stack: ['PyTorch', 'ESM-2', 'LoRA / PEFT', 'MMseqs2', 'FastAPI', 'Docker'],
    period: 'Sep 2026',
    repo: 'https://github.com/aakashshahani/protein-binding-esm-lora',
    demo: 'https://protein-binding-sites.vercel.app',
    image: '/projects/proteinbind.png',
    featured: true,
  },
  {
    id: 'jobhunt',
    name: 'jobhunt',
    tagline: 'An MCP server that lets Claude run a job search, with every resume bullet traced to a checked fact.',
    blurb:
      'A job-search pipeline with an MCP server on top. Claude searches postings, drops ineligible ones with quoted evidence, scores fit, and builds one-page resumes only from fact-checked bullets: a rewording that adds a number the source does not state is rejected before it compiles.',
    highlights: [
      'Built an MCP server (12 tools, 4 resources, 2 prompts) that lets Claude run a job search end to end, using the connected client’s model at no API cost.',
      'Kept resume tailoring traceable: the model picks approved bullets by id, and a claim guard rejects rewordings that add a number (as digits, number words or hidden characters), use banned wording, or run past one page. It caught 16 of 24 held-out overstatements, so a person still reads the result.',
      'Built a sourcing pipeline over 28 company job boards plus LinkedIn, Indeed and JobsDB that processes 4,770 postings in 91 s.',
      'Kept it running when JobsDB put its site behind a bot challenge: detected the challenge on the first request, stood the source down instead of retrying, and moved JobsDB listings to SEEK’s search API through JobSpy. 215 tests, CI green.',
    ],
    metrics: [
      { value: '4,770', label: 'postings in 91 s' },
      { value: '12', label: 'MCP tools' },
      { value: '215', label: 'tests in CI' },
    ],
    stack: ['Python', 'MCP', 'SQLite', 'Pydantic', 'LaTeX', 'JobSpy'],
    period: '2026',
    repo: 'https://github.com/aakashshahani/jobhunt',
    featured: true,
  },
  {
    id: 'pokersim',
    name: 'PokerSim',
    tagline: 'AI agents playing poker and auctions, with a harness that scores them.',
    blurb:
      'A poker table where the players are AI agents that reason out loud and call real math tools. The same engine also runs a sealed-bid auction, and recovers known game theory, which is evidence that it measures strategy, not just poker.',
    highlights: [
      'Built a platform (not a bot): the same agent + evaluation machinery drives Texas Hold’em and a sealed-bid auction, and recovers game theory (truthful bidding wins second-price, shading wins first-price).',
      'Engineered a tool-calling (ReAct) LLM agent that decides which tools to call (equity, pot odds, opponent reads) and chains them, with every action validated and clamped to a legal move.',
      'Scored play honestly: bb/100 with 95% confidence intervals, duplicate-hand variance reduction, and an Elo ladder; flags runs the model mostly did not play as untrustworthy instead of reporting noise.',
      'Shipped a live table that runs the real Python engine in your browser through Pyodide (WebAssembly), with a coach in your ear. 170 tests, 93% coverage, CI green.',
    ],
    metrics: [
      { value: '814 of 815', label: 'legal, usable decisions by the tool-calling agent' },
      { value: '170', label: 'tests in CI' },
      { value: '93%', label: 'test coverage' },
    ],
    stack: ['Python', 'LangGraph', 'FastAPI', 'pokerkit', 'Pyodide', 'Ollama'],
    period: '2026',
    repo: 'https://github.com/aakashshahani/pokersim',
    demo: 'https://pokersim-ai.vercel.app',
    image: '/projects/pokersim.webp',
    featured: true,
  },
  {
    id: 'urbanflow',
    name: 'UrbanFlow',
    tagline: 'A data lakehouse for New York taxi trips, run locally and once on AWS.',
    blurb:
      'An end-to-end batch data lakehouse: Airflow ingests NYC taxi trips and weather into Apache Iceberg tables on S3, dbt models them into a star schema, and Athena and Trino query them; it ran on real AWS via Terraform (since torn down) and runs locally on Trino.',
    highlights: [
      'Built an end-to-end lakehouse over ~3M NYC taxi trips: Airflow orchestration (dynamic task mapping for backfills, retries, time limits) → Apache Iceberg on S3 → dbt medallion (bronze → silver → gold star schema with an SCD Type 2 zone dimension) → Athena / Trino.',
      'Cut Athena bytes scanned 97% (4.81 MB → 0.13 MB on a single-day query) by day-partitioning the Iceberg fact table; made month re-runs idempotent via Iceberg MERGE, holding fact_trips at 2.87M rows with 0 duplicates across re-runs.',
      'Gated the pipeline with Great Expectations plus 20 dbt data tests and a unit test that fail before bad data reaches gold; the whole pipeline runs in CI on a real month (2.96M trips) and checks there are no duplicates after a re-run.',
      'Provisioned AWS (S3, Glue, Athena) with Terraform and ran the same models on Athena and on Trino locally; published a map of NYC cab demand by zone and hour from the gold layer.',
    ],
    metrics: [
      { value: '−97%', label: 'data scanned by a one-day query' },
      { value: '2.87M', label: 'trips modeled' },
      { value: '0', label: 'duplicates after a re-run' },
    ],
    stack: ['Apache Airflow', 'dbt', 'Apache Iceberg', 'AWS (S3/Glue/Athena)', 'Trino', 'Terraform', 'Great Expectations'],
    period: 'Jul 2026',
    repo: 'https://github.com/aakashshahani/urbanflow',
    demo: 'https://urbanflow-nyc.vercel.app',
    image: '/projects/urbanflow.png',
    featured: true,
  },
  {
    id: 'tradepulse',
    name: 'TradePulse',
    tagline: 'A streaming pipeline that turns live crypto trades into one-minute candles.',
    blurb:
      'Ingests live Coinbase trades through Kafka into Spark Structured Streaming, producing 1-minute OHLC candles with idempotent writes, so a replay after a crash cannot duplicate a candle; a mid-stream kill test showed no missing minutes.',
    highlights: [
      'Ingested live Coinbase trades through a 6-partition Kafka topic into 1-minute OHLC candles in Spark Structured Streaming; at-least-once processing into an idempotent Postgres sink with event-time watermarks, so replays cannot duplicate a candle (0 missing minutes on a mid-stream crash test).',
      'Runs as 9 Dockerized services with a dead-letter queue, checkpoint recovery, and Prometheus/Grafana monitoring of throughput, batch time and late trades.',
      'Reproduced and fixed a restart bug where Kafka\'s log lived in the container but Spark\'s checkpoint persisted, leaving Spark in a crash loop after a routine restart; 71 tests in CI, including Testcontainers integration tests.',
    ],
    metrics: [
      { value: '0', label: 'missing minutes after a mid-stream crash' },
      { value: '71', label: 'tests in CI' },
      { value: '9', label: 'services' },
    ],
    stack: ['Kafka', 'Spark Streaming', 'PostgreSQL', 'Docker', 'Grafana', 'Prometheus'],
    period: 'Mar - May 2026',
    repo: 'https://github.com/aakashshahani/tradepulse',
    demo: 'https://tradepulse-live.vercel.app',
    image: '/projects/tradepulse.gif',
    featured: true,
  },
  {
    id: 'fraudguard',
    name: 'FraudGuard',
    tagline: 'A card-fraud model built so no future data leaks into training.',
    blurb:
      'A fraud classifier on 590K IEEE-CIS transactions built under a pre-registered protocol with strict leakage controls, reaching ~15× the base-rate PR-AUC on a hold-out scored exactly once.',
    highlights: [
      'Built a leakage-free pipeline on 590K IEEE-CIS transactions (3.5% fraud) with a strict temporal split, reconstructed client identities, and point-in-time aggregation, each enforced by a failing test; reached 0.53 PR-AUC (~15× baseline) on a hold-out scored once.',
      'Used SHAP to confirm 95% of model signal traces to real transaction content, and tuned a cost-based threshold that caught 63% of fraud on the hold-out.',
      'Deployed a FastAPI service with a training-serving skew test verifying parity across all 438 features, and cut its in-process latency from 343 ms to 2.3 ms, with feature vectors matching on 5,000 real payments plus edge-case variants; 79 tests in CI.',
    ],
    metrics: [
      { value: '15×', label: 'PR-AUC vs a random guess' },
      { value: '590K', label: 'transactions' },
      { value: '438', label: 'features checked for train/serve skew' },
    ],
    stack: ['XGBoost', 'SHAP', 'FastAPI', 'imbalanced-learn', 'W&B', 'Docker'],
    period: 'Jan - Feb 2026',
    repo: 'https://github.com/aakashshahani/fraudguard',
    demo: 'https://fraudguard-ml.vercel.app',
    image: '/projects/fraudguard.webp',
    featured: false,
  },
  {
    id: 'newsrec',
    name: 'NewsRec',
    tagline: 'A news recommender that works for brand-new articles and readers.',
    blurb:
      'A content-based two-tower retriever on the MIND dataset that solves cold-start with text embeddings, beating ID-based baselines by +0.139 AUC and serving candidates at 1.1 ms p99. It runs live in your browser.',
    highlights: [
      'Trained a content-based two-tower retriever on the MIND dataset that beat ID-based baselines by +0.139 AUC (~26%) across 73,152 impressions by embedding article text to solve cold-start.',
      'In an offline A/B replay of logged slates, its top-1 pick was a logged click in 19.2% of impressions vs 10.5% for a popularity ranker (+8.7 pts, 95% CI [+8.2, +9.2]).',
      'Served candidate generation at 1.1 ms p99 over 3,000 distinct users from a FAISS HNSW index (94.8% recall@10), so the request path never loads a model; 70 tests.',
      'Traced a LightGBM re-ranker\'s -0.049 AUC regression to label leakage in its popularity features and rebuilt them point-in-time, recovering 0.618 to 0.668 AUC, checked with a user-clustered bootstrap.',
    ],
    metrics: [
      { value: '+0.139', label: 'AUC over the best classical model' },
      { value: '1.1 ms', label: 'p99 to serve a recommendation' },
      { value: '+83%', label: 'top-1 clicks vs a simple popularity ranking (offline replay)' },
    ],
    stack: ['PyTorch', 'FAISS', 'FastAPI', 'PyArrow', 'Docker'],
    period: 'Jul 2026',
    repo: 'https://github.com/aakashshahani/newsrec',
    demo: 'https://newsrec.vercel.app',
    image: '/projects/newsrec.webp',
    featured: false,
  },
  {
    id: 'agent-review-skills',
    name: 'agent-review-skills',
    tagline: 'Teams of AI reviewers for Claude Code: one audits a repository, the other checks a resume.',
    blurb:
      'Two Claude Code skills that run teams of reviewer agents. In both, the agent that made something never signs it off, and a second one tries to disprove each finding before anything is changed.',
    highlights: [
      'project-audit reads one repository per run: four reviewers go through every file with eight lenses, a separate verifier tries to disprove each finding, and only confirmed findings are fixed, with a test, and committed once everything passes.',
      'First pass over my own repositories, December 2026: 9 of 12 audited and 125 commits pushed, with CI green after each audit. One repository went from 108 to 196 tests, and README numbers that the code did not support were corrected.',
      'resume-panel has six reviewers (recruiter, AI engineer, two engineering managers, ATS parser, fact checker) who must all approve. The fact checker can veto anything it cannot trace to the library of checked facts.',
      'Findings are written to disk as they happen, so a run that hits a usage limit goes on from where it stopped. The installer shows what it would copy first and never overwrites a file without being told to.',
      'Not measured: how many real defects an audit misses. The reviewers are language models, so a person still reads the result.',
    ],
    metrics: [
      { value: '125', label: 'commits from the first pass, CI green after each audit' },
      { value: '9 of 12', label: 'repositories audited in the first pass' },
      { value: '8', label: 'lenses that every file is read through' },
    ],
    stack: ['Claude Code skills', 'Markdown agents', 'Python', 'pytest', 'GitHub Actions'],
    period: 'Dec 2026',
    repo: 'https://github.com/aakashshahani/agent-review-skills',
    featured: false,
  },
  {
    id: 'hongkong',
    name: 'Hong Kong',
    tagline: 'A 3D Hong Kong in the browser, built on the government\u2019s own map of the city.',
    blurb:
      'Walk along the real harbour front, fly a helicopter, drive a taxi or sit out a typhoon. The buildings and the ground come from the Hong Kong government\u2019s 3D map, and everything runs in the browser without a server.',
    highlights: [
      'Turned the Lands Department\u2019s 3D map into blocks of 125 m that are fetched as you come near; all detailed blocks together share 320 MB of graphics memory, or 150 MB on phones, and the one out of view for longest goes first.',
      'The map beyond the harbour front is 7 by 6 km. The ground is lifted by a map of heights, and roads and shore are kept as distances to their edge, so kerbs stay sharp from close by.',
      'The wave and the typhoon solve the shallow water equations on the graphics card. The same shader is checked on two dam breaks whose answers are known exactly. The depth of the harbour is assumed, so they are demonstrations and not forecasts.',
      'The tide on the big wall follows the Hong Kong Observatory\u2019s tables for Quarry Bay to within 0.14 m, and the taxi charges the Transport Department\u2019s fares.',
      'Weak machines get a coarser picture and fewer people by themselves. On 30 December 2026 there were 272 tests, which run on every change.',
    ],
    metrics: [
      { value: '7 by 6 km', label: 'of the real city beyond the harbour front' },
      { value: '0.14 m', label: 'largest difference of its tide from the Observatory\u2019s tables' },
      { value: '272', label: 'tests, run on every change' },
    ],
    stack: ['TypeScript', 'three.js', 'WebGL 2 / GLSL', 'React', 'Python', 'Blender'],
    period: 'Dec 2026',
    repo: 'https://github.com/aakashshahani/aakashshahani.github.io',
    demo: '/hk',
    featured: true,
  },
]

// The person behind the projects: journey and languages.
export const story = {
  narrative:
    'I grew up in Hong Kong, moved to Hyderabad in grade 9 and came to Tampa for college. I am now an AI/ML engineer at the University of South Florida, and I speak six languages.',
  stops: [
    {
      place: 'Hong Kong',
      at: [22.3, 114.17] as const,
      label: 'Grew up',
      note: 'Spent most of my life here, switching between Cantonese, Mandarin, and English every day.',
    },
    {
      place: 'Hyderabad, India',
      at: [17.39, 78.49] as const,
      label: 'Grade 9 → high school',
      note: 'Moved across the world at 14 and finished high school in a new country.',
    },
    {
      place: 'Tampa, FL',
      at: [27.95, -82.46] as const,
      label: 'College → now',
      note: 'B.S. in Computer Science at USF, graduated Dec 2025. Now an AI/ML engineer at USF.',
    },
  ],
  languages: [
    { name: 'English', native: 'English' },
    { name: 'Cantonese', native: '廣東話' },
    { name: 'Mandarin', native: '普通话' },
    { name: 'Hindi', native: 'हिन्दी' },
    { name: 'Sindhi', native: 'سنڌي' },
    { name: 'French', native: 'Français' },
  ],
}

// Current research: the "Now" block.
export const currentWork = {
  title: 'Negotiation Behavior & Cue Detection',
  org: 'Bellini College, USF',
  status: 'Paper under review',
  blurb:
    'AI-assisted negotiation-coaching research: detecting strategic-adaptation cues turn-by-turn against the Heunis et al. (2024) framework. Benchmarked GPT-4.1, Gemini 2.5 Flash, and Claude Sonnet 4.6 against trained baselines (0.79 macro-F1 on negotiation strategies), validated against human annotation across 1,030 dialogue turns. Co-authored paper under review at Computers in Human Behavior (Elsevier).',
  plain:
    'I compare language models with models trained for the task at spotting the strategies people use in a negotiation. On strategies, the best language model setup did significantly better than every trained model.',
  tags: ['Research', 'LLM evaluation', 'Human eval', 'Paper under review'],
}

