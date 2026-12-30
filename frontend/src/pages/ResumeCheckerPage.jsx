import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClipboardPasteIcon,
  CopyIcon,
  DownloadIcon,
  FileSearchIcon,
  FileTextIcon,
  FileUpIcon,
  Loader2Icon,
  RotateCcwIcon,
  ScanSearchIcon,
  ShieldAlertIcon,
  SparklesIcon,
  TargetIcon,
} from "lucide-react";
import Navbar from "../components/Navbar";
import FormattedMessage from "../components/FormattedMessage";
import { aiApi } from "../api/ai";

const starterJob = `Frontend Developer

We are hiring a frontend developer with experience in React, modern JavaScript, reusable component systems, API integration, performance optimization, and collaboration with designers and backend engineers.

Preferred:
- TypeScript
- Testing experience
- Metrics-driven impact
- Experience improving accessibility and user experience`;

const extractScore = (text = "") => {
  const clean = text.replace(/[*_`]/g, "");
  const match =
    clean.match(/match score\s*:?\s*\n?\s*([0-9]{1,3})/i) ||
    clean.match(/\b([0-9]{1,3})\s*\/\s*100\b/);
  if (!match) return null;
  const score = Number(match[1]);
  if (Number.isNaN(score)) return null;
  return Math.max(0, Math.min(100, score));
};

const extractSectionScores = (text = "") => {
  const clean = text.replace(/[*_`]/g, "");
  const skillsMatch = clean.match(/skills match\s*:\s*([0-9]{1,3})/i);
  const experienceMatch = clean.match(/experience signals\s*:\s*([0-9]{1,3})/i);
  const keywordMatch = clean.match(/keyword coverage\s*:\s*([0-9]{1,3})/i);

  if (!skillsMatch && !experienceMatch && !keywordMatch) return null;

  const clamp = (val) => (val ? Math.max(0, Math.min(100, Number(val))) : null);
  return {
    skills: clamp(skillsMatch?.[1]),
    experience: clamp(experienceMatch?.[1]),
    keywordCoverage: clamp(keywordMatch?.[1]),
  };
};

const getProviderTone = (provider) => {
  const normalized = (provider || "").toLowerCase();
  if (normalized === "gemini" || normalized === "openai" || normalized === "ollama") {
    return "border-emerald-400/30 bg-emerald-400/12 text-emerald-200";
  }

  if (normalized === "scanning" || normalized === "connecting") {
    return "border-cyan-300/30 bg-cyan-300/12 text-cyan-100";
  }

  if (normalized === "local") {
    return "border-amber-300/30 bg-amber-300/12 text-amber-100";
  }

  if (normalized === "error") {
    return "border-rose-400/30 bg-rose-400/12 text-rose-200";
  }

  return "border-white/12 bg-white/6 text-white/78";
};

const wrapPdfLine = (line, maxChars = 88) => {
  if (!line) return [""];
  const words = line.split(/\s+/);
  const lines = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
      continue;
    }

    current = next;
  }

  if (current) {
    lines.push(current);
  }

  return lines.length ? lines : [line.slice(0, maxChars)];
};

const escapePdfText = (value = "") =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[^\x20-\x7E]/g, " ");

