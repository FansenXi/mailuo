import {SourceLink} from '../../SourceLink';
import {SourceSearch} from '../../SourceSearch';
import {EditButton} from '../../EditButton';
import {SourceTextInput} from '../../SourceTextInput';
import {SourceVersionEditor} from '../../SourceVersionEditor';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'transitions' | 'sources' | 'session' | 'live' | 'drafts' | 'catalog'> &
  Pick<WorkspaceModel, 'catalogLabels' | 'sourceIndex'> &
  Pick<EditOperations, 'sourceEditor' | 'fields' | 'citations'> &
  Pick<WorkspaceActions, 'writerActions' | 'navigation'>;

export function SourceForm({
  transitions: {mode},
  sources: {
    sourceComposer, editingSource, sourceTitle, setSourceTitle, sourceUri, setSourceUri, sourceFile,
    sourceText, sourceFileRead, setSourceFile, setSourceText, createSourceButton, catalogEntry, sourceImport
  },
  session: {projectReadOnly, ws},
  live: {liveInputs},
  drafts: {markEditorDraft, editorDraftDirty},
  catalog: {snapshot},
  catalogLabels: {workspaceCitations, referenceSourceNames, referenceRecordNames},
  sourceIndex: {sourceCatalog, catalogTarget, catalogVersions},
  sourceEditor: {createSourceOnEnter, selectSourceText, saveSource, loadSource},
  fields: {beginSourceField, liveSourceGroup, queueSourceField},
  citations: {savingCitation, commitCitation},
  writerActions: {extract},
  navigation: {importSources},
}: Inputs) {
  return (
    <>
      {mode === 'source' && (
        <div className="form source-library">
          <details ref={sourceComposer} className="source-composer" key={editingSource?.id ?? 'new'} open>
            <summary>{editingSource ? '编辑来源' : '新增来源'}</summary>
            <label className="field">
              来源标题
              <input
                data-live-property={editingSource ? 'true' : undefined}
                value={sourceTitle}
                disabled={projectReadOnly}
                onKeyDown={(event) => createSourceOnEnter(event, 'title')}
                onFocus={() => beginSourceField('title')}
                onBlur={() => {
                  if (liveSourceGroup.current) liveInputs.close(liveSourceGroup.current.id);
                  liveSourceGroup.current = undefined;
                }}
                onCompositionStart={() => {
                  if (liveSourceGroup.current) liveSourceGroup.current.composing = true;
                }}
                onCompositionEnd={(e) => {
                  if (liveSourceGroup.current) liveSourceGroup.current.composing = false;
                  if (editingSource) queueSourceField('title', e.currentTarget.value);
                }}
                onChange={(e) =>
                  editingSource ? queueSourceField('title', e.target.value) : (setSourceTitle(e.target.value), markEditorDraft())
                }
              />
            </label>
            <label className="field">
              链接或档案定位
              <input
                data-live-property={editingSource ? 'true' : undefined}
                value={sourceUri}
                disabled={projectReadOnly}
                onKeyDown={(event) => createSourceOnEnter(event, editingSource?.locator ?? 'uri')}
                onFocus={() => {
                  if (editingSource) beginSourceField(editingSource.locator);
                }}
                onBlur={() => {
                  if (liveSourceGroup.current) liveInputs.close(liveSourceGroup.current.id);
                  liveSourceGroup.current = undefined;
                }}
                onCompositionStart={() => {
                  if (liveSourceGroup.current) liveSourceGroup.current.composing = true;
                }}
                onCompositionEnd={(e) => {
                  if (liveSourceGroup.current) liveSourceGroup.current.composing = false;
                  if (editingSource) queueSourceField(editingSource.locator, e.currentTarget.value);
                }}
                onChange={(e) =>
                  editingSource
                    ? queueSourceField(editingSource.locator, e.target.value)
                    : (setSourceUri(e.target.value), markEditorDraft())
                }
              />
            </label>
            {editingSource && (
              <details>
                <summary>引用此来源的专题主张</summary>
                <ul>
                  {(ws?.contexts ?? []).flatMap((document) =>
                    document.claims
                      .filter((claim) => claim.evidence.sourceIds.includes(editingSource.id))
                      .map((claim) => (
                        <li key={claim.id}>
                          {document.context.label} · {claim.statement}
                        </li>
                      )),
                  )}
                </ul>
              </details>
            )}
            {!editingSource && (
              <>
                <SourceTextInput
                  disabled={projectReadOnly}
                  file={sourceFile}
                  text={sourceText}
                  onPick={selectSourceText}
                  onEdit={(value) => {
                    if (!value || sourceFile?.loading) {
                      sourceFileRead.current++;
                      setSourceFile(undefined);
                    }
                    setSourceText(value);
                    markEditorDraft();
                  }}
                />
                <div className="source-commit">
                  <EditButton
                    className="primary"
                    ref={createSourceButton}
                    disabled={projectReadOnly || sourceFile?.loading}
                    onAction={saveSource}
                  >
                    {sourceFile && !sourceFile.loading ? '确认添加资料' : '创建来源'}
                  </EditButton>{' '}
                  {editorDraftDirty && (
                    <button type="button" onClick={() => loadSource('', false, true)}>
                      取消
                    </button>
                  )}
                </div>
              </>
            )}

            {editingSource && (
              <button disabled={projectReadOnly} onClick={() => loadSource('')}>
                新建来源
              </button>
            )}
          </details>
          {!!snapshot?.sources.size && <h2>来源目录</h2>}
          {workspaceCitations?.evidence && (
            <SourceSearch
              snapshot={workspaceCitations.evidence}
              sourceName={(id) => referenceSourceNames.get(id) ?? '未命名来源'}
              recordName={(id) => referenceRecordNames.get(id) ?? '找不到记录'}
            />
          )}
          {sourceCatalog.map((source) => (
            <details
              className="source-entry"
              key={source.id}
              ref={source.id === catalogTarget?.id ? catalogEntry : undefined}
              open={source.id === catalogTarget?.id ? true : undefined}
            >
              <summary>{referenceSourceNames.get(source.id)}</summary>
              <button disabled={projectReadOnly} onClick={() => loadSource(source.id)}>
                编辑此来源
              </button>
              <dl>
                {Object.entries(source)
                  .filter(([key, value]) => key !== 'title' && key !== 'id' && typeof value === 'string' && value)
                  .map(([key, value]) => (
                    <div key={key}>
                      <dt>
                        {(
                          {
                            url: '链接',
                            uri: '链接或档案定位',
                            archive_id: '档案号',
                            date: '日期',
                            evidence_level: '证据层级',
                            reviewStatus: '审核状态',
                            note: '说明',
                          } as Record<string, string>
                        )[key] ?? key}
                      </dt>
                      <dd>
                        {(key === 'url' || key === 'uri') && /^https?:\/\//i.test(String(value)) ? (
                          <SourceLink href={String(value)}>{String(value)}</SourceLink>
                        ) : key === 'reviewStatus' && value === 'unverified' ? (
                          '未核实'
                        ) : (
                          String(value)
                        )}
                      </dd>
                    </div>
                  ))}
              </dl>
              {workspaceCitations?.evidence && (
                <SourceVersionEditor
                  extract={extract}
                  sourceId={source.id}
                  saving={savingCitation || projectReadOnly}
                  reveal={source.id === catalogTarget?.id ? catalogTarget : undefined}
                  versions={catalogVersions.get(source.id) ?? []}
                  onSave={(version) => commitCitation({type: 'source.version.upsert', value: version})}
                />
              )}
              <details>
                <summary>技术信息</summary>
                <dl>
                  <div>
                    <dt>来源 ID</dt>
                    <dd>{source.id}</dd>
                  </div>
                </dl>
              </details>
            </details>
          ))}
          <details>
            <summary>批量导入来源</summary>
            <label className="field">
              来源 JSONL
              <textarea
                ref={sourceImport}
                disabled={projectReadOnly}
                rows={5}
                placeholder="每行一条来源，填写 id 和 title；链接或档案定位可选"
              />
            </label>
            <button disabled={projectReadOnly} onClick={importSources}>
              导入来源
            </button>
          </details>
        </div>
      )}
    </>
  );
}
