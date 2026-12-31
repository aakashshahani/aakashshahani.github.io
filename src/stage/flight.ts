/** Between the pages and the bars: a page says when it goes and when the next one is there. Empty until the bars are running. */
export const flight: { leave?: (page: HTMLElement) => void; enter?: (page: HTMLElement) => void } = {}
