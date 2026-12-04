export interface KeyedDraftRow<T> {
  uid: string;
  item: T;
}

let nextDraftUidCounter = 0;

export function makeDraftUid(prefix: string): string {
  nextDraftUidCounter += 1;
  return `${prefix}-${nextDraftUidCounter}`;
}

export function toKeyedDraftRows<T>(prefix: string, items: T[]): Array<KeyedDraftRow<T>> {
  return items.map((item) => ({ uid: makeDraftUid(prefix), item }));
}
