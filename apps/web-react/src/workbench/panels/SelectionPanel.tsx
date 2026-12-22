import type {ReactNode} from 'react';
import type {WorkbenchState} from '../useWorkbenchState';

type Inputs =
  Pick<WorkbenchState, 'transitions' | 'layers'> &
  {children: ReactNode};

export function SelectionPanel({
  transitions: {mode},
  layers: {layerEditorOpen},
  children,
}: Inputs){
  return <>
    {mode==='explore'&&!layerEditorOpen&&<>
    {children}

    </>}
  </>;
}
