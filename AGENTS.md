<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## 自動提交與推送至 GitHub

每次完成實質變更後，自動提交本次任務的變更。**每筆本機提交成功後，立即推送至 [fengbroaiappwrite](https://github.com/goldshoot0720/fengbroaiappwrite) 的 `main` 分支（`origin/main`）**，無須等使用者再次要求。

依照 [Git 自動提交流程](docs/agents/git-auto-ship.md) 檢查變更，確認目前位於 `main` 分支且 `origin` 指向上述儲存庫。

- 工作目錄只有本次任務的變更時，執行 `node scripts/auto-ship.mjs "type(scope): summary"`，一次完成提交與推送。
- 若有其他變更，只暫存並提交本次任務的內容。提交成功後立即執行 `git push origin main`。

推送後核對遠端 `main` 與本機 `HEAD` 的提交雜湊，回報提交雜湊與推送結果。

## 介面設計參考

新建網頁、改版既有介面或檢視 UI 設計時，自動讀取本機的 Hallmark 技能（`~/.agents/skills/hallmark/SKILL.md`），作為設計與驗收參考。依任務範圍及專案既有設計系統，檢查視覺層級、主要操作、桌面與手機排版，以及觸控和鍵盤操作。[Hallmark 來源](https://github.com/Nutlope/hallmark)

## 工程技能參考

規劃需求、撰寫規格、實作、除錯、測試、重構或審查變更時，依任務自動選讀 `~/.agents/skills/<技能名稱>/SKILL.md`。例如追查故障用 `diagnosing-bugs`，審查變更用 `code-review`。需要確認適用情境或本機缺少技能時，查閱 [AI Hero 技能目錄](https://www.aihero.dev/skills)。
