import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Clipboard, Mail, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { generateIncidentEmailDraft } from "@/lib/email-draft.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";

type Fields = { recipients: string[]; subject: string; body: string };

const MAILTO_LIMIT = 1800;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatAll(fields: Fields): string {
  return [
    `To: ${fields.recipients.join(", ")}`,
    `Subject: ${fields.subject}`,
    "",
    fields.body,
  ].join("\n");
}

export function IncidentEmailPanel({
  incidentId,
  readOnly,
}: {
  incidentId: string;
  readOnly: boolean;
}) {
  const queryClient = useQueryClient();
  const generate = useServerFn(generateIncidentEmailDraft);

  const draft = useQuery({
    queryKey: ["email-draft", incidentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incident_email_drafts")
        .select("*")
        .eq("incident_id", incidentId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [fields, setFields] = useState<Fields | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [copied, setCopied] = useState<string | null>(null);
  const loadedFor = useRef<string | null>(null);
  const dirty = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!draft.data) {
      setFields(null);
      return;
    }
    if (loadedFor.current === draft.data.id && dirty.current) return;
    loadedFor.current = draft.data.id;
    setFields({
      recipients: draft.data.recipients ?? [],
      subject: draft.data.subject,
      body: draft.data.body,
    });
  }, [draft.data]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  const persist = (next: Fields) => {
    dirty.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaveState("saving");
    saveTimer.current = setTimeout(() => {
      void (async () => {
        const { error } = await supabase
          .from("incident_email_drafts")
          .update({ recipients: next.recipients, subject: next.subject, body: next.body })
          .eq("incident_id", incidentId);
        if (error) {
          setSaveState("idle");
          toast.error("Email draft changes didn't save.");
          return;
        }
        dirty.current = false;
        setSaveState("saved");
      })();
    }, 700);
  };

  const update = (patch: Partial<Fields>) => {
    setFields((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      persist(next);
      return next;
    });
  };

  const onGenerate = async () => {
    if (
      fields &&
      !window.confirm("Regenerate the email? Any edits you made will be replaced.")
    ) {
      return;
    }
    setBusy(true);
    try {
      dirty.current = false;
      loadedFor.current = null;
      await generate({ data: { incidentId } });
      void queryClient.invalidateQueries({ queryKey: ["email-draft", incidentId] });
      toast.success("Email draft ready");
    } catch {
      toast.error("Could not build the email draft just now.");
    } finally {
      setBusy(false);
    }
  };

  const copy = (key: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied((current) => (current === key ? null : current)), 2000);
  };

  const addRecipient = () => {
    const value = newEmail.trim().toLowerCase();
    if (!value) return;
    if (!EMAIL_RE.test(value)) {
      toast.error("That doesn't look like an email address.");
      return;
    }
    if (fields?.recipients.includes(value)) {
      setNewEmail("");
      return;
    }
    update({ recipients: [...(fields?.recipients ?? []), value] });
    setNewEmail("");
  };

  const mailtoHref = fields
    ? `mailto:?bcc=${encodeURIComponent(fields.recipients.join(","))}&subject=${encodeURIComponent(
        fields.subject,
      )}&body=${encodeURIComponent(fields.body)}`
    : "";
  const mailtoTooLong = mailtoHref.length > MAILTO_LIMIT;

  return (
    <Card className="p-4">
      <div className="flex items-center gap-2">
        <Mail className="h-4 w-4 text-primary" aria-hidden />
        <h2 className="text-sm font-semibold">Email affected users</h2>
        <Button
          size="sm"
          variant="secondary"
          className="ml-auto"
          onClick={onGenerate}
          disabled={busy}
        >
          {fields ? "Regenerate" : "Generate email"}
        </Button>
      </div>

      {!fields ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No customer email drafted yet. Generate one to pre-fill every affected customer's address
          plus a message written from this incident, then edit it and copy it into your mail tool.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <Label>Recipients ({fields.recipients.length})</Label>
            <div className="flex flex-wrap gap-1.5 rounded-md border bg-muted/30 p-2">
              {fields.recipients.length === 0 && (
                <span className="text-xs text-muted-foreground">No recipients yet.</span>
              )}
              {fields.recipients.map((email) => (
                <span
                  key={email}
                  className="inline-flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-xs shadow-sm"
                >
                  {email}
                  <button
                    type="button"
                    aria-label={`Remove ${email}`}
                    className="text-muted-foreground transition-colors hover:text-destructive"
                    onClick={() =>
                      update({ recipients: fields.recipients.filter((r) => r !== email) })
                    }
                  >
                    <X className="h-3 w-3" aria-hidden />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                aria-label="Add recipient"
                placeholder="add@customer.com"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addRecipient();
                  }
                }}
              />
              <Button size="sm" variant="outline" onClick={addRecipient}>
                Add
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ied-subject">Subject</Label>
            <Input
              id="ied-subject"
              value={fields.subject}
              onChange={(event) => update({ subject: event.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ied-body">Message</Label>
            <Textarea
              id="ied-body"
              rows={12}
              value={fields.body}
              onChange={(event) => update({ body: event.target.value })}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => copy("recipients", fields.recipients.join(", "))}
            >
              <Clipboard className="h-4 w-4" aria-hidden />
              {copied === "recipients" ? "Copied!" : "Copy recipients"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => copy("subject", fields.subject)}>
              <Clipboard className="h-4 w-4" aria-hidden />
              {copied === "subject" ? "Copied!" : "Copy subject"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => copy("body", fields.body)}>
              <Clipboard className="h-4 w-4" aria-hidden />
              {copied === "body" ? "Copied!" : "Copy message"}
            </Button>
            <Button size="sm" onClick={() => copy("all", formatAll(fields))}>
              <Clipboard className="h-4 w-4" aria-hidden />
              {copied === "all" ? "Copied!" : "Copy everything"}
            </Button>
            {saveState !== "idle" && (
              <span className="text-xs text-muted-foreground">
                {saveState === "saving" ? "Saving…" : "Saved"}
              </span>
            )}
          </div>

          <Separator />

          <div className="flex flex-wrap items-center gap-3">
            {mailtoTooLong ? (
              <p className="text-xs text-muted-foreground">
                This list is too long to open in a mail app — use “Copy everything” and paste the
                addresses into BCC instead.
              </p>
            ) : (
              <Button size="sm" variant="outline" asChild>
                <a href={mailtoHref}>
                  <Mail className="h-4 w-4" aria-hidden /> Open in mail app
                </a>
              </Button>
            )}
            {readOnly && (
              <span className="text-xs text-muted-foreground">
                This incident is closed — the draft is kept for the record.
              </span>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
