import { projects } from '../data/content.ts'

/** The order that the bars go through the projects by themselves, and that the lists have. Strongest first, and no two alike next to each other. */
export const ORDER = ['tickforge', 'highwater', 'splatforge', 'hongkong', 'scholarlens', 'proteinbind', 'jobhunt', 'pokersim', 'tradepulse', 'urbanflow', 'newsrec', 'fraudguard', 'agent-review-skills']
export const inOrder = ORDER.map((id) => projects.find((p) => p.id === id)!)
