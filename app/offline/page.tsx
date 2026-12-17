"use client";

import { useEffect, useState, useCallback } from "react";
import { WifiOff, RefreshCw, Clock, CheckCircle2, XCircle, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Container } from "@/components/layout/Container";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

type QueuedStatus = "pending" | "retrying" | "failed";

interface QueuedTx {
  id: string;
  type: string;
  description: string;
  amount?: string;
  queuedAt: string;
  status: QueuedStatus;
  attempts: number;
}

const QUEUE_STORAGE_KEY = "kora-offline-queue";

function loadQueue(): QueuedTx[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(QUEUE_STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveQueue(queue: QueuedTx[]) {
  localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: QueuedStatus }) {
  const configs = {
    pending: { icon: Clock, label: "Queued", cls: "bg-yellow-400/10 text-yellow-400" },
    retrying: { icon: RefreshCw, label: "Retrying…", cls: "bg-blue-400/10 text-blue-400" },
    failed: { icon: XCircle, label: "Failed", cls: "bg-red-400/10 text-red-400" },
  };
  const { icon: Icon, label, cls } = configs[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", cls)}>
      <Icon className={cn("h-3 w-3", status === "retrying" && "animate-spin")} aria-hidden />
      {label}
    </span>
  );
}

// ─── Queue Row ────────────────────────────────────────────────────────────────

function QueueRow({
  tx,
  onRetry,
  onRemove,
}: {
  tx: QueuedTx;
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      className="flex items-start gap-4 rounded-xl border border-border bg-card/60 p-4"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
        <Clock className="h-4 w-4 text-muted-foreground" aria-hidden />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-foreground capitalize">{tx.type}</span>
          <StatusBadge status={tx.status} />
        </div>
        <p className="text-xs text-muted-foreground">{tx.description}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-muted-foreground">
          {tx.amount && <span className="font-medium text-foreground">{tx.amount}</span>}
          <span>Queued {new Date(tx.queuedAt).toLocaleTimeString()}</span>
          <span>{tx.attempts} attempt{tx.attempts !== 1 ? "s" : ""}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          size="sm"
          variant="outline"
          onClick={() => onRetry(tx.id)}
          disabled={tx.status === "retrying"}
          className="gap-1.5 text-xs"
          aria-label={`Retry ${tx.type} transaction`}
        >
          <RefreshCw className={cn("h-3 w-3", tx.status === "retrying" && "animate-spin")} />
          Retry
        </Button>
        <button
          type="button"
          onClick={() => onRemove(tx.id)}
          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          aria-label="Remove from queue"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
    </motion.div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function OfflinePage() {
  const [isOnline, setIsOnline] = useState(false);
  const [queue, setQueue] = useState<QueuedTx[]>([]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    setQueue(loadQueue());

    const online = () => setIsOnline(true);
    const offline = () => setIsOnline(false);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, []);

  const retryTx = useCallback((id: string) => {
    setQueue((prev) => {
      const updated = prev.map((tx) =>
        tx.id === id ? { ...tx, status: "retrying" as QueuedStatus, attempts: tx.attempts + 1 } : tx
      );
      saveQueue(updated);

      // Simulate retry attempt; in production wire this to your actual submit fn
      setTimeout(() => {
        setQueue((q) => {
          const next = q.map((tx) =>
            tx.id === id ? { ...tx, status: (navigator.onLine ? "pending" : "failed") as QueuedStatus } : tx
          );
          saveQueue(next);
          return next;
        });
      }, 2000);

      return updated;
    });
  }, []);

  const retryAll = useCallback(() => {
    setQueue((prev) => {
      const updated = prev.map((tx) => ({ ...tx, status: "retrying" as QueuedStatus, attempts: tx.attempts + 1 }));
      saveQueue(updated);

      setTimeout(() => {
        setQueue((q) => {
          const next = q.map((tx) => ({ ...tx, status: (navigator.onLine ? "pending" : "failed") as QueuedStatus }));
          saveQueue(next);
          return next;
        });
      }, 2000);

      return updated;
    });
  }, []);

  const removeTx = useCallback((id: string) => {
    setQueue((prev) => {
      const next = prev.filter((tx) => tx.id !== id);
      saveQueue(next);
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    setQueue([]);
    saveQueue([]);
  }, []);

  return (
    <Container className="py-16">
      <div className="mx-auto max-w-2xl">
        {/* ── Status Banner ─────────────────────────────────────────── */}
        <div className="mb-10 flex flex-col items-center gap-4 text-center">
          <div className={cn(
            "flex h-16 w-16 items-center justify-center rounded-full",
            isOnline ? "bg-emerald-400/10" : "bg-red-400/10"
          )}>
            {isOnline
              ? <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              : <WifiOff className="h-8 w-8 text-red-400" />}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {isOnline ? "Back Online" : "You're Offline"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {isOnline
                ? "Connection restored. You can now retry your queued transactions."
                : "No internet connection. Your transactions are saved and will retry when you reconnect."}
            </p>
          </div>
          {isOnline && queue.length > 0 && (
            <Button onClick={retryAll} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Retry All ({queue.length})
            </Button>
          )}
        </div>

        {/* ── Queued Transactions ───────────────────────────────────── */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">
              Queued Transactions
              {queue.length > 0 && (
                <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  {queue.length}
                </span>
              )}
            </CardTitle>
            {queue.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="text-xs text-muted-foreground underline-offset-2 hover:text-destructive hover:underline"
              >
                Clear all
              </button>
            )}
          </CardHeader>
          <CardContent className="space-y-3 p-4">
            {queue.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 text-center">
                <CheckCircle2 className="h-8 w-8 text-muted-foreground" aria-hidden />
                <p className="mt-3 text-sm font-medium text-foreground">No queued transactions</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Transactions you submit while offline will appear here.
                </p>
              </div>
            ) : (
              <AnimatePresence mode="popLayout">
                {queue.map((tx) => (
                  <QueueRow key={tx.id} tx={tx} onRetry={retryTx} onRemove={removeTx} />
                ))}
              </AnimatePresence>
            )}
          </CardContent>
        </Card>
      </div>
    </Container>
  );
}
