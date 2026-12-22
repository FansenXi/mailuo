import {useEffect, useState} from 'react';
import type {
  AuthoredViewNodeDisplay, RecordEntity, TypeDefinition, RelationTypeDefinition, GraphSnapshot, ViewDefinition
} from '../../../../../packages/core-model/src/index.js';
import type {CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';
import type {buildFieldReferenceOptions} from './reference-options';
import type {Files} from '../project/useFilesState';

export function useFusionState({files}: {files: Files}) {
  const {allowNavigation} = files;
  const [fusionSelection, setFusionSelection] = useState<{
    session: string;
    viewId: string;
    revision: number;
    items: CanvasSelectionItem[];
    view: ViewDefinition;
    nodes: [AuthoredViewNodeDisplay, AuthoredViewNodeDisplay];
    records: [RecordEntity, RecordEntity];
    snapshot: GraphSnapshot;
    types: TypeDefinition[];
    relationTypes: RelationTypeDefinition[];
    labelField: string;
    recordNames: Map<string, string>;
    sourceNames: Map<string, string>;
    relationNames: Map<string, string>;
    roleNames: Map<string, string>;
    viewNames: Map<string, string>;
    appearances: Map<string, {shape?: string; fill?: string; stroke?: string}>;
    separated: boolean;
    references: ReturnType<typeof buildFieldReferenceOptions>;
  }>();
  const [fusionDraftDirty, setFusionDraftDirty] = useState(false);
  useEffect(() => {
    if (!fusionDraftDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (allowNavigation.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [fusionDraftDirty]);

  return {fusionSelection, setFusionSelection, fusionDraftDirty, setFusionDraftDirty};
}
