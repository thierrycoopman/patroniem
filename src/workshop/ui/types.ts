import type { Dataset } from '../codec.ts'

/** Apply one immutable change and return whether the operation completed. */
export type Apply = (build: () => Dataset, description: string) => boolean
