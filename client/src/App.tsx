import React, { useState } from "react";
import { Header } from "./components/Header";
import { StepIndicator } from "./components/StepIndicator";
import { InputStage } from "./components/InputStage";
import { AnalysisStage } from "./components/AnalysisStage";
import { ClarifyStage } from "./components/ClarifyStage";
import { ReadinessStage } from "./components/ReadinessStage";
import { HandoverStage } from "./components/HandoverStage";
import { AnswerPage } from "./components/AnswerPage";
import { useProject } from "./hooks/useProject";
import { apiAnalyze, apiCheckTripwire, apiReanalyze } from "./lib/api";

export const App: React.FC = () => {
  // Standalone route for client answer link (/answer#data=...)
  if (window.location.pathname === "/answer") {
    return <AnswerPage />;
  }

  return <WorkspaceApp />;
};

const WorkspaceApp: React.FC = () => {
  const {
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
  } = useProject();

  const [loading, setLoading] = useState(false);
  const [slowServer, setSlowServer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tripwireLoading, setTripwireLoading] = useState(false);
  const [tripwireError, setTripwireError] = useState<string | null>(null);
  const [evidenceNotice, setEvidenceNotice] = useState<{
    confirmedProposed: number;
    verifiedVerbatim: number;
    downgradedMissingQuote: number;
    downgradedUnsupported: number;
    warning?: string;
  } | null>(null);

  const hasAnalysis = project.items.length > 0;

  const handleAnalyze = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await apiAnalyze(
        { rawRequest: project.rawRequest.trim() },
        setSlowServer
      );
      setEvidenceNotice({
        ...result.evidenceStats,
        warning: result.verificationWarning,
      });
      applyAnalysisResult(result, 2);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to analyze request. Your input is preserved."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReanalyze = async () => {
    const answered = project.questions.filter((q) => q.answer.trim().length > 0);
    if (answered.length === 0) return;
    setError(null);
    setLoading(true);
    try {
      const currentRound = Math.max(1, project.round);
      const result = await apiReanalyze(
        {
          rawRequest: project.rawRequest,
          sources: project.sources,
          existingItems: project.items,
          existingContradictions: project.contradictions,
          round: currentRound,
          answers: answered.map((q) => ({
            questionId: q.id,
            question: q.question,
            answer: q.answer.trim(),
          })),
        },
        setSlowServer
      );
      setEvidenceNotice({
        ...result.evidenceStats,
        warning: result.verificationWarning,
      });
      applyAnalysisResult(
        result,
        6,
        answered.map((q, idx) => ({
          round: currentRound,
          questionId: q.id,
          question: q.question,
          answer: q.answer.trim(),
          sourceId: `answer-r${currentRound}-${idx + 1}`,
        }))
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Re-analysis failed. Your answers are preserved."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCheckTripwire = async (clientMessage: string) => {
    setTripwireError(null);
    setTripwireLoading(true);
    try {
      const result = await apiCheckTripwire(
        {
          clientMessage,
          items: project.items,
          briefSummary: project.brief.summary,
        },
        setSlowServer
      );
      addTripwireBatch(clientMessage, result.findings);
    } catch (err) {
      setTripwireError(
        err instanceof Error
          ? err.message
          : "Could not scan message right now. Please try again."
      );
    } finally {
      setTripwireLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        project={project}
        onImport={(imported) => {
          setError(null);
          importProject(imported);
        }}
        onReset={() => {
          setError(null);
          setEvidenceNotice(null);
          resetProject();
        }}
        onError={(msg) => setError(msg)}
        slowServer={slowServer}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        <StepIndicator
          currentStage={project.stage}
          hasAnalysis={hasAnalysis}
          onSelectStage={(s) => {
            setError(null);
            setStage(s);
          }}
        />

        {project.stage === 1 && (
          <InputStage
            rawRequest={project.rawRequest}
            onChange={setRawRequest}
            onAnalyze={handleAnalyze}
            loading={loading}
            error={error}
            hasExistingAnalysis={hasAnalysis}
            onJumpToAnalysis={() => setStage(2)}
          />
        )}

        {(project.stage === 2 || project.stage === 3) && (
          <AnalysisStage
            stage={project.stage}
            items={project.items}
            sources={project.sources}
            contradictions={project.contradictions}
            expectationGaps={project.expectationGaps}
            evidenceNotice={evidenceNotice}
            onUpdateItem={updateItem}
            onAddItem={addItem}
            onTurnGapIntoQuestion={turnGapIntoQuestion}
            onNext={() => setStage(project.stage === 2 ? 3 : 4)}
          />
        )}

        {(project.stage === 4 || project.stage === 5) && (
          <ClarifyStage
            stage={project.stage}
            projectTitle={project.brief.projectTitle}
            round={project.round}
            questions={project.questions}
            queuedCount={project.queuedQuestions.length}
            contradictions={project.contradictions}
            answerHistory={project.answerHistory}
            loading={loading}
            error={error}
            onUpdateAnswer={updateQuestionAnswer}
            onReanalyze={handleReanalyze}
            onResolveContradiction={resolveContradiction}
            onSkipToReadiness={() => setStage(6)}
          />
        )}

        {project.stage === 6 && (
          <ReadinessStage
            readiness={readiness}
            items={project.items}
            contradictions={project.contradictions}
            approvedByHuman={project.brief.approvedByHuman}
            onApprove={approveBrief}
            onBackToClarify={() => setStage(4)}
            onResolveContradiction={resolveContradiction}
            onReopenContradiction={reopenContradiction}
          />
        )}

        {project.stage === 7 && (
          <HandoverStage
            project={project}
            readiness={readiness}
            confirmedEars={confirmedEars}
            tripwireLoading={tripwireLoading}
            tripwireError={tripwireError}
            onUpdateItem={updateItem}
            onUpdateBriefMeta={updateBriefMeta}
            onApprove={approveBrief}
            onCheckTripwire={handleCheckTripwire}
            onDecideTripwire={decideTripwireFinding}
          />
        )}
      </main>

      <footer className="border-t border-slate-300/70 bg-white/70 py-4 px-4 text-center">
        <p className="font-mono text-[11px] text-slate-600">
          Team Hexa Agents · VERONICA: Plan My Project
        </p>
      </footer>
    </div>
  );
};

export default App;
