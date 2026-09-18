const GATEWAY_URL = "https://connector-gateway.lovable.dev/linear";

/** Runs a GraphQL document against Linear through the Lovable connector gateway. */
export async function linearGraphql<T = any>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const linearKey = process.env["LINEAR_API_KEY"];
  if (!lovableKey) throw new Error("LOVABLE_API_KEY is not configured");
  if (!linearKey) throw new Error("LINEAR_API_KEY is not configured");

  const response = await fetch(`${GATEWAY_URL}/graphql`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": linearKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    const body = await response.text();
    console.error(`Linear request failed [${response.status}]: ${body}`);
    throw new Error(`Linear request failed [${response.status}]: ${body}`);
  }

  const payload = (await response.json()) as { data?: T; errors?: { message: string }[] };
  if (payload.errors?.length) {
    const message = payload.errors.map((e) => e.message).join("; ");
    console.error(`Linear GraphQL error: ${message}`);
    throw new Error(`Linear rejected the request: ${message}`);
  }
  return payload.data as T;
}

export type LinearTeam = { id: string; key: string; name: string };

export async function fetchLinearTeams(): Promise<LinearTeam[]> {
  const data = await linearGraphql<{ teams: { nodes: LinearTeam[] } }>(
    `query { teams(first: 50) { nodes { id key name } } }`,
  );
  return (data.teams?.nodes ?? []).sort((a, b) => a.name.localeCompare(b.name));
}

/** Linear priority: 1 Urgent, 2 High, 3 Normal, 4 Low. */
export function priorityForSeverity(severity: string): number {
  switch (severity.toLowerCase()) {
    case "critical":
      return 1;
    case "high":
      return 2;
    case "medium":
      return 3;
    default:
      return 4;
  }
}

export function issueBody(fields: {
  description: string;
  users_impacted_count: number;
  steps_to_reproduce: string;
  likely_cause: string;
  severity: string;
  incidentUrl?: string | null;
}): string {
  const lines = [
    "## Description",
    fields.description || "_Not provided_",
    "",
    `**Users impacted:** ${fields.users_impacted_count}`,
    `**Severity:** ${fields.severity}`,
    "",
    "## Steps to reproduce",
    fields.steps_to_reproduce || "_Not provided_",
    "",
    "## Likely cause",
    fields.likely_cause || "_Unknown — to be investigated_",
  ];
  if (fields.incidentUrl) {
    lines.push("", `[Open the incident room](${fields.incidentUrl})`);
  }
  return lines.join("\n");
}
