import {useState} from 'react';

export function useStylesState() {
  const [stylePanelOpen, setStylePanelOpen] = useState(false);
  const [nodeStyleOpen, setNodeStyleOpen] = useState(false);
  const [edgeHistoryDraft, setEdgeHistoryDraft] = useState(false);
  const [nodeHistoryDraft, setNodeHistoryDraft] = useState(false);
  const [requestedStyle, setRequestedStyle] = useState<
    | {kind: 'node'; scope: 'view' | 'layer' | 'rule' | 'node-display'; ruleId?: string; nonce: string}
    | {kind: 'edge'; scope: 'view' | 'layer' | 'rule' | 'display' | 'branch'; ruleId?: string; nonce: string}
  >();

  return {
    stylePanelOpen,
    setStylePanelOpen,
    nodeStyleOpen,
    setNodeStyleOpen,
    edgeHistoryDraft,
    setEdgeHistoryDraft,
    nodeHistoryDraft,
    setNodeHistoryDraft,
    requestedStyle,
    setRequestedStyle,
  };
}
