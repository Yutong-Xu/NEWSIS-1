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

export function AppearanceSettings(){
 const en=useLanguage()==='en';
 const tr=(zh:string,english:string)=>en?english:zh;
 const [open,setOpen]=useState(false);
 const [palette,setPalette]=useState<Palette>('violet');

 useEffect(()=>{
  try{
   const saved=localStorage.getItem(storageKey);
   if(palettes.some(option=>option.id===saved)){
    const value=saved as Palette;
    setPalette(value);
    document.documentElement.dataset.newsisTheme=value;
   }
  }catch{}
 },[]);

 function choosePalette(value:Palette){
  setPalette(value);
  document.documentElement.dataset.newsisTheme=value;
  try{localStorage.setItem(storageKey,value)}catch{}
 }

 return <>
  <Button variant="bare" className="settings-button" aria-label={tr('打开设置','Open settings')} title={tr('设置','Settings')} onClick={()=>setOpen(true)}><Settings size={19} aria-hidden="true"/></Button>
  <Dialog open={open} onOpenChange={setOpen}>
   <DialogContent className="appearance-dialog sm:max-w-md" showCloseButton={false}>
    <Button variant="bare" className="appearance-close" aria-label={tr('关闭设置','Close settings')} onClick={()=>setOpen(false)}><X size={17} aria-hidden="true"/></Button>
    <DialogHeader>
     <DialogTitle>{tr('设置','Settings')}</DialogTitle>
     <DialogDescription>{tr('调整此浏览器中的界面外观与语言。','Personalize the appearance and language in this browser.')}</DialogDescription>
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
    <div className="appearance-section appearance-language">
     <div><h3>{tr('界面语言','Interface language')}</h3><p>{tr('随时切换中文或英文。','Switch between Chinese and English.')}</p></div>
     <LanguageSelect/>
    </div>
    <p className="appearance-note">{tr('设置会自动保存在此浏览器中。','Settings are saved automatically in this browser.')}</p>
   </DialogContent>
  </Dialog>
 </>;
}
