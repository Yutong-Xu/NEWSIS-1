"use client";

/**
 * Start screen — a one-time choice, not a login.
 * Fresh: the guided newcomer experience with an empty slate.
 * Preset: pick a persona and enter a workspace already in progress.
 */
import { ArrowRight, GraduationCap, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveVisitor } from "@/lib/persona";
import { useLanguage } from "./language";

export function Onboarding({ onDone }: { onDone: () => void }) {
  const en = useLanguage() === "en";
  const tr = (zh: string, english: string) => (en ? english : zh);


  return (
    <div className="login-shell">
      <div className="login-card onboarding-card">
        <div className="brand" style={{ pointerEvents: "none" }}>
          <span className="university-crest">
            <img src="./cuhk-shenzhen-logo.png" alt={en ? "CUHK-Shenzhen crest" : "香港中文大学（深圳）校徽"} width={348} height={50} />
          </span>
          <span className="onb-brand-text"><span className="onb-brand-title">New <b>SIS</b></span><small>{tr("学生信息系统", "Student Information System")}</small></span>
        </div>
        <h1>{tr("你想怎样开始？", "How would you like to start?")}</h1>
        <div className="onboarding-options">
          <button
            type="button"
            className="onboarding-option"
            onClick={() => { saveVisitor({ mode: "preset", template: 0 }); onDone(); }}
          >
            <Zap size={28} aria-hidden="true" />
            <strong>{tr("进入工作台", "Enter workspace")}</strong>
            <span>{tr("以大三计算机科学学生林语晴的视角，直接进入已有进度的选课工作台。", "Enter the course-registration workspace as Yuqing LIN, a third-year CS student with work in progress.")}</span>
          </button>
          <button
            type="button"
            className="onboarding-option onboarding-preset"
            onClick={() => { saveVisitor({ mode: "fresh", template: 0 }); onDone(); }}
          >
            <GraduationCap size={28} aria-hidden="true" />
            <strong>{tr("全新体验", "Start fresh")}</strong>
            <span>{tr("以新生身份完整体验选课流程，从空白计划开始。", "Experience the full registration journey as a newcomer, starting with an empty plan.")}</span>
            <em>{tr("包含新手引导", "Includes the guided tour")}</em>
          </button>
        </div>
        <p className="onboarding-note">{tr("所有数据仅保存在当前浏览器中，与任何真实系统无关。", "All data stays in this browser and is unrelated to any real system.")}</p>
      </div>
    </div>
  );
}
