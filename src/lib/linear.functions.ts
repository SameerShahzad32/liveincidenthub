import { createServerFn } from "@tanstack/react-start";

/** Teams the connected Linear workspace can file issues into. */
export const listLinearTeams = createServerFn({ method: "POST" }).handler(async () => {
  const { fetchLinearTeams } = await import("./linear.server");
  return await fetchLinearTeams();
});

/** Creates a real Linear issue from the saved draft for an incident. */
export const createLinearIssue = createServerFn({ method: "POST" })
  .inputValidator((input: { incidentId: string; teamId: string; appUrl?: string | null }) => input)
  .handler(async ({ data }) => {
    const { serverClient } = await import("./supabase-server");
    const { linearGraphql, priorityForSeverity, issueBody } = await import("./linear.server");
    const supabase = serverClient();

    const { data: draft, error } = await supabase
      .from("linear_ticket_drafts")
      .select("*")
      .eq("incident_id", data.incidentId)
      .maybeSingle();
    if (error) throw error;
    if (!draft) throw new Error("There is no ticket draft for this incident yet.");
    if (draft.linear_issue_url) {
      return {
        alreadyExists: true as const,
        identifier: draft.linear_issue_identifier as string,
        url: draft.linear_issue_url as string,
      };
    }

    const incidentUrl = data.appUrl ? `${data.appUrl}/incident/${data.incidentId}` : null;
    const result = await linearGraphql<{
      issueCreate: {
        success: boolean;
        issue: { id: string; identifier: string; url: string } | null;
      };
    }>(
      `mutation CreateIssue($input: IssueCreateInput!) {
        issueCreate(input: $input) {
          success
          issue { id identifier url }
        }
      }`,
      {
        input: {
          teamId: data.teamId,
          title: draft.title,
          description: issueBody({
            description: draft.description,
            users_impacted_count: draft.users_impacted_count,
            steps_to_reproduce: draft.steps_to_reproduce,
            likely_cause: draft.likely_cause,
            severity: draft.severity,
            incidentUrl,
          }),
          priority: priorityForSeverity(draft.severity),
        },
      },
    );

    const issue = result.issueCreate?.issue;
    if (!result.issueCreate?.success || !issue) {
      throw new Error("Linear did not create the issue.");
    }

    const { error: updateError } = await supabase
      .from("linear_ticket_drafts")
      .update({
        linear_team_id: data.teamId,
        linear_issue_id: issue.id,
        linear_issue_identifier: issue.identifier,
        linear_issue_url: issue.url,
        linear_created_at: new Date().toISOString(),
      })
      .eq("id", draft.id);
    if (updateError) throw updateError;

    return { alreadyExists: false as const, identifier: issue.identifier, url: issue.url };
  });
