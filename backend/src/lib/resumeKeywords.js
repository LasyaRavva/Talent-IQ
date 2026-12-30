const STOP_WORDS = new Set([
  "with", "from", "that", "this", "have", "your", "about", "into", "using", "were", "them",
  "they", "will", "what", "when", "where", "which", "while", "their", "there", "these",
  "those", "been", "being", "also", "more", "most", "such", "than", "then", "very",
  "should", "could", "would", "must", "need", "able", "work", "working", "team", "role",
  "strong", "good", "great", "plus", "preferred", "required", "experience", "years",
  "year", "skills", "knowledge", "understanding", "ability", "including", "across",
  "within", "through", "between", "under", "over", "each", "other", "both", "some",
  "hiring", "looking", "candidate", "position", "company", "responsibilities", "requirements",
  "modern", "reusable", "component", "components", "systems", "system", "collaboration",
  "collaborate", "designers", "designer", "engineers", "engineer", "developers", "developer",
  "frontend", "backend", "fullstack", "full-stack", "user", "users", "improving", "improve",
  "impact", "driven", "metrics-driven", "building", "build", "create", "creating", "best",
  "practices", "clean", "scalable", "reliable", "maintainable", "strong", "solid",
  "excellent", "written", "verbal", "communication", "problem", "solving", "degree",
  "bachelor", "master", "related", "field", "equivalent", "hands-on", "familiarity",
  "in", "on", "at", "to", "of", "by", "for", "is", "as", "or", "an", "be", "we", "it",
  "no", "so", "up", "do", "if", "my", "are", "and", "the", "not", "can", "all", "one",
  "new", "use", "used", "get", "set", "end", "via", "per", "etc", "integration",
]);

const KNOWN_SKILL_TERMS = [
  "react", "next.js", "nextjs", "vue", "angular", "javascript", "typescript", "html", "css",
  "tailwind", "node", "node.js", "express", "python", "java", "c++", "go", "sql", "mongodb",
  "postgresql", "mysql", "redis", "graphql", "rest", "api", "docker", "kubernetes", "aws",
  "gcp", "azure", "git", "github", "ci/cd", "testing", "jest", "vitest", "cypress",
  "playwright", "accessibility", "a11y", "performance", "optimization", "redux", "zustand",
  "clerk", "oauth", "jwt", "websockets", "webrtc", "microservices", "linux",
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const containsTerm = (haystack, term) => {
  const pattern = new RegExp(`(^|[^a-z0-9+#.])${escapeRegex(term)}($|[^a-z0-9+#.])`, "i");
  return pattern.test(haystack);
};

export const tokenizeResumeKeywords = (text = "") =>
  Array.from(
    new Set(
      (text.toLowerCase().match(/[a-z][a-z0-9+#./-]{1,}/g) || [])
        .map((token) => token.replace(/^[./-]+|[./-]+$/g, ""))
        .filter((token) => token.length >= 2 && !STOP_WORDS.has(token))
    )
  );

export const analyzeKeywordAlignment = (resumeText = "", jobDescription = "") => {
  const resumeLower = resumeText.toLowerCase();
  const jobLower = jobDescription.toLowerCase();

  const requestedSkills = KNOWN_SKILL_TERMS.filter((term) => containsTerm(jobLower, term));
  const matchedSkills = requestedSkills.filter((term) => containsTerm(resumeLower, term));
  const missingSkills = requestedSkills.filter((term) => !containsTerm(resumeLower, term));

  const resumeKeywords = tokenizeResumeKeywords(resumeText);
  const jobKeywords = tokenizeResumeKeywords(jobDescription);
  const overlapTokens = jobKeywords.filter((keyword) => resumeKeywords.includes(keyword));
  const missingTokens = jobKeywords.filter((keyword) => !resumeKeywords.includes(keyword));

  const overlap = Array.from(new Set([...matchedSkills, ...overlapTokens]));
  const missing = Array.from(new Set([...missingSkills, ...missingTokens]));

  const keywordCoverage = jobKeywords.length
    ? Math.min(100, Math.round((overlapTokens.length / jobKeywords.length) * 100))
    : 0;
  const skillsScore = requestedSkills.length
    ? Math.min(100, Math.round((matchedSkills.length / requestedSkills.length) * 100))
    : keywordCoverage;

  const bulletCount = (resumeText.match(/^\s*[-*•]/gm) || []).length;
  const metricSignalCount = (
    resumeText.match(/\b\d+%|\b\d+\+|\b\d+\s*(years|yrs|months|users|clients|projects|features)\b/gi) || []
  ).length;
  const experienceScore = Math.min(
    100,
    bulletCount * 8 + metricSignalCount * 12 + (/\bexperience|projects|work\b/i.test(resumeText) ? 20 : 0)
  );

  const overall = requestedSkills.length
    ? Math.round(skillsScore * 0.55 + keywordCoverage * 0.3 + experienceScore * 0.15)
    : keywordCoverage;

  return {
    overall: Math.max(0, Math.min(100, overall)),
    skillsScore,
    experienceScore,
    keywordCoverage,
    overlap,
    missing,
  };
};
