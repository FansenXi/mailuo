import {VisibleRelationFinder} from '../../VisibleRelationFinder';
import {SearchRecordGroup, OtherReadingResult} from '../../SearchRecordGroup';
import {isSubmitEnter} from '../../keyboard-submit';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState,
    'files' | 'relations' | 'searchForm' | 'dock' | 'feedback' | 'live' | 'selection' | 'catalog' | 'viewport' |
    'reader' | 'session' | 'drafts' | 'layers' | 'clipboard' | 'lineSelection'
  > &
  Pick<WorkspaceModel, 'catalogLabels' | 'tools' | 'authoredScene' | 'readingPlan' | 'travel' | 'views'> &
  Pick<EditOperations, 'inspectLine'> &
  Pick<WorkspaceActions,
    'finder' | 'searchSelection' | 'viewNavigation' | 'availability' | 'layerChanges' | 'visits'
  >;

export function KnowledgeSearch({
  files: {projectPreparing},
  relations: {participantReview},
  searchForm: {knowledgeSearch, search, setPendingSearchEnter, setSearch, setRelationsOnly, reveal},
  dock: {setDockTab, composingInput, dockTab},
  feedback: {setNotice},
  live: {livePending},
  selection: {canvasSelection, selectedNodeRenderId},
  catalog: {snapshot},
  viewport: {spatialReady},
  reader: {previewReading},
  session: {projectReadOnly},
  drafts: {pendingDraftAction},
  layers: {layerEditorOpen},
  clipboard: {copyPanelOpen},
  lineSelection: {relationLineChoices},
  catalogLabels: {empty, referenceRecordNames, selectedRecord, selectedRelation},
  tools: {relationChoiceBusy, canvasMoveMode, canvasTargetChecking},
  authoredScene: {spatialProjectionPending, authoredCanvas, selectedCanvasRenderIds},
  readingPlan: {temporaryLayers, temporaryLabel},
  travel: {canTravelLayer, layerNavigationAllowed, routes, showLayerReturn, routeOptions},
  views: {authoredConfig},
  inspectLine: {openFinderRelation},
  finder: {
    filterRelations, searchMatches, relationResults, otherMatches, searchVisibility, finderActive,
    undisplayedMatches, displayMatches, searchMatchDetail, searchIndex, searchDisplayHits, searchSceneIds,
    foldedDisplays, canLocateDisplay
  },
  searchSelection: {rememberLookupOrigin, queueSearchResult, chooseSearchResult, chooseSearchDisplay},
  viewNavigation: {readSearchTarget},
  availability: {layerToolsDisabled},
  layerChanges: {openLayerEditor},
  visits: {followLayerRoute, returnToPreviousLayerVisit},
}: Inputs) {
  return (
    <>
      {!empty && (
        <div className="floating-search" inert={projectPreparing || relationChoiceBusy || !!participantReview ? true : undefined}>
          <input
            ref={knowledgeSearch}
            aria-label={filterRelations ? '按名称查找可见关系' : '搜索知识对象'}
            type={filterRelations ? 'search' : 'text'}
            value={search}
            placeholder={filterRelations ? '关系、参与者或图层' : '查找记录或关系'}
            onClick={() => {
              rememberLookupOrigin();
              if (search.trim()) setDockTab('search');
            }}
            onBlur={() => setPendingSearchEnter(undefined)}
            onChange={(event) => {
              rememberLookupOrigin();
              setPendingSearchEnter(undefined);
              setSearch(event.target.value);
              if (event.target.value.trim()) setDockTab('search');
            }}
            onKeyDown={(event) => {
              if (!isSubmitEnter(event, composingInput.current)) return;
              event.preventDefault();
              if (!search.trim()) return;
              if (filterRelations || !searchMatches.length) {
                if (relationResults.length === 1) openFinderRelation(relationResults[0]!, event.currentTarget);
              } else if (searchMatches.length === 1) {
                const record = searchMatches[0]!,
                  targets = otherMatches.get(record.id);
                if (targets) {
                  if (targets.length === 1) readSearchTarget(targets[0]!);
                  else setNotice('请选择搜索结果中的具体显示。');
                  return;
                }
                const status = searchVisibility(record);
                if (livePending || status.label === '画布状态尚未就绪') queueSearchResult(record.id, true);
                else if (status.locatable !== false) chooseSearchResult(record);
              }
            }}
          />
          {finderActive && (
            <button
              type="button"
              className="visible-relation-toggle"
              aria-pressed={filterRelations}
              aria-label={filterRelations ? '关闭可见关系查找' : '查找可见关系'}
              onClick={() => {
                setPendingSearchEnter(undefined);
                setRelationsOnly(!filterRelations);
                knowledgeSearch.current?.focus();
              }}
            >
              {filterRelations ? '只看可见关系 ×' : '查找可见关系'}
            </button>
          )}

          <div inert={spatialProjectionPending ? true : undefined}>
            {canvasMoveMode && (
              <span className="zoom-chip" role="status">
                拖动节点移动，拖动画布平移
              </span>
            )}
            {canvasSelection.length > 1 && (
              <span className="zoom-chip" role="status">
                已选择 {canvasSelection.length} 个节点
              </span>
            )}
          </div>
          {(search.trim() || filterRelations) && dockTab === 'search' && (
            <div key={search} className="search-results" tabIndex={0}>
              {!filterRelations && (searchMatches.length > 0 || !relationResults.length) && (
                <div role="region" aria-label="搜索结果">
                  <div className="search-results-summary" role="status">
                    {searchMatches.length ? `共 ${searchMatches.length} 条记录` : '没有匹配的对象'}
                  </div>
                  {!!(undisplayedMatches.length || otherMatches.size) && !!displayMatches.length && (
                    <h3 className="search-section-title">当前视图中的记录 · {displayMatches.length}</h3>
                  )}
                  {displayMatches.map((r) => {
                    const name = referenceRecordNames.get(r.id) ?? '未命名记录',
                      descriptionId = `search-visibility-${encodeURIComponent(r.id)}`;
                    const match = searchMatchDetail(r, name);
                    const displays = searchIndex?.byRecord.get(r.id) ?? [];
                    if (!displays.length || !authoredCanvas.scene) {
                      const visibility = searchVisibility(r);
                      return (
                        <button
                          key={r.id}
                          aria-label={name}
                          aria-describedby={descriptionId}
                          disabled={visibility.locatable === false && visibility.label !== '画布状态尚未就绪'}
                          onClick={() => queueSearchResult(r.id)}
                        >
                          <span>{name}</span>
                          <small id={descriptionId}>{[visibility.label, match].filter(Boolean).join(' · ')}</small>
                        </button>
                      );
                    }
                    const grouped = displays.length > 1;
                    const hits = searchDisplayHits.get(r.id);
                    return (
                      <SearchRecordGroup key={r.id} name={name} count={displays.length} match={match}>
                        {displays.map(({node: display, id: renderId, heading, ordinal: index}) => {
                          const layer = searchIndex?.layers.get(display.layerId);
                          const location = layer?.name ?? '图层',
                            ordinal = index ? `第 ${index} 处` : undefined;
                          const parent = display.mailuoParentDisplayId && searchIndex?.byId.get(display.mailuoParentDisplayId);
                          const branch = parent && referenceRecordNames.get(parent.entityId);
                          const temporary = temporaryLayers.has(display.layerId) && searchSceneIds?.has(renderId);
                          const hidden = !!layer && !layer.visible && !temporary;
                          const folded = !!foldedDisplays?.has(display.id) && !searchSceneIds?.has(renderId);
                          const state = hidden ? '已隐藏' : folded ? '已折叠' : temporary ? temporaryLabel : undefined;
                          const position = display.position ? `（${display.position.x}, ${display.position.y}）` : '';
                          const label =
                            (!grouped && layer?.visible
                              ? name
                              : `${name} · ${location}${ordinal ? ' · ' + ordinal : ''}${position}${state ? ' · ' + state : ''}`) +
                            (heading ? ' · ' + heading : '');
                          const checked = selectedCanvasRenderIds.has(renderId);
                          const available = !!layer && !canvasTargetChecking && canLocateDisplay(layer.visible, renderId, display.id);
                          const title = heading || (grouped ? location : name),
                            hit = hits?.get(renderId);
                          const reveal = available && (hidden || folded);
                          const detail = [
                            hit && hit !== title ? hit : null,
                            !grouped && heading ? name : null,
                            title !== location ? location : null,
                            branch,
                            ordinal,
                            !reveal && state,
                            !grouped && match,
                          ]
                            .filter(Boolean)
                            .join(' · ');
                          return (
                            <div className="search-result-display" key={display.id}>
                              <button
                                type="button"
                                aria-label={label}
                                aria-description={reveal ? '临时查看' : undefined}
                                title={label}
                                aria-pressed={checked}
                                aria-current={checked && renderId === selectedNodeRenderId ? 'true' : undefined}
                                disabled={!available}
                                onClick={() => chooseSearchDisplay(r, display.id, false)}
                              >
                                <span>{title}</span>
                                {(detail || reveal) && (
                                  <small>
                                    {detail}
                                    {reveal && (
                                      <span className="search-result-reveal">
                                        {detail && ' · '}临时查看 <span aria-hidden="true">›</span>
                                      </span>
                                    )}
                                  </small>
                                )}
                              </button>
                              <label>
                                <input
                                  type="checkbox"
                                  aria-label={`多选 ${label}`}
                                  disabled={!available}
                                  checked={checked}
                                  onChange={() => chooseSearchDisplay(r, display.id, true)}
                                />
                              </label>
                            </div>
                          );
                        })}
                      </SearchRecordGroup>
                    );
                  })}
                  {!!otherMatches.size && (
                    <>
                      <h3 className="search-section-title">其他读法 · {otherMatches.size}</h3>
                      {[...otherMatches].map(([id, targets]) => {
                        const name = referenceRecordNames.get(id) ?? '未命名记录',
                          record = snapshot?.records.get(id);
                        return (
                          record && (
                            <OtherReadingResult
                              key={id}
                              name={name}
                              targets={targets}
                              hits={searchDisplayHits.get(id)}
                              match={searchMatchDetail(record, name)}
                              onChoose={readSearchTarget}
                              disabled={!canTravelLayer('reading-selection') || !spatialReady || spatialProjectionPending}
                            />
                          )
                        );
                      })}
                    </>
                  )}
                  {!!undisplayedMatches.length && (
                    <>
                      <h3 className="search-section-title">项目记录 · 本图未显示 {undisplayedMatches.length}</h3>
                      {undisplayedMatches.map((r) => {
                        const name = referenceRecordNames.get(r.id) ?? '未命名记录',
                          descriptionId = `search-visibility-${encodeURIComponent(r.id)}`;
                        const match = searchMatchDetail(r, name);
                        return (
                          <div key={r.id} className="search-result-unplaced">
                            <button type="button" aria-label={name} aria-describedby={descriptionId} disabled>
                              <span id={descriptionId + '-name'}>{name}</span>
                              {match && <small>{match}</small>}
                              <small id={descriptionId}>当前视图没有此对象的显示，无法定位。</small>
                            </button>
                            {!previewReading && !projectReadOnly && !!authoredConfig?.layers.length && (
                              <button
                                type="button"
                                aria-describedby={descriptionId + '-name'}
                                disabled={layerToolsDisabled || !!pendingDraftAction}
                                onClick={() => openLayerEditor({recordId: r.id})}
                              >
                                在图层中引用
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              )}
              {(filterRelations || !!relationResults.length) && !spatialProjectionPending && (
                <VisibleRelationFinder matches={relationResults} query={search} onChoose={openFinderRelation} />
              )}
            </div>
          )}
          <div inert={spatialProjectionPending ? true : undefined}>
            {!previewReading &&
              layerNavigationAllowed &&
              canTravelLayer() &&
              !(selectedRecord && !layerEditorOpen && !copyPanelOpen && !selectedRelation && !relationLineChoices.length && !reveal) &&
              !!(routes.length || showLayerReturn) && (
                <div className="authored-route-actions" aria-label="图层导航" role="group">
                  {routeOptions.map(({id, node, direction, label}) => (
                    <button type="button" key={id} className="zoom-chip" onClick={() => followLayerRoute(node, direction)}>
                      {label}
                    </button>
                  ))}
                  {showLayerReturn && (
                    <button type="button" className="zoom-chip" onClick={returnToPreviousLayerVisit}>
                      返回上一步
                    </button>
                  )}
                </div>
              )}
          </div>
        </div>
      )}
    </>
  );
}