const buildFeedbackPdfBlob = ({ analysis, score, targetRole, resumeName, sectionScores }) => {
  const headerLines = [
    "Talent IQ Resume Feedback",
    targetRole ? `Target Role: ${targetRole}` : "Target Role: -",
    resumeName ? `Resume Source: ${resumeName}` : "Resume Source: Pasted Text",
    `Match Score: ${score ?? "--"}/100`,
  ];

  const scoreLines = sectionScores
    ? [
        `Skills Match: ${sectionScores.skills ?? "--"}/100`,
        `Experience Signals: ${sectionScores.experience ?? "--"}/100`,
        `Keyword Coverage: ${sectionScores.keywordCoverage ?? "--"}/100`,
      ]
    : [];

  const bodyLines = analysis
    .split(/\r?\n/)
    .flatMap((line) => wrapPdfLine(line.trim()))
    .filter((line, index, array) => line || (index > 0 && array[index - 1] !== ""));

  const allLines = [...headerLines, "", ...scoreLines, ...(scoreLines.length ? [""] : []), ...bodyLines];
  const linesPerPage = 44;
  const pages = [];

  for (let i = 0; i < allLines.length; i += linesPerPage) {
    pages.push(allLines.slice(i, i + linesPerPage));
  }

  const objects = [];
  const addObject = (content) => {
    objects.push(content);
    return objects.length;
  };

  const fontId = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const pageIds = [];
  const contentIds = [];

  for (const pageLines of pages) {
    let y = 780;
    const commands = ["BT", "/F1 11 Tf", "14 TL"];

    for (const line of pageLines) {
      commands.push(`1 0 0 1 48 ${y} Tm (${escapePdfText(line)}) Tj`);
      y -= 14;
    }

    commands.push("ET");
    const stream = commands.join("\n");
    const contentId = addObject(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    contentIds.push(contentId);
    pageIds.push(addObject(""));
  }

  const pagesId = addObject("");

  pageIds.forEach((pageId, index) => {
    objects[pageId - 1] = `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentIds[index]} 0 R >>`;
  });

  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  const catalogId = addObject(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const offsets = [0];

  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";

  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
};

const isSupportedResumeFile = (file) => {
  if (!file) return false;
  const name = (file.name || "").toLowerCase();
  const type = (file.type || "").toLowerCase();
  return (
    type === "application/pdf" ||
    name.endsWith(".pdf") ||
    type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    name.endsWith(".docx") ||
    type === "text/plain" ||
    name.endsWith(".txt")
  );
};

function ResumeCheckerPage() {
  const [inputMode, setInputMode] = useState("file");
  const [targetRole, setTargetRole] = useState("Frontend Developer");
  const [resumeFile, setResumeFile] = useState(null);
  const [pastedResumeText, setPastedResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState(starterJob);
  const [isDragging, setIsDragging] = useState(false);
  const [analysis, setAnalysis] = useState("");
  const [liveScore, setLiveScore] = useState(null);
  const [sectionScores, setSectionScores] = useState(null);
  const [isFeedbackReady, setIsFeedbackReady] = useState(false);
  const [copiedAnalysis, setCopiedAnalysis] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    "Upload a PDF, DOCX, or TXT resume—or paste your resume text—then compare against the job description."
  );
  const [provider, setProvider] = useState("-");
  const [model, setModel] = useState("-");
  const [configuredStatus, setConfiguredStatus] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [mobileTab, setMobileTab] = useState("input");
  const fileInputRef = useRef(null);
  const abortControllerRef = useRef(null);
  const previewFallbackRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    aiApi
      .getStatus()
      .then((status) => {
        if (!isMounted || !status) return;
        setConfiguredStatus(status);
        setProvider((prev) => (prev === "-" ? status.provider || "-" : prev));
        setModel((prev) => (prev === "-" ? status.model || "-" : prev));
      })
      .catch(() => {});

    return () => {
      isMounted = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  const score = useMemo(() => liveScore ?? extractScore(analysis), [analysis, liveScore]);
  const hasResumeInput =
    inputMode === "file" ? Boolean(resumeFile) : pastedResumeText.trim().length >= 80;
  const hasJobDescription = jobDescription.trim().length >= 40;
  const canAnalyze = hasResumeInput && hasJobDescription && !isAnalyzing;
  const canDownloadFeedback = Boolean(analysis.trim()) && isFeedbackReady;

  const validateAndSetFile = (file) => {
    if (!file) {
      setResumeFile(null);
      return;
    }

    if (!isSupportedResumeFile(file)) {
      toast.error("Unsupported file format. Please upload a PDF, DOCX, or TXT resume.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setResumeFile(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File exceeds the 5 MB limit.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setResumeFile(null);
      return;
    }

    setResumeFile(file);
    setStatusMessage(`${file.name} selected and ready to analyze.`);
  };

  const handleResumeSelect = (event) => {
    const file = event.target.files?.[0] || null;
    validateAndSetFile(file);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] || null;
    if (file) {
      setInputMode("file");
      validateAndSetFile(file);
    }
  };

  const downloadFeedbackPdf = () => {
    if (!canDownloadFeedback) return;

    const blob = buildFeedbackPdfBlob({
      analysis,
      score,
      targetRole,
      resumeName: inputMode === "file" ? resumeFile?.name || "" : "Pasted Resume Text",
      sectionScores,
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `resume-feedback-${(targetRole || "report").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyAnalysis = async () => {
    if (!analysis.trim()) return;
    try {
      await navigator.clipboard.writeText(analysis);
      setCopiedAnalysis(true);
      toast.success("Feedback copied to clipboard");
      window.setTimeout(() => setCopiedAnalysis(false), 1800);
    } catch {
      toast.error("Could not copy feedback");
    }
  };

  const resetForm = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setResumeFile(null);
    setPastedResumeText("");
    setAnalysis("");
    setLiveScore(null);
    setSectionScores(null);
    setIsFeedbackReady(false);
    setIsAnalyzing(false);
    setMobileTab("input");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setProvider(configuredStatus?.provider || "-");
    setModel(configuredStatus?.model || "-");
    setStatusMessage("Cleared. Upload a new resume or paste text to run another check.");
  };

  const startAnalysis = async () => {
    if (!hasResumeInput) {
      toast.error(
        inputMode === "file"
          ? "Upload a PDF, DOCX, or TXT resume first."
          : "Paste at least 80 characters of resume text first."
      );
      return;
    }

    if (!hasJobDescription) {
      toast.error("Add a job description (at least 40 characters) to compare against.");
      return;
    }

    setMobileTab("review");
    abortControllerRef.current?.abort();
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    setIsAnalyzing(true);
    setAnalysis("");
    setLiveScore(null);
    setSectionScores(null);
    previewFallbackRef.current = null;
    setIsFeedbackReady(false);
    setProvider("connecting");
    setModel("-");
    setStatusMessage("Preparing resume analysis...");

    try {
      let finalReply = "";

      await aiApi.askResumeCheckStream({
        resumeFile: inputMode === "file" ? resumeFile : null,
        resumeText: inputMode === "text" ? pastedResumeText : "",
        jobDescription,
        targetRole,
        signal: abortController.signal,
        onEvent: (event) => {
          if (event.type === "status") {
            setProvider((prev) => (prev === "connecting" ? "scanning" : prev));
            setStatusMessage(event.message || "Preparing analysis...");
            return;
          }

          if (event.type === "preview") {
            previewFallbackRef.current = {
              score: typeof event.score === "number" ? event.score : null,
              sectionScores: event.sectionScores || null,
            };
            setIsFeedbackReady(false);
            setStatusMessage("Resume scanned. Generating full AI review...");
            return;
          }

          if (event.type === "meta") {
            setProvider(event.provider || "unknown");
            setModel(event.model || "unknown");
            setStatusMessage(
              event.provider === "local"
                ? "Running offline keyword & structure review..."
                : `Connected to ${event.provider || "AI provider"}. Streaming feedback...`
            );
            return;
          }

          if (event.type === "delta") {
            finalReply += event.content || "";
            setAnalysis(finalReply);
            const streamedScore = extractScore(finalReply);
            if (streamedScore !== null) setLiveScore(streamedScore);
            const streamedSections = extractSectionScores(finalReply);
            if (streamedSections) {
              setSectionScores((prev) => ({
                skills: streamedSections.skills ?? prev?.skills ?? null,
                experience: streamedSections.experience ?? prev?.experience ?? null,
                keywordCoverage: streamedSections.keywordCoverage ?? prev?.keywordCoverage ?? null,
              }));
            }
            setIsFeedbackReady(false);
            setStatusMessage("Streaming resume feedback...");
            return;
          }

          if (event.type === "done") {
            finalReply = event.reply || finalReply;
            setProvider(event.provider || "unknown");
            setModel(event.model || "unknown");
            setAnalysis(finalReply);
            const finalScore = extractScore(finalReply);
            setLiveScore(finalScore ?? previewFallbackRef.current?.score ?? null);
            const parsedSections = extractSectionScores(finalReply);
            const fallbackSections = previewFallbackRef.current?.sectionScores;
            if (parsedSections || fallbackSections) {
              setSectionScores({
                skills: parsedSections?.skills ?? fallbackSections?.skills ?? null,
                experience: parsedSections?.experience ?? fallbackSections?.experience ?? null,
                keywordCoverage:
                  parsedSections?.keywordCoverage ?? fallbackSections?.keywordCoverage ?? null,
              });
            }
            setIsFeedbackReady(true);
            setStatusMessage(
              event.warnings?.length
                ? "Completed with offline fallback (external AI provider unavailable)."
                : "Analysis complete."
            );
          }
        },
      });
    } catch (error) {
      if (error.name !== "AbortError") {
        setIsFeedbackReady(false);
        setProvider("error");
        setStatusMessage(error.message || "Failed to analyze resume.");
        toast.error(error.message || "Failed to analyze resume.");
      }
    } finally {
      if (abortControllerRef.current === abortController) {
        abortControllerRef.current = null;
      }
      setIsAnalyzing(false);
    }
  };

  const stopAnalysis = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsAnalyzing(false);
    setIsFeedbackReady(false);
    setStatusMessage("Analysis stopped.");
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.12),transparent_26%),radial-gradient(circle_at_80%_0%,rgba(16,185,129,0.12),transparent_22%),#0d1117] text-white">
      <Navbar />

      <div className="mx-auto max-w-7xl px-3 py-3 pb-28 sm:px-4 sm:py-8 md:pb-12">
        <div className="mb-4 rounded-[22px] border border-white/10 bg-[linear-gradient(135deg,rgba(59,130,246,0.16),rgba(16,185,129,0.12),rgba(255,255,255,0.04))] p-4 shadow-[0_30px_90px_rgba(0,0,0,0.28)] sm:mb-8 sm:rounded-[32px] sm:p-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-5">
            <div className="max-w-3xl">
              <p className="text-[11px] uppercase tracking-[0.26em] text-cyan-200/75 sm:text-xs">Resume Checker</p>
              <h1 className="mt-1.5 text-xl font-black leading-tight sm:mt-3 sm:text-4xl lg:text-5xl">
                Real-time resume feedback that stays evidence-first
              </h1>
              <p className="mt-1.5 text-xs leading-5 text-white/72 sm:mt-4 sm:max-w-2xl sm:text-base sm:leading-7">
                Upload a PDF, DOCX, or TXT resume—or paste text—and compare against your target job description.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="min-w-0 rounded-2xl border border-white/10 bg-black/20 px-2.5 py-2 sm:rounded-[24px] sm:px-4 sm:py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45 sm:text-xs">Provider</p>
                <p className="mt-0.5 truncate text-xs font-semibold capitalize text-white sm:mt-2 sm:text-sm">{provider}</p>
              </div>
              <div className="min-w-0 rounded-2xl border border-white/10 bg-black/20 px-2.5 py-2 sm:rounded-[24px] sm:px-4 sm:py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45 sm:text-xs">Model</p>
                <p className="mt-0.5 truncate text-xs font-semibold text-white sm:mt-2 sm:text-sm">{model}</p>
              </div>
              <div className="min-w-0 rounded-2xl border border-white/10 bg-black/20 px-2.5 py-2 sm:rounded-[24px] sm:px-4 sm:py-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45 sm:text-xs">Score</p>
                <p className="mt-0.5 text-xs font-semibold text-white sm:mt-2 sm:text-sm">
                  {score ?? "--"}
                  {score !== null ? "/100" : ""}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 hidden gap-4 md:grid md:grid-cols-3">
            <div className="rounded-[24px] border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-50">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2Icon className="size-4" />
                Evidence-backed match
              </div>
              <p className="mt-2 leading-7 text-emerald-50/82">
                Compares your actual resume content to job requirements and highlights strengths, gaps, and rewrite ideas.
              </p>
            </div>
            <div className="rounded-[24px] border border-amber-300/20 bg-amber-300/10 p-4 text-sm text-amber-50">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlertIcon className="size-4" />
                No fabricated claims
              </div>
              <p className="mt-2 leading-7 text-amber-50/82">
                Never invents projects, metrics, or tools. Missing qualifications are called out clearly so you can address them.
              </p>
            </div>
            <div className="rounded-[24px] border border-cyan-300/20 bg-cyan-300/10 p-4 text-sm text-cyan-50">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangleIcon className="size-4" />
                Export & iterate
              </div>
              <p className="mt-2 leading-7 text-cyan-50/82">
                Copy structured feedback or export a PDF report to refine your resume before submitting applications.
              </p>
            </div>
          </div>
        </div>

        {/* Mobile/Tablet Quick Workspace Tabs (eliminates stacked scrolling) */}
        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-[#111723] p-1.5 xl:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("input")}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition sm:text-sm ${
              mobileTab === "input"
                ? "bg-cyan-400 text-slate-950 shadow-sm"
                : "text-white/70 hover:text-white"
            }`}
          >
            <TargetIcon className="size-4" />
            1. Resume & JD
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("review")}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition sm:text-sm ${
              mobileTab === "review"
                ? "bg-emerald-400 text-slate-950 shadow-sm"
                : "text-white/70 hover:text-white"
            }`}
          >
            <FileSearchIcon className="size-4" />
            <span>
              2. Live Review
              {score !== null ? ` (${score})` : isAnalyzing ? " ..." : ""}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.02fr_0.98fr]">
          <section className={`min-w-0 space-y-6 ${mobileTab === "input" ? "block" : "hidden xl:block"}`}>
            <div className="w-full overflow-hidden rounded-[22px] border border-white/10 bg-[#111723] p-3.5 shadow-[0_24px_80px_rgba(0,0,0,0.24)] sm:rounded-[30px] sm:p-6">
              <div className="mb-4 flex items-start justify-between gap-2 sm:items-center sm:gap-3 sm:mb-5">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-cyan-400/14 text-cyan-200 sm:size-12">
                    <TargetIcon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-bold text-white sm:text-2xl">Resume & Job Input</h2>
                    <p className="text-xs text-white/60 sm:text-sm">PDF, DOCX, TXT or pasted text.</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/75 transition hover:bg-white/10 hover:text-white sm:px-3.5 sm:py-2"
                >
                  <RotateCcwIcon className="size-3.5" />
                  Reset
                </button>
              </div>

              <label className="mb-4 block sm:mb-5">
                <span className="mb-1.5 block text-xs font-medium text-white/85 sm:mb-2 sm:text-sm">Target Role</span>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(event) => setTargetRole(event.target.value)}
                  className="w-full min-w-0 rounded-xl border border-white/10 bg-[#0a0f17] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-cyan-300 sm:rounded-2xl sm:px-4 sm:py-3 sm:text-base"
                  placeholder="Frontend Developer, Full Stack Engineer..."
                />
              </label>

              <div className="mb-4 sm:mb-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-white/85 sm:text-sm">Resume Source</span>
                  <div className="inline-flex shrink-0 rounded-full border border-white/10 bg-[#0a0f17] p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setInputMode("file")}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs ${
                        inputMode === "file" ? "bg-cyan-400 text-slate-950" : "text-white/70 hover:text-white"
                      }`}
                    >
                      <FileUpIcon className="size-3.5" />
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputMode("text")}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs ${
                        inputMode === "text" ? "bg-cyan-400 text-slate-950" : "text-white/70 hover:text-white"
                      }`}
                    >
                      <ClipboardPasteIcon className="size-3.5" />
                      Paste Text
                    </button>
                  </div>
                </div>

                {inputMode === "file" ? (
                  <div
                    onDragOver={(event) => {
                      event.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={`rounded-[20px] border border-dashed p-3.5 transition sm:rounded-[24px] sm:p-5 ${
                      isDragging
                        ? "border-cyan-300 bg-cyan-400/10"
                        : "border-white/15 bg-[#0a0f17]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white/6 text-cyan-200 sm:size-11">
                          <FileUpIcon className="size-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white">Drop your resume or browse</p>
                          <p className="text-xs text-white/55">PDF, DOCX, or TXT up to 5 MB.</p>
                        </div>
                      </div>

                      <label className="inline-flex w-full cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/6 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10 sm:w-auto sm:text-sm">
                        Choose File
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                          onChange={handleResumeSelect}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="mt-3 flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-white/8 bg-black/25 px-3 py-2.5 text-xs text-white/75 sm:mt-4 sm:px-4 sm:py-3 sm:text-sm">
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <FileTextIcon className="size-4 shrink-0 text-cyan-300" />
                        <span className="truncate">
                          {resumeFile
                            ? `${resumeFile.name} (${(resumeFile.size / 1024).toFixed(0)} KB)`
                            : "No resume file selected yet."}
                        </span>
                      </span>
                      {resumeFile ? (
                        <button
                          type="button"
                          onClick={() => {
                            setResumeFile(null);
                            if (fileInputRef.current) fileInputRef.current.value = "";
                          }}
                          className="shrink-0 text-xs font-medium text-white/70 hover:text-white"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div>
                    <textarea
                      rows={5}
                      value={pastedResumeText}
                      onChange={(event) => setPastedResumeText(event.target.value)}
                      className="min-h-[120px] w-full min-w-0 rounded-[20px] border border-white/10 bg-[#0a0f17] px-3.5 py-3 text-sm leading-6 text-white outline-none transition focus:border-cyan-300 sm:min-h-[200px] sm:rounded-[24px] sm:px-4 sm:py-4 sm:leading-7"
                      placeholder="Paste your resume text here (summary, skills, experience, projects, education)..."
                    />
                    <p className="mt-1.5 text-xs text-white/50">
                      {pastedResumeText.trim().length} characters
                      {pastedResumeText.trim().length < 80 ? " (at least 80 characters recommended)" : " — ready"}
                    </p>
                  </div>
                )}
              </div>

              <label className="block">
                <div className="mb-1.5 flex items-center justify-between gap-2 sm:mb-2">
                  <span className="text-xs font-medium text-white/85 sm:text-sm">Job Description</span>
                  <span className="shrink-0 text-xs text-white/50">
                    {jobDescription.trim().length} chars
                    {jobDescription.trim().length < 40 ? " (min 40)" : ""}
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={jobDescription}
                  onChange={(event) => setJobDescription(event.target.value)}
                  className="min-h-[120px] w-full min-w-0 rounded-[20px] border border-white/10 bg-[#0a0f17] px-3.5 py-3 text-sm leading-6 text-white outline-none transition focus:border-cyan-300 sm:min-h-[240px] sm:rounded-[24px] sm:px-4 sm:py-4 sm:leading-7"
                  placeholder="Paste the target job description here..."
                />
              </label>

              <div className="mt-4 flex flex-wrap items-center gap-3 sm:mt-5">
                <button
                  type="button"
                  onClick={startAnalysis}
                  disabled={!canAnalyze}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(90deg,#38bdf8,#10b981)] px-6 py-3 text-sm font-semibold text-slate-950 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {isAnalyzing ? <Loader2Icon className="size-4 animate-spin" /> : <ScanSearchIcon className="size-4" />}
                  {isAnalyzing ? "Analyzing..." : "Analyze Resume"}
                </button>

                {isAnalyzing ? (
                  <button
                    type="button"
                    onClick={stopAnalysis}
                    className="rounded-full border border-white/12 bg-white/6 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
                  >
                    Stop
                  </button>
                ) : null}

                {!hasResumeInput && !isAnalyzing ? (
                  <span className="text-xs text-amber-200/80">
                    {inputMode === "file" ? "Select a PDF, DOCX, or TXT file to begin." : "Paste at least 80 characters of resume text."}
                  </span>
                ) : null}
              </div>

              <div className="mt-4 flex min-w-0 flex-wrap items-center gap-2.5 text-xs sm:mt-5 sm:gap-3 sm:text-sm">
                <div className={`max-w-full truncate rounded-full border px-3.5 py-1.5 font-semibold sm:px-4 sm:py-2 ${getProviderTone(provider)}`}>
                  {provider === "connecting"
                    ? "Live AI: connecting..."
                    : provider === "scanning"
                      ? "Live AI: scanning resume..."
                      : provider !== "-"
                        ? `Live AI: ${provider}${model !== "-" ? ` | ${model}` : ""}`
                        : "Live AI: ready"}
                </div>
                <p className="min-w-0 break-words text-white/65">{statusMessage}</p>
              </div>
            </div>
          </section>

          <section className={`min-w-0 overflow-hidden rounded-[22px] border border-white/10 bg-[#0f1520] p-3.5 shadow-[0_24px_80px_rgba(0,0,0,0.24)] sm:rounded-[30px] sm:p-6 ${mobileTab === "review" ? "block" : "hidden xl:block"}`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-5">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/12 text-emerald-200 sm:size-12">
                  <FileSearchIcon className="size-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white sm:text-2xl">Live Review</h2>
                  <p className="text-xs text-white/60 sm:text-sm">Grounded strictly in your resume and job description.</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {score !== null ? (
                  <div className="rounded-full border border-emerald-400/30 bg-emerald-400/12 px-3 py-1 text-xs font-bold text-emerald-200 sm:px-4 sm:py-1.5 sm:text-sm">
                    Match {score}/100
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={() => setMobileTab("input")}
                  className="rounded-full border border-white/12 bg-white/6 px-3 py-1 text-xs font-semibold text-white/80 xl:hidden"
                >
                  Edit Input
                </button>
              </div>
            </div>

            {sectionScores ? (
              <div className="mb-4 grid gap-3 md:grid-cols-3">
                {[
                  { label: "Skills Match", value: sectionScores.skills },
                  { label: "Experience Signals", value: sectionScores.experience },
                  { label: "Keyword Coverage", value: sectionScores.keywordCoverage },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-3"
                  >
                    <div className="flex items-start justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-white/60">
                      <span className="leading-snug">{metric.label}</span>
                      <span className="shrink-0 font-semibold text-white">{metric.value ?? "--"}/100</span>
                    </div>
                    <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
                        style={{ width: `${Math.max(0, Math.min(100, metric.value ?? 0))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="rounded-[26px] border border-cyan-400/12 bg-[linear-gradient(180deg,rgba(15,23,42,0.92),rgba(6,10,18,0.98))] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-white/65">
                  <SparklesIcon className="size-4 text-cyan-200" />
                  Sections: Match Score, Section Scores, Strong Matches, Gaps, Risk Flags, Rewrite Suggestions, Verdict.
                </div>
              </div>

              <div className="min-h-[340px] max-h-[680px] overflow-y-auto rounded-[22px] border border-white/8 bg-black/20 p-4 text-sm leading-7 text-slate-100 sm:min-h-[520px] sm:p-5">
                {analysis ? (
                  <FormattedMessage content={analysis} />
                ) : isAnalyzing ? (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-3 text-center text-white/70 sm:min-h-[460px]">
                    <Loader2Icon className="size-9 animate-spin text-cyan-300" />
                    <p className="text-base font-semibold text-white">Analyzing your resume...</p>
                    <p className="max-w-md text-xs leading-6 text-white/55">{statusMessage}</p>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center text-white/50 sm:min-h-[460px]">
                    <FileSearchIcon className="mb-3 size-10 text-cyan-300/45" />
                    <p className="max-w-md text-sm leading-6">
                      Upload a PDF, DOCX, or TXT resume (or paste resume text) and click{" "}
                      <span className="font-semibold text-white/80">Analyze Resume</span> to stream an evidence-based review.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={copyAnalysis}
                  disabled={!analysis.trim()}
                  className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/6 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {copiedAnalysis ? <CheckIcon className="size-4 text-emerald-300" /> : <CopyIcon className="size-4" />}
                  {copiedAnalysis ? "Copied" : "Copy Review"}
                </button>
                <button
                  type="button"
                  onClick={downloadFeedbackPdf}
                  disabled={!canDownloadFeedback}
                  className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/6 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <DownloadIcon className="size-4" />
                  Download Feedback PDF
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default ResumeCheckerPage;
