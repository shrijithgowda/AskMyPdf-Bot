/**
 * SystemMonitor — compact CPU/RAM bars, polls every 5s.
 */

import { useEffect, useState } from "react";
import { Cpu, MemoryStick, Users } from "lucide-react";
import { getSystemStats } from "../api/client";

function Bar({ value, max = 100 }) {
  const pct = Math.min((value / max) * 100, 100);
  const color =
    pct > 80
      ? "bg-danger"
      : pct > 60
      ? "bg-yellow-400"
      : "bg-accent";

  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
      <div
        className={`h-full rounded-full transition-all duration-500 ${color}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export default function SystemMonitor() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const fetch = () =>
      getSystemStats()
        .then(setStats)
        .catch(() => {});
    fetch();
    const id = setInterval(fetch, 5_000);
    return () => clearInterval(id);
  }, []);

  if (!stats) return null;

  const ramPct = Math.round((stats.ram_used_mb / stats.ram_total_mb) * 100);

  return (
    <div className="rounded-xl border border-border bg-surface/60 p-3 space-y-2.5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
        System
      </p>

      {/* CPU */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Cpu size={11} />
            CPU
          </div>
          <span className="text-xs font-mono text-slate-300">
            {stats.cpu_percent.toFixed(1)}%
          </span>
        </div>
        <Bar value={stats.cpu_percent} />
      </div>

      {/* RAM */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <MemoryStick size={11} />
            RAM
          </div>
          <span className="text-xs font-mono text-slate-300">
            {stats.ram_used_mb >= 1024
              ? `${(stats.ram_used_mb / 1024).toFixed(1)} GB`
              : `${Math.round(stats.ram_used_mb)} MB`}
          </span>
        </div>
        <Bar value={stats.ram_used_mb} max={stats.ram_total_mb} />
      </div>

      {/* Sessions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <Users size={11} />
          Sessions
        </div>
        <span className="text-xs font-mono text-slate-300">
          {stats.active_sessions}
        </span>
      </div>
    </div>
  );
}
