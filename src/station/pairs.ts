/** Pairs of findings from ScholarLens's own test set (eval/gold_claims.json in its repository), word for word, with
 * the label a person gave each and what ScholarLens answered in the run recorded in eval/results.json: 23 of 30 right. */
export type Verdict = 'contradiction' | 'support' | 'nuance'
export const VERDICT: Record<Verdict, string> = { contradiction: 'They disagree', support: 'They agree', nuance: 'Both can be true' }
export const RUN = { right: 23, of: 30 }
export const PAIRS: { a: string; b: string; label: Verdict; said: Verdict }[] = [
  { a: 'Structured feedback is necessary for learning negotiation, as people do not improve from bargaining experience alone without instruction', b: 'Autonomous agent systems improve negotiation ability even without any feedback provided to the learner', label: 'contradiction', said: 'contradiction' },
  { a: 'Simulated practice with Rehearsal significantly improved cooperative strategy use compared to a lecture-only control group', b: 'Passively reading or watching conflict resolution training material builds skills orthogonal to those built through active simulated practice', label: 'nuance', said: 'nuance' },
  { a: 'Standard instruction-following LLMs produce simulated conflict responses that are too agreeable and quickly capitulate to user viewpoints, making them ineffective as practice partners', b: 'LLM negotiation agents tend to be overly agreeable and are not hardball bargainers, responding passively to users rather than driving the negotiation', label: 'support', said: 'support' },
  { a: "Simulated conflict practice with Rehearsal reduced participants' conflict self-efficacy after training, as they gained a realistic understanding of how difficult conflicts are", b: 'A theory-driven AI coach achieved the largest reduction in negotiation-related fear, suggesting AI coaching reduces anxiety and psychological barriers', label: 'contradiction', said: 'nuance' },
]
