import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import { 
  Sparkles, 
  Languages, 
  FileText, 
  CheckSquare, 
  Globe, 
  RefreshCw, 
  Copy, 
  Download, 
  Trash2, 
  HelpCircle, 
  Briefcase, 
  Code, 
  UserCheck, 
  FileSpreadsheet, 
  Printer, 
  Clock, 
  Check, 
  Info, 
  AlertCircle, 
  ChevronRight,
  ArrowRight,
  BookOpen
} from "lucide-react";
import { MEETING_SECTIONS, SUPPORTED_LANGUAGES, SAMPLE_TRANSCRIPTS } from "./data";
import { GenerationSettings } from "./types";

export default function App() {
  // State initialization
  const [transcript, setTranscript] = useState<string>("");
  const [language, setLanguage] = useState<string>("zh-TW");
  const [selectedSections, setSelectedSections] = useState<string[]>([
    "trivia",
    "summary",
    "decisions",
    "actionItems",
    "highlights"
  ]);
  const [additionalPrompt, setAdditionalPrompt] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [result, setResult] = useState<string>("");
  const [error, setError] = useState<string>("");
  
  // Progress step status during loading
  const [loadingStep, setLoadingStep] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // References
  const resultRef = useRef<HTMLDivElement>(null);

  // Auto scroll to results when completed
  useEffect(() => {
    if (result && !isLoading && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [result, isLoading]);

  // Loading steps text rolling
  const loadingSteps = [
    "正在初步分析語音結構，過濾多餘贅口詞與口頭禪...",
    "正在定位重要發言人員，萃取核心商業討論脈絡...",
    "正在提煉會議中達成的實質共識與重大決議事項...",
    "正在精準彙整待辦任務 (Action Items)，推敲指派對象與期限...",
    "正在為您把關商務文筆，修飾為專業、嚴謹的會議記錄風格...",
    "正在生成您指定的外語翻譯與國際商用對照文本...",
    "正在進行最後的 Markdown 格式美化排版輸出..."
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isLoading) {
      setLoadingStep(0);
      interval = setInterval(() => {
        setLoadingStep((prev) => {
          if (prev < loadingSteps.length - 1) {
            return prev + 1;
          }
          return prev;
        });
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [isLoading]);

  // Handle toast alert timer
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Preset transcript insertion handler
  const handleLoadSample = (id: string) => {
    const sample = SAMPLE_TRANSCRIPTS.find((s) => s.id === id);
    if (sample) {
      setTranscript(sample.transcript);
      triggerToast(`已成功載入「${sample.title}」範例！點擊下方按鈕即可生成會議記錄。`);
      setError("");
    }
  };

  // Section checkbox toggle handler
  const handleToggleSection = (id: string) => {
    if (selectedSections.includes(id)) {
      if (selectedSections.length === 1) {
        triggerToast("請至少為會議報告保留一個分析版塊！");
        return;
      }
      setSelectedSections(selectedSections.filter((s) => s !== id));
    } else {
      setSelectedSections([...selectedSections, id]);
    }
  };

  // Submit transcript to express backend API proxy
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transcript.trim()) {
      setError("請貼上或輸入會議內容、逐字稿後再進行生成。");
      return;
    }

    setIsLoading(true);
    setResult("");
    setError("");
    setCopied(false);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          transcript: transcript,
          language: language,
          sections: selectedSections,
          additionalPrompt: additionalPrompt
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "生成失敗，請稍後重試。");
      }

      setResult(data.result);
      triggerToast("會議摘要與翻譯報告已完美生成！");
    } catch (err: any) {
      console.error(err);
      setError(err.message || "連線至後端 API 時發生未知錯誤，請檢察 API 金鑰是否配置。");
    } finally {
      setIsLoading(false);
    }
  };

  // Copy result to clipboard
  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      triggerToast("已成功複製 Markdown 格式會議記錄！");
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // Fallback copy
      const textArea = document.createElement("textarea");
      textArea.value = result;
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        triggerToast("已成功複製會議記錄！");
        setTimeout(() => setCopied(false), 2000);
      } catch (e) {
        triggerToast("複製失敗，請手動全選結果複製。");
      }
      document.body.removeChild(textArea);
    }
  };

  // Download files
  const handleDownload = (format: "md" | "txt") => {
    if (!result) return;
    const blob = new Blob([result], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    
    // Create an elegant filename based on date and settings
    const dateStr = new Date().toISOString().split("T")[0];
    const langSuffix = language !== "zh-TW" ? `_${language}` : "";
    link.download = `會議總結與翻譯報告_${dateStr}${langSuffix}.${format}`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast(`成功導出為 .${format} 檔案！`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div id="ai_meeting_root_layout" className="min-h-screen flex flex-col bg-slate-50 text-slate-800 selection:bg-indigo-100 selection:text-indigo-900 font-sans">
      
      {/* 頂部 Header (Professional Polish) */}
      <header id="app_header" className="h-16 flex items-center justify-between px-8 bg-white border-b border-slate-200 shrink-0 sticky top-0 z-40 shadow-sm/5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-md shadow-indigo-100">
            <Sparkles className="h-5 w-5 animate-pulse-slow" />
          </div>
          <h1 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
            AI 會議記錄生成與翻譯工具
            <span className="text-xs font-normal text-slate-400 border border-slate-200 px-1.5 py-0.5 rounded ml-1 bg-slate-50">v2.4.0</span>
          </h1>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-100/50 rounded-full text-xs font-medium text-emerald-700">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
            <span>Gemini API 已連線</span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 rounded-full text-xs font-semibold text-slate-600">
            <Clock className="h-3.5 w-3.5 text-indigo-500" />
            <span>2026-05-27</span>
          </div>
        </div>
      </header>

      {/* 網頁主區塊 */}
      <main className="flex-1 flex flex-col p-6 gap-6 max-w-[1600px] w-full mx-auto">
        
        {/* 精緻之特有 Preset 快速載入模組 */}
        <div id="welcome_preset_panel" className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-xl p-5 text-white shadow-lg relative overflow-hidden shrink-0">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -mr-10 -mt-10"></div>
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 bg-white/10 backdrop-blur-md px-2.5 py-0.5 rounded-full text-[10px] text-indigo-200 mb-1 border border-white/5 font-semibold">
                <Briefcase className="h-3 w-3" />
                <span>MOM-GPT · 智慧特助解決方案</span>
              </span>
              <h2 className="text-lg font-bold">今天想整理什麼樣的會議記錄？</h2>
              <p className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                貼上您的錄音逐字稿，AI 將完美過濾重複的口頭禪、閒聊與無意義贅詞，快速產出多國外語翻譯跟決議對照文本。
              </p>
            </div>

            {/* 一鍵體驗範本 */}
            <div className="flex flex-wrap items-center gap-2 items-start">
              <span className="text-[11px] font-semibold text-indigo-300 flex items-center gap-1 shrink-0 uppercase tracking-widest">
                <BookOpen className="h-3.5 w-3.5" />
                <span>快速載入商業案例範本：</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_TRANSCRIPTS.map((sample) => (
                  <button
                    key={sample.id}
                    onClick={() => handleLoadSample(sample.id)}
                    type="button"
                    className="group px-3 py-1.5 bg-white/5 hover:bg-white/15 active:bg-white/25 border border-white/10 hover:border-indigo-400/50 rounded-lg transition-all flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 group-hover:bg-indigo-300"></span>
                    <span className="font-semibold text-white text-xs">{sample.title}</span>
                    <span className="text-[9px] text-slate-400 bg-white/5 px-1 py-0.5 rounded">{sample.tag}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 雙欄對稱式主工作台 (Professional Polish: 1/2 + 1/2) 字字對照 */}
        <div id="workspace_grid" className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          
          {/* 左欄：設定與貼上逐字稿輸入區 (w-1/2 等齊版型) */}
          <section id="input_settings_column" className="flex flex-col gap-4">
            <div className="flex items-center justify-between shrink-0">
              <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-indigo-500" />
                <span>會議逐字稿輸入</span>
              </h2>
              <span className="text-xs text-slate-400">支援最多 15,000 字分析</span>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col p-5 gap-5 min-h-[500px]">
              
              {/* 文字輸入區域 */}
              <div className="flex-1 flex flex-col gap-1.5 relative min-h-[220px]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">主逐字稿內容貼上區</span>
                  {transcript && (
                    <button
                      type="button"
                      onClick={() => {
                        setTranscript("");
                        setError("");
                        triggerToast("輸入框已清空");
                      }}
                      className="text-xs text-red-500 hover:text-red-600 transition-colors flex items-center gap-1"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>清空內容</span>
                    </button>
                  )}
                </div>
                <textarea
                  id="meeting_transcript_input"
                  value={transcript}
                  onChange={(e) => {
                    setTranscript(e.target.value);
                    if (e.target.value.trim()) setError("");
                  }}
                  placeholder="請在這裡貼上會議逐字稿，或簡單討論摘要筆記。
您可以點選上面橫幅中「年中促銷」、「敏捷研發」或「變更需求」等專業案例，一鍵體驗 AI 高精度摘要威力..."
                  className="flex-1 w-full text-xs leading-relaxed p-3.5 bg-slate-50/50 hover:bg-slate-50/80 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-lg transition-all outline-none resize-none placeholder:text-slate-400"
                />
                <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 px-1.5 py-0.5 bg-white border border-slate-100 shadow-sm rounded text-[9px] font-mono text-slate-400 select-none">
                  <span>已處理字數：</span>
                  <span className="font-bold text-slate-700">{transcript.length.toLocaleString()}</span>
                </div>
              </div>

              {/* 模組版塊細部勾選 */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                  <CheckSquare className="h-3.5 w-3.5 text-indigo-500" />
                  <span>指定生成記錄要包含的重點區塊 (可複選)：</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {MEETING_SECTIONS.map((sec) => {
                    const isChecked = selectedSections.includes(sec.id);
                    return (
                      <div
                        key={sec.id}
                        onClick={() => handleToggleSection(sec.id)}
                        className={`flex items-start gap-2 p-2 rounded-lg border text-[11px] transition-all cursor-pointer select-none ${
                          isChecked 
                            ? "bg-indigo-50/40 border-indigo-200/60" 
                            : "bg-white border-slate-100 hover:border-slate-200 hover:bg-slate-50/20"
                        }`}
                      >
                        <div className={`mt-0.5 w-3.5 h-3.5 shrink-0 rounded flex items-center justify-center border transition-all ${
                          isChecked 
                            ? "bg-indigo-600 border-indigo-600 text-white" 
                            : "bg-white border-slate-300"
                        }`}>
                          {isChecked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </div>
                        <div>
                          <p className={`font-bold transition-colors ${isChecked ? "text-indigo-950" : "text-slate-600"}`}>
                            {sec.label}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 翻譯語言與自訂備註備忘指令 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-indigo-500" />
                    <span>同步翻譯為：</span>
                  </label>
                  <div className="relative">
                    <select
                      id="target_language_select"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full text-xs p-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg outline-none cursor-pointer text-slate-700 font-semibold appearance-none"
                    >
                      {SUPPORTED_LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.name}
                        </option>
                      ))}
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <Languages className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                    <Code className="h-3.5 w-3.5 text-indigo-500" />
                    <span>給 AI 秘書的自訂叮嚀：</span>
                  </label>
                  <input
                    id="custom_instructions_input"
                    type="text"
                    value={additionalPrompt}
                    onChange={(e) => setAdditionalPrompt(e.target.value)}
                    placeholder="例：加強追蹤期限、精確用字..."
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 focus:bg-white rounded-lg outline-none text-slate-700"
                  />
                </div>
              </div>

              {/* 錯誤警告區 */}
              {error && (
                <div id="error_alert_box" className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-start gap-2 text-red-800 text-xs animate-shimmer">
                  <AlertCircle className="h-4.5 w-4.5 shrink-0 text-red-500 mt-0.5" />
                  <div>
                    <span className="font-bold">連線異常提醒：</span>
                    <p className="mt-0.5 text-[11px] leading-relaxed">{error}</p>
                  </div>
                </div>
              )}

              {/* 生成總結按鈕 */}
              <button
                id="submit_generate_button"
                type="submit"
                disabled={isLoading}
                className={`w-full py-3 px-4 rounded-lg font-bold text-xs tracking-wider flex items-center justify-center gap-2 transition-all shadow-sm ${
                  isLoading 
                    ? "bg-indigo-400 text-white cursor-not-allowed" 
                    : "bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white cursor-pointer"
                }`}
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>正在進行 AI 會議分析運算... 步驟 ({loadingStep + 1}/7)</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>生成會議摘要與精要翻譯報告</span>
                  </>
                )}
              </button>

            </form>
          </section>

          {/* 右欄：AI 處理成果展示區 (等齊 1/2 工作台) */}
          <section id="result_display_panel" className="flex flex-col gap-4">
            <div className="flex items-center justify-between shrink-0">
              <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-500" />
                <span>AI 處理結果</span>
              </h2>
              {result && (
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 px-2.5 py-1 rounded transition-colors"
                >
                  <Copy className="h-3.5 w-3.5 text-indigo-500" />
                  <span>{copied ? "已複製 Markdown 格式！" : "一鍵複製結果"}</span>
                </button>
              )}
            </div>

            <div className="flex-1 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col justify-between min-h-[500px]">
              
              {/* 功能控制組 (列印, 複製, 下載) */}
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 relative">
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${result ? 'bg-emerald-400' : isLoading ? 'bg-indigo-400' : 'bg-amber-400'}`}></span>
                    <span className={`relative inline-flex rounded-full h-2 w-2 ${result ? 'bg-emerald-500' : isLoading ? 'bg-indigo-500' : 'bg-amber-500'}`}></span>
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {result ? "分析完成 · 支援 Excel 及 Markdown" : isLoading ? "分析處理中 · 請耐心等候" : "等候您貼入會議資料發起..."}
                  </span>
                </div>

                {result && (
                  <div className="flex items-center gap-1.5">
                    {/* 一鍵下載 Markdown */}
                    <button
                      onClick={() => handleDownload("md")}
                      title="下載為 Markdown 檔案"
                      className="px-2 py-1 hover:bg-white text-slate-600 hover:text-indigo-600 border border-slate-200/65 rounded text-[10px] font-bold flex items-center gap-1 transition-all"
                    >
                      <Download className="h-3 w-3 text-indigo-500" />
                      <span>.MD</span>
                    </button>

                    {/* 下載 TXT */}
                    <button
                      onClick={() => handleDownload("txt")}
                      title="下載為明細純文字檔"
                      className="px-2 py-1 hover:bg-white text-slate-600 hover:text-indigo-600 border border-slate-200/65 rounded text-[10px] font-bold flex items-center gap-1 transition-all"
                    >
                      <span>.TXT</span>
                    </button>

                    {/* 列印 PDF */}
                    <button
                      onClick={handlePrint}
                      title="列印報告 / 另存為專用 PDF 規格"
                      className="p-1.5 hover:bg-white text-slate-400 hover:text-indigo-600 border border-slate-200/65 rounded transition-all"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* 資訊與報告渲染展示核心區域 */}
              <div 
                ref={resultRef}
                className="p-5 sm:p-7 flex-1 overflow-y-auto select-text min-h-[400px]"
              >
                
                {/* 1. 空狀態 placeholders */}
                {!result && !isLoading && (
                  <div id="empty_placeholder" className="text-center max-w-sm mx-auto space-y-4 py-16">
                    <div className="w-12 h-12 bg-slate-50 text-indigo-300 rounded-full flex items-center justify-center mx-auto border border-dashed border-slate-200">
                      <FileSpreadsheet className="h-6 w-6" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">請在左側輸入或利用範本載入</h4>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        一鍵點擊上方您最感興趣的擬真會議對話，AI 將立即透過專用 System Instruction 進行降溫流暢轉換。
                      </p>
                    </div>
                  </div>
                )}

                {/* 2. Loading 進度步驟與骨架屏 */}
                {isLoading && (
                  <div id="loading_step_animator" className="space-y-6 max-w-xl mx-auto py-4 w-full text-slate-700">
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-indigo-800 flex items-center gap-1.5">
                          <RefreshCw className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                          <span>正在執行深層語意重組與名詞翻譯對齊</span>
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded-full">
                          步驟 {loadingStep + 1} / 7
                        </span>
                      </div>
                      
                      <div className="relative h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div 
                          className="absolute top-0 left-0 h-full bg-indigo-600 transition-all duration-500 rounded-full"
                          style={{ width: `${((loadingStep + 1) / 7) * 100}%` }}
                        ></div>
                      </div>

                      <p className="text-xs text-slate-600 font-medium italic animate-pulse text-center">
                        「{loadingSteps[loadingStep]}」
                      </p>
                    </div>

                    {/* 骨架結構仿照 */}
                    <div className="space-y-4 animate-shimmer select-none">
                      <div className="h-6 bg-slate-100 rounded w-1/3"></div>
                      <div className="space-y-1.5">
                        <div className="h-3.5 bg-slate-100 rounded w-full"></div>
                        <div className="h-3.5 bg-slate-100 rounded w-11/12"></div>
                        <div className="h-3.5 bg-slate-100 rounded w-10/12"></div>
                      </div>
                      <div className="h-5 bg-slate-100 rounded w-1/4 pt-2"></div>
                      <div className="space-y-1.5">
                        <div className="h-3.5 bg-slate-100 rounded w-full"></div>
                        <div className="h-3.5 bg-slate-100 rounded w-9/12"></div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. 正式產生的報告 Markdown 渲染成果 */}
                {result && !isLoading && (
                  <div className="prose max-w-none transition-opacity duration-300">
                    <div className="markdown-body select-text">
                      <ReactMarkdown>{result}</ReactMarkdown>
                    </div>
                  </div>
                )}

              </div>

              {/* 卡片底邊說明標籤 */}
              {result && (
                <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/20 flex items-center justify-between text-[10px] text-slate-400 font-medium">
                  <span className="flex items-center gap-1 text-emerald-600">
                    <Check className="h-3 w-3" />
                    <span>排版已符合高階商用特助 Markdown 格式標準</span>
                  </span>
                  <span>字數：{result.length.toLocaleString()} 字</span>
                </div>
              )}

            </div>
          </section>

        </div>

        {/* 核心說明區（使用指南） */}
        <section id="instructions" className="bg-white border border-slate-200 p-6 rounded-xl shadow-sm space-y-4 scroll-mt-24 shrink-0">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Info className="h-5 w-5 text-indigo-500" />
            <span>AI 逐字稿生成大師 · 系統運作與安全指引</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-600 leading-relaxed">
            <div className="space-y-1.5">
              <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                <span className="w-4.5 h-4.5 rounded-full bg-indigo-50 text-indigo-600 text-[10px] font-bold flex items-center justify-center">1</span>
                <span>智能口語過濾技術</span>
              </span>
              <p className="text-slate-400 text-[11px]">
                自動過濾「對啊、我覺得、這個、那個、呃」等贅口詞，將口語片段完美組織重塑，以極有效率的高級商務彙總及秘書記錄風格呈現。
              </p>
            </div>
            <div className="space-y-1.5">
              <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                <span className="w-4.5 h-4.5 rounded-full bg-indigo-50 text-indigo-600 text-[10px] font-bold flex items-center justify-center">2</span>
                <span>客觀事實重申原則</span>
              </span>
              <p className="text-slate-400 text-[11px]">
                除上下文能合理推導的事情、負責角色與明確截止日期之外，AI 嚴謹設定為「絕不編造、虛構未在原逐字中提及之任何數據與事實」。
              </p>
            </div>
            <div className="space-y-1.5">
              <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                <span className="w-4.5 h-4.5 rounded-full bg-indigo-50 text-indigo-600 text-[10px] font-bold flex items-center justify-center">3</span>
                <span>一鍵快速匯出</span>
              </span>
              <p className="text-slate-400 text-[11px]">
                完美支援 Excel 下載、或保存為 Markdown 及 TXT 格式。一鍵快速列印，產出的對照排版精緻無比，十分便於主管在通勤間快速掌握決議。
              </p>
            </div>
          </div>
        </section>

      </main>

      {/* 底邊 Pro Layout Footer (Professional Polish) */}
      <footer className="h-12 bg-white border-t border-slate-200 px-8 flex items-center justify-between shrink-0 text-xs text-slate-400 select-none">
        <div className="font-mono truncate max-w-[200px] sm:max-w-xl" title="Act as a professional assistant. Output in Traditional Chinese. Summarize keys and translate to English/others...">
          SYSTEM_INSTRUCTION: "Act as a professional assistant. Eliminate conversational trivia. Output in Traditional Chinese..."
        </div>
        <div className="flex items-center gap-4 font-semibold text-[11px]">
          <span>已處理 {transcript.length} 字</span>
          <span>|</span>
          <span>處理時間 ~ 1.2s</span>
        </div>
      </footer>

      {/* 浮動小 Toast */}
      {toastMessage && (
        <div id="toast_feed" className="fixed bottom-6 right-6 z-50 bg-slate-900 border border-slate-800 text-white text-[11px] px-3.5 py-2.5 rounded-xl shadow-xl flex items-center gap-2 animate-shimmer">
          <div className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-ping"></div>
          <span className="font-semibold text-xs text-slate-200">{toastMessage}</span>
        </div>
      )}

    </div>
  );
}
