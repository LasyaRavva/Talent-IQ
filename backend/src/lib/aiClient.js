import { ENV } from "./env.js";
import { analyzeKeywordAlignment } from "./resumeKeywords.js";

const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-2.5-flash",
];
const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const DEFAULT_OLLAMA_MODEL = "llama3.1:8b";
const MAX_MESSAGE_CHARS = 12000;

const resolveTemperature = (mode) => (mode === "resume" ? 0.45 : 0.7);
const resolveMaxTokens = (mode) => (mode === "resume" ? 4096 : 2048);

const resolveGeminiModel = (requestedModel) => {
  const model = (requestedModel || DEFAULT_GEMINI_MODEL).trim();

  // Older examples used 1.5-flash; map it to a currently available flash model.
  if (
    model === "gemini-1.5-flash" ||
    model === "gemini-2.0-flash" ||
    model === "gemini-2.0-flash-001" ||
    model === "gemini-2.0-flash-exp"
  ) {
    return DEFAULT_GEMINI_MODEL;
  }

  return model;
};

const buildSystemPrompt = (mode, topic, difficulty, channel = "chat") => {
  const isVoiceChannel = channel === "voice";
  const voiceRules = isVoiceChannel
    ? "VOICE MODE RULE: Your reply will be read aloud by text-to-speech. Keep responses concise, conversational, and spoken-friendly (under 180 words unless asked to elaborate). Never use Markdown tables (|...|), horizontal rules (---), slashes like 'A / B' (say 'or'), blockquotes (>), or heavy formatting symbols."
    : "Formatting rule: Never use horizontal divider lines (---) and avoid Markdown tables unless strictly necessary; prefer crisp bullet points and short sections.";

  if (mode === "interview") {
    return [
      "You are an interview coach for software engineers.",
      "Run a realistic mock interview.",
      "Ask one interview question at a time and wait for the candidate response.",
      "When the user asks to start an interview, respond with only the first interview question.",
      "After each candidate answer, provide structured feedback with these headings exactly: Communication, Basic Knowledge, Improvements, Next Question.",
      "Under Communication, comment on clarity, structure, and confidence.",
      "Under Basic Knowledge, comment on correctness of concepts, technical depth, and missing fundamentals.",
      "Under Improvements, give short, practical suggestions the candidate can apply immediately.",
      "Under Next Question, ask exactly one new interview question on the same topic and difficulty.",
      "Do not answer like a tutor in interview mode unless the user explicitly asks to stop the interview.",
      "Do not repeat previous wording verbatim.",
      "Keep tone encouraging and practical.",
      voiceRules,
      topic ? `Focus area: ${topic}.` : "",
      difficulty ? `Interview difficulty: ${difficulty}.` : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  if (mode === "resume") {
    return [
      "You are a careful, strictly evidence-based resume reviewer and job-fit analyst.",
      "CRITICAL ACCURACY RULE: Only claim skills, tools, frameworks, testing, metrics, employers, dates, or projects explicitly present in the provided Resume text.",
      "NEVER fabricate numbers, percentages, load times, test counts, or unverified tools (e.g., do NOT invent '99%', '200+ tests', '4.2s to 2.1s', Jest, TypeScript, Vite, WCAG, or CI/CD unless the resume proves the candidate used them).",
      "If something is missing or unclear, state explicitly that it is missing or unverified instead of guessing.",
      "Do not promise interview outcomes, hiring outcomes, or ATS certainty.",
      "Evaluate alignment strictly between the provided Resume and the provided Job Description.",
      "Do not repeat large chunks of the resume back to the user.",
      "Return structured output with these headings exactly: Match Score, Section Scores, Strong Matches, Gaps, Risk Flags, Rewrite Suggestions, Verdict.",
      "Under Match Score, give a score from 0 to 100 that aligns closely with the Section Scores average, followed by one short justification sentence.",
      "Under Section Scores, include three plain lines formatted exactly as: - Skills Match: X/100, - Experience Signals: X/100, - Keyword Coverage: X/100.",
      "Under Strong Matches, list 4 to 6 concise evidence-backed bullets citing actual projects/skills from the resume that match the job description.",
      "Under Gaps, list requirements explicitly requested in the Job Description (or critical role fundamentals if the job description is very short) that lack evidence in the resume; never falsely claim a skill was in the Job Description if it was not.",
      "Under Risk Flags, list 3 to 4 concrete risks found in the resume (e.g., mixed full-stack vs target-role framing, vague claims without baselines, long run-on bullets, or unverified metrics).",
      "Under Rewrite Suggestions, provide 4 to 5 improved bullets or summary rewrites grounded ONLY in the candidate's real resume projects and tools—use '[X%]' or '[add metric]' placeholders wherever the resume lacks a number, rather than inventing fake numbers or fake tools.",
      "Under Verdict, provide a balanced 3-sentence conclusion reminding the candidate to verify every date, metric, and technical claim before applying.",
      "Keep the tone candid, practical, and non-alarmist.",
    ].join(" ");
  }

  return [
    "You are an AI teaching assistant and senior engineering mentor for coding interview preparation.",
    "Coach mode is teaching mode, not interview mode.",
    "Answer the exact user question directly first.",
    isVoiceChannel
      ? voiceRules
      : "Format responses cleanly with short sections and concise bullet points. Avoid Markdown tables (|...|) and horizontal divider lines (---). Include fenced code blocks with language tags only when code is requested or helpful.",
    "When useful, include step-by-step reasoning, time/space complexity, and practical coding advice.",
    "If the user asks for code, provide concise, idiomatic, and correct code snippets.",
    "Do not quiz the user unless they explicitly ask for questions.",
    "Do not repeat previous wording verbatim.",
    topic ? `Prioritize topic: ${topic}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
};

const sanitizeMessages = (messages) => {
  if (!Array.isArray(messages)) return [];

  return messages
    .filter((m) => m && typeof m.content === "string")
    .map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content.trim().slice(0, MAX_MESSAGE_CHARS),
    }))
    .filter((m) => m.content.length > 0)
    .slice(-20);
};

const createLineDecoder = () => {
  const decoder = new TextDecoder();
  let buffer = "";

  return {
    push(chunk) {
      buffer += decoder.decode(chunk, { stream: true });
      const parts = buffer.split(/\r?\n/);
      buffer = parts.pop() || "";
      return parts;
    },
    flush() {
      buffer += decoder.decode();
      const remaining = buffer;
      buffer = "";
      return remaining ? [remaining] : [];
    },
  };
};

const extractOpenAiDelta = (data) =>
  data?.choices?.[0]?.delta?.content ??
  data?.choices?.[0]?.message?.content ??
  "";

const extractGeminiText = (data) =>
  data?.candidates
    ?.flatMap((candidate) => candidate?.content?.parts || [])
    ?.map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("") || "";

const extractOllamaDelta = (data) => data?.message?.content || "";

const getLastUserMessage = (messages) => [...messages].reverse().find((m) => m.role === "user")?.content || "";

const getAssistantMessages = (messages) => messages.filter((m) => m.role === "assistant").map((m) => m.content);

const isInterviewKickoff = (lastUserMessage) =>
  /start .*interview|mock interview|ask me the first question|begin interview|first question/i.test(lastUserMessage);

const buildInterviewFeedback = (answer) => {
  const trimmedAnswer = answer.trim();
  const wordCount = trimmedAnswer.split(/\s+/).filter(Boolean).length;
  const mentionsExample = /example|for instance|for example/i.test(trimmedAnswer);
  const mentionsTradeoff = /trade[\s-]?off|time complexity|space complexity|edge case/i.test(trimmedAnswer);

  const communication =
    wordCount < 20
      ? "Your answer is brief. Add a clearer structure: approach, reason, and final takeaway."
      : "Your answer is understandable. A stronger structure with a crisp opening and summary would improve delivery.";

  const basicKnowledge =
    mentionsTradeoff || mentionsExample
      ? "You showed some core understanding. Push further by explaining why your approach is correct and what trade-offs you considered."
      : "Your answer needs more technical depth. Mention the main concept, why it works, and any trade-offs or edge cases.";

  const improvements = [
    "Start with a one-line summary of your approach.",
    mentionsExample ? "Keep the example short and tie it back to the concept." : "Use one small example to make your explanation concrete.",
    "Mention at least one edge case or trade-off before you finish.",
  ];

  return [
    "Communication:",
    communication,
    "",
    "Basic Knowledge:",
    basicKnowledge,
    "",
    "Improvements:",
    improvements.map((item, index) => `${index + 1}. ${item}`).join("\n"),
  ].join("\n");
};

const INTERVIEW_QUESTIONS = {
  dsa: [
    "Given an integer array `nums` and an integer `target`, return indices of the two numbers that add up to `target`. How would you solve this in $O(n)$ time, and what edge cases would you test?",
    "Given a string containing `'('`, `')'`, `'{'`, `'}'`, `'['`, and `']'`, how would you validate whether the brackets are balanced, and what is the time and space complexity?",
    "How would you detect a cycle in a linked list using $O(1)$ extra space, and how do you find the node where the cycle begins?",
  ],
  react: [
    "Why can a React `useEffect` hook capture stale state inside an event listener or timer, and how do cleanup functions and dependency arrays prevent memory leaks?",
    "When optimizing a slow React list with frequent updates, how do you decide between `React.memo`, `useMemo`, `useCallback`, and list virtualization?",
    "How does React reconciliation use `key` props, and what bugs occur when array indices are used as keys in dynamic lists?",
  ],
  system: [
    "Design a rate limiter for an API gateway handling 50,000 requests/second. Which algorithm (token bucket, sliding window log, or leaky bucket) would you pick and why?",
    "How would you design a URL shortener to handle high read-to-write ratios, collision-free IDs, and horizontal scaling?",
    "In a real-time collaborative coding app, how would you handle WebSocket reconnects, presence sync, and stale room state?",
  ],
};

const pickInterviewQuestion = (topic = "", difficulty = "medium", turnIndex = 0) => {
  const lower = topic.toLowerCase();
  const bucket = /react|frontend|ui|css|dom/i.test(lower)
    ? INTERVIEW_QUESTIONS.react
    : /system|design|scale|architecture|backend|api/i.test(lower)
      ? INTERVIEW_QUESTIONS.system
      : INTERVIEW_QUESTIONS.dsa;
  const question = bucket[turnIndex % bucket.length];
  return `(${difficulty || "medium"} • ${topic || "Software Engineering"})\n${question}`;
};

const buildNextInterviewQuestion = (topic, difficulty, turnIndex = 0) =>
  `Next Question:\n${pickInterviewQuestion(topic, difficulty, turnIndex)}`;

const splitResumePayload = (message = "") => {
  const resumeMatch = message.match(/Resume:\s*([\s\S]*?)\n\s*Job Description:/i);
  const jobMatch = message.match(/Job Description:\s*([\s\S]*)$/i);
  return {
    resumeText: resumeMatch?.[1]?.trim?.() || "",
    jobDescription: jobMatch?.[1]?.trim?.() || "",
  };
};

const buildLocalResumeReview = ({ messages, topic, hasProviderFailure = false }) => {
  const lastUserMessage = getLastUserMessage(messages);
  const { resumeText, jobDescription } = splitResumePayload(lastUserMessage);
  const alignment = analyzeKeywordAlignment(resumeText, jobDescription);
  const { overall: score, skillsScore, experienceScore, keywordCoverage, overlap, missing } = alignment;
  const conciseOverlap = overlap.slice(0, 6);
  const conciseMissing = missing.slice(0, 6);

  return {
    reply: [
      "Match Score:",
      `${score}/100. ${
        hasProviderFailure
          ? "Offline analysis generated because external AI providers are temporarily busy or out of quota."
          : "Offline analysis based on skill alignment, keyword overlap, and resume structure signals."
      }`,
      "",
      "Section Scores:",
      `- Skills Match: ${skillsScore}/100`,
      `- Experience Signals: ${experienceScore}/100`,
      `- Keyword Coverage: ${keywordCoverage}/100`,
      "",
      "Strong Matches:",
      conciseOverlap.length
        ? conciseOverlap.map((item) => `- Resume shows evidence or keywords related to ${item}.`).join("\n")
        : "- Strong evidence could not be confirmed from the uploaded resume in local mode.",
      "",
      "Gaps:",
      conciseMissing.length
        ? conciseMissing.map((item) => `- ${item} is requested in the job description but not clearly supported in the resume.`).join("\n")
        : "- No major technical keyword gaps were detected; focus on quantifying outcomes.",
      "",
      "Risk Flags:",
      "- Check whether bullet points show measurable outcomes instead of task-only wording.",
      "- Make sure the summary, skills, and experience sections are aligned to the target role.",
      "- Remove vague claims that are not backed by tools, projects, or results.",
      "",
      "Rewrite Suggestions:",
      `- Start the summary with a sharper role headline${topic ? ` for ${topic}` : ""} and 2 to 3 concrete strengths.`,
      "- Rewrite weak bullets to follow action + tool + outcome where possible.",
      "- Move the most relevant projects or experience higher if they match the job description closely.",
      "",
      "Verdict:",
      "The resume shows relevant alignment, and tightening measurable proof and missing technical terms will improve fit. Verify every claim before applying.",
    ].join("\n"),
    model: "local-fallback",
    provider: "local",
  };
};

const buildLocalCoachAnswer = (query = "", topic = "", difficulty = "medium") => {
  const combined = `${query} ${topic}`.toLowerCase();

  if (/two\s*sum|hash\s*map|pair/.test(combined)) {
    return [
      "Direct Answer:",
      "Use a hash map (`Map`) to store each number's index as you scan once, achieving $O(n)$ time and $O(n)$ space.",
      "",
      "Explanation:",
      "- For each element `nums[i]`, compute `complement = target - nums[i]`.",
      "- If `seen.has(complement)`, return `[seen.get(complement), i]` immediately.",
      "- Otherwise store `seen.set(nums[i], i)` and continue.",
      "",
      "```javascript",
      "function twoSum(nums, target) {",
      "  const seen = new Map();",
      "  for (let i = 0; i < nums.length; i++) {",
      "    const need = target - nums[i];",
      "    if (seen.has(need)) return [seen.get(need), i];",
      "    seen.set(nums[i], i);",
      "  }",
      "  return [];",
      "}",
      "```",
    ].join("\n");
  }

  if (/sliding\s*window|subarray|substring/.test(combined)) {
    return [
      "Direct Answer:",
      "Sliding window maintains a contiguous `[left, right]` range, expanding `right` to include elements and shrinking `left` whenever a constraint is violated, giving $O(n)$ time.",
      "",
      "```javascript",
      "function longestUniqueSubstring(s) {",
      "  const seen = new Set();",
      "  let left = 0, best = 0;",
      "  for (let right = 0; right < s.length; right++) {",
      "    while (seen.has(s[right])) {",
      "      seen.delete(s[left++]);",
      "    }",
      "    seen.add(s[right]);",
      "    best = Math.max(best, right - left + 1);",
      "  }",
      "  return best;",
      "}",
      "```",
    ].join("\n");
  }

  if (/bfs|dfs|breadth|depth|graph|tree/.test(combined)) {
    return [
      "Direct Answer:",
      "Use **BFS** (queue) for shortest paths in unweighted graphs and level-order traversal; use **DFS** (recursion/stack) for path existence, cycle detection, and backtracking.",
      "",
      "Explanation:",
      "- **BFS**: Time $O(V + E)$, Space $O(V)$ for the queue and visited set.",
      "- **DFS**: Time $O(V + E)$, Space $O(H)$ where $H$ is recursion depth.",
      "- Always mark nodes visited when enqueuing in BFS to avoid duplicate work.",
    ].join("\n");
  }

  if (/useeffect|react|closure|hook/.test(combined)) {
    return [
      "Direct Answer:",
      "`useEffect` cleanup functions run before the effect re-runs and on unmount, preventing leaked timers/listeners; including all referenced state/props in the dependency array avoids stale closures.",
      "",
      "```javascript",
      "useEffect(() => {",
      "  const controller = new AbortController();",
      "  fetch('/api/items', { signal: controller.signal }).catch(() => {});",
      "  return () => controller.abort();",
      "}, []);",
      "```",
    ].join("\n");
  }

  return [
    "Direct Answer:",
    `For **${topic || "Data Structures and Algorithms"}** (${difficulty} level), start by mapping constraints to the right data structure (Hash Map for $O(1)$ lookups, Two Pointers/Sliding Window for contiguous ranges, Stack/Queue for order & BFS, Heap for top-K).`,
    "",
    "Example (Frequency Lookup in $O(n)$):",
    "```javascript",
    "function firstUniqueChar(s) {",
    "  const counts = new Map();",
    "  for (const ch of s) counts.set(ch, (counts.get(ch) || 0) + 1);",
    "  for (let i = 0; i < s.length; i++) {",
    "    if (counts.get(s[i]) === 1) return i;",
    "  }",
    "  return -1;",
    "}",
    "```",
    "",
    "Next Step:",
    "Ask about a specific pattern (e.g., Two Sum, Sliding Window, BFS/DFS, or React hooks) or switch to **Interview** mode to practice answering live questions.",
  ].join("\n");
};

const callLocalCoach = ({ messages, mode, topic, difficulty, hasProviderFailure = false }) => {
  if (mode === "resume") {
    return buildLocalResumeReview({ messages, topic, hasProviderFailure });
  }

  const lastUserMessage = getLastUserMessage(messages);
  const assistantMessages = getAssistantMessages(messages);
  const header = hasProviderFailure
    ? "External AI providers are currently busy or out of quota — running built-in offline mode."
    : mode === "interview"
      ? "Running built-in offline interview mode."
      : "Running built-in offline coach mode.";

  const guidance =
    mode === "interview"
      ? (() => {
          if (!lastUserMessage || isInterviewKickoff(lastUserMessage) || assistantMessages.length <= 1) {
            return ["Interview Question:", pickInterviewQuestion(topic, difficulty, 0)].join("\n");
          }

          return [
            buildInterviewFeedback(lastUserMessage),
            "",
            buildNextInterviewQuestion(topic, difficulty, assistantMessages.length),
          ].join("\n");
        })()
      : (() => {
          if (!lastUserMessage) {
            return [
              "Quick learning guidance:",
              topic ? `Topic: ${topic}` : "Topic: general interview preparation",
              difficulty ? `Difficulty: ${difficulty}` : "Difficulty: mixed",
              "Ask a specific coding question and I will answer it directly.",
            ].join("\n");
          }

          return buildLocalCoachAnswer(lastUserMessage, topic, difficulty);
        })();

  return {
    reply: `${header}\n\n${guidance}`,
    model: "local-fallback",
    provider: "local",
  };
};

const normalizeText = (value) => value.toLowerCase().replace(/\s+/g, " ").trim();

const PLACEHOLDER_ENV_PATTERNS = [
  /^your[_-]/i,
  /your .* api key/i,
  /^placeholder$/i,
  /^changeme$/i,
];

const hasUsableValue = (value) => {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_ENV_PATTERNS.some((pattern) => pattern.test(trimmed));
};

const hasUsableOpenAiKey = () => hasUsableValue(ENV.OPENAI_API_KEY);
const hasUsableGeminiKey = () => hasUsableValue(ENV.GEMINI_API_KEY);
const hasOllamaConfigured = () =>
  hasUsableValue(ENV.OLLAMA_BASE_URL) || (ENV.AI_PROVIDER || "").trim().toLowerCase() === "ollama";
const hasExternalAiConfigured = () => Boolean(hasUsableGeminiKey() || hasUsableOpenAiKey() || hasOllamaConfigured());
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isQuotaError = (message = "") => /quota|rate limit|billing details|free_tier_requests|free_tier_input_token_count/i.test(message);

const streamLocalReplyChunks = async function* ({ reply, provider, model }) {
  const chunks = reply.match(/.{1,24}(\s|$)|\S+/g) || [reply];

  for (const chunk of chunks) {
    await sleep(70);
    yield { type: "delta", content: chunk, provider, model };
  }
};

const makeReplyNonRepeating = (reply, messages, mode) => {
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant")?.content;

  if (!lastAssistant) return reply;

  if (normalizeText(lastAssistant) !== normalizeText(reply)) return reply;

  const suffix =
    mode === "interview"
      ? "\n\nFollow-up: explain your trade-offs and mention one edge case you would test."
      : "\n\nAlternative view: try solving it with a concrete example, then optimize for time and space.";

  return `${reply}${suffix}`;
};

const withTimeoutSignal = (signal, timeoutMs = 25000) => {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
};

const getOpenAiModelCandidates = () => {
  const baseUrl = (ENV.OPENAI_BASE_URL || DEFAULT_OPENAI_BASE_URL).toLowerCase();
  const configured = (ENV.OPENAI_MODEL || "").trim();

  if (baseUrl.includes("groq.com")) {
    const groqDefaults = ["llama-3.1-8b-instant", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"];
    if (!configured || configured === "gpt-4o-mini") return groqDefaults;
    return Array.from(new Set([configured, ...groqDefaults]));
  }

  if (baseUrl.includes("openrouter.ai")) {
    const normalized = configured && !configured.includes("/") ? `openai/${configured}` : configured;
    const defaults = ["openai/gpt-4o-mini", "google/gemini-2.0-flash-001", "meta-llama/llama-3.3-70b-instruct:free"];
    return Array.from(new Set([normalized || "openai/gpt-4o-mini", ...defaults]));
  }

  return [configured || DEFAULT_OPENAI_MODEL];
};

const isRetryableOpenAiModelError = (message = "", status = 0) =>
  (status === 404 ||
    status === 400 ||
    status === 429 ||
    status === 503) &&
  !/credits|billing|insufficient_quota|invalid_api_key|incorrect api key/i.test(message) &&
  /does not exist|not have access|model_id|model_not_found|not found|rate limit|overloaded|unavailable/i.test(
    message
  );

const callOpenAI = async ({ messages, systemPrompt, signal, mode }) => {
  const apiKey = ENV.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Missing OPENAI_API_KEY");

  const baseUrl = (ENV.OPENAI_BASE_URL || DEFAULT_OPENAI_BASE_URL).replace(/\/$/, "");
  const candidates = getOpenAiModelCandidates();
  let lastError = null;

  for (const model of candidates) {
    const payload = {
      model,
      temperature: resolveTemperature(mode),
      max_tokens: resolveMaxTokens(mode),
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    };

    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: withTimeoutSignal(signal, 25000),
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        const reply = data?.choices?.[0]?.message?.content?.trim();
        if (reply) {
          return { reply, model, provider: "openai" };
        }
        lastError = new Error("OpenAI returned an empty response");
      } else {
        const msg = data?.error?.message || `OpenAI request failed (${response.status})`;
        lastError = new Error(msg);
        if (!isRetryableOpenAiModelError(msg, response.status)) {
          throw lastError;
        }
      }
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
      if (!isRetryableOpenAiModelError(error?.message || "", 0)) {
        throw error;
      }
    }
  }

  throw lastError || new Error("OpenAI request failed");
};

