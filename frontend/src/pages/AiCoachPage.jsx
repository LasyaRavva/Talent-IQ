import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  BrainCircuitIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CopyIcon,
  Loader2Icon,
  Maximize2Icon,
  MessageSquareIcon,
  MicIcon,
  MicOffIcon,
  RotateCcwIcon,
  SendIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  SquareIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react";
import Navbar from "../components/Navbar";
import { aiApi } from "../api/ai";
import AiVoiceStudioTile from "../components/AiVoiceStudioTile";
import FormattedMessage from "../components/FormattedMessage";
import { stripMarkdownForSpeech } from "../lib/utils";
import useSpeechInput from "../hooks/useSpeechInput";

const coachIntroMessage =
  "Hi, I am your AI coach. Ask any coding, system design, or interview-prep question and I will answer with clear explanations and code examples.";

const interviewIntroMessage =
  "Interview mode is active. Click Start Interview or send a message—I will ask one question at a time and give structured feedback on your answers.";

const coachStarterPrompts = [
  "Explain Two Sum using a hash map with time and space complexity",
  "How does sliding window work? Show a clean JavaScript template",
  "Compare BFS vs DFS and when to use each in interviews",
  "Explain React useEffect cleanup and stale closures",
];

const interviewStarterPrompts = [
  "Start a mock interview and ask me the first question",
  "Give me a real-world debugging scenario to walk through",
  "Ask me a system design question suited for my topic",
];

const appreciationMessages = [
  "Strong answer. You sounded clear and interview-ready.",
  "Nice work. That response showed solid understanding and structure.",
  "Well done. You covered the core idea with confidence.",
];

const getInterviewCelebration = (reply, userAnswer) => {
  const normalizedReply = reply.toLowerCase();
  const normalizedAnswer = userAnswer.trim();

  if (!normalizedAnswer || normalizedAnswer.split(/\s+/).filter(Boolean).length < 12) return null;

  const positiveSignals = [
    "showed some core understanding",
    "your answer is understandable",
    "stronger structure",
    "clearer structure",
    "good",
    "strong",
    "correct",
    "well explained",
  ];

  const negativeSignals = [
    "needs more technical depth",
    "your answer is brief",
    "missing fundamentals",
    "incorrect",
  ];

  const hasPositiveSignal = positiveSignals.some((signal) => normalizedReply.includes(signal));
  const hasNegativeSignal = negativeSignals.some((signal) => normalizedReply.includes(signal));

  if (!hasPositiveSignal || hasNegativeSignal) return null;

  return appreciationMessages[normalizedAnswer.length % appreciationMessages.length];
};

