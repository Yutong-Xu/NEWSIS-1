"use client";

import { useEffect, useState } from 'react';
import { Check, Settings, X } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { LanguageSelect, useLanguage } from './language';

const storageKey='newsis:v1:theme';
const palettes=[
 {id:'violet',nameZh:'经典紫',nameEn:'Classic purple',color:'#74518f'},
 {id:'ocean',nameZh:'海洋蓝',nameEn:'Ocean blue',color:'#245d8d'},
 {id:'forest',nameZh:'森林绿',nameEn:'Forest green',color:'#276b50'},
] as const;
type Palette=typeof palettes[number]['id'];
type DisplayOptions={help:boolean;preview:boolean};
const displayStorageKey='newsis:v1:display';
function applyDisplay(value:DisplayOptions){
 document.documentElement.toggleAttribute('data-newsis-hide-help',!value.help);
 document.documentElement.toggleAttribute('data-newsis-hide-preview',!value.preview);
}

export function AppearanceSettings(){
 const en=useLanguage()==='en';
 const tr=(zh:string,english:string)=>en?english:zh;
 const [open,setOpen]=useState(false);
 const [palette,setPalette]=useState<Palette>('violet');
 const [display,setDisplay]=useState<DisplayOptions>({help:true,preview:true});

 useEffect(()=>{
  try{
   const saved=localStorage.getItem(storageKey);
   if(palettes.some(option=>option.id===saved)){
    const value=saved as Palette;
    setPalette(value);
    document.documentElement.dataset.newsisTheme=value;
   }
   const storedDisplay=localStorage.getItem(displayStorageKey);
   if(storedDisplay){
    const parsed=JSON.parse(storedDisplay) as Partial<DisplayOptions>;
    const value={help:parsed.help!==false,preview:parsed.preview!==false};
    setDisplay(value);
    applyDisplay(value);
   }
  }catch{}
 },[]);

 function choosePalette(value:Palette){
  setPalette(value);
  document.documentElement.dataset.newsisTheme=value;
  try{localStorage.setItem(storageKey,value)}catch{}
 }
 function chooseDisplay(key:keyof DisplayOptions,checked:boolean){
  const next={...display,[key]:checked};
  setDisplay(next);
  applyDisplay(next);
  try{localStorage.setItem(displayStorageKey,JSON.stringify(next))}catch{}
 }

 return <>
  <Button variant="bare" className="settings-button" aria-label={tr('打开设置','Open settings')} title={tr('设置','Settings')} onClick={()=>setOpen(true)}><Settings size={19} aria-hidden="true"/></Button>
  <Dialog open={open} onOpenChange={setOpen}>
   <DialogContent className="appearance-dialog sm:max-w-md" showCloseButton={false}>
    <Button variant="bare" className="appearance-close" aria-label={tr('关闭设置','Close settings')} onClick={()=>setOpen(false)}><X size={17} aria-hidden="true"/></Button>
    <DialogHeader>
     <DialogTitle>{tr('设置','Settings')}</DialogTitle>
     <DialogDescription>{tr('调整此浏览器中的主题配色和页面内容。','Personalize the theme and visible sections in this browser.')}</DialogDescription>
    </DialogHeader>
    <div className="appearance-section">
     <div><h3>{tr('主题配色','Theme color')}</h3><p>{tr('选择你喜欢的界面主色。','Choose the accent color you prefer.')}</p></div>
     <div className="palette-options" role="radiogroup" aria-label={tr('主题配色','Theme color')}>
      {palettes.map(option=><label className={`palette-option${palette===option.id?' selected':''}`} key={option.id}>
       <input type="radio" name="newsis-theme" value={option.id} checked={palette===option.id} onChange={()=>choosePalette(option.id)}/>
       <span className="palette-swatch" style={{backgroundColor:option.color}} aria-hidden="true"/>
       <span>{tr(option.nameZh,option.nameEn)}</span>
       {palette===option.id&&<Check size={15} aria-hidden="true"/>}
      </label>)}
     </div>
    </div>
    <div className="appearance-section">
     <div><h3>{tr('页面显示','Visible sections')}</h3><p>{tr('只隐藏辅助内容，主要选课功能仍可使用。','Choose which optional panels to show.')}</p></div>
     <div className="display-options">
      <label><span><strong>{tr('侧栏帮助卡片','Sidebar help card')}</strong><small>{tr('显示选课小指南入口','Show the registration guide shortcut')}</small></span><input type="checkbox" checked={display.help} onChange={e=>chooseDisplay('help',e.target.checked)}/></label>
      <label><span><strong>{tr('首页一周预览','Home schedule preview')}</strong><small>{tr('在首页显示当前计划的课表','Show the active plan schedule on Overview')}</small></span><input type="checkbox" checked={display.preview} onChange={e=>chooseDisplay('preview',e.target.checked)}/></label>
     </div>
    </div>
    <div className="appearance-section appearance-language">
     <div><h3>{tr('界面语言','Interface language')}</h3><p>{tr('随时切换中文或英文。','Switch between Chinese and English.')}</p></div>
     <LanguageSelect/>
    </div>
    <p className="appearance-note">{tr('设置会自动保存在此浏览器中。','Settings are saved automatically in this browser.')}</p>
   </DialogContent>
  </Dialog>
 </>;
}
