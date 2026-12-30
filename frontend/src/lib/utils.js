export const getDifficultyBadgeClass = (difficulty) => {
  switch (difficulty?.toLowerCase()) {
    case "easy":
      return "badge-success";
    case "medium":
      return "badge-warning";
    case "hard":
      return "badge-error";
    default:
      return "badge-ghost";
  }
};

export const getSessionParticipants = (session) => {
  const fromArray = Array.isArray(session?.participants) ? session.participants : [];
  const seen = new Set(fromArray.map((member) => member?._id || member));

  if (session?.participant) {
    const legacyId = session.participant?._id || session.participant;
    if (!seen.has(legacyId)) {
      return [...fromArray, session.participant];
    }
  }

  return fromArray;
};

export const getSessionMemberStats = (session) => {
  const participants = getSessionParticipants(session);
  const currentMembers = (session?.host ? 1 : 0) + participants.length;
  const maxMembers = session?.maxMembers || 2;

  return {
    currentMembers,
    maxMembers,
    isFull: currentMembers >= maxMembers,
  };
};

export const stripMarkdownForSpeech = (text = "") =>
  text
    // Replace code blocks with a spoken summary instead of reading syntax
    .replace(/```[\s\S]*?```/g, ". Code example is shown on screen. ")
    // Drop Markdown table separator rows (e.g. |---|---|) and horizontal rules (---, ***, ___)
    .replace(/^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?::?-{2,}:?)?\s*\|?\s*$/gm, "")
    .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, "")
    // Strip blockquotes, headings, bullets, and inline code/formatting markers
    .replace(/^\s*>+\s?/gm, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[-*•+]\s+/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    // Turn table cell pipes into natural spoken pauses
    .replace(/^\s*\|\s*/gm, "")
    .replace(/\s*\|\s*$/gm, ".")
    .replace(/\s*\|\s*/g, ", ")
    // Speak common operators naturally instead of punctuation names
    .replace(/->|→/g, " to ")
    .replace(/<-|←/g, " from ")
    .replace(/≤|<=/g, " less than or equal to ")
    .replace(/≥|>=/g, " greater than or equal to ")
    .replace(/\bO\(([^)]+)\)/g, "order $1")
    .replace(/\b([A-Za-z0-9]+)\s*\/\s*([A-Za-z0-9]+)\b/g, "$1 or $2")
    // Remove any lingering standalone dashes, slashes, pipes, or symbols
    .replace(/[–—]/g, ", ")
    .replace(/--+|\//g, " ")
    .replace(/[*#|<>~`]/g, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,.])\s*[,.]+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