function CopyReplyButton({ text, compact = false }) {
  const [copied, setCopied] = useState(false);

  if (!text) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy message");
    }
  };

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        handleCopy();
      }}
      className={`${
        compact ? "" : "mt-2"
      } inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-stone-300 transition hover:bg-white/10 hover:text-white`}
    >
      {copied ? <CheckIcon className="size-3 text-emerald-300" /> : <CopyIcon className="size-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function AiCoachPage() {
  const [mode, setMode] = useState("coach"); // "coach" | "interview"
  const [channel, setChannel] = useState("chat"); // "chat" | "voice"
  const [topic, setTopic] = useState("Data Structures and Algorithms");
  const [difficulty, setDifficulty] = useState("medium");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([{ role: "assistant", content: coachIntroMessage }]);
  const [isSending, setIsSending] = useState(false);
  const [lastProvider, setLastProvider] = useState("-");
  const [lastModel, setLastModel] = useState("-");
  const [liveTranscript, setLiveTranscript] = useState(coachIntroMessage);
  const [isLiveStreaming, setIsLiveStreaming] = useState(false);
  const [voiceSpeakerOn, setVoiceSpeakerOn] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMobileControlsOpen, setIsMobileControlsOpen] = useState(false);
  const [isTranscriptModalOpen, setIsTranscriptModalOpen] = useState(false);
  const [showFeedbackPulse, setShowFeedbackPulse] = useState(false);
  const [celebrationMessage, setCelebrationMessage] = useState("");
  const messagesRef = useRef(messages);
  const channelRef = useRef(channel);
  const voiceSpeakerOnRef = useRef(voiceSpeakerOn);
  const speechUtteranceRef = useRef(null);
  const bottomRef = useRef(null);
  const transcriptScrollRef = useRef(null);
  const celebrationTimerRef = useRef(null);
  const feedbackPulseTimerRef = useRef(null);
  const streamAbortControllerRef = useRef(null);

  const {
    isListening,
    isSupported: isSpeechInputSupported,
    isSecureOrigin,
    isTranscribing,
    lastError: speechInputError,
    stopListening,
    toggleListening,
  } = useSpeechInput({
    onTranscript: setInput,
    onError: (message) => toast.error(message),
    allowRecordedFallback: false,
  });

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    channelRef.current = channel;
  }, [channel]);

  useEffect(() => {
    voiceSpeakerOnRef.current = voiceSpeakerOn;
  }, [voiceSpeakerOn]);

  useEffect(() => {
    let isMounted = true;
    aiApi
      .getStatus()
      .then((status) => {
        if (!isMounted || !status) return;
        setLastProvider((prev) => (prev === "-" ? status.provider || "-" : prev));
        setLastModel((prev) => (prev === "-" ? status.model || "-" : prev));
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const canSend = input.trim().length > 0 && !isSending;
  const intro = mode === "interview" ? interviewIntroMessage : coachIntroMessage;
  const starterPrompts = mode === "interview" ? interviewStarterPrompts : coachStarterPrompts;
  const pageTitle = mode === "interview" ? "AI Interview Studio" : "AI Coach Studio";
  const subTitle =
    channel === "voice"
      ? "Speak your question or answer and hear live spoken responses with transcript."
      : mode === "interview"
        ? "Text-based mock interview with structured feedback."
        : "Text-based coding coach with formatted code examples.";
  const aiStatus = isLiveStreaming ? "Streaming live" : isSpeaking ? "Speaking" : "Ready";

  const lastAssistantMessage =
    [...messages].reverse().find((message) => message.role === "assistant" && message.content)?.content || intro;
  const latestUserAnswer =
    [...messages]
      .reverse()
      .find(
        (message) =>
          message.role === "user" &&
          !/^start a .*mock interview/i.test(message.content.trim())
      )?.content || "";

  const interviewFeedback = useMemo(() => {
    if (mode !== "interview" || messages.length < 3) return [];

    const nextQuestionMatch = lastAssistantMessage.match(/Next Question:\s*([\s\S]*)$/i);
    const extractedQuestion = nextQuestionMatch?.[1]?.trim() || lastAssistantMessage;
    const feedbackOnly = lastAssistantMessage.replace(/Next Question:[\s\S]*$/i, "").trim();

    return [
      {
        title: "Question",
        value: extractedQuestion.slice(0, 150) || "Waiting for first question...",
      },
      {
        title: "Your Response",
        value: latestUserAnswer.slice(0, 150) || "Waiting for your answer...",
      },
      {
        title: "Coach Feedback",
        value: latestUserAnswer
          ? (feedbackOnly || liveTranscript).slice(0, 160) || "Evaluating your answer..."
          : "Answer the question to receive feedback.",
      },
    ];
  }, [lastAssistantMessage, latestUserAnswer, liveTranscript, messages.length, mode]);

  const stopSpeaking = () => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  const speakText = (text) => {
    if (
      channelRef.current !== "voice" ||
      !voiceSpeakerOnRef.current ||
      typeof window === "undefined" ||
      !window.speechSynthesis
    ) {
      return;
    }

    const cleanSpeech = stripMarkdownForSpeech(text);
    if (!cleanSpeech) return;

    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(cleanSpeech);
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    speechUtteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const resetConversation = (targetMode = mode) => {
    streamAbortControllerRef.current?.abort();
    streamAbortControllerRef.current = null;
    stopListening();
    stopSpeaking();
    const nextIntro = targetMode === "interview" ? interviewIntroMessage : coachIntroMessage;
    setMessages([{ role: "assistant", content: nextIntro }]);
    setLiveTranscript(nextIntro);
    setInput("");
    setShowFeedbackPulse(false);
    setCelebrationMessage("");
    setIsSending(false);
    setIsLiveStreaming(false);
  };

  const switchChannel = (nextChannel) => {
    if (nextChannel === channel) return;
    stopListening();
    if (nextChannel === "chat") {
      stopSpeaking();
      setIsTranscriptModalOpen(false);
    }
    setChannel(nextChannel);
    if (nextChannel === "voice") {
      setLiveTranscript(lastAssistantMessage);
    }
  };

  useEffect(() => {
    if (!isTranscriptModalOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsTranscriptModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isTranscriptModalOpen]);

  useEffect(() => {
    resetConversation(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (channel !== "chat") return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, channel]);

  useEffect(() => {
    if (channel !== "voice" || !isLiveStreaming || !transcriptScrollRef.current) return;
    transcriptScrollRef.current.scrollTop = transcriptScrollRef.current.scrollHeight;
  }, [liveTranscript, isLiveStreaming, channel]);

  useEffect(() => {
    return () => {
      streamAbortControllerRef.current?.abort();
      stopListening();
      stopSpeaking();
      if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
      if (feedbackPulseTimerRef.current) window.clearTimeout(feedbackPulseTimerRef.current);
    };
  }, [stopListening]);

  const stopGenerating = () => {
    streamAbortControllerRef.current?.abort();
    streamAbortControllerRef.current = null;
    setIsLiveStreaming(false);
    setIsSending(false);
  };

  const sendMessage = async (textOverride) => {
    const userText = (textOverride ?? input).trim();
    if (!userText || isSending) return;

    const currentMessages = messagesRef.current;
    const assistantIndex = currentMessages.length + 1;
    const nextMessages = [
      ...currentMessages,
      { role: "user", content: userText },
      { role: "assistant", content: "" },
    ];
    const abortController = new AbortController();

    stopListening();
    stopSpeaking();
    streamAbortControllerRef.current?.abort();
    streamAbortControllerRef.current = abortController;

    setMessages(nextMessages);
    setInput("");
    setIsSending(true);
    setIsLiveStreaming(true);
    setLiveTranscript("");

    try {
      let finalReply = "";

      await aiApi.askCoachStream({
        mode,
        topic,
        difficulty,
        channel: channelRef.current,
        messages: nextMessages.slice(0, -1),
        allowLocalFallback: true,
        signal: abortController.signal,
        onEvent: (event) => {
          if (event.type === "meta") {
            setLastProvider(event.provider || "unknown");
            setLastModel(event.model || "unknown");
            return;
          }

          if (event.type === "delta") {
            finalReply += event.content || "";
            setLiveTranscript(finalReply);
            setMessages((prev) =>
              prev.map((message, index) =>
                index === assistantIndex ? { ...message, content: finalReply } : message
              )
            );
            return;
          }

          if (event.type === "done") {
            finalReply = event.reply || finalReply;
            setLastProvider(event.provider || "unknown");
            setLastModel(event.model || "unknown");
            setLiveTranscript(finalReply);
            setMessages((prev) =>
              prev.map((message, index) =>
                index === assistantIndex ? { ...message, content: finalReply } : message
              )
            );

            if (event.warnings?.length) {
              toast("External AI unavailable — responded with local fallback.");
            }
          }
        },
      });

      setIsLiveStreaming(false);
      if (streamAbortControllerRef.current === abortController) {
        streamAbortControllerRef.current = null;
      }
      if (finalReply) {
        speakText(finalReply);
      }

      if (mode === "interview") {
        setShowFeedbackPulse(true);
        if (feedbackPulseTimerRef.current) window.clearTimeout(feedbackPulseTimerRef.current);
        feedbackPulseTimerRef.current = window.setTimeout(() => setShowFeedbackPulse(false), 2200);

        const nextCelebration = getInterviewCelebration(finalReply, userText);
        setCelebrationMessage(nextCelebration || "");

        if (celebrationTimerRef.current) {
          window.clearTimeout(celebrationTimerRef.current);
        }

        if (nextCelebration) {
          celebrationTimerRef.current = window.setTimeout(() => {
            setCelebrationMessage("");
          }, 3600);
        }
      }
    } catch (error) {
      if (error.name === "AbortError") {
        setMessages((prev) =>
          prev.filter((message, index) => !(index === assistantIndex && !message.content))
        );
        return;
      }

      setIsLiveStreaming(false);
      setMessages((prev) => prev.filter((_, index) => index !== assistantIndex));
      setLiveTranscript(currentMessages.at(-1)?.content || intro);
      toast.error(error?.response?.data?.message || error?.message || "Failed to get AI response");
    } finally {
      if (streamAbortControllerRef.current === abortController) {
        streamAbortControllerRef.current = null;
      }
      setIsSending(false);
      setIsLiveStreaming(false);
    }
  };

  const onKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  const startInterview = () => {
    setIsMobileControlsOpen(false);
    sendMessage(
      `Start a ${difficulty} level mock interview on ${topic}. Ask me the first question and wait for my answer.`
    );
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[radial-gradient(circle_at_top,rgba(34,197,94,0.08),transparent_24%),radial-gradient(circle_at_30%_10%,rgba(20,184,166,0.12),transparent_20%),#171311] lg:h-auto lg:min-h-screen lg:overflow-x-hidden">
      <Navbar />

      <div className="mx-auto flex w-full max-w-7xl flex-1 min-h-0 flex-col px-3 pt-2.5 pb-[86px] sm:px-4 md:pb-5 lg:py-6">
        {/* Mobile Top Navigation & Setup Bar (Single compact row) */}
        <div className="mb-2.5 shrink-0 rounded-2xl border border-white/10 bg-[#201918] px-2.5 py-2 lg:hidden">
          <div className="flex items-center justify-between gap-1.5">
            {/* Chat vs Voice Switcher */}
            <div className="flex rounded-xl border border-white/10 bg-black/25 p-0.5">
              <button
                type="button"
                onClick={() => switchChannel("chat")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  channel === "chat" ? "bg-cyan-400 text-black" : "text-stone-300"
                }`}
              >
                <MessageSquareIcon className="size-3.5" />
                Chat
              </button>
              <button
                type="button"
                onClick={() => switchChannel("voice")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  channel === "voice" ? "bg-emerald-500 text-black" : "text-stone-300"
                }`}
              >
                <MicIcon className="size-3.5" />
                Voice
              </button>
            </div>

            {/* Coach vs Interview + Setup Toggle */}
            <div className="flex items-center gap-1.5">
              <div className="flex rounded-xl border border-white/10 bg-black/25 p-0.5">
                <button
                  type="button"
                  onClick={() => setMode("coach")}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    mode === "coach" ? "bg-emerald-500 text-black" : "text-stone-300"
                  }`}
                >
                  Coach
                </button>
                <button
                  type="button"
                  onClick={() => setMode("interview")}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    mode === "interview" ? "bg-emerald-500 text-black" : "text-stone-300"
                  }`}
                >
                  Interview
                </button>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileControlsOpen((prev) => !prev)}
                aria-label="Toggle topic and difficulty controls"
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 text-xs font-semibold text-stone-200"
              >
                <SlidersHorizontalIcon className="size-3.5" />
                {isMobileControlsOpen ? <ChevronUpIcon className="size-3.5" /> : <ChevronDownIcon className="size-3.5" />}
              </button>
            </div>
          </div>

          {isMobileControlsOpen ? (
            <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-stone-300">Topic</span>
                  <input
                    type="text"
                    className="w-full rounded-xl border border-white/10 bg-[#120f0e] px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="System design, React, DSA..."
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-stone-300">Difficulty</span>
                  <select
                    className="w-full rounded-xl border border-white/10 bg-[#120f0e] px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                {mode === "interview" ? (
                  <button
                    type="button"
                    onClick={startInterview}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-black"
                  >
                    <SparklesIcon className="size-3.5" />
                    Start Interview
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    resetConversation(mode);
                    setIsMobileControlsOpen(false);
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-stone-200"
                >
                  <RotateCcwIcon className="size-3.5" />
                  New Session
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Desktop Left Sidebar */}
          <aside className="hidden rounded-[28px] border border-white/8 bg-[#201918] shadow-2xl shadow-black/20 lg:flex lg:h-[calc(100vh-7.5rem)] lg:flex-col lg:overflow-y-auto">
            <div className="flex flex-1 flex-col p-5">
              <div className="mb-4">
                <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/70">AI Studio</p>
                <h1 className="mt-1.5 text-2xl font-bold text-white">{pageTitle}</h1>
                <p className="mt-1.5 text-xs leading-5 text-stone-300">{subTitle}</p>
              </div>

              {/* Primary Interaction Mode: Chat vs Voice */}
              <div className="mb-4">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-400">
                  Interaction Mode
                </p>
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-black/25 p-1">
                  <button
                    type="button"
                    onClick={() => switchChannel("chat")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      channel === "chat" ? "bg-cyan-400 text-black" : "text-stone-300 hover:text-white"
                    }`}
                  >
                    <MessageSquareIcon className="size-4" />
                    Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => switchChannel("voice")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      channel === "voice" ? "bg-emerald-500 text-black" : "text-stone-300 hover:text-white"
                    }`}
                  >
                    <MicIcon className="size-4" />
                    Voice
                  </button>
                </div>
              </div>

              {/* Session Type: Coach vs Interview */}
              <div className="mb-4">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-400">
                  Session Type
                </p>
                <div className="flex rounded-2xl border border-white/10 bg-black/20 p-1">
                  <button
                    type="button"
                    onClick={() => setMode("coach")}
                    className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                      mode === "coach" ? "bg-emerald-500 text-black" : "text-stone-300 hover:text-white"
                    }`}
                  >
                    Coach
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("interview")}
                    className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                      mode === "interview" ? "bg-emerald-500 text-black" : "text-stone-300 hover:text-white"
                    }`}
                  >
                    Interview
                  </button>
                </div>
              </div>

              <label className="mb-3.5 block">
                <span className="mb-1.5 block text-xs font-medium text-stone-200">Topic</span>
                <input
                  type="text"
                  className="w-full rounded-2xl border border-white/10 bg-[#120f0e] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-emerald-400"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="System design, React, DSA..."
                />
              </label>

              <label className="mb-4 block">
                <span className="mb-1.5 block text-xs font-medium text-stone-200">Difficulty</span>
                <select
                  className="w-full rounded-2xl border border-white/10 bg-[#120f0e] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-emerald-400"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </label>

              <div className="space-y-2.5">
                {mode === "interview" ? (
                  <button
                    type="button"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400"
                    onClick={startInterview}
                  >
                    <SparklesIcon className="size-4" />
                    Start Interview
                  </button>
                ) : null}

                <button
                  type="button"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-stone-200 transition hover:bg-white/10"
                  onClick={() => resetConversation(mode)}
                >
                  <RotateCcwIcon className="size-3.5" />
                  New Conversation
                </button>
              </div>

              <div className="mt-auto pt-4">
                <div className="rounded-2xl border border-cyan-300/10 bg-[#110f14] p-3.5 text-sm text-stone-300">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/10 ${
                        isLiveStreaming || isSpeaking ? "animate-pulse" : ""
                      }`}
                    >
                      <BrainCircuitIcon className="size-5 text-emerald-300" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">
                        {channel === "voice" ? "Voice & Transcript" : "Text Chat"}
                      </p>
                      <p className="truncate text-xs text-stone-400">
                        {aiStatus} • {lastProvider} ({lastModel})
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* MODE 1: PURE CHAT WORKSPACE (No Transcript, Text Q&A) */}
          {channel === "chat" ? (
            <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-white/8 bg-[#1e1716] shadow-2xl shadow-black/20 sm:rounded-[26px] lg:h-[calc(100vh-7.5rem)]">
              <div className="flex items-center justify-between gap-2 border-b border-white/8 px-3.5 py-2.5 sm:px-6 sm:py-4">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-white sm:text-xl">
                    {mode === "interview" ? "Interview Chat" : "AI Coach Chat"}
                  </h2>
                  <p className="hidden truncate text-xs text-stone-400 sm:block sm:text-sm">
                    {mode === "interview"
                      ? "Type your interview answers and receive structured feedback."
                      : "Ask questions in text and get formatted explanations with code."}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-white/10 bg-black/25 px-2.5 py-1 text-[11px] text-stone-300 sm:px-3 sm:text-xs">
                    {lastProvider}
                    <span className="hidden sm:inline"> | {lastModel}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => switchChannel("voice")}
                    className="hidden items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-400/20 sm:inline-flex"
                  >
                    <MicIcon className="size-3.5" />
                    Switch to Voice
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3 sm:space-y-4 sm:px-6 sm:py-4">
                {messages.length === 1 ? (
                  <div className="rounded-2xl border border-emerald-300/15 bg-gradient-to-br from-emerald-400/10 via-cyan-400/6 to-transparent p-3 sm:p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-200/80 sm:text-xs">
                      Try a quick prompt
                    </p>
                    <div className="mt-2 flex gap-2 overflow-x-auto pb-1 sm:mt-3 sm:flex-wrap sm:overflow-visible sm:pb-0">
                      {starterPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => sendMessage(prompt)}
                          className="shrink-0 whitespace-nowrap rounded-full border border-white/12 bg-black/25 px-3 py-1.5 text-left text-xs font-medium text-stone-100 transition hover:border-emerald-400/50 hover:bg-emerald-400/10 sm:shrink sm:whitespace-normal"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {messages.map((message, index) => (
                  <div
                    key={`${message.role}-${index}`}
                    className={`flex ${message.role === "assistant" ? "justify-start" : "justify-end"}`}
                  >
                    <div
                      className={`min-w-0 max-w-[94%] rounded-[22px] px-4 py-3 text-sm shadow-lg sm:max-w-[84%] sm:px-5 sm:py-4 ${
                        message.role === "assistant"
                          ? "bg-[#0f2021] text-cyan-50 shadow-cyan-950/40"
                          : "whitespace-pre-wrap bg-emerald-500 font-medium leading-7 text-black shadow-emerald-950/20"
                      }`}
                    >
                      {message.role === "assistant" ? (
                        message.content ? (
                          <>
                            <FormattedMessage content={message.content} />
                            {!(isSending && index === messages.length - 1) ? (
                              <CopyReplyButton text={message.content} />
                            ) : null}
                          </>
                        ) : (
                          <div className="flex items-center gap-2 text-cyan-100">
                            <Loader2Icon className="size-4 animate-spin" />
                            Thinking...
                          </div>
                        )
                      ) : (
                        message.content
                      )}
                    </div>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>

              <div className="shrink-0 border-t border-white/8 px-3 py-2.5 sm:px-6 sm:py-4">
                <div className="flex items-end gap-2 sm:gap-3">
                  <textarea
                    rows={1}
                    className="min-h-[46px] max-h-[120px] w-full resize-none rounded-2xl border border-white/10 bg-[#120f0e] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-emerald-400 sm:min-h-[82px] sm:px-4 sm:py-3"
                    placeholder={
                      mode === "interview"
                        ? "Type your interview answer or press Enter to send..."
                        : "Ask the AI coach to explain a concept, analyze complexity, or show code..."
                    }
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={onKeyDown}
                  />
                  {isSending ? (
                    <button
                      type="button"
                      onClick={stopGenerating}
                      title="Stop generating"
                      className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-rose-400/40 bg-rose-500/20 text-rose-200 transition hover:bg-rose-500/30 sm:size-12 sm:rounded-2xl"
                    >
                      <SquareIcon className="size-4 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-black transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-700/40 disabled:text-stone-400 sm:size-12 sm:rounded-2xl"
                      disabled={!canSend}
                      onClick={() => sendMessage()}
                      title="Send message"
                    >
                      <SendIcon className="size-4 sm:size-5" />
                    </button>
                  )}
                </div>
              </div>
            </section>
          ) : (
            /* MODE 2: PURE VOICE & LIVE TRANSCRIPT WORKSPACE */
            <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-white/8 bg-[#1d1716] shadow-2xl shadow-black/20 sm:rounded-[26px] lg:h-[calc(100vh-7.5rem)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 px-3.5 py-2.5 sm:px-6 sm:py-4">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-white sm:text-xl">
                    {mode === "interview" ? "Voice Mock Interview" : "Voice Coach Studio"}
                  </h2>
                  <p className="hidden truncate text-xs text-stone-400 sm:block sm:text-sm">
                    {lastProvider} | {lastModel} • Spoken questions & answers with live transcript
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:py-2 ${
                      voiceSpeakerOn ? "bg-emerald-500 text-black" : "bg-white/6 text-white hover:bg-white/10"
                    }`}
                    onClick={() => {
                      const next = !voiceSpeakerOn;
                      setVoiceSpeakerOn(next);
                      if (!next) stopSpeaking();
                    }}
                  >
                    {voiceSpeakerOn ? <Volume2Icon className="size-4" /> : <VolumeXIcon className="size-4" />}
                    <span className="hidden sm:inline">{voiceSpeakerOn ? "Speaker On" : "Muted"}</span>
                  </button>
                  {isSpeaking ? (
                    <button
                      type="button"
                      onClick={stopSpeaking}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25 sm:py-2"
                    >
                      <SquareIcon className="size-3 fill-current" />
                      Stop Voice
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => switchChannel("chat")}
                    className="hidden items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/20 sm:inline-flex sm:py-2"
                  >
                    <MessageSquareIcon className="size-3.5" />
                    Switch to Chat
                  </button>
                </div>
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-3 sm:gap-3.5 sm:p-5">
                <AiVoiceStudioTile
                  compact
                  title={mode === "interview" ? "AI Voice Interviewer" : "AI Voice Coach"}
                  statusText={
                    isListening
                      ? "Listening to your voice..."
                      : isLiveStreaming
                        ? "Streaming response..."
                        : isSpeaking
                          ? "Speaking transcript aloud..."
                          : "Tap Speak to ask or answer"
                  }
                  accentActive={isLiveStreaming || isSpeaking || isListening}
                />

                {/* Live Transcript (Active only in Voice Mode; tap to expand full popup) */}
                <div
                  role={liveTranscript ? "button" : undefined}
                  tabIndex={liveTranscript ? 0 : undefined}
                  onClick={() => {
                    if (liveTranscript) setIsTranscriptModalOpen(true);
                  }}
                  onKeyDown={(event) => {
                    if (liveTranscript && (event.key === "Enter" || event.key === " ")) {
                      event.preventDefault();
                      setIsTranscriptModalOpen(true);
                    }
                  }}
                  aria-label={liveTranscript ? "Open full live transcript popup" : undefined}
                  className={`flex min-h-[120px] flex-1 flex-col overflow-hidden rounded-2xl border border-cyan-300/16 bg-[#0f1b2d] p-3 text-white transition sm:min-h-[220px] sm:p-4 ${
                    liveTranscript ? "cursor-pointer hover:border-cyan-300/40" : ""
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200/80">
                        Live Transcript
                      </p>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          isLiveStreaming || isSpeaking
                            ? "bg-emerald-400/20 text-emerald-200"
                            : "bg-white/8 text-stone-200"
                        }`}
                      >
                        {isLiveStreaming ? "Streaming" : isSpeaking ? "Speaking" : "Ready"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {liveTranscript ? (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setIsTranscriptModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 transition hover:bg-cyan-400/20"
                        >
                          <Maximize2Icon className="size-3" />
                          Expand
                        </button>
                      ) : null}
                      <CopyReplyButton compact text={liveTranscript} />
                    </div>
                  </div>

                  <div
                    ref={transcriptScrollRef}
                    className="min-h-0 min-w-0 flex-1 overflow-y-auto pr-1.5 text-sm leading-7 text-stone-100"
                  >
                    {liveTranscript ? (
                      <FormattedMessage content={liveTranscript} />
                    ) : (
                      <span className="text-stone-400">
                        The live transcript will appear here while the AI speaks.
                      </span>
                    )}
                  </div>
                </div>

                {mode === "interview" && interviewFeedback.length > 0 ? (
                  <div
                    className={`shrink-0 rounded-2xl border p-3 transition ${
                      showFeedbackPulse
                        ? "border-emerald-400 bg-emerald-400/10 feedback-glow"
                        : "border-amber-300/12 bg-[#251d14]"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <SparklesIcon className={`size-4 text-amber-300 ${showFeedbackPulse ? "feedback-bounce" : ""}`} />
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                          Interview Feedback
                        </h3>
                      </div>
                      {celebrationMessage ? (
                        <span className="rounded-full border border-emerald-300/30 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                          {celebrationMessage}
                        </span>
                      ) : null}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      {interviewFeedback.map((item) => (
                        <div key={item.title} className="rounded-xl border border-white/8 bg-black/25 p-2.5">
                          <p className="text-[10px] uppercase tracking-[0.16em] text-stone-400">{item.title}</p>
                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-stone-100">{item.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Voice Answer Controls */}
                <div className="shrink-0 rounded-2xl border border-white/10 bg-[#120f14] p-2.5 sm:p-3.5">
                  {speechInputError ? (
                    <p className="mb-1.5 text-[11px] leading-4 text-amber-200 sm:text-xs">{speechInputError}</p>
                  ) : null}
                  {!isSecureOrigin ? (
                    <p className="mb-1.5 text-[11px] text-amber-200 sm:text-xs">
                      Microphone requires HTTPS or localhost.
                    </p>
                  ) : null}

                  <div className="flex items-center gap-2 sm:gap-2.5">
                    <button
                      type="button"
                      disabled={!isSpeechInputSupported || isSending}
                      onClick={() => toggleListening(input)}
                      aria-label={isListening ? "Stop listening" : "Tap to speak"}
                      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm ${
                        isListening
                          ? "bg-cyan-300 text-black shadow-[0_0_24px_rgba(34,211,238,0.3)]"
                          : "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                      } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      {isListening ? <MicOffIcon className="size-4" /> : <MicIcon className="size-4" />}
                      <span className="hidden sm:inline">
                        {isListening ? "Stop Listening" : isTranscribing ? "Processing..." : "Tap to Speak"}
                      </span>
                      <span className="sm:hidden">
                        {isListening ? "Stop" : isTranscribing ? "..." : "Speak"}
                      </span>
                    </button>

                    <input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={onKeyDown}
                      placeholder={
                        isListening
                          ? "Listening..."
                          : mode === "interview"
                            ? "Speak or type answer..."
                            : "Speak or type a question..."
                      }
                      className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0a080c] px-3 py-2.5 text-sm text-white outline-none transition focus:border-emerald-400 sm:rounded-2xl sm:px-4 sm:py-3"
                    />

                    {isSending ? (
                      <button
                        type="button"
                        onClick={stopGenerating}
                        aria-label="Stop"
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30 sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm"
                      >
                        <SquareIcon className="size-4 fill-current" />
                        <span className="hidden sm:inline">Stop</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canSend}
                        onClick={() => sendMessage()}
                        aria-label="Send Voice"
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2.5 text-xs font-semibold text-black transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-700/40 disabled:text-stone-400 sm:rounded-2xl sm:px-5 sm:py-3 sm:text-sm"
                      >
                        <SendIcon className="size-4" />
                        <span className="hidden sm:inline">Send Voice</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Full Live Transcript Popup Modal */}
      {isTranscriptModalOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
          onClick={() => setIsTranscriptModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Full live transcript"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="flex h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-cyan-300/25 bg-[#0d1626] text-white shadow-2xl sm:h-auto sm:max-h-[85vh] sm:rounded-[28px]"
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#122036] px-4 py-3.5 sm:px-6">
              <div className="flex items-center gap-2.5">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-200">
                  Live Transcript
                </p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    isLiveStreaming || isSpeaking
                      ? "bg-emerald-400/20 text-emerald-200"
                      : "bg-white/10 text-stone-200"
                  }`}
                >
                  {isLiveStreaming ? "Streaming" : isSpeaking ? "Speaking" : "Ready"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !voiceSpeakerOn;
                    setVoiceSpeakerOn(next);
                    if (!next) stopSpeaking();
                  }}
                  aria-label={voiceSpeakerOn ? "Mute speaker" : "Enable speaker"}
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                    voiceSpeakerOn ? "bg-emerald-500 text-black" : "bg-white/8 text-white"
                  }`}
                >
                  {voiceSpeakerOn ? <Volume2Icon className="size-3.5" /> : <VolumeXIcon className="size-3.5" />}
                </button>
                {isSpeaking ? (
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-400/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200"
                  >
                    <SquareIcon className="size-3 fill-current" />
                    Stop
                  </button>
                ) : null}
                <CopyReplyButton compact text={liveTranscript} />
                <button
                  type="button"
                  onClick={() => setIsTranscriptModalOpen(false)}
                  aria-label="Close live transcript popup"
                  className="flex size-8 items-center justify-center rounded-full border border-white/15 bg-white/8 text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <XIcon className="size-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 text-sm leading-7 text-stone-100 sm:px-6 sm:py-5">
              {liveTranscript ? (
                <FormattedMessage content={liveTranscript} />
              ) : (
                <p className="text-stone-400">No transcript text available yet.</p>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-white/10 bg-[#0b1320] px-4 py-3 sm:px-6">
              <span className="truncate text-xs text-stone-400">
                {lastProvider !== "-" ? `${lastProvider} • ${lastModel}` : "Voice Coach"}
              </span>
              <button
                type="button"
                onClick={() => setIsTranscriptModalOpen(false)}
                className="rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AiCoachPage;
