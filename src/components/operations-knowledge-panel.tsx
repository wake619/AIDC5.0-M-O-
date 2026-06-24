"use client";

import Image from "next/image";
import { BookOpen, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { buildKnowledgeSystemSummary, knowledgeChapters, knowledgeTopics, type KnowledgeChapterId, type KnowledgeTopic } from "@/lib/operations-knowledge-system";
import { flattenNavigationSections } from "@/lib/ops-navigation";

interface OperationsKnowledgePanelProps {
  onSectionSelect: (sectionId: string) => void;
}

const navigationLabelBySection = new Map(flattenNavigationSections().map((section) => [section.sectionId, section.label.zh]));

export function OperationsKnowledgePanel({ onSectionSelect }: OperationsKnowledgePanelProps) {
  const [chapterFilter, setChapterFilter] = useState<KnowledgeChapterId | "all">("all");
  const [query, setQuery] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState(knowledgeTopics[0]?.id ?? "");
  const deferredQuery = useDeferredValue(query);
  const summary = useMemo(() => buildKnowledgeSystemSummary(), []);
  const filteredTopics = useMemo(() => filterKnowledgeTopics({ chapterFilter, query: deferredQuery }), [chapterFilter, deferredQuery]);
  const fallbackTopic = knowledgeTopics[0];

  if (!fallbackTopic) return null;

  const selectedTopic = filteredTopics.find((topicItem) => topicItem.id === selectedTopicId) ?? filteredTopics[0] ?? fallbackTopic;
  const selectedIndex = filteredTopics.findIndex((topicItem) => topicItem.id === selectedTopic.id);
  const previousTopic = selectedIndex > 0 ? filteredTopics[selectedIndex - 1] : undefined;
  const nextTopic = selectedIndex >= 0 && selectedIndex < filteredTopics.length - 1 ? filteredTopics[selectedIndex + 1] : undefined;

  function selectChapter(chapterId: KnowledgeChapterId | "all") {
    setChapterFilter(chapterId);
    const firstTopic = chapterId === "all" ? knowledgeTopics[0] : knowledgeTopics.find((topicItem) => topicItem.chapterId === chapterId);
    if (firstTopic) setSelectedTopicId(firstTopic.id);
  }

  return (
    <section id="knowledge" className="card operations-knowledge-panel span-12 section-anchor">
      <div className="knowledge-head">
        <div>
          <div className="section-eyebrow">OPERATIONS KNOWLEDGE SYSTEM / 运维知识体系</div>
          <div className="section-title">High-Efficiency & High-Quality Data Center Infrastructure Operations Management <span>数据中心基础设施高效高质量运维管理知识体系</span></div>
          <div className="section-subtitle">50 张中英文高清工程培训图谱，覆盖规划、IT基础、网络、供配电、制冷、监控、安全和运营治理。</div>
          <div className="section-subtitle-zh">图谱支持篇章筛选、关键词检索、原图浏览、提示词复用和平台业务模块联动。</div>
        </div>
        <div className="knowledge-summary-grid">
          <SummaryTile label="知识图谱" value={summary.total} tone="ok" />
          <SummaryTile label="高清资产" value={summary.generated} tone="ok" />
          <SummaryTile label="篇章覆盖" value={`${summary.chapterCoverage.length}/6`} tone="action" />
          <SummaryTile label="交付覆盖率" value={`${summary.generatedPercent}%`} tone="action" />
        </div>
      </div>

      <div className="knowledge-chapter-overview" aria-label="知识体系篇章概览">
        {summary.chapterCoverage.map((coverage) => {
          const chapter = knowledgeChapters.find((item) => item.id === coverage.chapterId);
          return (
            <button key={coverage.chapterId} type="button" className={chapterFilter === coverage.chapterId ? "active" : ""} onClick={() => selectChapter(coverage.chapterId)}>
              <span>{coverage.chapterId}</span>
              <div><strong>{coverage.title}</strong><em>{chapter?.titleEn}</em></div>
              <b>{coverage.generated}/{coverage.total}</b>
            </button>
          );
        })}
      </div>

      <div className="knowledge-toolbar">
        <div className="knowledge-filter-tabs" aria-label="知识体系篇章筛选">
          <button type="button" className={chapterFilter === "all" ? "active" : ""} onClick={() => selectChapter("all")}>全部图谱 50</button>
          {knowledgeChapters.map((chapter) => (
            <button key={chapter.id} type="button" className={chapterFilter === chapter.id ? "active" : ""} onClick={() => selectChapter(chapter.id)}>
              {chapter.id}. {chapter.title}
            </button>
          ))}
        </div>
        <label className="knowledge-search">
          <span><Search size={13} /> 搜索图谱</span>
          <input value={query} placeholder="PUE、UPS、消防、液冷、巡检..." onChange={(event) => setQuery(event.target.value)} />
        </label>
      </div>

      <div className="knowledge-result-note">
        <BookOpen size={15} />
        <span>当前显示 <b>{filteredTopics.length}</b> 张图谱</span>
        <em>{knowledgeChapters.find((chapter) => chapter.id === selectedTopic.chapterId)?.theme}</em>
      </div>

      <div className="knowledge-layout">
        <div className="knowledge-topic-grid" aria-label="知识图谱目录">
          {filteredTopics.map((topic) => (
            <KnowledgeTopicCard key={topic.id} topic={topic} selected={topic.id === selectedTopic.id} onSelect={() => setSelectedTopicId(topic.id)} />
          ))}
          {filteredTopics.length === 0 && <div className="knowledge-empty">未找到匹配主题，请调整关键词或篇章筛选。</div>}
        </div>

        <KnowledgeDetailPanel
          topic={selectedTopic}
          previousTopic={previousTopic}
          nextTopic={nextTopic}
          onTopicSelect={setSelectedTopicId}
          onSectionSelect={onSectionSelect}
        />
      </div>
    </section>
  );
}

function KnowledgeTopicCard({ topic, selected, onSelect }: { topic: KnowledgeTopic; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" className={`knowledge-topic-card ${selected ? "active" : ""}`} onClick={onSelect} aria-pressed={selected}>
      <Image src={topic.assetPath} alt="" width={1672} height={941} sizes="124px" />
      <div className="knowledge-topic-card-copy">
        <div><span>{topic.sequence.toString().padStart(2, "0")}</span><small>{topic.domain}</small></div>
        <strong>{topic.zhTitle}</strong>
        <em>{topic.enTitle}</em>
      </div>
    </button>
  );
}

function KnowledgeDetailPanel({
  topic,
  previousTopic,
  nextTopic,
  onTopicSelect,
  onSectionSelect
}: {
  topic: KnowledgeTopic;
  previousTopic?: KnowledgeTopic;
  nextTopic?: KnowledgeTopic;
  onTopicSelect: (topicId: string) => void;
  onSectionSelect: (sectionId: string) => void;
}) {
  const [copiedTopicId, setCopiedTopicId] = useState("");

  async function copyPrompt() {
    await navigator.clipboard.writeText(topic.imagePrompt);
    setCopiedTopicId(topic.id);
  }

  return (
    <aside className="knowledge-detail">
      <div className="knowledge-detail-toolbar">
        <button type="button" disabled={!previousTopic} onClick={() => previousTopic && onTopicSelect(previousTopic.id)}><ChevronLeft size={15} /> 上一张</button>
        <span>{topic.sequence.toString().padStart(2, "0")} / 50</span>
        <button type="button" disabled={!nextTopic} onClick={() => nextTopic && onTopicSelect(nextTopic.id)}>下一张 <ChevronRight size={15} /></button>
      </div>

      <a className="knowledge-image-frame" href={topic.assetPath} target="_blank" rel="noreferrer" title="在新窗口打开高清原图">
        <Image src={topic.assetPath} alt={`${topic.zhTitle} / ${topic.enTitle}`} width={1672} height={941} sizes="(max-width: 1100px) 100vw, 1100px" priority={topic.sequence === 1} />
        <span><ExternalLink size={14} /> 点击查看高清原图</span>
      </a>

      <div className="knowledge-detail-copy">
        <div className="knowledge-detail-title">
          <span>{topic.id} · {topic.domain}</span>
          <h3>{topic.zhTitle}</h3>
          <p>{topic.enTitle}</p>
        </div>
        <p>{topic.description}</p>
        <div className="knowledge-tag-row">
          {topic.tags.map((tag) => <span key={tag}>{tag}</span>)}
        </div>
        <div className="knowledge-detail-actions">
          <a href={topic.assetPath} target="_blank" rel="noreferrer"><ExternalLink size={14} /> 打开原图</a>
          <a href={topic.assetPath} download><Download size={14} /> 下载图谱</a>
          <button type="button" onClick={copyPrompt}><Copy size={14} /> {copiedTopicId === topic.id ? "提示词已复制" : "复制提示词"}</button>
        </div>
        <div className="knowledge-link-actions">
          {topic.linkedSections.map((sectionId) => (
            <button key={sectionId} type="button" onClick={() => onSectionSelect(sectionId)}>
              联动：{navigationLabelBySection.get(sectionId) ?? sectionId}
            </button>
          ))}
        </div>
        <details className="knowledge-prompt-box">
          <summary>查看图谱说明与 AI 生成提示词</summary>
          <textarea readOnly value={topic.imagePrompt} />
          <small>{topic.sourceLabel}</small>
        </details>
        <span className="sr-only" aria-live="polite">{copiedTopicId === topic.id ? `${topic.zhTitle}提示词已复制` : ""}</span>
      </div>
    </aside>
  );
}

function SummaryTile({ label, value, tone }: { label: string; value: string | number; tone: "ok" | "warn" | "action" }) {
  return (
    <div className={`knowledge-summary knowledge-summary-${tone}`}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

export function filterKnowledgeTopics(input: { chapterFilter: KnowledgeChapterId | "all"; query: string }) {
  const normalizedQuery = input.query.trim().toLowerCase();
  return knowledgeTopics.filter((topic) => {
    const matchesChapter = input.chapterFilter === "all" || topic.chapterId === input.chapterFilter;
    if (!matchesChapter) return false;
    if (!normalizedQuery) return true;
    const haystack = `${topic.zhTitle} ${topic.enTitle} ${topic.domain} ${topic.description} ${topic.tags.join(" ")}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}
