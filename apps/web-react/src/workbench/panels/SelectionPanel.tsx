import type {ReactNode} from 'react';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Layers} from '../layers/useLayersState';

type Inputs = {
  transitions: Transitions; layers: Layers;
  children: ReactNode;
};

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
