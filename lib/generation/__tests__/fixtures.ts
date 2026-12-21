export function makeValidRawTopic() {
  return {
    topic_title: "Motion Basics",
    steps: [
      {
        title: "Speed and Distance",
        theory_markdown:
          "Speed measures how fast an object moves over a distance in a given time. Use v = d / t.",
        spoken_text:
          "Speed measures how fast an object moves over a distance in a given time. Average speed v equals distance d divided by time t.",
        formula: "v = d / t",
        primary_question: {
          type: "numeric",
          question: "An object covers 120 m in 15 s. What is its speed?",
          value: 8,
          unit: "m/s",
          tolerance: 0.1,
          formula_used: "v = d / t",
          explanation:
            "Step 1: Use v = d / t.\nStep 2: Substitute d = 120 m and t = 15 s.\nStep 3: v = 120 / 15 = 8 m/s.",
          difficulty: "easy",
        },
        alternative_question: null,
      },
      {
        title: "SI Unit of Speed",
        theory_markdown:
          "In the SI system, distance uses meters (m) and time uses seconds (s), so speed uses m/s.",
        spoken_text:
          "In the SI system, distance uses meters and time uses seconds, so speed uses meters per second.",
        formula: null,
        primary_question: {
          type: "mcq",
          question: "What is the SI unit of speed?",
          options: ["m/s", "kg", "N", "J"],
          correct_index: 0,
          explanation: "Meters divided by seconds gives meters per second.",
          difficulty: "easy",
        },
        alternative_question: null,
      },
      {
        title: "Starting from Rest",
        theory_markdown:
          "When an object starts from rest, its initial velocity u equals zero.",
        spoken_text:
          "When an object starts from rest, its initial velocity u equals zero.",
        formula: "u = 0",
        primary_question: {
          type: "fill_blank",
          text_with_blank:
            "An object starting from rest has an ____ velocity of zero.",
          accepted_answers: ["initial"],
          case_sensitive: false,
          explanation: "The starting velocity is called initial velocity.",
          difficulty: "easy",
        },
        alternative_question: null,
      },
    ],
  };
}
