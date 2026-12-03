export type DiagnosticLevel = "Foundations" | "Developing" | "Proficient" | "Advanced";

export type DiagnosticQuestion = {
  id: string;
  topic: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
};

export type DiagnosticSubject = {
  slug: "math" | "science" | "reading-writing" | "computer-science";
  name: string;
  summary: string;
  questions: DiagnosticQuestion[];
};

export type TopicBreakdownEntry = {
  topic: string;
  correct: number;
  total: number;
};

export type DiagnosticScoreResult = {
  subjectSlug: DiagnosticSubject["slug"];
  subjectName: string;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  levelLabel: DiagnosticLevel;
  topicBreakdown: TopicBreakdownEntry[];
};

export const DIAGNOSTIC_SUBJECTS: DiagnosticSubject[] = [
  {
    slug: "math",
    name: "Math",
    summary: "Linear equations, functions, quadratics, exponents, and systems.",
    questions: [
      {
        id: "math-1",
        topic: "Linear Equations",
        prompt: "Solve for x: 4x - 9 = 15",
        options: ["x = 1.5", "x = 6", "x = 24", "x = -6"],
        correctIndex: 1,
        explanation: "Add 9 to both sides to get 4x = 24, then divide by 4 to get x = 6.",
      },
      {
        id: "math-2",
        topic: "Functions & Slope",
        prompt: "What is the slope of the line passing through (2, 5) and (6, 17)?",
        options: ["2", "3", "4", "12"],
        correctIndex: 1,
        explanation: "Slope is (17 - 5) / (6 - 2) = 12 / 4 = 3.",
      },
      {
        id: "math-3",
        topic: "Quadratics",
        prompt: "Which expression is equivalent to x^2 - 7x + 12?",
        options: ["(x - 3)(x - 4)", "(x + 3)(x + 4)", "(x - 2)(x - 6)", "(x + 2)(x - 6)"],
        correctIndex: 0,
        explanation: "-3 and -4 multiply to +12 and add to -7.",
      },
      {
        id: "math-4",
        topic: "Exponents",
        prompt: "Simplify: (2x^3)^2",
        options: ["2x^5", "4x^5", "4x^6", "2x^6"],
        correctIndex: 2,
        explanation: "Square the coefficient (2^2 = 4) and multiply the exponents (3 * 2 = 6).",
      },
      {
        id: "math-5",
        topic: "Systems of Equations",
        prompt: "If x + y = 10 and x - y = 4, what is the value of x?",
        options: ["3", "6", "7", "14"],
        correctIndex: 2,
        explanation: "Adding the two equations gives 2x = 14, so x = 7.",
      },
    ],
  },
  {
    slug: "science",
    name: "Science",
    summary: "Cell biology, chemical reactions, mechanics, genetics, and energy.",
    questions: [
      {
        id: "science-1",
        topic: "Cell Biology",
        prompt: "Which organelle is primarily responsible for producing ATP via cellular respiration in eukaryotes?",
        options: ["Golgi apparatus", "Mitochondrion", "Lysosome", "Ribosome"],
        correctIndex: 1,
        explanation: "Mitochondria carry out oxidative phosphorylation to generate most cellular ATP.",
      },
      {
        id: "science-2",
        topic: "Chemical Reactions",
        prompt: "In a balanced chemical equation, what must be equal on both the reactant and product sides?",
        options: [
          "The number of molecules",
          "The number of atoms of each element",
          "The volume of gases",
          "The temperature of each substance",
        ],
        correctIndex: 1,
        explanation: "Conservation of mass requires the same count of each element's atoms on both sides.",
      },
      {
        id: "science-3",
        topic: "Physics & Motion",
        prompt: "A 4 kg object accelerates at 3 m/s^2. What net force is acting on it?",
        options: ["0.75 N", "7 N", "12 N", "36 N"],
        correctIndex: 2,
        explanation: "By Newton's second law (F = m * a), F = 4 kg * 3 m/s^2 = 12 N.",
      },
      {
        id: "science-4",
        topic: "Genetics",
        prompt:
          "If two heterozygous parents (Aa x Aa) are crossed, what fraction of offspring are expected to be homozygous recessive (aa)?",
        options: ["0%", "25%", "50%", "75%"],
        correctIndex: 1,
        explanation: "A Punnett square for Aa x Aa yields 1 AA : 2 Aa : 1 aa, so 1/4 (25%) are aa.",
      },
      {
        id: "science-5",
        topic: "Energy & Thermodynamics",
        prompt:
          "As a ball rolls down a frictionless hill, what happens to its gravitational potential and kinetic energy?",
        options: [
          "Both increase",
          "Potential energy decreases while kinetic energy increases",
          "Kinetic energy decreases while potential energy increases",
          "Both remain constant individually",
        ],
        correctIndex: 1,
        explanation: "Total mechanical energy is conserved; lost potential energy converts into kinetic energy.",
      },
    ],
  },
  {
    slug: "reading-writing",
    name: "Reading/Writing",
    summary: "Argumentation, evidence, rhetorical tone, grammar, and revision.",
    questions: [
      {
        id: "rw-1",
        topic: "Claims & Evidence",
        prompt:
          "Which type of evidence best strengthens a persuasive essay claiming urban tree canopies reduce summer heat?",
        options: [
          "A personal anecdote about walking in a park",
          "Peer-reviewed temperature measurements comparing shaded and unshaded blocks",
          "A dictionary definition of the word canopy",
          "A list of tree species native to another continent",
        ],
        correctIndex: 1,
        explanation: "Empirical comparative measurements directly substantiate the causal claim.",
      },
      {
        id: "rw-2",
        topic: "Grammar & Punctuation",
        prompt: "Choose the grammatically correct sentence:",
        options: [
          "The committee submitted its final report before the deadline.",
          "The committee submitted their final report before the deadline's.",
          "The committee submitted it's final report before the deadline.",
          "The committee, submitted its final report before the deadline.",
        ],
        correctIndex: 0,
        explanation: "'Its' is the singular possessive pronoun matching the collective noun 'committee'.",
      },
      {
        id: "rw-3",
        topic: "Sentence Structure",
        prompt:
          "Which revision best fixes the comma splice: 'The lab results arrived late, we postponed the presentation.'",
        options: [
          "The lab results arrived late we postponed the presentation.",
          "The lab results arrived late; therefore, we postponed the presentation.",
          "The lab results arriving late, we postponed the presentation.",
          "Because the lab results arrived late; we postponed the presentation.",
        ],
        correctIndex: 1,
        explanation: "A semicolon with a conjunctive adverb properly joins two independent clauses.",
      },
      {
        id: "rw-4",
        topic: "Rhetorical Tone",
        prompt: "In an academic literature review, which phrasing maintains the most appropriate objective tone?",
        options: [
          "This study totally proves the old theory was completely wrong.",
          "These findings challenge earlier assumptions and suggest an alternative mechanism.",
          "Obviously, anyone reading this data can see the authors messed up.",
          "The results are super interesting and kind of change everything.",
        ],
        correctIndex: 1,
        explanation: "Measured, precise language ('challenge', 'suggest') fits academic writing.",
      },
      {
        id: "rw-5",
        topic: "Synthesis & Concision",
        prompt:
          "Which option expresses the idea most concisely without losing meaning: 'Due to the fact that the budget was reduced, the team had to make cuts.'",
        options: [
          "Because of the fact that the budget was reduced, the team had to make cuts.",
          "Because the budget was reduced, the team had to make cuts.",
          "On account of the budget being reduced in size, cuts were made by the team.",
          "The budget was reduced, and due to that fact, the team had to make cuts.",
        ],
        correctIndex: 1,
        explanation: "'Because' replaces the wordy phrase 'Due to the fact that' cleanly.",
      },
    ],
  },
  {
    slug: "computer-science",
    name: "Computer Science",
    summary: "Complexity, data structures, recursion, logic, and SQL fundamentals.",
    questions: [
      {
        id: "cs-1",
        topic: "Algorithms & Complexity",
        prompt: "What is the worst-case time complexity of binary search on a sorted array of n elements?",
        options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
        correctIndex: 1,
        explanation: "Binary search halves the remaining search interval on each comparison.",
      },
      {
        id: "cs-2",
        topic: "Data Structures",
        prompt: "Which data structure follows Last-In, First-Out (LIFO) ordering?",
        options: ["Queue", "Stack", "Hash table", "Binary search tree"],
        correctIndex: 1,
        explanation: "A stack pushes and pops elements from the same end (LIFO).",
      },
      {
        id: "cs-3",
        topic: "Recursion",
        prompt: "What happens if a recursive function lacks a reachable base case?",
        options: [
          "It automatically returns null after one call",
          "It runs in O(1) space",
          "It recurses indefinitely until a stack overflow occurs",
          "The compiler converts it into a hash map",
        ],
        correctIndex: 2,
        explanation: "Without a base case, call frames accumulate until the call stack is exhausted.",
      },
      {
        id: "cs-4",
        topic: "Boolean Logic",
        prompt: "According to De Morgan's laws, !(A && B) is equivalent to which expression?",
        options: ["!A && !B", "!A || !B", "A || B", "!A && B"],
        correctIndex: 1,
        explanation: "Negating a conjunction distributes the negation and flips && to ||.",
      },
      {
        id: "cs-5",
        topic: "Databases & SQL",
        prompt: "Which SQL clause filters grouped rows after a GROUP BY aggregation has been computed?",
        options: ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
        correctIndex: 1,
        explanation: "WHERE filters individual rows before grouping; HAVING filters aggregated groups.",
      },
    ],
  },
];

