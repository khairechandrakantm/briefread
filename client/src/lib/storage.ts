import { ProjectStateSchema, type ProjectState } from "@shared/schema";

const STORAGE_KEY = "veronica_plan_my_project_v1";

export function createEmptyProject(): ProjectState {
  return {
    version: 1,
    id: `proj-${Date.now().toString(36)}`,
    updatedAt: new Date().toISOString(),
    stage: 1,
    round: 0,
    rawRequest: "",
    sources: [],
    items: [],
    contradictions: [],
    expectationGaps: [],
    questions: [],
    queuedQuestions: [],
    answerHistory: [],
    earsRequirements: [],
    brief: {
      projectTitle: "Untitled Project",
      summary: "To be confirmed",
      summaryEditedByUser: false,
      approvedAt: null,
      approvedByHuman: false,
    },
    tripwireHistory: [],
  };
}

export function loadProjectFromStorage(): ProjectState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProject();
    const parsed = JSON.parse(raw);
    const result = ProjectStateSchema.safeParse(parsed);
    if (result.success) return result.data;
    return createEmptyProject();
  } catch {
    return createEmptyProject();
  }
}

export function saveProjectToStorage(project: ProjectState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function clearProjectStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function exportProjectJson(project: ProjectState): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const slug = project.brief.projectTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "project";
  a.href = url;
  a.download = `veronica-${slug}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function parseImportedProjectFile(
  file: File
): Promise<{ project?: ProjectState; error?: string }> {
  try {
    const text = await file.text();
    const json = JSON.parse(text);
    const parsed = ProjectStateSchema.safeParse(json);
    if (!parsed.success) {
      return {
        error:
          "This JSON file is not a valid VERONICA project export. Check that it matches version 1.",
      };
    }
    return { project: parsed.data };
  } catch {
    return { error: "Could not read JSON file. Make sure it is valid JSON." };
  }
}
