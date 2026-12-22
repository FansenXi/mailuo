import {object, nonempty, safeRevision, sha256Pattern, type StoredReceipt, type State} from './history-state.js';

function validReceipt(item: StoredReceipt) {
  return (
    object(item) &&
    nonempty(item.requestId) &&
    typeof item.requestDigest === 'string' &&
    sha256Pattern.test(item.requestDigest) &&
    safeRevision(item.committedRevision)
  );
}

/** Keep the verified prefix and last lookup local to the history owner.
 * Reading a public list cannot make it eligible for incremental validation. */
export function createHistoryReceipts(deeplyFrozen: WeakSet<object>, freeze: (value: StoredReceipt) => void) {
  // Only an internally validated, deeply frozen list can prove its prefix on
  // the next publication. Bind its provenance as well as its receipt entries.
  const verifiedReceipts = new WeakMap<readonly StoredReceipt[], string[]>();
  function rememberReceiptPrefix(state: State) {
    if (state.untrustedRequestIds && deeplyFrozen.has(state.receipts) && deeplyFrozen.has(state.untrustedRequestIds))
      verifiedReceipts.set(state.receipts, state.untrustedRequestIds);
  }
  // Planning, publication and replay all query the same request. A miss
  // belongs to one exact, privately verified receipt list. A reload, append
  // or competing session has a different list, even at the same revision.
  // Keep only the last small ID, never the list, a request or a store.
  let lastMissing: WeakMap<readonly StoredReceipt[], string> | undefined;
  function findHistoryReceipt(receipts: readonly StoredReceipt[], requestId: string) {
    if (typeof requestId === 'string' && lastMissing?.get(receipts) === requestId) return;
    for (let i = 0; i < receipts.length; i++) {
      const receipt = receipts[i]!;
      if (receipt.requestId === requestId) return receipt;
    }
    if (verifiedReceipts.has(receipts) && typeof requestId === 'string' && requestId.length <= 256)
      lastMissing = new WeakMap([[receipts, requestId]]);
  }
  // Receipts are dense, private arrays. Allocate their final storage once
  // both when preparing the successor and when replaying the transition.
  function appendReceipt(receipts: readonly StoredReceipt[], added: StoredReceipt, compact = false): StoredReceipt[] {
    const result = new Array<StoredReceipt>(receipts.length + 1);
    for (let i = 0; i < receipts.length; i++) result[i] = receipts[i]!;
    result[receipts.length] = added;
    // Every copied element of this private prefix is already deeply frozen.
    // Replay only compares its temporary list and never needs to freeze it.
    if (compact && deeplyFrozen.has(receipts)) {
      freeze(added);
      Object.freeze(result);
      deeplyFrozen.add(result);
    }
    return result;
  }
  function checkedAppend(state: State, previous: StoredReceipt[]) {
    if (
      previous.length + 1 !== state.revision ||
      !state.untrustedRequestIds ||
      verifiedReceipts.get(previous) !== state.untrustedRequestIds
    )
      return false;
    const added = state.receipts[previous.length]!;
    if (!validReceipt(added) || added.committedRevision !== state.revision) return false;
    for (let i = 0; i < previous.length; i++) {
      const receipt = previous[i]!;
      if (state.receipts[i] !== receipt || receipt.requestId === added.requestId) return false;
    }
    return true;
  }
  function validateReceipts(state: State, previous?: StoredReceipt[]) {
    if (previous && checkedAppend(state, previous)) return;
    // The length is checked first. Revision numbers must cover 1..N once
    // each, but the serialized receipts can legitimately be out of order.
    const ids = new Set<string>(),
      revisions = new Uint8Array(state.receipts.length);
    for (let i = 0; i < state.receipts.length; i++) {
      const item = state.receipts[i]!;
      if (
        !validReceipt(item) ||
        item.committedRevision < 1 ||
        item.committedRevision > state.revision ||
        ids.has(item.requestId) ||
        revisions[item.committedRevision - 1]
      )
        throw Error('invalid history session receipt');
      ids.add(item.requestId);
      revisions[item.committedRevision - 1] = 1;
    }
    if (
      state.untrustedRequestIds !== undefined &&
      (!Array.isArray(state.untrustedRequestIds) ||
        new Set(state.untrustedRequestIds).size !== state.untrustedRequestIds.length ||
        state.untrustedRequestIds.some((id) => !ids.has(id)))
    )
      throw Error('invalid untrusted history receipts');
  }

  return {findHistoryReceipt, rememberReceiptPrefix, appendReceipt, validateReceipts};
}
