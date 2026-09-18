import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Clipboard,
  MessageSquarePlus,
  Send,
  Siren,
  SlidersHorizontal,
  Sparkles,
  SquareKanban,
  Ticket as TicketIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useIdentity } from "@/lib/identity";
import { useFreshIds, useLiveTables } from "@/hooks/use-live";
import { usePresence } from "@/hooks/use-presence";
import { useTicketStream } from "@/hooks/use-ticket-stream";
import { TeamPanel } from "@/components/team-panel";
import { CategoryTag, SeverityBadge, StatusBadge, duration, timeAgo } from "@/components/status";
import { IncidentActions } from "@/components/incident-actions";
import { IncidentComparison } from "@/components/incident-comparison";
import { IncidentEmailPanel } from "@/components/incident-email-panel";
import { useIncidentHistoryStats } from "@/lib/incident-history";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  castEscalationVote,
  generateLinearTicketDraft,
  generateSuggestedResponse,
  setIncidentSeverity,
} from "@/lib/monitoring.functions";
import { createLinearIssue, listLinearTeams } from "@/lib/linear.functions";

const SEVERITY_LEVELS = ["low", "medium", "high", "critical"] as const;

export const Route = createFileRoute("/incident/$id")({
  head: () => ({
    meta: [
      { title: "Incident Room — The Live Monitoring Room" },
      {
        name: "description",
        content:
          "The shared incident room: linked tickets, the team's current understanding, the customer reply and escalation.",
      },
      { property: "og:title", content: "Incident Room — The Live Monitoring Room" },
      {
        property: "og:description",
        content:
          "The shared incident room: linked tickets, the team's current understanding, the customer reply and escalation.",
      },
    ],
  }),
  component: IncidentRoom,
});

type LinearFields = {
  title: string;
  description: string;
  users_impacted_count: string;
  steps_to_reproduce: string;
  likely_cause: string;
  severity: string;
};

const LINEAR_LABELS: Record<keyof LinearFields, string> = {
  title: "Title",
  description: "Description",
  users_impacted_count: "Users impacted",
  steps_to_reproduce: "Steps to reproduce",
  likely_cause: "Likely cause",
  severity: "Severity",
};

function formatForLinear(fields: LinearFields): string {
  return [
    `Title: ${fields.title}`,
    "",
    "Description:",
    fields.description,
    "",
    `Users impacted: ${fields.users_impacted_count}`,
    "",
    "Steps to reproduce:",
    fields.steps_to_reproduce,
    "",
    "Likely cause:",
    fields.likely_cause,
    "",
    `Severity: ${fields.severity}`,
  ].join("\n");
}

