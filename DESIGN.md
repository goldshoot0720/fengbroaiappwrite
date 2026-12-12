---
name: 鋒兄 AI Appwrite
description: 家庭控制台的介面設計規格
colors:
  primary: "#234d60"
  primary-ink: "#ffffff"
  signal: "#f3bc60"
  signal-ink: "#302211"
  deck: "#182b36"
  background: "#edf1f3"
  card: "#fcfdfd"
  border: "#c8d4da"
typography:
  headline:
    fontSize: "clamp(1.65rem, 2.8vw, 2.5rem)"
    fontWeight: 650
    lineHeight: 1.18
  body:
    fontSize: "1rem"
    lineHeight: 1.65
  label:
    fontSize: "0.9375rem"
    lineHeight: "1.4rem"
rounded:
  control: "0.5rem"
  panel: "0.75rem"
spacing:
  stack: "1rem"
  panel: "1.25rem"
  panel-wide: "2rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-ink}"
    rounded: "{rounded.control}"
    height: "2.5rem"
  button-secondary:
    rounded: "{rounded.control}"
    height: "2.5rem"
  button-outline:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.control}"
  button-destructive:
    textColor: "{colors.primary-ink}"
    rounded: "{rounded.control}"
  button-ghost:
    rounded: "{rounded.control}"
  button-link:
    textColor: "{colors.primary}"
  status-badge:
    rounded: "9999px"
    padding: "0.125rem 0.5rem"
  input:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.control}"
    height: "2.5rem"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.panel}"
  nav-current:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.signal-ink}"
---

# 鋒兄 AI Appwrite 設計系統

## Overview

**Creative North Star: "家庭控制台"**

鋒兄的首頁、管理模組與媒體工具共用同一個工作區。深色導覽標示位置，頁首交代目前工作，表單、表格與任務狀態依操作順序排列。

**Key Characteristics:**

- 桌機和平板共用雙層頂端導覽，手機保留底部快捷列
- 明暗主題共用語意色彩
- 表格、進度與計數使用等寬數字

## Colors

深藍綠用於主要操作，琥珀色標示目前選單與轉檔按鈕。日間工作區採冷灰底與近白面板。夜間模式透過同一組語意變數切換為深色面板與淺藍按鈕。石墨藍導覽列在兩種模式都保留淺色文字。成功、警告與錯誤使用獨立狀態色並附文字。

## Typography

模組名稱是頁面主標題，字級隨視窗寬度調整。中文利用平衡換行，說明文字與控制項標籤採用較小的文字層級。表格數字、百分比採等寬數字，網址與技術記錄採等寬字體。

## Layout

桌機與平板（768px 起）將主分類、模組搜尋和顯示設定放在頂欄。子選單在第二列，可橫向捲動，選取項目保持可見。內容區寬度上限為 1680px。手機將主要目的地放在底部，其他模組由選單開啟。標題、欄位與操作可在窄螢幕換行。切換精簡密度會縮小卡片留白和列距。

## Elevation & Depth

工作區以表面明度與細邊框區分層次。卡片使用淺陰影，底部固定導覽有朝上的陰影，讓捲動內容的邊緣容易辨認。

## Shapes

按鈕與輸入欄使用相同的圓角尺度。卡片稍大，表格以橫線分列。連續操作按鈕可並排，窄畫面允許換行。

## Components

- **頁首**在主標題左側放置與模組選單一致的圖標，下方加分隔線，將相關操作放在同列尾端或手機版標題下方。
- **主要與次要按鈕**分別使用實心與描邊表面，鍵盤焦點以可見外框標示。刪除操作使用危險狀態色。
- **表單與資料卡**沿用頁面主題的輸入邊框、面板與文字色。錯誤欄位以危險狀態色加強邊框。
- **轉檔工具**在寬螢幕將來源與輸出並列，窄螢幕改為上下排列。頁面捲動位置與下載進度各有文字標示。

**The Progress Rule.** 保留進度狀態的可見位置，將技術記錄收在可展開區域。
