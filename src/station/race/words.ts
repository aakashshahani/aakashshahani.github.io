export const placing = (n: number) => (n === 1 ? 'You won' : `You came ${['', 'first', 'second', 'third', 'fourth', 'fifth'][n]}`)