function IncidentRoom() {
  const { id } = Route.useParams();
  const { me, specialists, onlineIds } = useIdentity();
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useTicketStream(true);
  useLiveTables(
    [
      "incidents",
      "tickets",
      "incident_notes",
      "incident_responses",
      "escalation_votes",
      "escalation_packets",
      "linear_ticket_drafts",
      "incident_email_drafts",
      "incident_severity_changes",
    ],
    [
      ["incident", id],
      ["incident-tickets", id],
      ["incident-notes", id],
      ["incident-response", id],
      ["incident-votes", id],
      ["incident-packet", id],
      ["linear-draft", id],
      ["email-draft", id],
      ["incident-severity-log", id],
    ],
  );
  const present = usePresence(`room:incident:${id}`, me?.id ?? null, me?.name);
  const history = useIncidentHistoryStats();

  const incident = useQuery({
    queryKey: ["incident", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("incidents").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

  const tickets = useQuery({
    queryKey: ["incident-tickets", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select("id, subject, user_email, category, submitted_at, body_text")
        .eq("incident_id", id)
        .order("submitted_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const notes = useQuery({
    queryKey: ["incident-notes", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incident_notes")
        .select("id, content, created_at, specialist_id")
        .eq("incident_id", id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const response = useQuery({
    queryKey: ["incident-response", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incident_responses")
        .select("id, suggested_response_text, created_at")
        .eq("incident_id", id)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  const votes = useQuery({
    queryKey: ["incident-votes", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("escalation_votes")
        .select("id, specialist_id, voted_at")
        .eq("incident_id", id);
      if (error) throw error;
      return data ?? [];
    },
  });

  const packet = useQuery({
    queryKey: ["incident-packet", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("escalation_packets")
        .select("id, summary_text, generated_at, status, example_ticket_ids")
        .eq("incident_id", id)
        .order("generated_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  const draft = useQuery({
    queryKey: ["linear-draft", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("linear_ticket_drafts")
        .select("*")
        .eq("incident_id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const severityLog = useQuery({
    queryKey: ["incident-severity-log", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incident_severity_changes")
        .select("id, specialist_id, from_severity, to_severity, created_at")
        .eq("incident_id", id)
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return data ?? [];
    },
  });

  const generate = useServerFn(generateSuggestedResponse);
  const vote = useServerFn(castEscalationVote);
  const generateDraft = useServerFn(generateLinearTicketDraft);
  const changeSeverity = useServerFn(setIncidentSeverity);
  const fetchTeams = useServerFn(listLinearTeams);
  const createIssue = useServerFn(createLinearIssue);

  const teams = useQuery({
    queryKey: ["linear-teams"],
    queryFn: () => fetchTeams(),
    staleTime: 5 * 60 * 1000,
  });

  const [teamId, setTeamId] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [fields, setFields] = useState<LinearFields | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [copied, setCopied] = useState(false);
  const draftId = draft.data?.id ?? null;
  const loadedFor = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);

  useEffect(() => {
    const list = teams.data ?? [];
    if (!teamId && list.length > 0) setTeamId(list[0]!.id);
  }, [teams.data, teamId]);

  useEffect(() => {
    if (!draft.data) {
      if (!draftId) setFields(null);
      return;
    }
    if (loadedFor.current === draft.data.id && dirty.current) return;
    loadedFor.current = draft.data.id;
    setFields({
      title: draft.data.title,
      description: draft.data.description,
      users_impacted_count: String(draft.data.users_impacted_count),
      steps_to_reproduce: draft.data.steps_to_reproduce,
      likely_cause: draft.data.likely_cause,
      severity: draft.data.severity,
    });
  }, [draft.data, draftId]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  const ticketRows = tickets.data ?? [];
  const freshTickets = useFreshIds(ticketRows.map((t) => t.id));
  const freshNotes = useFreshIds((notes.data ?? []).map((n) => n.id));


  if (incident.isLoading) {
    return <main className="p-8 text-sm text-muted-foreground">Opening the incident room…</main>;
  }
  if (!incident.data) {
    return (
      <main className="p-8 text-sm text-muted-foreground">
        That incident no longer exists.{" "}
        <Link to="/" className="underline">
          Back to the live feed
        </Link>
      </main>
    );
  }

  const data = incident.data;
  const readOnly = data.status === "resolved" || data.status === "closed";
  const onlineCount = Math.max(1, new Set(onlineIds).size);
  const myVote = (votes.data ?? []).some((v) => v.specialist_id === me?.id);
  const nameOf = (specialistId: string | null) =>
    specialists.find((s) => s.id === specialistId)?.name ?? "Auto-detection";
  const colorOf = (specialistId: string | null) =>
    specialists.find((s) => s.id === specialistId)?.avatar_color ?? "var(--muted-foreground)";

  const refresh = (keys: string[][]) => {
    for (const key of keys) void queryClient.invalidateQueries({ queryKey: key });
  };

  const addNote = async () => {
    if (!note.trim() || !me) return;
    const content = note.trim();
    setNote("");
    const { error } = await supabase
      .from("incident_notes")
      .insert({ incident_id: id, specialist_id: me.id, content });
    if (error) toast.error("Your note didn't save. Try again.");
    refresh([["incident-notes", id]]);
  };

  const onGenerate = async () => {
    setBusy(true);
    try {
      await generate({ data: { incidentId: id } });
      refresh([["incident-response", id]]);
      toast.success("Suggested reply ready");
    } catch {
      toast.error("Could not generate a reply just now.");
    } finally {
      setBusy(false);
    }
  };

  const onGenerateDraft = async () => {
    if (draft.data && !window.confirm("Regenerate the draft? Any edits you made will be replaced.")) {
      return;
    }
    setBusy(true);
    try {
      dirty.current = false;
      loadedFor.current = null;
      await generateDraft({ data: { incidentId: id } });
      refresh([["linear-draft", id]]);
      toast.success("Linear ticket draft ready");
    } catch {
      toast.error("Could not build the draft just now.");
    } finally {
      setBusy(false);
    }
  };

  const updateField = (key: keyof LinearFields, value: string) => {
    setFields((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };
      dirty.current = true;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      setSaveState("saving");
      saveTimer.current = setTimeout(() => {
        void (async () => {
          const { error } = await supabase
            .from("linear_ticket_drafts")
            .update({
              title: next.title,
              description: next.description,
              users_impacted_count: Number.parseInt(next.users_impacted_count, 10) || 0,
              steps_to_reproduce: next.steps_to_reproduce,
              likely_cause: next.likely_cause,
              severity: next.severity,
            })
            .eq("incident_id", id);
          if (error) {
            setSaveState("idle");
            toast.error("Draft changes didn't save.");
            return;
          }
          dirty.current = false;
          setSaveState("saved");
        })();
      }, 700);
      return next;
    });
  };

  const copyForLinear = () => {
    if (!fields) return;
    void navigator.clipboard.writeText(formatForLinear(fields));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const onCreateIssue = async () => {
    if (!teamId) return;
    setCreating(true);
    try {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      if (fields && dirty.current) {
        await supabase
          .from("linear_ticket_drafts")
          .update({
            title: fields.title,
            description: fields.description,
            users_impacted_count: Number.parseInt(fields.users_impacted_count, 10) || 0,
            steps_to_reproduce: fields.steps_to_reproduce,
            likely_cause: fields.likely_cause,
            severity: fields.severity,
          })
          .eq("incident_id", id);
        dirty.current = false;
        setSaveState("saved");
      }
      const appUrl = typeof window === "undefined" ? null : window.location.origin;
      const result = await createIssue({ data: { incidentId: id, teamId, appUrl } });
      refresh([["linear-draft", id]]);
      toast.success(
        result.alreadyExists
          ? `Already filed as ${result.identifier}`
          : `Created ${result.identifier} in Linear`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error && error.message.includes("draft")
          ? error.message
          : "Could not create the Linear issue.",
      );
    } finally {
      setCreating(false);
    }
  };

  const onVote = async () => {
    if (!me) return;
    setBusy(true);
    try {
      const result = await vote({ data: { incidentId: id, specialistId: me.id } });
      refresh([["incident-votes", id], ["incident-packet", id], ["incident", id]]);
      if (result.packet) toast.warning("Escalation packet generated for engineering");
    } catch {
      toast.error("Vote didn't register. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const onSetSeverity = async (level: string) => {
    setBusy(true);
    try {
      await changeSeverity({ data: { incidentId: id, severity: level, specialistId: me?.id ?? null } });
      refresh([["incident", id], ["incident-severity-log", id], ["incidents", "active"]]);
      toast.success(`Severity set to ${level}`);
    } catch {
      toast.error("Could not change the severity.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Live feed
      </Link>

      <Card className="mt-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold">{data.title}</h1>
          <StatusBadge status={data.status} />
          <SeverityBadge severity={data.severity} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span>{data.ticket_count} tickets linked</span>
          <span>Affected area: {data.affected_area}</span>
          <span>
            {readOnly && data.resolved_at
              ? `Resolved in ${duration(data.created_at, data.resolved_at)}`
              : `Started ${timeAgo(data.created_at)}`}
          </span>
        </div>
        <IncidentComparison
          className="mt-3"
          category={data.category}
          ticketCount={data.ticket_count}
          stats={history.data}
        />
        <IncidentActions
          className="mt-4"
          incidentId={id}
          currentStatus={data.status}
          specialistId={me?.id ?? null}
          onDone={() =>
            refresh([["incident", id], ["incident-notes", id], ["incidents", "active"], ["incidents", "archive"]])
          }
        />

        <div className="mt-4 rounded border border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-muted-foreground" aria-hidden />
            <span className="text-sm font-medium">Severity</span>
            {SEVERITY_LEVELS.map((level) => (
              <Button
                key={level}
                size="sm"
                variant={data.severity === level ? "default" : "secondary"}
                disabled={busy || data.severity === level}
                onClick={() => void onSetSeverity(level)}
              >
                {level}
              </Button>
            ))}
            {data.severity_locked && (
              <span className="text-xs text-muted-foreground">set by hand — no longer auto-adjusted</span>
            )}
          </div>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs text-muted-foreground">
              Severity history ({(severityLog.data ?? []).length})
            </summary>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {(severityLog.data ?? []).length === 0 && <li>No manual severity changes yet.</li>}
              {(severityLog.data ?? []).map((entry) => (
                <li key={entry.id}>
                  {nameOf(entry.specialist_id)} changed severity {entry.from_severity} →{" "}
                  {entry.to_severity} · {timeAgo(entry.created_at)}
                </li>
              ))}
            </ul>
          </details>
        </div>

        {readOnly && (
          <p className="mt-4 rounded border border-ok/40 bg-ok/10 px-3 py-2 text-sm text-ok">
            This incident is {data.status === "closed" ? "closed" : "resolved"} — the room is read-only.
          </p>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Tabs defaultValue="tickets" className="min-w-0">
          <TabsList className="flex h-auto w-full flex-wrap justify-start">
            <TabsTrigger value="tickets">Tickets ({ticketRows.length})</TabsTrigger>
            <TabsTrigger value="notes">Team notes ({(notes.data ?? []).length})</TabsTrigger>
            <TabsTrigger value="comms">Customer comms</TabsTrigger>
            <TabsTrigger value="engineering">
              Engineering{draft.data?.linear_issue_identifier ? ` · ${draft.data.linear_issue_identifier}` : ""}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tickets" className="mt-4">
          <Card className="overflow-hidden p-0">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <TicketIcon className="h-4 w-4 text-primary" aria-hidden />
              <h2 className="text-sm font-semibold">Linked tickets</h2>
              <span className="ml-auto text-xs text-muted-foreground">{ticketRows.length} attached</span>
            </div>
            <ul className="max-h-[420px] divide-y divide-border overflow-y-auto">
              {ticketRows.map((ticket) => (
                <li
                  key={ticket.id}
                  className={cn("px-4 py-2.5", freshTickets.has(ticket.id) && "flash-in")}
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <CategoryTag category={ticket.category} />
                    <span className="min-w-0 flex-1 truncate font-medium">{ticket.subject}</span>
                    <span className="text-xs text-muted-foreground">{ticket.user_email}</span>
                    <span className="w-16 text-right font-mono text-xs text-muted-foreground">
                      {timeAgo(ticket.submitted_at)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{ticket.body_text}</p>
                </li>
              ))}
            </ul>
          </Card>
          </TabsContent>

          <TabsContent value="notes" className="mt-4">
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-primary" aria-hidden />
              <h2 className="text-sm font-semibold">Shared understanding</h2>
              <span className="ml-auto text-xs text-muted-foreground">
                everyone sees these instantly
              </span>
            </div>
            <ol className="mt-3 space-y-3">
              {(notes.data ?? []).map((entry) => (
                <li
                  key={entry.id}
                  className={cn("flex gap-3 rounded px-1 py-1", freshNotes.has(entry.id) && "flash-in")}
                >
                  <span
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-background"
                    style={{ backgroundColor: colorOf(entry.specialist_id) }}
                  >
                    {nameOf(entry.specialist_id).charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">
                      {nameOf(entry.specialist_id)} · {timeAgo(entry.created_at)}
                    </p>
                    <p className="text-sm">{entry.content}</p>
                  </div>
                </li>
              ))}
              {(notes.data ?? []).length === 0 && (
                <li className="text-sm text-muted-foreground">No notes yet — add the first one.</li>
              )}
            </ol>
            {!readOnly && (
              <>
                <Separator className="my-4" />
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Textarea
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="What do we know right now?"
                    rows={2}
                    className="flex-1"
                    aria-label="Add a note"
                  />
                  <Button onClick={addNote} disabled={!note.trim()} className="sm:self-end">
                    <Send className="h-4 w-4" aria-hidden /> Post
                  </Button>
                </div>
              </>
            )}
          </Card>
          </TabsContent>

          <TabsContent value="comms" className="mt-4 space-y-6">
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden />
              <h2 className="text-sm font-semibold">Suggested response</h2>
              {!readOnly && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="ml-auto"
                  onClick={onGenerate}
                  disabled={busy}
                >
                  {response.data ? "Regenerate" : "Generate suggested response"}
                </Button>
              )}
            </div>
            {response.data ? (
              <div className="mt-3">
                <p className="whitespace-pre-wrap rounded border border-border bg-muted/40 p-3 text-sm">
                  {response.data.suggested_response_text}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      void navigator.clipboard.writeText(response.data!.suggested_response_text);
                      toast.success("Copied — paste it to affected users");
                    }}
                  >
                    <Clipboard className="h-4 w-4" aria-hidden /> Copy
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    written {timeAgo(response.data.created_at)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                No agreed reply yet. Generate one once the team knows what's happening.
              </p>
            )}
          </Card>

          <IncidentEmailPanel incidentId={id} readOnly={readOnly} />
          </TabsContent>

          <TabsContent value="engineering" className="mt-4">
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <SquareKanban className="h-4 w-4 text-primary" aria-hidden />
              <h2 className="text-sm font-semibold">Linear ticket draft</h2>
              {!readOnly && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="ml-auto"
                  onClick={onGenerateDraft}
                  disabled={busy}
                >
                  {fields ? "Regenerate" : "Generate Linear Ticket"}
                </Button>
              )}
            </div>

            {!fields ? (
              <p className="mt-3 text-sm text-muted-foreground">
                No engineering ticket drafted yet. Generate one to pre-fill it from this incident's
                tickets and notes, then edit anything before copying it into Linear.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="ltd-title">{LINEAR_LABELS.title}</Label>
                  <Input
                    id="ltd-title"
                    value={fields.title}
                    disabled={readOnly}
                    onChange={(event) => updateField("title", event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ltd-description">{LINEAR_LABELS.description}</Label>
                  <Textarea
                    id="ltd-description"
                    rows={5}
                    value={fields.description}
                    disabled={readOnly}
                    onChange={(event) => updateField("description", event.target.value)}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ltd-users">{LINEAR_LABELS.users_impacted_count}</Label>
                    <Input
                      id="ltd-users"
                      type="number"
                      min={0}
                      value={fields.users_impacted_count}
                      disabled={readOnly}
                      onChange={(event) => updateField("users_impacted_count", event.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ltd-severity">{LINEAR_LABELS.severity}</Label>
                    <Input
                      id="ltd-severity"
                      value={fields.severity}
                      disabled={readOnly}
                      onChange={(event) => updateField("severity", event.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ltd-steps">{LINEAR_LABELS.steps_to_reproduce}</Label>
                  <Textarea
                    id="ltd-steps"
                    rows={5}
                    value={fields.steps_to_reproduce}
                    disabled={readOnly}
                    onChange={(event) => updateField("steps_to_reproduce", event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ltd-cause">{LINEAR_LABELS.likely_cause}</Label>
                  <Textarea
                    id="ltd-cause"
                    rows={3}
                    value={fields.likely_cause}
                    disabled={readOnly}
                    placeholder="Nothing in the notes suggests a cause yet — fill this in if you have a theory."
                    onChange={(event) => updateField("likely_cause", event.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button size="sm" variant="secondary" onClick={copyForLinear}>
                    <Clipboard className="h-4 w-4" aria-hidden />
                    {copied ? "Copied!" : "Copy formatted for Linear"}
                  </Button>
                  {!readOnly && saveState !== "idle" && (
                    <span className="text-xs text-muted-foreground">
                      {saveState === "saving" ? "Saving…" : "Saved"}
                    </span>
                  )}
                </div>

                <Separator />

                {draft.data?.linear_issue_url ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm">
                      Filed in Linear as{" "}
                      <a
                        href={draft.data.linear_issue_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold underline"
                      >
                        {draft.data.linear_issue_identifier}
                      </a>
                    </span>
                    <Button size="sm" variant="outline" asChild>
                      <a href={draft.data.linear_issue_url} target="_blank" rel="noreferrer">
                        Open in Linear
                      </a>
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <Select value={teamId} onValueChange={setTeamId}>
                      <SelectTrigger className="w-[220px]" aria-label="Linear team">
                        <SelectValue
                          placeholder={teams.isLoading ? "Loading teams…" : "Choose a Linear team"}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {(teams.data ?? []).map((team) => (
                          <SelectItem key={team.id} value={team.id}>
                            {team.name} ({team.key})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button size="sm" onClick={onCreateIssue} disabled={creating || !teamId}>
                      <SquareKanban className="h-4 w-4" aria-hidden />
                      {creating ? "Creating…" : "Create issue in Linear"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>
          </TabsContent>
        </Tabs>

        <aside className="space-y-4">
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <Siren className="h-4 w-4 text-sev-high" aria-hidden />
              <h2 className="text-sm font-semibold">Escalation</h2>
            </div>
            <p className="mt-2 text-sm">
              <span className="text-lg font-semibold">{(votes.data ?? []).length}</span> of {onlineCount}{" "}
              online specialists think this needs engineering now.
            </p>
            {!readOnly && (
              <Button
                className="mt-3 w-full"
                variant={myVote ? "secondary" : "default"}
                onClick={onVote}
                disabled={busy || myVote}
              >
                {myVote ? "You flagged this" : "Flag for engineering"}
              </Button>
            )}
            {packet.data && (
              <div className="mt-4 rounded border border-sev-critical/50 bg-sev-critical/10 p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-sev-critical">
                  <Siren className="h-3.5 w-3.5" aria-hidden /> Escalation packet ·{" "}
                  {packet.data.status}
                </p>
                <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap text-xs text-foreground">
                  {packet.data.summary_text}
                </pre>
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-1"
                  onClick={() => {
                    void navigator.clipboard.writeText(packet.data!.summary_text);
                    toast.success("Packet copied");
                  }}
                >
                  <Clipboard className="h-4 w-4" aria-hidden /> Copy packet
                </Button>
              </div>
            )}
          </Card>

          <TeamPanel presentIds={present.map((p) => p.id)} title="In this room" viewingLabel="viewing" />
        </aside>
      </div>
    </main>
  );
}
