"use client";

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';

type Option={value:string;label:string};

export function MultiSelectFilter({label,options,selected,onChange,clearLabel,description,searchable=false,singleSelect=false,searchPlaceholder,emptyLabel,alignRight=false}:{
 label:string;
 options:Option[];
 selected:string[];
 onChange:(values:string[])=>void;
 clearLabel:string;
 description:string;
 searchable?:boolean;
 singleSelect?:boolean;
 searchPlaceholder?:string;
 emptyLabel?:string;
 alignRight?:boolean;
}){
 const details=useRef<HTMLDetailsElement>(null);
 const searchInput=useRef<HTMLInputElement>(null);
 const [search,setSearch]=useState('');
 const visibleOptions=options.filter(option=>`${option.label} ${option.value}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
 const selectedLabel=selected.map(value=>options.find(option=>option.value===value)?.label??value).join(', ');

 useEffect(()=>{
  function closeOutside(event:PointerEvent){
   if(details.current&&!details.current.contains(event.target as Node))details.current.open=false;
  }
  document.addEventListener('pointerdown',closeOutside);
  return ()=>document.removeEventListener('pointerdown',closeOutside);
 },[]);

 return <details className={`multi-filter${alignRight?' multi-filter-right':''}`} ref={details} onToggle={event=>{
  if(event.currentTarget.open&&searchable)searchInput.current?.focus();
  else setSearch('');
 }} onKeyDown={event=>{
  if(event.key==='Escape'){details.current!.open=false;details.current?.querySelector('summary')?.focus()}
 }}>
  <summary title={selectedLabel||label}>
   <span>{singleSelect&&selected.length?selectedLabel:label}{!singleSelect&&selected.length>0&&<b className="multi-filter-count">{selected.length}</b>}</span>
   <ChevronDown size={13} aria-hidden="true"/>
  </summary>
  <div className="multi-filter-popup" aria-label={label}>
   <p className="multi-filter-description">{description}</p>
   {searchable&&<label className="multi-filter-search"><Search size={14} aria-hidden="true"/><input ref={searchInput} type="search" aria-label={searchPlaceholder||label} placeholder={searchPlaceholder||label} value={search} onChange={event=>setSearch(event.target.value)}/></label>}
   {selected.length>0&&<button type="button" className="multi-filter-clear" onClick={()=>onChange([])}>{clearLabel}</button>}
   <div className="multi-filter-options">
   {visibleOptions.map(option=><label className="multi-filter-option" key={option.value}>
    <input type={singleSelect?'radio':'checkbox'} name={singleSelect?label:undefined} checked={selected.includes(option.value)} onChange={event=>{
     if(singleSelect){onChange([option.value]);if(details.current)details.current.open=false}
     else onChange(event.target.checked?[...selected,option.value]:selected.filter(value=>value!==option.value));
    }}/>
    <span>{option.label}</span>
   </label>)}
   {!visibleOptions.length&&<p className="multi-filter-empty">{emptyLabel||'No matches'}</p>}
   </div>
  </div>
 </details>;
}
