import {batchPositionDraftKey} from '../../edit-recovery';
import {isSubmitEnter} from '../../keyboard-submit';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';

type Inputs =
  Pick<WorkbenchState, 'files' | 'relations' | 'session' | 'live' | 'selection' | 'positions'> &
  Pick<WorkspaceModel, 'positionScope' | 'tools'> &
  Pick<EditOperations, 'batchPosition'>;

export function BatchPositionFields({
  files: {projectPreparing},
  relations: {participantReview},
  session: {ws, draftSession},
  live: {batchPositionDrafts},
  selection: {canvasSelection},
  positions: {batchOffsetX, batchOffsetY, batchPositionGroup},
  positionScope: {batchPositionOpen},
  tools: {relationChoiceBusy},
  batchPosition: {beginBatchPosition, finishBatchPosition, queueBatchPosition},
}: Inputs) {
  return (
    <>
      {batchPositionOpen && (
        <section
          className="dock-subsection batch-position-editor"
          id="batch-position-editor"
          aria-label="批量移动节点"
          inert={projectPreparing || relationChoiceBusy || !!participantReview ? true : undefined}
        >
          {(['x', 'y'] as const).map((axis) => {
            const state = ws && batchPositionDrafts.state(batchPositionDraftKey(draftSession, ws.view.id, canvasSelection, axis)),
              invalid = state === 'failed' || state === 'unknown';
            return (
              <label className="field" key={axis}>
                {axis === 'x' ? '水平位移' : '垂直位移'}
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={axis === 'x' ? batchOffsetX : batchOffsetY}
                  aria-invalid={invalid || undefined}
                  onFocus={() => beginBatchPosition(axis)}
                  onBlur={() => {
                    const group = batchPositionGroup.current;
                    if (group?.axis === axis) finishBatchPosition(group);
                  }}
                  onCompositionStart={() => {
                    if (batchPositionGroup.current?.axis === axis) batchPositionGroup.current.composing = true;
                  }}
                  onCompositionEnd={(event) => {
                    if (batchPositionGroup.current?.axis === axis) batchPositionGroup.current.composing = false;
                    queueBatchPosition(axis, event.currentTarget.value);
                  }}
                  onChange={(event) => queueBatchPosition(axis, event.target.value)}
                  onKeyDown={(event) => {
                    if (isSubmitEnter(event, batchPositionGroup.current?.composing ?? false)) {
                      event.preventDefault();
                      event.stopPropagation();
                      const input = batchPositionDrafts.receipt(batchPositionDraftKey(draftSession, ws!.view.id, canvasSelection, axis));
                      if (input) queueBatchPosition(axis, event.currentTarget.value, input);
                    }
                  }}
                />
                {invalid && <span>输入未生效，请检查或重新选择。</span>}
              </label>
            );
          })}
        </section>
      )}
    </>
  );
}
