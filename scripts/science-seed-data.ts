import {
  createDefaultQuestionTypeRegistry,
  type QuestionTypeRegistry,
} from "../lib/questions";

export type SeedQuestionRole = "primary" | "alternative";
export type SeedQuestionDifficulty = "easy" | "medium";

export interface SeedQuestion {
  role: SeedQuestionRole;
  type: "mcq" | "fill_blank" | "numeric";
  payload: Record<string, unknown>;
  explanation: string;
  difficulty: SeedQuestionDifficulty;
  status: "published";
}

export interface SeedStep {
  order: number;
  title: string;
  theoryMarkdown: string;
  spokenText: string;
  formula: string | null;
  status: "published";
  questions: SeedQuestion[];
}

export interface SeedTopic {
  order: number;
  title: string;
  status: "published";
  sourceNote: string | null;
  steps: SeedStep[];
}

export interface SeedChapter {
  order: number;
  title: string;
  topics: SeedTopic[];
}

export interface SeedSubject {
  name: string;
  slug: string;
  chapters: SeedChapter[];
}

export const SCIENCE_SEED_DATA: SeedSubject[] = [
  {
    name: "Physics",
    slug: "physics",
    chapters: [
      {
        order: 1,
        title: "Motion and Force",
        topics: [
          {
            order: 1,
            title: "Speed, Velocity, and Acceleration",
            status: "published",
            sourceNote: "Phase 1 sample seed",
            steps: [
              {
                order: 1,
                title: "Speed and Distance",
                theoryMarkdown:
                  "Speed tells us how fast an object covers distance. You calculate average speed by dividing the total distance traveled by the time taken.\n\nIn SI units, distance is measured in meters (m) and time in seconds (s), so speed is measured in meters per second (m/s).",
                spokenText:
                  "Speed tells us how fast an object covers distance. Average speed equals distance divided by time. In SI units, distance is in meters and time is in seconds, so speed is in meters per second.",
                formula: "v = d / t",
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "numeric",
                    payload: {
                      value: 8,
                      unit: "m/s",
                      tolerance: 0.1,
                      formula_used: "v = d / t",
                    },
                    explanation:
                      "Step 1: Write the formula v = d / t.\nStep 2: Substitute d = 120 m and t = 15 s.\nStep 3: v = 120 / 15 = 8 m/s.",
                    difficulty: "easy",
                    status: "published",
                  },
                  {
                    role: "alternative",
                    type: "mcq",
                    payload: {
                      options: ["m/s", "m/s^2", "kg", "N"],
                      correct_index: 0,
                    },
                    explanation:
                      "Speed is distance divided by time. Meters divided by seconds gives meters per second (m/s).",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 2,
                title: "Uniform Acceleration",
                theoryMarkdown:
                  "Acceleration measures how quickly an object's velocity changes over time. An object speeds up when acceleration is positive and slows down when acceleration is negative.\n\nSubtract the initial velocity (u) from the final velocity (v), then divide by the time interval (t).",
                spokenText:
                  "Acceleration measures how quickly velocity changes over time. The formula is a equals final velocity v minus initial velocity u, all divided by time t.",
                formula: "a = (v - u) / t",
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "numeric",
                    payload: {
                      value: 4,
                      unit: "m/s^2",
                      tolerance: 0.05,
                      formula_used: "a = (v - u) / t",
                    },
                    explanation:
                      "Step 1: Use a = (v - u) / t.\nStep 2: Given u = 4 m/s, v = 20 m/s, t = 4 s.\nStep 3: a = (20 - 4) / 4 = 16 / 4 = 4 m/s^2.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 3,
                title: "Velocity-Time Equation",
                theoryMarkdown:
                  "When acceleration is constant, you can predict an object's final velocity after a given time.\n\nStart with the initial velocity (u) and add the change in velocity caused by acceleration (a * t). If an object starts from rest, u = 0.",
                spokenText:
                  "When acceleration is constant, final velocity v equals initial velocity u plus a times t. If an object starts from rest, u equals zero.",
                formula: "v = u + at",
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "numeric",
                    payload: {
                      value: 15,
                      unit: "m/s",
                      tolerance: 0.1,
                      formula_used: "v = u + at",
                    },
                    explanation:
                      "Step 1: Use v = u + at.\nStep 2: Starting from rest means u = 0 m/s, with a = 3 m/s^2 and t = 5 s.\nStep 3: v = 0 + (3 * 5) = 15 m/s.",
                    difficulty: "medium",
                    status: "published",
                  },
                  {
                    role: "alternative",
                    type: "fill_blank",
                    payload: {
                      text_with_blank:
                        "In v = u + at, the symbol u stands for ____ velocity.",
                      accepted_answers: ["initial"],
                      case_sensitive: false,
                    },
                    explanation:
                      "In standard motion equations, u denotes the initial velocity at t = 0 and v denotes the final velocity.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
            ],
          },
          {
            order: 2,
            title: "Newton's Laws and Force",
            status: "published",
            sourceNote: "Phase 1 sample seed",
            steps: [
              {
                order: 1,
                title: "Force and Mass",
                theoryMarkdown:
                  "Newton's Second Law connects force, mass, and acceleration. A larger net force produces a greater acceleration, while a heavier mass resists acceleration more.\n\nMultiply mass in kilograms (kg) by acceleration in m/s^2 to find force in newtons (N).",
                spokenText:
                  "Newton's second law states that force F equals mass m times acceleration a. Mass is in kilograms, acceleration is in meters per second squared, and force is in newtons.",
                formula: "F = m * a",
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "numeric",
                    payload: {
                      value: 10,
                      unit: "N",
                      tolerance: 0.1,
                      formula_used: "F = m * a",
                    },
                    explanation:
                      "Step 1: Use F = m * a.\nStep 2: Given m = 5 kg and a = 2 m/s^2.\nStep 3: F = 5 * 2 = 10 N.",
                    difficulty: "easy",
                    status: "published",
                  },
                  {
                    role: "alternative",
                    type: "mcq",
                    payload: {
                      options: ["Joule", "Newton", "Watt", "Pascal"],
                      correct_index: 1,
                    },
                    explanation:
                      "The SI unit of force is the newton (N), equal to 1 kg * m/s^2.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 2,
                title: "Weight on Earth",
                theoryMarkdown:
                  "Mass measures how much matter an object contains, and it stays the same everywhere. Weight is the gravitational force pulling that mass downward.\n\nNear Earth's surface, gravitational acceleration is about g = 9.8 m/s^2.",
                spokenText:
                  "Weight W equals mass m times gravitational acceleration g. Near Earth's surface, g is approximately nine point eight meters per second squared.",
                formula: "W = m * g",
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "numeric",
                    payload: {
                      value: 39.2,
                      unit: "N",
                      tolerance: 0.2,
                      formula_used: "W = m * g",
                    },
                    explanation:
                      "Step 1: Use W = m * g.\nStep 2: Given m = 4 kg and g = 9.8 m/s^2.\nStep 3: W = 4 * 9.8 = 39.2 N.",
                    difficulty: "medium",
                    status: "published",
                  },
                ],
              },
              {
                order: 3,
                title: "Action and Reaction",
                theoryMarkdown:
                  "Newton's Third Law says forces always come in pairs. When object A pushes object B, object B pushes back on object A with the exact same size of force in the opposite direction.\n\nBecause the two forces act on different objects, they do not cancel each other out on a single object.",
                spokenText:
                  "Newton's third law states that for every action force there is an equal and opposite reaction force acting on the other object.",
                formula: null,
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "mcq",
                    payload: {
                      options: [
                        "the same object",
                        "two different objects",
                        "only stationary objects",
                        "only objects in space",
                      ],
                      correct_index: 1,
                    },
                    explanation:
                      "Action-reaction pairs always act on two different interacting objects, with equal magnitude and opposite direction.",
                    difficulty: "easy",
                    status: "published",
                  },
                  {
                    role: "alternative",
                    type: "fill_blank",
                    payload: {
                      text_with_blank:
                        "For every action, there is an equal and ____ reaction.",
                      accepted_answers: ["opposite"],
                      case_sensitive: false,
                    },
                    explanation:
                      "Newton's Third Law states that the reaction force is equal in size and opposite in direction.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Chemistry",
    slug: "chemistry",
    chapters: [
      {
        order: 1,
        title: "Matter and Chemical Formulas",
        topics: [
          {
            order: 1,
            title: "Atoms and Molecules",
            status: "published",
            sourceNote: "Phase 1 sample seed",
            steps: [
              {
                order: 1,
                title: "Parts of an Atom",
                theoryMarkdown:
                  "Every atom has a tiny, dense center called the nucleus. Protons and neutrons sit inside the nucleus.\n\n- Protons carry a positive charge.\n- Neutrons carry no charge.\n- Electrons carry a negative charge and move around the nucleus.",
                spokenText:
                  "Every atom has a dense center called the nucleus, holding positive protons and neutral neutrons. Negative electrons move in the space around the nucleus.",
                formula: null,
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "mcq",
                    payload: {
                      options: ["Proton", "Neutron", "Electron", "Nucleus"],
                      correct_index: 2,
                    },
                    explanation:
                      "Electrons are the negatively charged subatomic particles orbiting the nucleus.",
                    difficulty: "easy",
                    status: "published",
                  },
                  {
                    role: "alternative",
                    type: "fill_blank",
                    payload: {
                      text_with_blank:
                        "The dense center of an atom is called the ____.",
                      accepted_answers: ["nucleus"],
                      case_sensitive: false,
                    },
                    explanation:
                      "The nucleus sits at the center of an atom and contains protons and neutrons.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 2,
                title: "Reading Chemical Formulas",
                theoryMarkdown:
                  "A chemical formula tells you which elements make up a molecule and how many atoms of each element are present.\n\nFor water (H2O), the small number 2 after H means there are 2 hydrogen atoms. No number after O means there is 1 oxygen atom.",
                spokenText:
                  "In the chemical formula for water, H two O, the subscript two means two hydrogen atoms and the single O means one oxygen atom.",
                formula: "H2O",
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "mcq",
                    payload: {
                      options: ["1", "2", "3", "4"],
                      correct_index: 1,
                    },
                    explanation:
                      "The subscript 2 in H2O applies to hydrogen, so one water molecule has 2 hydrogen atoms (and 1 oxygen atom).",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 3,
                title: "Atomic Number and Mass Number",
                theoryMarkdown:
                  "The atomic number (Z) equals the number of protons in an atom and identifies the element.\n\nThe mass number (A) is the total number of protons and neutrons combined: A = Z + N.",
                spokenText:
                  "The atomic number Z is the number of protons. The mass number A equals Z plus N, where N is the number of neutrons.",
                formula: "A = Z + N",
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "numeric",
                    payload: {
                      value: 12,
                      unit: "u",
                      tolerance: 0,
                      formula_used: "A = Z + N",
                    },
                    explanation:
                      "Step 1: Use A = Z + N.\nStep 2: Carbon has Z = 6 protons and N = 6 neutrons.\nStep 3: A = 6 + 6 = 12.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
            ],
          },
          {
            order: 2,
            title: "Acids, Bases, and pH",
            status: "published",
            sourceNote: "Phase 1 sample seed",
            steps: [
              {
                order: 1,
                title: "The pH Scale",
                theoryMarkdown:
                  "The pH scale runs from 0 to 14 and measures how acidic or basic a solution is.\n\n- Below 7 is acidic (such as lemon juice).\n- Exactly 7 is neutral (such as pure water).\n- Above 7 is basic or alkaline (such as soap water).",
                spokenText:
                  "The pH scale runs from zero to fourteen. A pH below seven is acidic, seven is neutral like pure water, and above seven is basic.",
                formula: null,
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "fill_blank",
                    payload: {
                      text_with_blank:
                        "A neutral solution such as pure water has a pH of ____.",
                      accepted_answers: ["7", "seven"],
                      case_sensitive: false,
                    },
                    explanation:
                      "On the 0 to 14 pH scale, 7 marks the exact middle point representing neutrality.",
                    difficulty: "easy",
                    status: "published",
                  },
                  {
                    role: "alternative",
                    type: "mcq",
                    payload: {
                      options: ["3", "7", "9", "12"],
                      correct_index: 0,
                    },
                    explanation:
                      "Values below 7 on the pH scale indicate acidic solutions, so pH 3 is acidic.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 2,
                title: "Properties of Acids",
                theoryMarkdown:
                  "Acids release hydrogen ions (H+) when dissolved in water. Weak acids like vinegar and citric acid taste sour.\n\nIn the lab, acids turn blue litmus paper red, while bases turn red litmus paper blue.",
                spokenText:
                  "Acids release hydrogen ions in water and turn blue litmus paper red.",
                formula: null,
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "mcq",
                    payload: {
                      options: ["Green", "Yellow", "Red", "Colorless"],
                      correct_index: 2,
                    },
                    explanation:
                      "Litmus is a pH indicator that turns red in acidic solutions.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 3,
                title: "Neutralization Reaction",
                theoryMarkdown:
                  "When an acid and a base mix in the right amounts, they cancel out each other's acidic and basic properties.\n\nThis reaction always produces a salt and water (H2O).",
                spokenText:
                  "In a neutralization reaction, an acid plus a base reacts to form a salt plus water.",
                formula: "Acid + Base -> Salt + H2O",
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "fill_blank",
                    payload: {
                      text_with_blank:
                        "When an acid reacts with a base, the products are a ____ and water.",
                      accepted_answers: ["salt"],
                      case_sensitive: false,
                    },
                    explanation:
                      "Neutralization combines H+ from the acid with OH- from the base to make water, while the remaining ions form a salt.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Biology",
    slug: "biology",
    chapters: [
      {
        order: 1,
        title: "Cells and Life Processes",
        topics: [
          {
            order: 1,
            title: "Cell Structure",
            status: "published",
            sourceNote: "Phase 1 sample seed",
            steps: [
              {
                order: 1,
                title: "The Basic Unit of Life",
                theoryMarkdown:
                  "Every living organism is built from one or more cells. A cell is the smallest unit that can carry out life processes such as taking in nutrients, using energy, and reproducing.\n\nIn 1665, Robert Hooke first used the word 'cell' after viewing thin slices of cork under a microscope.",
                spokenText:
                  "The cell is the smallest structural and functional unit of living things. Robert Hooke named cells in sixteen sixty-five after viewing cork under a microscope.",
                formula: null,
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "fill_blank",
                    payload: {
                      text_with_blank:
                        "The smallest structural and functional unit of living things is the ____.",
                      accepted_answers: ["cell"],
                      case_sensitive: false,
                    },
                    explanation:
                      "Cell theory establishes the cell as the basic building block of all living organisms.",
                    difficulty: "easy",
                    status: "published",
                  },
                  {
                    role: "alternative",
                    type: "mcq",
                    payload: {
                      options: [
                        "Isaac Newton",
                        "Robert Hooke",
                        "Charles Darwin",
                        "Louis Pasteur",
                      ],
                      correct_index: 1,
                    },
                    explanation:
                      "Robert Hooke coined the term 'cell' in 1665 when observing cork under an early microscope.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 2,
                title: "Mitochondria and Energy",
                theoryMarkdown:
                  "Cells need usable energy to move, grow, and repair themselves. Mitochondria break down nutrients with oxygen to release energy in a usable chemical form called ATP.\n\nBecause of this role, mitochondria are often called the powerhouses of the cell.",
                spokenText:
                  "Mitochondria release usable energy called A T P from nutrients inside the cell.",
                formula: null,
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "mcq",
                    payload: {
                      options: [
                        "Ribosome",
                        "Mitochondria",
                        "Vacuole",
                        "Cell membrane",
                      ],
                      correct_index: 1,
                    },
                    explanation:
                      "Mitochondria carry out aerobic cellular respiration, generating most of the cell's ATP.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 3,
                title: "Plant Cells vs Animal Cells",
                theoryMarkdown:
                  "Both plant and animal cells share a cell membrane, cytoplasm, and a nucleus.\n\nPlant cells also have extra structures:\n- A rigid cell wall for support and shape.\n- Chloroplasts for making food using sunlight.",
                spokenText:
                  "Plant cells have a rigid cell wall and chloroplasts, which animal cells do not have.",
                formula: null,
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "mcq",
                    payload: {
                      options: [
                        "Nucleus",
                        "Cell membrane",
                        "Cell wall",
                        "Cytoplasm",
                      ],
                      correct_index: 2,
                    },
                    explanation:
                      "Plant cells have an outer cellulose cell wall that provides structural support; animal cells only have a flexible cell membrane.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
            ],
          },
          {
            order: 2,
            title: "Photosynthesis and Respiration",
            status: "published",
            sourceNote: "Phase 1 sample seed",
            steps: [
              {
                order: 1,
                title: "How Photosynthesis Works",
                theoryMarkdown:
                  "Plants make their own food through photosynthesis, mostly inside leaf cells containing chloroplasts.\n\nUsing light energy, plants combine carbon dioxide (CO2) and water (H2O) to produce glucose (C6H12O6) and release oxygen (O2).",
                spokenText:
                  "In photosynthesis, six molecules of carbon dioxide plus six molecules of water make one molecule of glucose plus six molecules of oxygen, using light energy.",
                formula: "6CO2 + 6H2O -> C6H12O6 + 6O2",
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "fill_blank",
                    payload: {
                      text_with_blank:
                        "During photosynthesis, plants take in carbon dioxide and release ____.",
                      accepted_answers: ["oxygen"],
                      case_sensitive: false,
                    },
                    explanation:
                      "Oxygen gas (O2) is released as a byproduct when plants convert CO2 and H2O into glucose.",
                    difficulty: "easy",
                    status: "published",
                  },
                  {
                    role: "alternative",
                    type: "mcq",
                    payload: {
                      options: [
                        "Mitochondria",
                        "Chloroplast",
                        "Nucleus",
                        "Ribosome",
                      ],
                      correct_index: 1,
                    },
                    explanation:
                      "Photosynthesis takes place inside chloroplasts, which hold the light-absorbing pigment chlorophyll.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 2,
                title: "Role of Chlorophyll",
                theoryMarkdown:
                  "Chlorophyll is the green pigment found inside chloroplasts. It gives leaves their green color because it reflects green light.\n\nIts main job is to absorb light energy from the sun to drive photosynthesis.",
                spokenText:
                  "Chlorophyll is the green pigment in chloroplasts that absorbs light energy for photosynthesis.",
                formula: null,
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "mcq",
                    payload: {
                      options: [
                        "Absorb light energy",
                        "Store waste water",
                        "Pump blood through stems",
                        "Digest proteins",
                      ],
                      correct_index: 0,
                    },
                    explanation:
                      "Chlorophyll captures light energy (mainly red and blue wavelengths) to power the synthesis of glucose.",
                    difficulty: "easy",
                    status: "published",
                  },
                ],
              },
              {
                order: 3,
                title: "Cellular Respiration",
                theoryMarkdown:
                  "Both plants and animals perform cellular respiration to unlock energy stored in food.\n\nCells break down glucose using oxygen to form carbon dioxide, water, and ATP — the molecule that powers cell work.",
                spokenText:
                  "In cellular respiration, glucose plus oxygen turns into carbon dioxide plus water plus A T P.",
                formula: "C6H12O6 + 6O2 -> 6CO2 + 6H2O + ATP",
                status: "published",
                questions: [
                  {
                    role: "primary",
                    type: "fill_blank",
                    payload: {
                      text_with_blank:
                        "The energy-carrying molecule made during cellular respiration is ____.",
                      accepted_answers: ["ATP", "adenosine triphosphate"],
                      case_sensitive: false,
                    },
                    explanation:
                      "Cellular respiration transfers chemical energy from glucose into ATP (adenosine triphosphate) for immediate use by the cell.",
                    difficulty: "medium",
                    status: "published",
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

export function validateSeedData(
  data: SeedSubject[] = SCIENCE_SEED_DATA,
  registry: QuestionTypeRegistry = createDefaultQuestionTypeRegistry()
): number {
  let validatedCount = 0;
// Question text for the demo MCQ and numeric questions.
// Key: subject slug . chapter order . topic order . step order . role
const QUESTION_TEXT: Record<string, string> = {
  "physics.1.1.1.primary":
    "A cyclist covers 120 m in 15 s. What is the average speed?",
  "physics.1.1.1.alternative": "Which unit is used to measure speed in SI?",
  "physics.1.1.2.primary":
    "A car's velocity changes from 4 m/s to 20 m/s in 4 s. What is its acceleration?",
  "physics.1.1.3.primary":
    "A cart starts from rest and accelerates at 3 m/s^2 for 5 s. What is its final velocity?",
  "physics.1.2.1.primary":
    "A 5 kg object accelerates at 2 m/s^2. What net force acts on it?",
  "physics.1.2.1.alternative": "What is the SI unit of force?",
  "physics.1.2.2.primary":
    "What is the weight of a 4 kg object near Earth's surface (g = 9.8 m/s^2)?",
  "physics.1.2.3.primary": "Action and reaction forces act on which of these?",
  "chemistry.1.1.1.primary": "Which particle carries a negative charge?",
  "chemistry.1.1.2.primary":
    "How many hydrogen atoms are in one molecule of H2O?",
  "chemistry.1.1.3.primary":
    "Carbon has 6 protons and 6 neutrons. What is its mass number?",
  "chemistry.1.2.1.alternative": "Which of these pH values is acidic?",
  "chemistry.1.2.2.primary":
    "What colour does blue litmus paper turn in an acid?",
  "biology.1.1.1.alternative": "Who first used the word 'cell'?",
  "biology.1.1.2.primary":
    "Which part of the cell releases energy from nutrients?",
  "biology.1.1.3.primary":
    "Which structure is found in plant cells but not in animal cells?",
  "biology.1.2.1.alternative":
    "Where in a plant cell does photosynthesis take place?",
  "biology.1.2.2.primary": "What is the main job of chlorophyll?",
};

for (const subject of SCIENCE_SEED_DATA) {
  for (const chapter of subject.chapters) {
    for (const topic of chapter.topics) {
      for (const step of topic.steps) {
        for (const q of step.questions) {
          const key = `${subject.slug}.${chapter.order}.${topic.order}.${step.order}.${q.role}`;
          const text = QUESTION_TEXT[key];

          if (text && q.type !== "fill_blank") q.payload.question = text;
        }
      }
    }
  }
}
  for (const subject of data) {
    for (const chapter of subject.chapters) {
      for (const topic of chapter.topics) {
        for (const step of topic.steps) {
          for (const question of step.questions) {
            registry.validatePayload(question.type, question.payload);
            validatedCount += 1;
          }
        }
      }
    }
  }

  return validatedCount;
}
