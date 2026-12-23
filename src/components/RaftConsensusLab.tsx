import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type Role = 'Leader' | 'Follower' | 'Down';

interface RaftNode {
  id: string;
  role: Role;
  term: number;
  logLen: number;
  partition: 'A' | 'B';
}

export function RaftConsensusLab() {
  const [nodes, setNodes] = useState<RaftNode[]>([
    { id: 'N1', role: 'Leader', term: 1, logLen: 3, partition: 'A' },
    { id: 'N2', role: 'Follower', term: 1, logLen: 3, partition: 'A' },
    { id: 'N3', role: 'Follower', term: 1, logLen: 3, partition: 'A' },
    { id: 'N4', role: 'Follower', term: 1, logLen: 3, partition: 'A' },
    { id: 'N5', role: 'Follower', term: 1, logLen: 3, partition: 'A' },
  ]);
  const [partitioned, setPartitioned] = useState(false);
  const [eventLog, setEventLog] = useState('集群健康：N1 为 Term 1 Leader，已向其余 4 个 Follower 复制 3 条日志。');

  const appendLog = () => {
    const aliveA = nodes.filter((n) => n.partition === 'A' && n.role !== 'Down');
    const leader = aliveA.find((n) => n.role === 'Leader');
    if (!leader || aliveA.length < 3) {
      setEventLog('写入被拒绝！当前所在分区存活节点 < 多数派 Quorum (3)，无法提交新日志，防止脑裂。');
      return;
    }
    const nextLen = leader.logLen + 1;
    setNodes((prev) =>
      prev.map((n) =>
        n.partition === leader.partition && n.role !== 'Down'
          ? { ...n, logLen: nextLen }
          : n
      )
    );
    setEventLog(`Leader ${leader.id} 收到写请求：复制到分区内 ${aliveA.length}/5 个节点（≥ Quorum 3），日志 #${nextLen} 正式 Commit！`);
  };

  const triggerPartition = () => {
    if (!partitioned) {
      setPartitioned(true);
      setNodes([
        { id: 'N1', role: 'Leader', term: 1, logLen: 3, partition: 'B' }, // isolated minority!
        { id: 'N2', role: 'Follower', term: 1, logLen: 3, partition: 'B' },
        { id: 'N3', role: 'Leader', term: 2, logLen: 3, partition: 'A' }, // majority elects new leader!
        { id: 'N4', role: 'Follower', term: 2, logLen: 3, partition: 'A' },
        { id: 'N5', role: 'Follower', term: 2, logLen: 3, partition: 'A' },
      ]);
      setEventLog(
        '网络分区发生！旧 Leader N1 被孤立在少数派 {N1, N2}（只有 2 票，无法提交任何新写）；多数派 {N3, N4, N5} 超时发起 Term 2 选举，选出 N3 为新 Leader！'
      );
    } else {
      const maxTerm = Math.max(...nodes.map((n) => n.term));
      const maxLog = Math.max(...nodes.filter((n) => n.partition === 'A').map((n) => n.logLen));
      setPartitioned(false);
      setNodes((prev) =>
        prev.map((n) => ({
          ...n,
          partition: 'A',
          term: maxTerm,
          logLen: maxLog,
          role: n.id === 'N3' ? 'Leader' : 'Follower',
        }))
      );
      setEventLog(`网络恢复愈合！旧 Leader N1 发现更高 Term=${maxTerm} 立即退位为 Follower，截断未提交脏日志并追平至日志 #${maxLog}，零脑裂！`);
    }
  };

  const killLeader = () => {
    const curLeader = nodes.find((n) => n.role === 'Leader' && n.partition === 'A');
    if (!curLeader) return;
    const survivors = nodes.filter((n) => n.id !== curLeader.id && n.partition === 'A' && n.role !== 'Down');
    if (survivors.length < 3) {
      setEventLog('存活节点已低于多数派 3，无法再选举新 Leader。请点击愈合/复位。');
      return;
    }
    const nextTerm = curLeader.term + 1;
    const elected = survivors[0].id;
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id === curLeader.id) return { ...n, role: 'Down' };
        if (n.id === elected) return { ...n, role: 'Leader', term: nextTerm };
        if (n.role !== 'Down' && n.partition === 'A') return { ...n, role: 'Follower', term: nextTerm };
        return n;
      })
    );
    setEventLog(`Leader ${curLeader.id} 宕机！${elected} 选举超时率先 +1 发起 Term ${nextTerm} 拉票，获得多数派支持升任新 Leader。`);
  };

  const resetAll = () => {
    setPartitioned(false);
    setNodes([
      { id: 'N1', role: 'Leader', term: 1, logLen: 3, partition: 'A' },
      { id: 'N2', role: 'Follower', term: 1, logLen: 3, partition: 'A' },
      { id: 'N3', role: 'Follower', term: 1, logLen: 3, partition: 'A' },
      { id: 'N4', role: 'Follower', term: 1, logLen: 3, partition: 'A' },
      { id: 'N5', role: 'Follower', term: 1, logLen: 3, partition: 'A' },
    ]);
    setEventLog('已重置为 5 节点健康集群（Quorum = 3）。');
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="raft-sim"
        eyebrow="v5 补齐分布式共识底座 · 打通 Etcd / KRaft / TiKV"
        title="Raft 共识算法：Term 选主、日志复制与多数派防脑裂"
        description={
          <>
            学会一个 Raft，同时看懂 <strong className="text-[#0F172A]">Etcd、Kafka KRaft、Nacos CP、TiKV</strong> 的底层选主与容灾原理。
            亲手触发 Leader 宕机和网络分区，验证为什么只有「多数派 N/2 + 1」能安全提交写入。
          </>
        }
      />

      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap gap-2 text-xs">
          <button type="button" onClick={appendLog} className="px-3.5 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold cursor-pointer">
            提交一条新日志写入
          </button>
          <button type="button" onClick={killLeader} className="px-3.5 py-1.5 rounded border border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C] font-semibold cursor-pointer">
            模拟 Leader 宕机
          </button>
          <button type="button" onClick={triggerPartition} className="px-3.5 py-1.5 rounded border border-[#B45309] bg-[#FFFBEB] text-[#B45309] font-semibold cursor-pointer">
            {partitioned ? '愈合网络分区' : '触发 {2}|{3} 网络分区'}
          </button>
          <button type="button" onClick={resetAll} className="px-3 py-1.5 rounded border border-[#E2E6EC] bg-white text-[#475569] cursor-pointer">
            重置
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {nodes.map((n) => {
              const isLeader = n.role === 'Leader';
              const isDown = n.role === 'Down';
              const isMinority = partitioned && n.partition === 'B';
              return (
                <div
                  key={n.id}
                  className={`p-4 rounded-xl border-2 text-center space-y-1.5 transition-all ${
                    isDown
                      ? 'bg-[#F8FAFC] border-[#CBD5E1] opacity-55'
                      : isMinority
                        ? 'bg-[#FEF2F2] border-[#B91C1C]'
                        : isLeader
                          ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                          : 'bg-white border-[#0F766E]/60'
                  }`}
                >
                  <div className="text-sm font-mono font-bold text-[#0F172A]">{n.id}</div>
                  <div
                    className={`text-[11px] font-mono font-bold ${
                      isDown ? 'text-[#64748B]' : isMinority ? 'text-[#B91C1C]' : isLeader ? 'text-[#1D4ED8]' : 'text-[#0F766E]'
                    }`}
                  >
                    {n.role}
                  </div>
                  <div className="text-[11px] font-mono text-[#475569]">Term: {n.term}</div>
                  <div className="text-[11px] font-mono text-[#0F172A]">Log: #{n.logLen}</div>
                  {partitioned && (
                    <div className={`text-[10px] font-semibold ${isMinority ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                      {isMinority ? '少数派 (2/5)' : '多数派 (3/5)'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div id="raft-log" className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs sm:text-[13px] text-[#334155] leading-relaxed">
            {eventLog}
          </div>
        </div>
      </section>

      <CodeSnippet
        title="Raft 安全性不变量（为什么绝对不会选出“丢日志”的假 Leader）"
        lang="Pseudo"
        code={`// Candidate 拉票时，Follower 仅当以下条件全满足才投赞成票：
1. candidate.term >= currentTerm
2. 本任期内尚未投给其他节点
3. candidate 日志至少与自己一样新：
   (lastLogTerm > myLastTerm) || (lastLogTerm == myLastTerm && lastLogIndex >= myLastIndex)`}
        note="第 3 条保证：任何包含已提交日志的多数派节点绝不会把票投给日志落后的节点，因此新 Leader 天然拥有全部已提交数据！"
      />

      <FollowUpPanel
        items={[
          {
            q: 'Raft 为什么一般部署 3 个或 5 个奇数节点，而不部署 4 个？',
            intent: '考察 Quorum 容错计算',
            answer:
              '容错公式 F = floor((N - 1) / 2)。3 节点和 4 节点都只能容忍 1 台宕机（Quorum 分别是 2 和 3），多买第 4 台不仅没增加容错能力，反而增大了同步确认延迟！所以一律选奇数 3 / 5。',
          },
          {
            q: '如果多个 Follower 同时选举超时导致“瓜分选票”，Raft 怎么破？',
            intent: '考察活锁避免细节',
            answer:
              '使用「随机选举超时（如 150ms–300ms）」。这样通常只有一个节点最先超时进入 Candidate 拿走多数票，极小概率平票也在下一轮随机退避中瞬间收敛。',
          },
        ]}
      />
    </div>
  );
}