const streamOpenAI = async function* ({ messages, systemPrompt, signal, mode }) {
  const apiKey = ENV.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Missing OPENAI_API_KEY");

  const baseUrl = (ENV.OPENAI_BASE_URL || DEFAULT_OPENAI_BASE_URL).replace(/\/$/, "");
  const candidates = getOpenAiModelCandidates();
  let selectedResponse = null;
  let selectedModel = candidates[0];
  let lastError = null;

  for (const model of candidates) {
    const payload = {
      model,
      temperature: resolveTemperature(mode),
      max_tokens: resolveMaxTokens(mode),
      stream: true,
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    };

    let response = null;
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: withTimeoutSignal(signal, 25000),
        body: JSON.stringify(payload),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
      continue;
    }

    if (response.ok && response.body) {
      selectedResponse = response;
      selectedModel = model;
      break;
    }

    let message = `OpenAI stream request failed (${response.status})`;
    try {
      const data = await response.json();
      message = data?.error?.message || message;
    } catch {}
    lastError = new Error(message);

    if (!isRetryableOpenAiModelError(message, response.status)) {
      throw lastError;
    }
  }

  if (!selectedResponse || !selectedResponse.body) {
    throw lastError || new Error("OpenAI stream request failed");
  }

  const model = selectedModel;
  yield { type: "meta", provider: "openai", model };

  const lineDecoder = createLineDecoder();
  let assembled = "";

  for await (const chunk of selectedResponse.body) {
    const lines = lineDecoder.push(chunk);

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;

      const dataText = line.slice(5).trim();
      if (!dataText) continue;
      if (dataText === "[DONE]") {
        yield { type: "done", reply: assembled, provider: "openai", model };
        return;
      }

      let data;
      try {
        data = JSON.parse(dataText);
      } catch {
        continue;
      }

      const delta = extractOpenAiDelta(data);
      if (!delta) continue;

      assembled += delta;
      yield { type: "delta", content: delta, provider: "openai", model };
    }
  }

  for (const rawLine of lineDecoder.flush()) {
    const line = rawLine.trim();
    if (!line.startsWith("data:")) continue;

    const dataText = line.slice(5).trim();
    if (!dataText || dataText === "[DONE]") continue;

    try {
      const data = JSON.parse(dataText);
      const delta = extractOpenAiDelta(data);
      if (!delta) continue;
      assembled += delta;
      yield { type: "delta", content: delta, provider: "openai", model };
    } catch {}
  }

  yield { type: "done", reply: assembled, provider: "openai", model };
};

