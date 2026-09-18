import { createServerFn } from "@tanstack/react-start";
import { serverClient } from "./supabase-server";
import { CATEGORY_LABELS, type Category } from "./ticket-pool";

const STATUS_LINES: Record<string, string> = {
  forming: "Our team is actively investigating reports of this issue right now.",
  confirmed: "We have confirmed the issue and our engineers are working on a fix.",
  resolved: "This issue has now been resolved.",
  closed: "This issue is no longer affecting our service.",
};

/**
 * Builds an editable customer email draft (recipients, subject, body) from the
 * incident, its linked tickets and the team's notes.
 */
export const generateIncidentEmailDraft = createServerFn({ method: "POST" })
  .inputValidator((input: { incidentId: string }) => input)
  .handler(async ({ data }) => {
    const supabase = serverClient();

    const { data: incident } = await supabase
      .from("incidents")
      .select("id, title, category, affected_area, severity, status, created_at")
      .eq("id", data.incidentId)
      .single();
    if (!incident) throw new Error("Incident not found");

    const { data: tickets } = await supabase
      .from("tickets")
      .select("user_email")
      .eq("incident_id", data.incidentId);

    const { data: notes } = await supabase
      .from("incident_notes")
      .select("content, created_at")
      .eq("incident_id", data.incidentId)
      .order("created_at", { ascending: true });

    const recipients = Array.from(
      new Set((tickets ?? []).map((t) => (t.user_email ?? "").trim().toLowerCase()).filter(Boolean)),
    ).sort();

    const label = CATEGORY_LABELS[incident.category as Category] ?? incident.category;
    const cleanTitle = incident.title.replace(/^Possible incident:\s*/i, "");
    const resolved = incident.status === "resolved" || incident.status === "closed";

    const subject = resolved
      ? `Resolved: ${label} issue affecting ${incident.affected_area}`
      : `We're looking into a ${label.toLowerCase()} issue affecting ${incident.affected_area}`;

    const noteLines = (notes ?? []).slice(-3).map((n) => `- ${n.content}`);

    const body = [
      "Hi there,",
      "",
      `We're reaching out about an issue with ${incident.affected_area} (${cleanTitle}).`,
      `${recipients.length} ${recipients.length === 1 ? "customer has" : "customers have"} reported this, and it has been classified as ${incident.severity} severity.`,
      "",
      STATUS_LINES[incident.status] ?? STATUS_LINES["forming"]!,
      ...(noteLines.length ? ["", "What we know so far:", ...noteLines] : []),
      "",
      resolved
        ? "No action is needed on your side. If you still see a problem, just reply to this email and we'll pick it up straight away."
        : "You don't need to do anything right now — we'll email you again as soon as there's an update. If anything changes on your side, reply to this email and we'll add it to the investigation.",
      "",
      "Thanks for your patience,",
      "Product Experience Team",
    ].join("\n");

    const draft = {
      incident_id: data.incidentId,
      recipients,
      subject,
      body,
      updated_at: new Date().toISOString(),
    };

    const { data: saved, error } = await supabase
      .from("incident_email_drafts")
      .upsert(draft, { onConflict: "incident_id" })
      .select("*")
      .single();
    if (error) throw error;
    return saved;
  });
