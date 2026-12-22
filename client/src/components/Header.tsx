import React, { useRef } from "react";
import { Download, Upload, RotateCcw, ShieldAlert, Compass } from "lucide-react";
import type { ProjectState } from "@shared/schema";
import { exportProjectJson, parseImportedProjectFile } from "../lib/storage";

interface HeaderProps {
  project: ProjectState;
  onImport: (project: ProjectState) => void;
  onReset: () => void;
  onError: (msg: string) => void;
  slowServer: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  project,
  onImport,
  onReset,
  onError,
  slowServer,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await parseImportedProjectFile(file);
    e.target.value = "";
    if (res.error) {
      onError(res.error);
      return;
    }
    if (res.project) {
      onImport(res.project);
    }
  };

  return (
    <header className="no-print border-b border-slate-300/90 bg-white/95 backdrop-blur sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-md bg-blueprint-navy text-white flex items-center justify-center shrink-0 border border-indigo-400/40">
            <Compass className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-blueprint-navy leading-tight truncate">
              VERONICA<span className="text-blueprint-indigo">:</span> Plan My Project
            </h1>
            <p className="font-mono text-[11px] text-slate-500 tracking-wide">
              Clarify before create. AI recommends, humans decide.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportProjectJson(project)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition"
            title="Export project JSON"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition"
            title="Import project JSON"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Import</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleFileChange}
          />

          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  "Reset the current project? Unexported changes in localStorage will be cleared."
                )
              ) {
                onReset();
              }
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-slate-600 transition"
            title="Start a new project"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">New</span>
          </button>
        </div>
      </div>

      {/* Privacy Notice Bar */}
      <div className="bg-indigo-50/80 border-t border-indigo-200/70 px-4 sm:px-6 py-1.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-indigo-950">
          <div className="flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-blueprint-indigo shrink-0" aria-hidden="true" />
            <span>
              Text is sent to Google&apos;s Gemini API. Do not paste confidential data.
            </span>
          </div>
          <span className="font-mono text-[10px] text-indigo-800/80">
            NO DATABASE · SAVED LOCALLY IN BROWSER
          </span>
        </div>
      </div>

      {slowServer && (
        <div
          role="status"
          className="bg-amber-50 border-t border-amber-200 px-4 sm:px-6 py-2 text-center text-xs font-medium text-amber-900"
        >
          Waking up the server (free hosting sleeps when idle) — thank you for waiting a few seconds...
        </div>
      )}
    </header>
  );
};
