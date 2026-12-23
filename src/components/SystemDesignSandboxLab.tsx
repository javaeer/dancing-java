import { useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { FollowUpPanel, LabHero } from './lab/LabKit';

export function SystemDesignSandboxLab() {
  const [groupSize, setGroupSize] = useState(500);
  const [msgPerSec, setMsgPerSec] = useState(10);
  const [fanMode, setFanMode] = useState<'write' | 'read'>('read');

  const [followerCount, setFollowerCount] = useState(120000);
  const [tick, setTick] = useState(0);
  const [wheelTasks] = useState([
    { id: '订单#101关单', slot: 2 },
    { id: '短信重试#22', slot: 5 },
    { id: '红包过期退回', slot: 7 },
    { id: '优惠券提醒', slot: 2 },
  ]);

  const writeOps = fanMode === 'write' ? groupSize * msgPerSec : msgPerSec;
  const readOps = fanMode === 'write' ? msgPerSec : msgPerSec * Math.min(groupSize, 120);
  const isCelebrity = followerCount >= 50000;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="sd-im"
        eyebrow="v4 市场硬缺口补齐 · 大厂经典业务系统设计"
        title="IM 群聊读/写扩散、Feed 流推拉结合与时间轮延迟队列"
        description={
          <>
            脱离具体业务谈中间件很难过架构师面。用量化计算器亲手权衡三大经典高频设计题的
            <strong className="text-[#0F172A]"> 写放大 vs 读放大 vs 内存占用</strong>。
          </>
        }
      />

      {/* Lab 1: IM Group Chat Fanout */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">设计题 01 · IM 万人大群：写扩散 vs 读扩散</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">拖动群人数，算清何时必须从写扩散切换成读扩散</h2>
          </div>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button type="button" onClick={() => setFanMode('write')} className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${fanMode === 'write' ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'}`}>
              写扩散（收件箱）
            </button>
            <button type="button" onClick={() => setFanMode('read')} className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${fanMode === 'read' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'}`}>
              读扩散（群消息表）
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">群成员规模</span>
                <span className="font-mono font-bold text-[#1D4ED8]">{groupSize.toLocaleString()} 人</span>
              </div>
              <input type="range" min={10} max={10000} step={50} value={groupSize} onChange={(e) => setGroupSize(Number(e.target.value))} className="w-full accent-[#1D4ED8]" />
            </label>
            <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">群内每秒新消息</span>
                <span className="font-mono font-bold text-[#0F766E]">{msgPerSec} 条/s</span>
              </div>
              <input type="range" min={1} max={100} value={msgPerSec} onChange={(e) => setMsgPerSec(Number(e.target.value))} className="w-full accent-[#0F766E]" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-lg bg-white border border-[#E2E6EC]">
              <div className="text-[#64748B]">每秒写放大（Inbox 写入）</div>
              <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${writeOps > 5000 ? 'text-[#B91C1C]' : 'text-[#0F172A]'}`}>
                {writeOps.toLocaleString()} / s
              </div>
            </div>
            <div className="p-4 rounded-lg bg-white border border-[#E2E6EC]">
              <div className="text-[#64748B]">单次拉取成本（估算）</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
                {fanMode === 'write' ? '1 次索引点查' : `${readOps.toLocaleString()} QPS 热点`}
              </div>
            </div>
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] leading-relaxed text-[#334155]">
              {groupSize <= 500
                ? '中小群 / 私聊（≤500 人）：推荐写扩散（给每个成员写一份 timeline），拉取极快且多端同步简单。'
                : '万人大群（>500 人）：必须读扩散！全群只存一份群历史表，成员上线带 last_seqId 增量拉取 + 本地缓存。'}
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Feed Hybrid Push/Pull */}
      <section id="sd-feed" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">设计题 02 · 微博/小红书 Feed 流：推拉结合混合模型</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">大 V 发一条动态，千万粉丝怎么刷新才不炸库？</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4 text-xs">
          <label className="block bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-4 space-y-2">
            <div className="flex justify-between">
              <span className="font-semibold text-[#0F172A]">博主粉丝数</span>
              <span className={`font-mono font-bold ${isCelebrity ? 'text-[#B45309]' : 'text-[#0F766E]'}`}>
                {followerCount.toLocaleString()} 人（{isCelebrity ? '大 V 账号' : '普通用户'}）
              </span>
            </div>
            <input type="range" min={100} max={500000} step={5000} value={followerCount} onChange={(e) => setFollowerCount(Number(e.target.value))} className="w-full accent-[#1D4ED8]" />
          </label>

          <div className="p-4 rounded-lg border border-[#E2E6EC] bg-white leading-relaxed text-[#334155]">
            {isCelebrity
              ? '自动切换为【拉模式 (Pull)】：发帖仅写入该大 V 自己的发件箱（1 次写！）；只有活跃粉丝刷新首页时，才实时合并「自己收件箱（普通人推的）+ 关注的大 V 发件箱 Top-N」，彻底消灭千万级写风暴。'
              : '自动采用【推模式 (Push)】：发帖异步扇出写入活跃粉丝的个人收件箱（Redis ZSet，以时间戳作 Score），粉丝下拉刷新 O(log N) 毫秒直出。'}
          </div>
        </div>
      </section>

      {/* Lab 3: HashedWheelTimer */}
      <section id="sd-wheel" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">设计题 03 · Netty HashedWheelTimer 时间轮延迟队列</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              O(1) 添加/触发百万级订单超时关单与心跳检测
            </h2>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTick((t) => (t + 1) % 8)}
              className="px-3.5 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              指针前进 1 Tick（当前 #{tick}）
            </button>
            <button
              type="button"
              onClick={() => setTick(0)}
              className="px-2.5 py-1.5 rounded border border-[#E2E6EC] bg-white text-[#475569] text-xs cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {Array.from({ length: 8 }).map((_, slot) => {
              const items = wheelTasks.filter((t) => t.slot === slot);
              const isCurrent = slot === tick;
              return (
                <div
                  key={slot}
                  className={`p-3 rounded-lg border-2 min-h-[96px] flex flex-col justify-between transition-colors ${
                    isCurrent ? 'bg-[#EFF6FF] border-[#1D4ED8]' : 'bg-white border-[#E2E6EC]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className={`font-bold ${isCurrent ? 'text-[#1D4ED8]' : 'text-[#64748B]'}`}>Slot {slot}</span>
                    {isCurrent && <span className="text-[#1D4ED8] font-bold">▼</span>}
                  </div>
                  <div className="space-y-1 mt-2">
                    {items.length === 0 ? (
                      <div className="text-[10px] text-[#CBD5E1] font-mono">空槽</div>
                    ) : (
                      items.map((it) => (
                        <div
                          key={it.id}
                          className={`text-[10px] px-1.5 py-1 rounded font-medium ${
                            isCurrent ? 'bg-[#1D4ED8] text-white' : 'bg-[#F0FDFA] text-[#0F766E]'
                          }`}
                        >
                          {it.id}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-[#475569] leading-relaxed">
            对比 JDK <span className="font-mono">ScheduledThreadPoolExecutor</span>（小顶堆插入删除 O(log N)）：时间轮用环形数组 + 双向链表 + 轮次 counter（rounds），插入与扫描均为 O(1)，极其适合十万级以上近似定时任务。注意：内存时间轮重启会丢数据，关键关单必须搭配持久化 DB/MQ。
          </p>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'IM 系统如何保证群消息绝对不丢、不重、且多端时序一致？',
            intent: '考察 IM 可靠投递闭环',
            answer:
              '① 客户端生成唯一 clientMsgId 做服务端幂等去重；② 服务端落库成功后分配单调递增 seqId 并返回 ACK（客户端超时重传）；③ 推送在线端后等待端侧回执，离线或弱网端上线时对比本地 lastSeqId 主动拉取差集补齐。',
          },
          {
            q: '时间轮只有 60 秒一圈，怎么存 30 分钟后的订单关单任务？',
            intent: '考察 HashedWheelTimer 细节',
            answer:
              '给每个任务附加 remainingRounds = 延迟总 tick 数 / 轮盘槽位数（例如 29 圈）。指针每扫到该槽位，若 rounds > 0 就减 1 跳过；只有 rounds == 0 才真正取出执行。',
          },
        ]}
      />
    </div>
  );
}
