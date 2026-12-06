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
  demo?: string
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
  intro:
    'Software and ML engineer. I build trading systems, machine learning models and data pipelines, test them on real data, and publish the results.',
  location: 'Tampa, FL',
  email: 'aakashshahani76@gmail.com',
  github: 'https://github.com/aakashshahani',
  githubUser: 'aakashshahani',
  linkedin: 'https://linkedin.com/in/aakash-shahani',
  availability: 'Open to software, quant and trading systems, ML and data roles',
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
    org: 'CSSAI Lab, University of South Florida',
    location: 'Tampa, FL',
    period: 'Jan 2026 to Present',
    current: true,
    bullets: [
      'Built an evaluation pipeline that compares three LLMs (GPT-4.1, Gemini 2.5 Flash, Claude Sonnet 4.6) with six trained models on two tasks: detecting negotiation strategies in dialogue.',
      'The best LLM setup reached 0.79 macro-F1 and 0.81 accuracy, significantly ahead of every trained model (XGBoost, fine-tuned DistilBERT), measured with grouped cross-validation and bootstrapped significance tests.',
    ],
  },
  {
    role: 'Software Engineering Intern',
    org: 'Premium Toys',
    location: 'Hong Kong (remote)',
    period: 'May 2025 to Aug 2025',
    bullets: [
      'Built a Python service that posts about 15,000 multi-currency (HKD/RMB) transactions a month into the Tally accounting system through its XML interface, replacing a five-person finance team’s manual data entry. It is still running.',
      'Built a product-catalog sync across 3,000+ SKUs (seasonal expo and China import/export lines) that put merchandising and accounting on one source of truth and ended recurring reconciliation mismatches.',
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
      'Built a price-time-priority matching engine in C++20 handling 12-14M orders/s on one core at ~110 ns median, 1.5x a textbook std::map book, and replayed a full Nasdaq ITCH 5.0 day (368M messages) in 132 s with no missing orders.',
      'Recorded 16 hours of Coinbase BTC/ETH/SOL over A/B websocket lines with failover and dedup: 0 sequence gaps, 0 missing trades, volume matching the exchange candles exactly.',
      'Showed a price-only backtest credits a market maker with 1.8x the volume and hides adverse selection; caught 393 of 417 planted spoofs with 0 of 600 decoys flagged.',
      'Crash recovery with a CRC-checked journal and TCP replication: a backup takes over in ~10 ms with identical state in all 64 crash tests; fuzzed with libFuzzer under ASan/UBSan in CI.',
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
    image: '/projects/tickforge.webp',
    featured: true,
  },
  {
    id: 'splatforge',
    name: 'splatforge',
    tagline: '3D Gaussian splatting written from scratch in CUDA, with a WebGPU viewer.',
    blurb:
      'Hand-written CUDA forward and backward rasterization kernels, training that beats the original paper on all four benchmark scenes, and a WebGPU viewer where you can search the 3D scene by text.',
    highlights: [
      'Built 3D Gaussian Splatting from scratch with hand-written CUDA kernels (tile binning, GPU radix sort, analytic gradients), beating the paper\'s PSNR and SSIM on all 4 benchmark scenes (Truck 25.46 vs 25.19 dB) on a 4 GB GPU.',
      'Cut training step time 6.7x (1,156 to 172 ms at 1.8M splats) by fusing projection, covariance and color into one kernel with a hand-derived backward pass.',
      'Verified every kernel against a PyTorch reference to ~1e-6 across 39 tests, and found a pruning rule in the reference code that never fires (+2.3 dB at step 7,000 once matched).',
      'Shipped a live WebGPU viewer with a WGSL radix sort and a streaming format 13x smaller than raw, plus text search via CLIP and Segment Anything features lifted onto 1.9M splats.',
    ],
    metrics: [
      { value: '4 of 4', label: 'scenes score higher than the paper' },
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
      'Architected an agentic RAG platform that decomposes papers into claims and flags contradictions via a two-stage BM25 + dense pre-filter and an LLM judge, cutting ~4,500 pairwise LLM calls by over 90%.',
      'Eliminated ~400MB of torch memory that was OOM-crashing a 512MB host by selecting the embedding model on measured class separation and migrating to a hosted embedding API.',
      'Ran 6 analyses per paper concurrently for a 5× speedup at equal API cost; served pgvector (HNSW) search behind a cross-encoder reranker at nDCG@5 0.98, with Fernet-encrypted keys.',
    ],
    metrics: [
      { value: '0.98', label: 'nDCG@5' },
      { value: '−90%', label: 'LLM calls, from a pre-filter' },
      { value: '5×', label: 'analysis speedup' },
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
      'Caught 46% train–test sequence homology in the published split via MMseqs2 clustering at 30% identity, then re-scored on a homology-reduced test set and cluster-grouped 5-fold CV (AUPRC 0.567 ± 0.028), the honest number reported next to the headline.',
      'Handled 2.7% class imbalance with focal loss; fine-tuned the 650M encoder with LoRA on a free Colab T4 (it won’t train on a 4 GB laptop GPU) and a 150M variant locally, with zero-retuning transfer to a separate IDP set at AUPRC 0.799.',
      'Shipped a FastAPI + Docker per-residue inference service with cached embeddings, offline W&B tracking, unit tests, and GitHub Actions CI.',
    ],
    metrics: [
      { value: '0.715', label: 'test AUPRC' },
      { value: '0.665', label: 'MCC (SOTA 0.699)' },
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
    id: 'pokersim',
    name: 'PokerSim',
    tagline: 'AI agents playing poker and auctions, with a harness that scores them.',
    blurb:
      'A poker table where the players are AI agents that reason out loud and call real math tools. The same engine also runs a sealed-bid auction, and recovers known game theory, proving it measures strategy, not just poker.',
    highlights: [
      'Built a platform (not a bot): the same agent + evaluation machinery drives Texas Hold’em and a sealed-bid auction, and recovers game theory (truthful bidding wins second-price, shading wins first-price).',
      'Engineered a real tool-calling (ReAct) LLM agent that decides which tools to call (equity, pot odds, opponent reads) and chains them, with every action validated and clamped to a legal move.',
      'Scored play honestly: bb/100 with 95% confidence intervals, duplicate-hand variance reduction, and an Elo ladder; flags rate-limited runs as untrustworthy instead of reporting noise.',
      'Shipped a live table that runs the real Python engine in your browser through Pyodide (WebAssembly), with a coach in your ear. 108 tests, 91% coverage, CI green.',
    ],
    metrics: [
      { value: '91%', label: 'test coverage' },
      { value: '2', label: 'game environments' },
      { value: '95%', label: 'CI on bb/100' },
    ],
    stack: ['Python', 'LangGraph', 'FastAPI', 'pokerkit', 'Pyodide', 'Ollama'],
    period: '2025',
    repo: 'https://github.com/aakashshahani/pokersim',
    demo: 'https://pokersim-ai.vercel.app',
    image: '/projects/pokersim.webp',
    featured: true,
  },
  {
    id: 'urbanflow',
    name: 'UrbanFlow',
    tagline: 'A data lakehouse on AWS for New York taxi trips.',
    blurb:
      'An end-to-end batch data lakehouse: Airflow ingests NYC taxi trips and weather into Apache Iceberg tables on S3, dbt models them into a star schema, and Athena and Trino query them, deployed on real AWS with Terraform.',
    highlights: [
      'Built an end-to-end lakehouse over ~3M NYC taxi trips: Airflow orchestration (dynamic task mapping for backfills, retries, SLAs) → Apache Iceberg on S3 → dbt medallion (bronze → silver → gold star schema with an SCD Type 2 zone dimension) → Athena / Trino.',
      'Cut Athena bytes scanned 97% (4.81 MB → 0.13 MB on a single-day query) by day-partitioning the Iceberg fact table; guaranteed idempotent backfills via Iceberg MERGE, holding fact_trips at 2.87M rows with 0 duplicates across re-runs.',
      'Gated the pipeline with Great Expectations plus 19 dbt data tests and a unit test that fail before bad data reaches gold; the whole pipeline runs in CI on a real month (2.96M trips) and checks there are no duplicates after a re-run.',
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
      'Ingests live Coinbase trades through Kafka into Spark Structured Streaming, producing 1-minute OHLC candles with exactly-once output, proven by killing the job mid-stream: no duplicate and no missing minutes.',
    highlights: [
      'Ingested live Coinbase trades through a 6-partition Kafka topic into 1-minute OHLC candles in Spark Structured Streaming; guaranteed exactly-once output via event-time watermarks and idempotent writes (0 duplicate candles on a mid-stream crash test).',
      'Sustained sub-second 600–800ms micro-batches under ~1,500 rows/sec bursts across 9 Dockerized services with a dead-letter queue, checkpoint recovery, and Prometheus/Grafana observability.',
      'Reproduced and fixed a restart bug where Kafka\'s log lived in the container but Spark\'s checkpoint persisted, leaving Spark in a crash loop after a routine restart; 25 tests including Testcontainers integration tests in CI.',
    ],
    metrics: [
      { value: '0', label: 'duplicate or missing candles after a crash' },
      { value: '~700ms', label: 'micro-batches' },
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
      'Used SHAP to confirm 95% of model signal traces to real transaction content, and tuned a cost-based threshold catching 63% of fraud.',
      'Deployed a FastAPI service with a training-serving skew test verifying parity across all 438 features, and cut its latency 28x (64 to 2.3 ms) with identical outputs on 15,000 real transactions; 29 tests in CI.',
    ],
    metrics: [
      { value: '15×', label: 'PR-AUC of a random guess' },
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
      'A content-based two-tower retriever on the MIND dataset that solves cold-start with text embeddings, beating ID-based baselines by +0.124 AUC and serving candidates at 1.2 ms p99. It runs live in your browser.',
    highlights: [
      'Trained a content-based two-tower retriever on the MIND dataset that beat ID-based baselines by +0.124 AUC (~23%) across 73,152 impressions by embedding article text to solve cold-start.',
      'Ran an A/B replay that lifted simulated click-through from 10.5% to 18.8% (+80%, 95% CI [+7.9, +8.9] pts).',
      'Served candidate generation at 1.2 ms p99 over 3,000 distinct users from a FAISS HNSW index (97.3% recall@10), so the request path never loads a model; 30 tests in CI.',
      'Traced a LightGBM re-ranker\'s -0.047 AUC regression to label leakage in its popularity features and rebuilt them point-in-time, recovering 0.605 to 0.653 AUC, checked with a user-clustered bootstrap.',
    ],
    metrics: [
      { value: '+0.124', label: 'AUC over the best classical model' },
      { value: '1.2 ms', label: 'p99 to serve a recommendation' },
      { value: '+80%', label: 'CTR in A/B replay' },
    ],
    stack: ['PyTorch', 'FAISS', 'FastAPI', 'PyArrow', 'Docker'],
    period: 'Jul 2026',
    repo: 'https://github.com/aakashshahani/newsrec',
    demo: 'https://newsrec.vercel.app',
    image: '/projects/newsrec.webp',
    featured: false,
  },
]

// The person behind the projects: journey and languages.
export const story = {
  narrative:
    'Grew up in Hong Kong, moved to Hyderabad in grade 9, came to Tampa for college. Three cities, three school systems, six languages.',
  stops: [
    {
      place: 'Hong Kong',
      label: 'Grew up',
      note: 'Spent most of my life here, switching between Cantonese, Mandarin, and English every day.',
    },
    {
      place: 'Hyderabad, India',
      label: 'Grade 9 → high school',
      note: 'Moved across the world at 14 and finished high school in a new country.',
    },
    {
      place: 'Tampa, FL',
      label: 'College → now',
      note: 'B.S. in Computer Science at USF, graduated Dec 2025. Now doing ML research at the CSSAI Lab.',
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
  org: 'CSSAI Lab @ USF',
  status: 'Paper under review',
  blurb:
    'AI-assisted negotiation-coaching research: detecting strategic-adaptation cues turn-by-turn against the Heunis et al. (2024) framework. Benchmarked GPT-4.1, Gemini 2.5 Flash, and Claude Sonnet 4.6 against trained baselines to 0.79 macro-F1, validated against human annotation across 1,030 dialogue turns. Co-authored paper under review at Computers in Human Behavior (Elsevier).',
  tags: ['Research', 'LLM evaluation', 'Human eval', 'Paper under review'],
}

// Bugs and wrong beliefs I found in my own work, with the numbers before and after.
// Every figure here is in that repo's README.
export const breaks: {
  project: string
  id: string
  measure: string // what the two numbers measure
  before: string
  now: string
  believed: string
  found: string
  after: string
}[] = [
  {
    project: 'NewsRec',
    id: 'newsrec',
    measure: 're-ranker AUC',
    before: '0.605',
    now: '0.653',
    believed: 'My re-ranker scored 0.605 AUC, worse than the model it re-ranks. I blamed stale popularity counts.',
    found:
      'Wrong. Popularity was counted over the whole training log, so every row’s count included the very click it was trying to predict.',
    after: 'Point-in-time features: 0.6534, a statistical tie. A tie doesn’t pay for a second model, so it doesn’t ship.',
  },
  {
    project: 'ProteinBind',
    id: 'proteinbind',
    measure: 'AUPRC, leaky split vs clean',
    before: '0.65',
    now: '0.57',
    believed: 'The published benchmark split looked fine, and my model scored about 0.65 AUPRC on it.',
    found: '228 of the 496 test proteins (46%) are close relatives of training proteins. Every number on that split is inflated, the paper’s too.',
    after: 'Re-measured on the 268 clean proteins and with grouped cross-validation: about 0.57. Both numbers are published side by side.',
  },
  {
    project: 'splatforge',
    id: 'splatforge',
    measure: 'PSNR on Truck at step 7,000 (dB)',
    before: '21.57',
    now: '23.85',
    believed: 'I implemented the paper’s pruning rule exactly as described.',
    found: 'In the reference code that rule never fires. Mine did, and it deleted the ground in front of the camera.',
    after: 'Truck at step 7,000: 21.57 dB with the rule, 23.85 dB without it (the paper reports 23.51). Off by default now.',
  },
  {
    project: 'tickforge',
    id: 'tickforge',
    measure: 'median time to match an order',
    before: '171 ns',
    now: '110 ns',
    believed: 'My C++ matching engine would beat a textbook std::map order book.',
    found: 'It lost on the median, 171 ns to 130. Its hash map was sized for 4 million orders, 128 MB, so nearly every lookup missed the cache.',
    after: 'Right-sized to 8 MB, no tombstones: 110 ns median and about 13 million orders a second, with the same event stream bit for bit.',
  },
  {
    project: 'TradePulse',
    id: 'tradepulse',
    measure: 'minutes lost after a restart',
    before: 'pipeline stuck',
    now: '0',
    believed: 'The pipeline survived crashes. The recovery demo said so.',
    found:
      'A plain docker compose restart broke it for good: Kafka’s log lived in the container, so Spark’s checkpoint pointed at offsets that no longer existed. And the demo only checked for duplicates, never for gaps.',
    after: 'Kafka on a volume, and a demo that kills Spark for 75 s and fails on any duplicate or missing minute: 0 and 0.',
  },
  {
    project: 'FraudGuard',
    id: 'fraudguard',
    measure: 'time per prediction',
    before: '64 ms',
    now: '2.3 ms',
    believed: 'My README compared against a "published paper baseline" of 0.469, and serving took 64 ms per payment.',
    found:
      'I couldn’t trace that baseline to any source. And profiling split the 64 ms between pandas building one row and XGBoost starting every CPU thread to score it.',
    after: 'The baseline is gone. A fixed-layout feature assembler and the raw booster: 2.3 ms, checked identical on 15,000 payments.',
  },
]
