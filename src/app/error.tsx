"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="global-error-state">
      <div>
        <span>AIDC OPS RECOVERY</span>
        <h1>操作台发生错误</h1>
        <p>{error.message || "应用遇到未预期错误，当前操作未提交。"}</p>
        <button type="button" onClick={reset}>重新加载操作台</button>
      </div>
    </main>
  );
}
