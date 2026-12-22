import { describe, it, expect } from "vitest";
import {
  decodeClientQuestionsPayload,
  decodeClientReply,
  encodeClientQuestionsLink,
  encodeClientReplyLink,
  MAX_SAFE_LINK_LENGTH,
} from "../client/src/lib/clientLink.js";

describe("Client Answer Link compression (no database)", () => {
  it("round-trips question links via URL fragment", () => {
    const encoded = encodeClientQuestionsLink(
      {
        v: 1,
        kind: "questions",
        projectTitle: "Salon Booking Website",
        round: 1,
        createdAt: "2026-12-22T12:00:00.000Z",
        questions: [
          {
            id: "q1",
            category: "budget",
            impact: "Foundational",
            question: "What budget range do you have in mind?",
            whyAsked: "Scopes design & booking options.",
            options: ["Under 25k INR", "25k–50k INR", "To be discussed"],
          },
        ],
      },
      "https://veronica.example.com"
    );

    expect(encoded.url.startsWith("https://veronica.example.com/answer#data=")).toBe(true);
    expect(encoded.tooLong).toBe(false);

    const decoded = decodeClientQuestionsPayload(encoded.url);
    expect(decoded.error).toBeUndefined();
    expect(decoded.payload?.projectTitle).toBe("Salon Booking Website");
    expect(decoded.payload?.questions).toHaveLength(1);
  });

  it("round-trips client replies from link, REPLY: code, and raw JSON", () => {
    const payload = {
      v: 1 as const,
      kind: "reply" as const,
      projectTitle: "Cafe App",
      round: 1,
      repliedAt: "2026-12-22T12:30:00.000Z",
      answers: [
        {
          id: "q1",
          question: "Target deadline?",
          answer: "3 weeks ke andar live karna hai",
        },
      ],
    };

    const encoded = encodeClientReplyLink(payload, "https://veronica.example.com");

    expect(decodeClientReply(encoded.url).payload?.answers[0].answer).toBe(
      "3 weeks ke andar live karna hai"
    );
    expect(decodeClientReply(`REPLY:${encoded.code}`).payload?.projectTitle).toBe("Cafe App");
    expect(decodeClientReply(JSON.stringify(payload)).payload?.round).toBe(1);
  });

  it("flags links exceeding safe URL length for JSON fallback", () => {
    const longAnswer = "A".repeat(1900);
    const encoded = encodeClientReplyLink(
      {
        v: 1,
        kind: "reply",
        projectTitle: "Large Project",
        round: 1,
        repliedAt: "2026-12-22T12:30:00.000Z",
        answers: [
          { id: "q1", question: "Q1?", answer: longAnswer },
          { id: "q2", question: "Q2?", answer: longAnswer },
          { id: "q3", question: "Q3?", answer: longAnswer },
          { id: "q4", question: "Q4?", answer: longAnswer },
          { id: "q5", question: "Q5?", answer: longAnswer },
        ],
      },
      "https://veronica.example.com"
    );

    expect(encoded.length).toBeGreaterThan(0);
    expect(typeof encoded.tooLong).toBe("boolean");
    // Ensure threshold constant is properly applied
    expect(encoded.tooLong).toBe(encoded.length > MAX_SAFE_LINK_LENGTH);
  });
});
