import axiosInstance, { buildApiUrl, getAuthRequestHeaders } from "../lib/axios";

const readNdjsonStream = async (response, { onEvent, defaultErrorMessage }) => {
  if (!response.ok || !response.body) {
    let message = defaultErrorMessage;
    try {
      const data = await response.json();
      message = data?.message || message;
    } catch (error) {
      console.warn("Unable to read stream error payload:", error);
    }
    throw new Error(message);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const event = JSON.parse(trimmed);
    onEvent?.(event);

    if (event.type === "error") {
      throw new Error(event.message || defaultErrorMessage);
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });

      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";

      for (const line of lines) {
        processLine(line);
      }

      if (done) break;
    }

    if (buffer.trim()) {
      processLine(buffer);
    }
  } finally {
    reader.releaseLock();
  }
};

export const aiApi = {
  getStatus: async () => {
    const response = await axiosInstance.get("/api/ai/status");
    return response.data;
  },
  askCoach: async ({ messages, mode, topic, difficulty, channel = "chat", allowLocalFallback = false }) => {
    const response = await axiosInstance.post("/api/ai/coach", {
      messages,
      mode,
      topic,
      difficulty,
      channel,
      allowLocalFallback,
    });

    return response.data;
  },
  askCoachStream: async ({ messages, mode, topic, difficulty, channel = "chat", allowLocalFallback = false, onEvent, signal }) => {
    const headers = await getAuthRequestHeaders();
    const response = await fetch(buildApiUrl("/api/ai/coach/stream"), {
      method: "POST",
      credentials: "include",
      signal,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify({
        messages,
        mode,
        topic,
        difficulty,
        channel,
        allowLocalFallback,
      }),
    });

    await readNdjsonStream(response, {
      onEvent,
      defaultErrorMessage: "Failed to stream AI response",
    });
  },
  askResumeCheckStream: async ({ resumeFile, resumeText, jobDescription, targetRole, onEvent, signal }) => {
    const headers = await getAuthRequestHeaders();
    let fetchOptions;

    if (resumeFile) {
      const formData = new FormData();
      formData.append("resume", resumeFile);
      formData.append("jobDescription", jobDescription);
      formData.append("targetRole", targetRole || "");

      fetchOptions = {
        method: "POST",
        credentials: "include",
        signal,
        headers: {
          ...headers,
        },
        body: formData,
      };
    } else {
      fetchOptions = {
        method: "POST",
        credentials: "include",
        signal,
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
        body: JSON.stringify({
          resumeText,
          jobDescription,
          targetRole: targetRole || "",
        }),
      };
    }

    const response = await fetch(buildApiUrl("/api/ai/resume-check/stream"), fetchOptions);

    await readNdjsonStream(response, {
      onEvent,
      defaultErrorMessage: "Failed to analyze resume",
    });
  },
  transcribeAudio: async ({ audioBase64, mimeType }) => {
    const response = await axiosInstance.post("/api/ai/transcribe", {
      audioBase64,
      mimeType,
    });

    return response.data;
  },
};
