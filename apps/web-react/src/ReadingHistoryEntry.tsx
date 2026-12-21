import {useRef,useState,type ReactNode} from 'react';
import {useDismissiblePopup} from './use-dismissible-popup';
import './reading-history-entry.css';

type HistoryEntryProps={
  index:number;
  label:string;
  view:string;
  layer:string;
  onReturn:()=>void;
};

export function ReadingHistoryEntry({index,label,view,layer,onReturn}:HistoryEntryProps){
  const location=[view,layer].filter(Boolean).join(' · ');
  return <button type="button" className="reading-history-entry" onClick={onReturn}>
    <small>{index}</small>
    <span>{label}{location&&<small>{location}</small>}</span>
  </button>;
}

export function ReadingHistory({count,children}:{count:number;children:()=>ReactNode}){
  const [open,setOpen]=useState(false);
  const anchor=useRef<HTMLElement>(null);
  const menu=useDismissiblePopup<HTMLDetailsElement>(open,()=>setOpen(false),anchor,'menu');
  return <details ref={menu} open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary ref={anchor}>来路 {count}</summary>
    <div>{open&&children()}</div>
  </details>;
}
