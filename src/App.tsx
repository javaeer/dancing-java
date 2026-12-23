/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { HashMapStage } from './components/HashMapStage';
import { PerturbationLab } from './components/PerturbationLab';
import { ResizeAnimator } from './components/ResizeAnimator';
import { PowerOfTwoProof } from './components/PowerOfTwoProof';
import { EqualityContractLab } from './components/EqualityContractLab';
import { SourceReference } from './components/SourceReference';
import {
  buildPutTrace,
  cloneMapState,
  createEmptyMap,
  createStarterMap,
  findKeysForBucket,
  putImmediate,
  type HashMapState,
  type PutStep,
} from './lib/hashmapSim';

export default function App() {
  const [mapState, setMapState] = useState<HashMapState>(() => createStarterMap());
  const [activeTrace, setActiveTrace] = useState<PutStep[] | null>(null);
  const [traceIndex, setTraceIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [inspectKey, setInspectKey] = useState<string>('java');
  const [resizeSource, setResizeSource] = useState<HashMapState | null>(null);

  const seqRef = useRef(100);
  const pendingFinalRef = useRef<HashMapState | null>(null);

  const startPutAnimation = useCallback(
    (baseState: HashMapState, key: string, value: string) => {
      seqRef.current += 1;
      const { steps, finalState } = buildPutTrace(baseState, key, value, seqRef.current);
      pendingFinalRef.current = finalState;
      setInspectKey(key);
      setActiveTrace(steps);
      setTraceIndex(0);
      setIsPlaying(true);
    },
    []
  );

  const handlePut = useCallback(
    (key: string, value: string) => {
      const committedBase = pendingFinalRef.current ?? mapState;
      if (pendingFinalRef.current) {
        setMapState(pendingFinalRef.current);
      }
      startPutAnimation(committedBase, key, value);
    },
    [mapState, startPutAnimation]
  );

  const handleTriggerCollision = useCallback(() => {
    const base = pendingFinalRef.current ?? mapState;
    if (pendingFinalRef.current) {
      setMapState(pendingFinalRef.current);
    }
    const existingKeys = new Set<string>();
    let busiest = base.buckets[0];
    for (const b of base.buckets) {
      b.nodes.forEach((n) => existingKeys.add(n.key));
      if (b.nodes.length > busiest.nodes.length) busiest = b;
    }
    const targetBucket = busiest.nodes.length > 0 ? busiest.index : 2;
    const candidates = findKeysForBucket(targetBucket, base.capacity, 1, existingKeys, 'col');
    const key = candidates[0] || `c${seqRef.current + 1}`;
    startPutAnimation(base, key, '冲突');
  }, [mapState, startPutAnimation]);

  const handleTriggerResize = useCallback(() => {
    let base = pendingFinalRef.current ? cloneMapState(pendingFinalRef.current) : cloneMapState(mapState);
    const existingKeys = new Set<string>();
    base.buckets.forEach((b) => b.nodes.forEach((n) => existingKeys.add(n.key)));

    // Keep inserting silently until exactly 1 more insert triggers resize!
    let guard = 0;
    while (base.size < base.threshold && guard < 32) {
      const candidate = `e${seqRef.current++}`;
      if (existingKeys.has(candidate)) continue;
      existingKeys.add(candidate);
      base = putImmediate(base, candidate, `v${guard + 1}`, seqRef.current, {
        allowAutoResize: false,
      });
      guard += 1;
    }
    setMapState(base);
    pendingFinalRef.current = null;
    const triggerKey = `grow${seqRef.current + 1}`;
    startPutAnimation(base, triggerKey, '扩容');
  }, [mapState, startPutAnimation]);

  const handleReset = useCallback((capacity = 8, loadFactor = 0.75) => {
    setIsPlaying(false);
    setActiveTrace(null);
    setTraceIndex(0);
    pendingFinalRef.current = null;
    if (capacity === 8 && loadFactor === 0.75) {
      setMapState(createStarterMap());
    } else {
      let next = createEmptyMap(capacity, loadFactor);
      const seedCount = Math.min(3, Math.max(1, Math.floor(capacity * 0.4)));
      const used = new Set<string>();
      for (let i = 0; i < seedCount; i++) {
        const k = findKeysForBucket(i % capacity, capacity, 1, used, 'init')[0];
        if (!k) continue;
        used.add(k);
        next = putImmediate(next, k, String(i + 1), i + 1, { allowAutoResize: false });
      }
      setMapState(next);
    }
  }, []);

  const handleChangeLoadFactor = useCallback(
    (lf: number) => {
      setIsPlaying(false);
      setActiveTrace(null);
      pendingFinalRef.current = null;
      setMapState((prev) => ({
        ...prev,
        loadFactor: lf,
        threshold: Math.floor(prev.capacity * lf),
      }));
    },
    []
  );

  // Auto-advance animation timer
  useEffect(() => {
    if (!isPlaying || !activeTrace) return;
    const timer = window.setInterval(() => {
      setTraceIndex((prev) => {
        if (prev >= activeTrace.length - 1) {
          setIsPlaying(false);
          if (pendingFinalRef.current) {
            setMapState(pendingFinalRef.current);
            pendingFinalRef.current = null;
          }
          return prev;
        }
        return prev + 1;
      });
    }, 1150);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeTrace]);

  const handleStepPrev = () => {
    setIsPlaying(false);
    setTraceIndex((i) => Math.max(0, i - 1));
  };

  const handleStepNext = () => {
    if (!activeTrace) return;
    setIsPlaying(false);
    setTraceIndex((i) => {
      const next = Math.min(activeTrace.length - 1, i + 1);
      if (next === activeTrace.length - 1 && pendingFinalRef.current) {
        setMapState(pendingFinalRef.current);
        pendingFinalRef.current = null;
      }
      return next;
    });
  };

  const handleTogglePlay = () => {
    if (!activeTrace) return;
    if (traceIndex >= activeTrace.length - 1) {
      setTraceIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const handleSkipToEnd = () => {
    if (!activeTrace) return;
    setIsPlaying(false);
    setTraceIndex(activeTrace.length - 1);
    if (pendingFinalRef.current) {
      setMapState(pendingFinalRef.current);
      pendingFinalRef.current = null;
    }
  };

  const handleSendToResize = () => {
    const current = pendingFinalRef.current ?? mapState;
    setResizeSource(cloneMapState(current));
    const el = document.getElementById('resize');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleStartHeaderDemo = () => {
    const el = document.getElementById('structure');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    handleTriggerCollision();
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0F172A]">
      <Header onStartDemo={handleStartHeaderDemo} />

      <main>
        <HashMapStage
          mapState={mapState}
          activeTrace={activeTrace}
          traceIndex={traceIndex}
          isPlaying={isPlaying}
          onPut={handlePut}
          onTriggerCollision={handleTriggerCollision}
          onTriggerResize={handleTriggerResize}
          onReset={handleReset}
          onChangeLoadFactor={handleChangeLoadFactor}
          onStepPrev={handleStepPrev}
          onStepNext={handleStepNext}
          onTogglePlay={handleTogglePlay}
          onSkipToEnd={handleSkipToEnd}
          onSendToResize={handleSendToResize}
          onSelectInspectKey={setInspectKey}
        />

        <PerturbationLab externalKey={inspectKey} />

        <ResizeAnimator sourceMap={resizeSource} />

        <PowerOfTwoProof />

        <EqualityContractLab />

        <SourceReference />
      </main>

      <footer className="border-t border-[#E2E6EC] bg-white">
        <div className="max-w-[1320px] mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#64748B]">
          <span>HashMap 原理图解 · 基于 JDK 8 哈希表规范构建的交互式教学模型</span>
          <div className="flex items-center gap-5">
            <a href="#structure" className="hover:text-[#0F172A] transition-colors">
              底层结构
            </a>
            <a href="#perturbation" className="hover:text-[#0F172A] transition-colors">
              扰动函数
            </a>
            <a href="#resize" className="hover:text-[#0F172A] transition-colors">
              扩容机制
            </a>
            <a href="#power-of-two" className="hover:text-[#0F172A] transition-colors">
              幂次论证
            </a>
            <a href="#equality" className="hover:text-[#0F172A] transition-colors">
              判等契约
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