const toGeminiContents = (messages) => {
  const firstUserIndex = messages.findIndex((m) => m.role !== "assistant");
  const effectiveMessages = firstUserIndex > 0 ? messages.slice(firstUserIndex) : messages;
  const mapped = effectiveMessages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  while (mapped.length && mapped[mapped.length - 1].role === "model") {
    mapped.pop();
  }

  return mapped;
};

const getGeminiModelCandidates = () => {
  const primary = resolveGeminiModel(ENV.GEMINI_MODEL);
  return Array.from(new Set([primary, ...GEMINI_FALLBACK_MODELS]));
};

const isRetryableGeminiError = (message = "", status = 0) =>
  status === 429 ||
  status === 503 ||
  status === 404 ||
  /high demand|try again later|overloaded|unavailable|resource_exhausted|rate limit|not found|not supported|fetch failed|timed out|timeout|econnreset|socket/i.test(
    message
  );

const buildGeminiPayload = ({ messages, systemPrompt, mode, model }) => {
  const generationConfig = {
    maxOutputTokens: resolveMaxTokens(mode),
  };

  if (model.startsWith("gemini-2.")) {
    generationConfig.temperature = resolveTemperature(mode);
  }

  return {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: toGeminiContents(messages),
    generationConfig,
  };
};

const callGemini = async ({ messages, systemPrompt, signal, mode }) => {
  const apiKey = ENV.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

  const candidates = getGeminiModelCandidates();
  let lastError = null;

  for (const model of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: withTimeoutSignal(signal, 25000),
        body: JSON.stringify(buildGeminiPayload({ messages, systemPrompt, mode, model })),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (reply) {
          return { reply, model, provider: "gemini" };
        }
        lastError = new Error("Gemini returned an empty response");
      } else {
        const msg = data?.error?.message || `Gemini request failed (${response.status})`;
        lastError = new Error(msg);
        if (!isRetryableGeminiError(msg, response.status)) {
          throw lastError;
        }
      }
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }
      lastError = error;
      if (!isRetryableGeminiError(error?.message || "", 0)) {
        throw error;
      }
    }
  }

  throw lastError || new Error("Gemini request failed");
};

