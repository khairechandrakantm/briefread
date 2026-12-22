import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AnalysisApiResponse,
  Clarity,
  ExpectationGap,
  Impact,
  ProjectItem,
  ProjectState,
  TripwireBatch,
  TripwireFinding,
} from "@shared/schema";
import { computeReadiness, filterEarsToConfirmedItems } from "@shared/readiness";
import {
  clearProjectStorage,
  createEmptyProject,
  loadProjectFromStorage,
  saveProjectToStorage,
} from "../lib/storage";

export function useProject() {
  const [project, setProject] = useState<ProjectState>(() =>
    loadProjectFromStorage()
  );

  useEffect(() => {
    saveProjectToStorage(project);
  }, [project]);

  const readiness = useMemo(
    () => computeReadiness(project.items, project.contradictions),
    [project.items, project.contradictions]
  );

  const confirmedEars = useMemo(
    () => filterEarsToConfirmedItems(project.earsRequirements, project.items),
    [project.earsRequirements, project.items]
  );

  const touch = (prev: ProjectState, patch: Partial<ProjectState>): ProjectState => ({
    ...prev,
    ...patch,
    updatedAt: new Date().toISOString(),
  });

  const setStage = useCallback((stage: number) => {
    setProject((prev) => touch(prev, { stage: Math.min(7, Math.max(1, stage)) }));
  }, []);

  const setRawRequest = useCallback((rawRequest: string) => {
    setProject((prev) => touch(prev, { rawRequest }));
  }, []);

  const applyAnalysisResult = useCallback(
    (result: AnalysisApiResponse, nextStage: number, recordedAnswers?: { round: number; questionId: string; question: string; answer: string; sourceId: string }[]) => {
      setProject((prev) => {
        const nextHistory = recordedAnswers?.length
          ? [
              ...prev.answerHistory,
              {
                round: prev.round || 1,
                submittedAt: new Date().toISOString(),
                answers: recordedAnswers.map((a) => ({
                  questionId: a.questionId,
                  question: a.question,
                  answer: a.answer,
                  sourceId: a.sourceId,
                })),
              },
            ]
          : prev.answerHistory;

        // Preserve any user-queued expectation gap questions that haven't been answered yet
        const mergedQuestions = [...result.questions];
        const remainingQueued = prev.queuedQuestions.filter(
          (q) => !recordedAnswers?.some((a) => a.questionId === q.id)
        );
        for (const q of remainingQueued) {
          if (mergedQuestions.length < 5 && !mergedQuestions.some((m) => m.id === q.id)) {
            mergedQuestions.push({ ...q, round: result.round });
          }
        }

        return touch(prev, {
          stage: nextStage,
          round: result.round,
          sources: result.sources,
          items: result.items,
          contradictions: result.contradictions,
          expectationGaps: result.expectationGaps,
          questions: mergedQuestions,
          queuedQuestions: remainingQueued.filter(
            (q) => !mergedQuestions.some((m) => m.id === q.id)
          ),
          answerHistory: nextHistory,
          earsRequirements: result.earsRequirements,
          brief: {
            projectTitle: prev.brief.summaryEditedByUser
              ? prev.brief.projectTitle
              : result.projectTitle,
            summary: prev.brief.summaryEditedByUser
              ? prev.brief.summary
              : result.summary,
            summaryEditedByUser: prev.brief.summaryEditedByUser,
            approvedAt: null,
            approvedByHuman: false,
          },
        });
      });
    },
    []
  );

  const updateItem = useCallback(
    (
      itemId: string,
      updates: Partial<Pick<ProjectItem, "label" | "claim" | "clarity" | "impact">>
    ) => {
      setProject((prev) =>
        touch(prev, {
          items: prev.items.map((item) => {
            if (item.id !== itemId) return item;
            return {
              ...item,
              ...updates,
              editedByUser: true,
              downgradeReason: undefined,
            };
          }),
          // Editing invalidates prior approval so human must re-approve
          brief: {
            ...prev.brief,
            approvedByHuman: false,
            approvedAt: null,
          },
        })
      );
    },
    []
  );

  const addItem = useCallback(
    (item: {
      category: ProjectItem["category"];
      label: string;
      claim: string;
      clarity: Clarity;
      impact: Impact;
    }) => {
      setProject((prev) =>
        touch(prev, {
          items: [
            ...prev.items,
            {
              id: `user-${Date.now().toString(36)}`,
              category: item.category,
              label: item.label.trim(),
              claim: item.claim.trim(),
              clarity: item.clarity,
              impact: item.impact,
              evidence: null,
              editedByUser: true,
            },
          ],
          brief: {
            ...prev.brief,
            approvedByHuman: false,
            approvedAt: null,
          },
        })
      );
    },
    []
  );

  const resolveContradiction = useCallback(
    (contradictionId: string, resolutionNote: string) => {
      setProject((prev) =>
        touch(prev, {
          contradictions: prev.contradictions.map((c) =>
            c.id === contradictionId
              ? { ...c, status: "resolved" as const, resolutionNote }
              : c
          ),
        })
      );
    },
    []
  );

  const reopenContradiction = useCallback((contradictionId: string) => {
    setProject((prev) =>
      touch(prev, {
        contradictions: prev.contradictions.map((c) =>
          c.id === contradictionId
            ? { ...c, status: "open" as const, resolutionNote: undefined }
            : c
        ),
        brief: { ...prev.brief, approvedByHuman: false, approvedAt: null },
      })
    );
  }, []);

  const updateQuestionAnswer = useCallback((questionId: string, answer: string) => {
    setProject((prev) =>
      touch(prev, {
        questions: prev.questions.map((q) =>
          q.id === questionId ? { ...q, answer } : q
        ),
      })
    );
  }, []);

  const turnGapIntoQuestion = useCallback((gap: ExpectationGap) => {
    setProject((prev) => {
      const qId = `gap-q-${gap.id}`;
      if (
        prev.questions.some((q) => q.id === qId) ||
        prev.queuedQuestions.some((q) => q.id === qId)
      ) {
        return prev;
      }

      const newQ = {
        id: qId,
        targetItemId: null,
        category: "constraints" as const,
        impact: "Foundational" as const,
        clarity: "Unclear" as const,
        question: `When you say "${gap.vagueTerm}", which option is closest to what you expect?`,
        whyAsked: gap.whyItMatters,
        answer: "",
        options: gap.readings.map((r) => `${r.label}: ${r.interpretation}`).slice(0, 3),
        round: Math.max(1, prev.round),
        fromExpectationGap: true,
      };

      const canAddNow = prev.questions.length < 5;
      return touch(prev, {
        questions: canAddNow ? [...prev.questions, newQ] : prev.questions,
        queuedQuestions: canAddNow
          ? prev.queuedQuestions
          : [...prev.queuedQuestions, newQ],
        expectationGaps: prev.expectationGaps.map((g) =>
          g.id === gap.id ? { ...g, queuedAsQuestion: true } : g
        ),
      });
    });
  }, []);

  const updateBriefMeta = useCallback(
    (patch: { projectTitle?: string; summary?: string }) => {
      setProject((prev) =>
        touch(prev, {
          brief: {
            ...prev.brief,
            ...patch,
            summaryEditedByUser:
              patch.summary !== undefined ? true : prev.brief.summaryEditedByUser,
          },
        })
      );
    },
    []
  );

  const approveBrief = useCallback(() => {
    setProject((prev) =>
      touch(prev, {
        stage: 7,
        brief: {
          ...prev.brief,
          approvedByHuman: true,
          approvedAt: new Date().toISOString(),
        },
      })
    );
  }, []);

  const addTripwireBatch = useCallback(
    (clientMessage: string, findings: TripwireFinding[]) => {
      const batch: TripwireBatch = {
        id: `twb-${Date.now().toString(36)}`,
        createdAt: new Date().toISOString(),
        clientMessage,
        findings,
      };
      setProject((prev) =>
        touch(prev, {
          tripwireHistory: [batch, ...prev.tripwireHistory],
        })
      );
    },
    []
  );

  const decideTripwireFinding = useCallback(
    (batchId: string, findingId: string, decision: "accepted" | "rejected") => {
      setProject((prev) => {
        let updatedItems = prev.items;
        let updatedContradictions = prev.contradictions;

        const batch = prev.tripwireHistory.find((b) => b.id === batchId);
        const finding = batch?.findings.find((f) => f.id === findingId);

        if (decision === "accepted" && finding && finding.decision === "pending") {
          if (finding.label === "New Scope") {
            updatedItems = [
              ...prev.items,
              {
                id: `scope-${Date.now().toString(36)}`,
                category: "features",
                label: "Accepted Scope Addition",
                claim: finding.suggestedChange || finding.excerpt,
                clarity: "Confirmed",
                impact: "Flexible",
                evidence: null,
                editedByUser: true,
              },
            ];
          } else if (finding.label === "Clarification" && finding.relatedItemId) {
            updatedItems = prev.items.map((item) =>
              item.id === finding.relatedItemId
                ? {
                    ...item,
                    claim: finding.suggestedChange || `${item.claim} (${finding.excerpt})`,
                    clarity: "Confirmed",
                    editedByUser: true,
                    downgradeReason: undefined,
                  }
                : item
            );
          } else if (finding.label === "Contradiction") {
            if (finding.relatedItemId) {
              updatedItems = prev.items.map((item) =>
                item.id === finding.relatedItemId
                  ? {
                      ...item,
                      claim: finding.suggestedChange || finding.excerpt,
                      clarity: "Confirmed",
                      editedByUser: true,
                      downgradeReason: undefined,
                    }
                  : item
              );
            }
            updatedContradictions = [
              ...prev.contradictions,
              {
                id: `tw-contra-${Date.now().toString(36)}`,
                summary: finding.explanation,
                severity: "minor",
                relatedItemIds: finding.relatedItemId ? [finding.relatedItemId] : [],
                quoteA: finding.relatedBriefLine || "Approved brief",
                sourceIdA: "brief",
                quoteB: finding.excerpt,
                sourceIdB: "tripwire",
                status: "resolved",
                resolutionNote: "Accepted via Scope-Creep Tripwire",
              },
            ];
          }
        }

        return touch(prev, {
          items: updatedItems,
          contradictions: updatedContradictions,
          tripwireHistory: prev.tripwireHistory.map((b) =>
            b.id === batchId
              ? {
                  ...b,
                  findings: b.findings.map((f) =>
                    f.id === findingId ? { ...f, decision } : f
                  ),
                }
              : b
          ),
        });
      });
    },
    []
  );

  const importProject = useCallback((next: ProjectState) => {
    setProject(next);
  }, []);

  const resetProject = useCallback(() => {
    clearProjectStorage();
    setProject(createEmptyProject());
  }, []);

  return {
    project,
    readiness,
    confirmedEars,
    setStage,
    setRawRequest,
    applyAnalysisResult,
    updateItem,
    addItem,
    resolveContradiction,
    reopenContradiction,
    updateQuestionAnswer,
    turnGapIntoQuestion,
    updateBriefMeta,
    approveBrief,
    addTripwireBatch,
    decideTripwireFinding,
    importProject,
    resetProject,
  };
}
