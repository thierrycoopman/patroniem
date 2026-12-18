export const isPublished = (item: { approved: boolean; withdrawn?: boolean }): boolean =>
  item.approved && item.withdrawn !== true