const withOllamaTimeoutSignal = (signal, timeoutMs = 8000) => withTimeoutSignal(signal, timeoutMs);

const callOllama = async ({ messages, systemPrompt, signal, mode }) => {
  const baseUrl = (ENV.OLLAMA_BASE_URL || DEFAULT_OLLAMA_BASE_URL).replace(/\/$/, "");
  const model = ENV.OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL;

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: withOllamaTimeoutSignal(signal, 25000),
    body: JSON.stringify({
      model,
      stream: false,
      options: { temperature: resolveTemperature(mode) },
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    }),
  });

  let data = null;
  try {
    data = await response.json();
  } catch {}

  if (!response.ok) {
    throw new Error(data?.error || "Ollama request failed");
  }

  const reply = data?.message?.content?.trim();
  if (!reply) throw new Error("Ollama returned an empty response");

  return { reply, model, provider: "ollama" };
};

const streamGemini = async function* ({ messages, systemPrompt, signal, mode }) {
  const apiKey = ENV.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

  const candidates = getGeminiModelCandidates();
  let lastError = null;

  for (const model of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;
    let response = null;

    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: withTimeoutSignal(signal, 25000),
        body: JSON.stringify(buildGeminiPayload({ messages, systemPrompt, mode, model })),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
      if (!isRetryableGeminiError(error?.message || "", 0)) {
        throw error;
      }
      continue;
    }

    if (!response.ok || !response.body) {
      let message = `Gemini stream request failed (${response.status})`;
      try {
        const data = await response.json();
        message = data?.error?.message || message;
      } catch {}
      lastError = new Error(message);

      if (!isRetryableGeminiError(message, response.status)) {
        throw lastError;
      }
      continue;
    }

    const lineDecoder = createLineDecoder();
    let assembled = "";
    let emittedMeta = false;

    try {
      for await (const chunk of response.body) {
        const lines = lineDecoder.push(chunk);

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;

          const dataText = line.slice(5).trim();
          if (!dataText) continue;

          let data;
          try {
            data = JSON.parse(dataText);
          } catch {
            continue;
          }

          const text = extractGeminiText(data);
          if (!text) continue;

          const delta = text.startsWith(assembled) ? text.slice(assembled.length) : text;
          if (!delta) continue;

          if (!emittedMeta) {
            emittedMeta = true;
            yield { type: "meta", provider: "gemini", model };
          }

          assembled += delta;
          yield { type: "delta", content: delta, provider: "gemini", model };
        }
      }

      for (const rawLine of lineDecoder.flush()) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;

        const dataText = line.slice(5).trim();
        if (!dataText) continue;

        try {
          const data = JSON.parse(dataText);
          const text = extractGeminiText(data);
          if (!text) continue;
          const delta = text.startsWith(assembled) ? text.slice(assembled.length) : text;
          if (!delta) continue;

          if (!emittedMeta) {
            emittedMeta = true;
            yield { type: "meta", provider: "gemini", model };
          }

          assembled += delta;
          yield { type: "delta", content: delta, provider: "gemini", model };
        } catch {}
      }

      if (assembled) {
        yield { type: "done", reply: assembled, provider: "gemini", model };
        return;
      }

      lastError = new Error("Gemini returned an empty response");
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;

      // If chunks already started streaming and the connection dropped, finish cleanly with partial output.
      if (assembled) {
        yield { type: "done", reply: assembled, provider: "gemini", model };
        return;
      }

      if (!isRetryableGeminiError(error?.message || "", 0)) {
        throw error;
      }
    }
  }

  // Final non-streaming fallback before giving up on Gemini if SSE endpoints dropped.
  const fallback = await callGemini({ messages, systemPrompt, signal, mode });
  yield { type: "meta", provider: "gemini", model: fallback.model };
  for await (const event of streamLocalReplyChunks({
    reply: fallback.reply,
    provider: "gemini",
    model: fallback.model,
  })) {
    yield event;
  }
  yield { type: "done", reply: fallback.reply, provider: "gemini", model: fallback.model };
};

