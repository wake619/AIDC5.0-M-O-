"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

export class ModuleErrorBoundary extends Component<
  { resetKey: string; children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Ops module render failed", error, info.componentStack);
  }

  componentDidUpdate(previousProps: { resetKey: string }) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="ops-module-error" role="alert">
        <strong>当前模块加载失败</strong>
        <p>{this.state.error.message || "模块发生未预期错误，请重试。"}</p>
        <button type="button" onClick={() => this.setState({ error: null })}>重试当前模块</button>
      </div>
    );
  }
}
