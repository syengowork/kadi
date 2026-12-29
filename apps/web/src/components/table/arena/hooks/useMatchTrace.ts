"use client";

import {
  type InternalGameState,
  type MatchTrace,
  appendMatchTraceEntry,
  createMatchTrace,
  replayMatchTrace,
  serializeMatchTrace
} from "@kadi/game-engine";
import { useCallback, useRef, useState } from "react";
import type { MatchTraceSummary } from "@/components/table/ArenaSettingsDrawer";

export type MatchTraceEntryInput = Parameters<typeof appendMatchTraceEntry>[1];

export function useMatchTrace() {
  const traceRef = useRef<MatchTrace | null>(null);
  const [traceMeta, setTraceMeta] = useState<MatchTraceSummary | null>(null);

  const initTrace = useCallback((freshGame: InternalGameState) => {
    const freshTrace = createMatchTrace(freshGame);
    traceRef.current = freshTrace;
    setTraceMeta({
      matchId: freshTrace.matchId,
      actionCount: 0,
      status: null
    });
  }, []);

  const recordEntry = useCallback((entry: MatchTraceEntryInput) => {
    if (traceRef.current === null) return;
    const nextTrace = appendMatchTraceEntry(traceRef.current, entry);
    traceRef.current = nextTrace;
    setTraceMeta((prev) => ({
      matchId: nextTrace.matchId,
      actionCount: nextTrace.entries.length,
      status: prev?.status ?? null
    }));
  }, []);

  const clearTrace = useCallback(() => {
    traceRef.current = null;
    setTraceMeta(null);
  }, []);

  const verifyTrace = useCallback(() => {
    const trace = traceRef.current;
    if (!trace) return;
    const check = replayMatchTrace(trace);
    setTraceMeta({
      matchId: trace.matchId,
      actionCount: trace.entries.length,
      status: check.ok
        ? `Verified ${check.replayedActions} actions · 0 drift`
        : `Drift @ #${check.failedAtIndex}: ${check.reason}`
    });
  }, []);

  const copyTrace = useCallback(async (onError?: (message: string) => void) => {
    const trace = traceRef.current;
    if (!trace || typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(serializeMatchTrace(trace));
      setTraceMeta({
        matchId: trace.matchId,
        actionCount: trace.entries.length,
        status: "Trace JSON copied to clipboard"
      });
    } catch {
      onError?.("Clipboard permission denied — use Download JSON instead.");
    }
  }, []);

  const downloadTrace = useCallback(() => {
    const trace = traceRef.current;
    if (!trace) return;
    const blob = new Blob([serializeMatchTrace(trace)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${trace.matchId}.trace.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setTraceMeta({
      matchId: trace.matchId,
      actionCount: trace.entries.length,
      status: "Downloaded trace JSON"
    });
  }, []);

  return {
    traceMeta,
    initTrace,
    recordEntry,
    clearTrace,
    verifyTrace,
    copyTrace,
    downloadTrace
  };
}