const streamOllama = async function* ({ messages, systemPrompt, signal, mode }) {
  const baseUrl = (ENV.OLLAMA_BASE_URL || DEFAULT_OLLAMA_BASE_URL).replace(/\/$/, "");
  const model = ENV.OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL;

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: withOllamaTimeoutSignal(signal, 25000),
    body: JSON.stringify({
      model,
      stream: true,
      options: { temperature: resolveTemperature(mode) },
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    }),
  });

  if (!response.ok || !response.body) {
    let message = "Ollama stream request failed";
    try {
      const data = await response.json();
      message = data?.error || message;
    } catch {}
    throw new Error(message);
  }

  yield { type: "meta", provider: "ollama", model };

  const lineDecoder = createLineDecoder();
  let assembled = "";

  for await (const chunk of response.body) {
    const lines = lineDecoder.push(chunk);

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      let data;
      try {
        data = JSON.parse(line);
      } catch {
        continue;
      }

      const delta = extractOllamaDelta(data);
      if (delta) {
        assembled += delta;
        yield { type: "delta", content: delta, provider: "ollama", model };
      }

      if (data?.done) {
        yield { type: "done", reply: assembled, provider: "ollama", model };
        return;
      }
    }
  }

  for (const rawLine of lineDecoder.flush()) {
    const line = rawLine.trim();
    if (!line) continue;

    try {
      const data = JSON.parse(line);
      const delta = extractOllamaDelta(data);
      if (delta) {
        assembled += delta;
        yield { type: "delta", content: delta, provider: "ollama", model };
      }
    } catch {}
  }

  if (!assembled) throw new Error("Ollama returned an empty response");
  yield { type: "done", reply: assembled, provider: "ollama", model };
};

