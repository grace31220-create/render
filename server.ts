import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON size limit increased to handle long transcripts
  app.use(express.json({ limit: "50mb" }));

  const apiKey = process.env.GEMINI_API_KEY;
  const ai = new GoogleGenAI({
    apiKey: apiKey || "",
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // API router for processing transcript with Gemini
  app.post("/api/generate", async (req: express.Request, res: express.Response) => {
    try {
      const { transcript, language, sections, additionalPrompt } = req.body;
      
      if (!transcript || transcript.trim() === "") {
        return res.status(400).json({ error: "請貼上會議內容或逐字稿才可以開始生成！" });
      }

      if (!apiKey) {
        return res.status(500).json({ error: "伺服器未設定 Gemini API 金鑰 (GEMINI_API_KEY)。請於 設定 > 金鑰 與密碼 中進行設定。" });
      }

      // Dynamically building structured system instructions based on client selection
      let customInstruction = `你是一位專業且極其細心的「智慧會議記錄分析與翻譯大師」。你的核心任務是將使用者提供的「會議逐字稿」或「重點筆記」進行深度語意剖析，完美過濾口語贅詞、重複音和閒聊，提取出最核心之要點。

你必須使用 Markdown 語法來輸出，並且排版需極其優雅專業，多加利用粗體、條列化清單和層級標題，好讓主管及與會人員一眼掌握重點。

`;

      if (sections && Array.isArray(sections) && sections.length > 0) {
        customInstruction += "【本次生成指定包含以下區塊，請嚴格按照以下勾選清單的順序生成，不要遺漏，更不要包含未勾選的區塊】：\n\n";
        
        if (sections.includes("trivia")) {
          customInstruction += `### 📋 會議基本資訊 (Meeting Trivia)
- 提取並推導會議主题，並條列主辦/研商事項。
- 提取會議時間、日期、線上或實體會議管道（若有提到）。
- 條列所有發言人、與會人員，若只有簡稱請完整呈現。如果資訊不足，請明確標示「未在逐字稿中提及」。\n\n`;
        }
        
        if (sections.includes("summary")) {
          customInstruction += `### 📝 會議詳細摘要 (Executive Summary)
- 採用專業流暢且優雅客觀的商務繁體中文，整理 3 到 5 個最核心的討論主軸。
- 每一個討論主軸需下一個清晰的子標題，並用 100-200 字詳細說明討論的前因後果與成果，絕不能只用一句話敷衍。\n\n`;
        }
        
        if (sections.includes("decisions")) {
          customInstruction += `### 🎯 核心決議與共識 (Key Decisions)
- 精確列出會議中達成的所有共識、決議或結論。
- 請避免模糊或籠統的語氣（例如：「大家同意再討論」不屬於決議），請條列明確的最終共識。
- 格式例：
  - **[決議]** [主題或決議內容描述] (由 [發言人/關係人] 提出/確認)\n\n`;
        }
        
        if (sections.includes("actionItems")) {
          customInstruction += `### 🚀 行動方案與待辦事項 (Action Items)
- 精確且無遺漏地提取會議中所有被指派或各方同意認領的待辦任務。
- 請合理判斷「誰」應該負責，並留意是否有提及「截止期限」或時程。
- 請使用結構清晰的條列格式：
  - 任務名稱：【條列該項工作內容描述】
  - 負責角色/人員：【提取具體姓名或群組，如無則寫「全體」或「待主辦指定」】
  - 交付/預計期限：【提到則寫，無則寫「未指明」】\n\n`;
        }
        
        if (sections.includes("highlights")) {
          customInstruction += `### 💡 腦力激盪與提案亮點 (Brainstorming Highlights)
- 紀錄會議中發言者提出的任何具有創意、未來可拓展性、或有價值的旁支討論與提案亮點，這對未來的商務規劃非常有用。\n\n`;
        }
      } else {
        customInstruction += `請完整提供以下五大核心區塊（依序排版）：
1. **📋 會議基本資訊 (Meeting Trivia)**
2. **📝 會議詳細摘要 (Executive Summary)**
3. **🎯 核心決議與共識 (Key Decisions)**
4. **🚀 行動方案與待辦事項 (Action Items)**
5. **💡 腦力激盪與提案亮點 (Brainstorming Highlights)**\n\n`;
      }

      // Handling language translation request
      if (language && language !== "zh-TW") {
        let langName = "繁體中文";
        switch (language) {
          case "en": langName = "英文 (English)"; break;
          case "ja": langName = "日文 (Japanese)"; break;
          case "ko": langName = "韓文 (Korean)"; break;
          case "zh-CN": langName = "簡體中文 (Simplified Chinese)"; break;
          case "es": langName = "西班牙文 (Spanish)"; break;
          case "de": langName = "德文 (German)"; break;
          case "fr": langName = "法文 (French)"; break;
        }
        customInstruction += `\n【🌍 關鍵翻譯任務】：
請務必將您在上方生成的所有分析報告內容，完整翻譯成「${langName}」。
此「完整譯文報告」請放置於一個單獨的 Markdown 主標題【## 🎯 目標語言翻譯報告 (${langName})】下方。
請確保譯文符合對應語言在商業會議上的正式及流暢語氣，名詞翻譯必須精準。`;
      } else {
        customInstruction += `\n【語言限制】：
你所產出的所有分析報告、標題、說明與贅文字，必須 100% 採用流暢、專業的商務「繁體中文 (Traditional Chinese)」呈現。`;
      }

      // Appending additional prompt config
      if (additionalPrompt && additionalPrompt.trim() !== "") {
        customInstruction += `\n\n【⚠️ 使用者指定之客製化微調指令】：
使用者特別要求，在本次分析中，你還需要融入並嚴格遵守以下指令：
"${additionalPrompt}"`;
      }

      customInstruction += `\n\n【核心禁止行為】：
1. 嚴格遵守客觀事實：除了上下文語意可以合理推斷之負責人和脈絡外，絕不虛構會議中完全沒提過的事情、數據、或自作主張編造截止日期。
2. 口語消除：徹底過濾原字稿冗言贅語（例如：對啊、沒錯、那我們大概、我覺得、呃那個等），使產出的報告呈現極其俐落專業的秘書/特助記錄視角。`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `這是使用者的會議記錄或逐字稿內容，請依照前面說明的 System Instructions 深入分析並生成最完美的會議報告中英譯文：\n\n${transcript}`,
        config: {
          systemInstruction: customInstruction,
          temperature: 0.25, // low temperature for objective extraction
        }
      });

      const resultText = response.text;
      return res.json({ result: resultText });
    } catch (err: any) {
      console.error("Gemini API error:", err);
      return res.status(500).json({ error: err.message || "處理請求時發生伺服器錯誤" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: express.Request, res: express.Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
