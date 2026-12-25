"use client";

import { AlertTriangle, Layers, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";

export interface ArenaCanvasErrorBoundaryProps {
  readonly children: ReactNode;
  readonly onRetry3D: () => void;
  readonly onSwitchTo2D: () => void;
}

interface ArenaCanvasErrorBoundaryState {
  readonly hasError: boolean;
  readonly errorMessage: string;
}

/**
 * Isolates WebGL / Three.js runtime errors inside the 3D arena so gameplay state
 * stays intact and players can either retry 3D or switch immediately to the 2D table.
 */
export class ArenaCanvasErrorBoundary extends Component<
  ArenaCanvasErrorBoundaryProps,
  ArenaCanvasErrorBoundaryState
> {
  public constructor(props: ArenaCanvasErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  public static getDerivedStateFromError(
    error: Error
  ): ArenaCanvasErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Unexpected 3D rendering error."
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[KADI 3D ErrorBoundary]", error, info.componentStack);
  }

  private readonly handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
    this.props.onRetry3D();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex h-full w-full items-center justify-center bg-[#070A12] p-6 text-[#E8E0D1]">
        <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-3xl border border-rose-400/45 bg-[#12161E]/95 p-6 text-center shadow-2xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/50 bg-rose-500/20 text-rose-300">
            <AlertTriangle className="h-6 w-6" />
          </div>

          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-rose-300">
              3D RENDERER INTERRUPTED
            </p>
            <h2 className="mt-1 text-lg font-black text-white">
              Your Match Is Still Safe
            </h2>
            <p className="mt-1.5 text-xs text-neutral-400">
              The 3D WebGL view encountered a graphics error. You can reload the
              3D arena or keep playing immediately on the 2D table.
            </p>
            {this.state.errorMessage && (
              <p className="mt-2 rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 font-mono text-[10px] text-rose-200/90">
                {this.state.errorMessage}
              </p>
            )}
          </div>

          <div className="flex w-full gap-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-black/45 py-2.5 text-xs font-bold text-neutral-200 hover:border-[#E6C987] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#E6C987]" />
              Retry 3D
            </button>
            <button
              type="button"
              onClick={this.props.onSwitchTo2D}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C49A52] to-[#E6C987] py-2.5 text-xs font-black text-neutral-950 hover:brightness-110"
            >
              <Layers className="h-3.5 w-3.5" />
              Switch to 2D Table
            </button>
          </div>
        </div>
      </div>
    );
  }
}