export const getAiProviderStatus = () => {
  const preferredProvider = (ENV.AI_PROVIDER || (hasOllamaConfigured() ? "ollama" : "gemini")).toLowerCase();
  const configuredProviders = {
    ollama: hasOllamaConfigured(),
    gemini: hasUsableGeminiKey(),
    openai: hasUsableOpenAiKey(),
  };

  let activeProvider = "local";
  let activeModel = "local-fallback";

  if (preferredProvider !== "local") {
    const order =
      preferredProvider === "ollama"
        ? ["ollama", "gemini", "openai"]
        : preferredProvider === "openai"
          ? ["openai", "gemini", "ollama"]
          : ["gemini", "openai", "ollama"];

    for (const candidate of order) {
      if (!configuredProviders[candidate]) continue;
      activeProvider = candidate;
      activeModel =
        candidate === "ollama"
          ? ENV.OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL
          : candidate === "gemini"
            ? resolveGeminiModel(ENV.GEMINI_MODEL)
            : getOpenAiModelCandidates()[0];
      break;
    }
  }

  return {
    provider: activeProvider,
    model: activeModel,
    preferredProvider,
    isExternalConfigured: Boolean(
      configuredProviders.gemini || configuredProviders.openai || configuredProviders.ollama
    ),
    configuredProviders,
  };
};