export function getDiagnosticSubject(slugOrName: string): DiagnosticSubject | null {
  const normalized = slugOrName.trim().toLowerCase();
  if (!normalized) return null;
  return (
    DIAGNOSTIC_SUBJECTS.find(
      (subject) =>
        subject.slug === normalized ||
        subject.name.toLowerCase() === normalized ||
        subject.name.toLowerCase().replace(/[\s/]+/g, "-") === normalized,
    ) ?? null
  );
}

export function levelForScore(scorePercent: number): DiagnosticLevel {
  if (scorePercent >= 90) return "Advanced";
  if (scorePercent >= 70) return "Proficient";
  if (scorePercent >= 40) return "Developing";
  return "Foundations";
}

export function scoreDiagnosticSubmission(slug: string, answers: Record<string, number>): DiagnosticScoreResult {
  const subject = getDiagnosticSubject(slug);
  if (!subject) {
    throw new Error(`Unknown diagnostic subject: ${slug}`);
  }

  let correctCount = 0;
  const topicMap = new Map<string, TopicBreakdownEntry>();

  for (const question of subject.questions) {
    const selected = answers[question.id];
    const isCorrect = Number.isInteger(selected) && selected === question.correctIndex;
    if (isCorrect) correctCount += 1;

    const existing = topicMap.get(question.topic);
    if (existing) {
      existing.total += 1;
      if (isCorrect) existing.correct += 1;
    } else {
      topicMap.set(question.topic, {
        topic: question.topic,
        correct: isCorrect ? 1 : 0,
        total: 1,
      });
    }
  }

  const totalCount = subject.questions.length;
  const scorePercent = Math.round((correctCount / totalCount) * 100);

  return {
    subjectSlug: subject.slug,
    subjectName: subject.name,
    scorePercent,
    correctCount,
    totalCount,
    levelLabel: levelForScore(scorePercent),
    topicBreakdown: Array.from(topicMap.values()),
  };
}
