export default function Loading() {
  return (
    <main className="global-loading-state" role="status" aria-live="polite">
      <div className="ops-module-loading">
        <span />
        <div>
          <strong>AIDC 操作台加载中</strong>
          <p>正在恢复运行快照与交付上下文。</p>
        </div>
      </div>
    </main>
  );
}