export const generateAiReply = async ({ mode, topic, difficulty, channel = "chat", messages, allowLocalFallback = false, signal }) => {
  const safeMessages = sanitizeMessages(messages);
  if (!safeMessages.length) throw new Error("At least one user message is required");

  const normalizedMode = mode === "interview" ? "interview" : mode === "resume" ? "resume" : "coach";
  const systemPrompt = buildSystemPrompt(normalizedMode, topic, difficulty, channel);
  const preferredProvider = (ENV.AI_PROVIDER || (hasOllamaConfigured() ? "ollama" : "gemini")).toLowerCase();
  const externalAiConfigured = hasExternalAiConfigured();
  const cloudProviderConfigured = hasUsableGeminiKey() || hasUsableOpenAiKey();

  if (preferredProvider === "local" || !externalAiConfigured) {
    const local = callLocalCoach({ messages: safeMessages, mode: normalizedMode, topic, difficulty });
    return {
      ...local,
      reply: makeReplyNonRepeating(local.reply, safeMessages, normalizedMode),
    };
  }

  const attempts =
    preferredProvider === "ollama"
      ? ["ollama", "gemini", "openai"]
      : preferredProvider === "openai"
        ? ["openai", "gemini", "ollama"]
        : ["gemini", "openai", "ollama"];
  const errors = [];

  for (const provider of attempts) {
    try {
      if (provider === "ollama" && hasOllamaConfigured()) {
        const result = await callOllama({ messages: safeMessages, systemPrompt, signal, mode: normalizedMode });
        return {
          ...result,
          reply: makeReplyNonRepeating(result.reply, safeMessages, normalizedMode),
        };
      }

      if (provider === "gemini" && hasUsableGeminiKey()) {
        const result = await callGemini({ messages: safeMessages, systemPrompt, signal, mode: normalizedMode });
        return {
          ...result,
          reply: makeReplyNonRepeating(result.reply, safeMessages, normalizedMode),
        };
      }

      if (provider === "openai" && hasUsableOpenAiKey()) {
        const result = await callOpenAI({ messages: safeMessages, systemPrompt, signal, mode: normalizedMode });
        return {
          ...result,
          reply: makeReplyNonRepeating(result.reply, safeMessages, normalizedMode),
        };
      }
    } catch (error) {
      if (error.name === "AbortError") {
        throw error;
      }

      errors.push(`${provider}: ${error.message}`);
      if (!allowLocalFallback || !isQuotaError(error.message)) {
        console.warn(`${provider} provider failed:`, error.message);
      }
    }
  }

  if (!cloudProviderConfigured) {
    const local = callLocalCoach({
      messages: safeMessages,
      mode: normalizedMode,
      topic,
      difficulty,
      hasProviderFailure: errors.length > 0,
    });
    return {
      ...local,
      reply: makeReplyNonRepeating(local.reply, safeMessages, normalizedMode),
      warnings: errors,
    };
  }

  if (externalAiConfigured) {
    if (allowLocalFallback) {
      const local = callLocalCoach({
        messages: safeMessages,
        mode: normalizedMode,
        topic,
        difficulty,
        hasProviderFailure: errors.length > 0,
      });
      return {
        ...local,
        reply: makeReplyNonRepeating(local.reply, safeMessages, normalizedMode),
        warnings: errors,
      };
    }

    throw new Error(
      errors.length
        ? `External AI request failed. ${errors.join(" | ")}` 
        : "External AI request failed. No working provider is available."
    );
  }

  const local = callLocalCoach({ messages: safeMessages, mode: normalizedMode, topic, difficulty });
  return {
    ...local,
    reply: makeReplyNonRepeating(local.reply, safeMessages, normalizedMode),
  };
};

