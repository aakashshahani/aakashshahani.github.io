/** Fetch a file that has to be there: a failed answer counts as a failure, and it is asked for again before giving up. */
export async function load(url: string, tries = 3, pause = 500): Promise<Response> {
  for (let n = 1; ; n++) {
    try {
      const r = await fetch(url)
      if (r.ok) return r
      if (r.status < 500 && r.status !== 429 && r.status !== 408) n = tries // it is not there: asking again will not help
      throw new Error(`${url} ${r.status}`)
    } catch (err) {
      if (n >= tries) throw err
      await new Promise((ok) => setTimeout(ok, pause * n))
    }
  }
}

/** Work that is going on, some of which may have failed: whoever waits for it sets the failed part going once more. */
export class Jobs {
  private all: { run: () => Promise<void>; p: Promise<void> }[] = []
  add(run: () => Promise<void>) { const j = { run, p: run() }; j.p.catch(() => {}); this.all.push(j) }
  done() {
    return Promise.all(this.all.map((j) => {
      const was = j.p
      return was.catch(() => { if (j.p === was) { j.p = j.run(); j.p.catch(() => {}) } return j.p })
    }))
  }
}