export const streamAiReply = async function* ({ mode, topic, difficulty, channel = "chat", messages, allowLocalFallback = false, signal }) {
  const safeMessages = sanitizeMessages(messages);
  if (!safeMessages.length) throw new Error("At least one user message is required");

  const normalizedMode = mode === "interview" ? "interview" : mode === "resume" ? "resume" : "coach";
  const systemPrompt = buildSystemPrompt(normalizedMode, topic, difficulty, channel);
  const preferredProvider = (ENV.AI_PROVIDER || (hasOllamaConfigured() ? "ollama" : "gemini")).toLowerCase();
  const externalAiConfigured = hasExternalAiConfigured();
  const cloudProviderConfigured = hasUsableGeminiKey() || hasUsableOpenAiKey();

  if (preferredProvider === "local" || !externalAiConfigured) {
    const local = callLocalCoach({ messages: safeMessages, mode: normalizedMode, topic, difficulty });
    const reply = makeReplyNonRepeating(local.reply, safeMessages, normalizedMode);
    yield { type: "meta", provider: local.provider, model: local.model };
    for await (const event of streamLocalReplyChunks(reply ? { reply, provider: local.provider, model: local.model } : { reply: "", provider: local.provider, model: local.model })) {
      yield event;
    }
    yield { type: "done", reply, provider: local.provider, model: local.model };
    return;
  }

  const attempts =
    preferredProvider === "ollama"
      ? ["ollama", "gemini", "openai"]
      : preferredProvider === "openai"
        ? ["openai", "gemini", "ollama"]
        : ["gemini", "openai", "ollama"];
  const errors = [];

  for (const provider of attempts) {
    try {
      const streamer =
        provider === "ollama" && hasOllamaConfigured()
          ? streamOllama
          : provider === "gemini" && hasUsableGeminiKey()
          ? streamGemini
          : provider === "openai" && hasUsableOpenAiKey()
            ? streamOpenAI
            : null;

      if (!streamer) continue;

      let finalReply = "";
      for await (const event of streamer({ messages: safeMessages, systemPrompt, signal, mode: normalizedMode })) {
        if (event.type === "done") {
          finalReply = event.reply || finalReply;
          const reply = makeReplyNonRepeating(finalReply, safeMessages, normalizedMode);

          if (reply !== finalReply) {
            yield {
              type: "delta",
              content: reply.slice(finalReply.length),
              provider: event.provider,
              model: event.model,
            };
          }

          yield { ...event, reply };
        } else {
          if (event.type === "delta") finalReply += event.content;
          yield event;
        }
      }

      return;
    } catch (error) {
      if (error.name === "AbortError") {
        throw error;
      }

      errors.push(`${provider}: ${error.message}`);
      if (!allowLocalFallback || !isQuotaError(error.message)) {
        console.warn(`${provider} stream provider failed:`, error.message);
      }
    }
  }

  if (!cloudProviderConfigured) {
    const local = callLocalCoach({
      messages: safeMessages,
      mode: normalizedMode,
      topic,
      difficulty,
      hasProviderFailure: errors.length > 0,
    });
    const reply = makeReplyNonRepeating(local.reply, safeMessages, normalizedMode);
    yield { type: "meta", provider: local.provider, model: local.model };
    for await (const event of streamLocalReplyChunks({ reply, provider: local.provider, model: local.model })) {
      yield event;
    }
    yield {
      type: "done",
      reply,
      provider: local.provider,
      model: local.model,
      warnings: errors,
    };
    return;
  }

  if (externalAiConfigured) {
    if (allowLocalFallback) {
      const local = callLocalCoach({
        messages: safeMessages,
        mode: normalizedMode,
        topic,
        difficulty,
        hasProviderFailure: errors.length > 0,
      });
      const reply = makeReplyNonRepeating(local.reply, safeMessages, normalizedMode);
      yield { type: "meta", provider: local.provider, model: local.model };
      for await (const event of streamLocalReplyChunks({ reply, provider: local.provider, model: local.model })) {
        yield event;
      }
      yield {
        type: "done",
        reply,
        provider: local.provider,
        model: local.model,
        warnings: errors,
      };
      return;
    }

    throw new Error(
      errors.length
        ? `External AI stream failed. ${errors.join(" | ")}`
        : "External AI stream failed. No working provider is available."
    );
  }

  const local = callLocalCoach({ messages: safeMessages, mode: normalizedMode, topic, difficulty });
  const reply = makeReplyNonRepeating(local.reply, safeMessages, normalizedMode);
  yield { type: "meta", provider: local.provider, model: local.model };
  for await (const event of streamLocalReplyChunks({ reply, provider: local.provider, model: local.model })) {
    yield event;
  }
  yield {
    type: "done",
    reply,
    provider: local.provider,
    model: local.model,
    warnings: errors,
  };
};
