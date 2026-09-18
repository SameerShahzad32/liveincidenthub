export type Category =
  | "cloud_outage"
  | "domain_verification"
  | "chat_error"
  | "billing"
  | "other";

export const CATEGORY_LABELS: Record<Category, string> = {
  cloud_outage: "Cloud outage",
  domain_verification: "Domain verification",
  chat_error: "Chat error",
  billing: "Billing",
  other: "Other",
};

export const CATEGORY_AREAS: Record<Category, string> = {
  cloud_outage: "Cloud / Provisioning",
  domain_verification: "Domains / DNS",
  chat_error: "Chat / Messaging",
  billing: "Billing / Payments",
  other: "General",
};

type PoolItem = { subject: string; body: string; category: Category };

/** Cluster pool — these arrive in bursts and are what forms an incident. */
export const CLUSTER_POOL: Record<string, PoolItem[]> = {
  domain_verification: [
    {
      subject: "Custom domain won't verify",
      body: "I added the TXT record but the dashboard still says pending verification.",
      category: "domain_verification",
    },
    {
      subject: "Domain verification stuck on pending",
      body: "It has been over 30 minutes and my domain is still verifying.",
      category: "domain_verification",
    },
    {
      subject: "Cannot verify custom domain",
      body: "Verification keeps failing even though a DNS lookup shows the record.",
      category: "domain_verification",
    },
    {
      subject: "Domain stuck verifying after re-adding",
      body: "I removed and re-added the domain and it is still stuck.",
      category: "domain_verification",
    },
  ],
  chat_error: [
    {
      subject: "Getting chat errors when I send a message",
      body: "Every message I send comes back with 'something went wrong'.",
      category: "chat_error",
    },
    {
      subject: "Chat error on send",
      body: "The spinner runs for a while and then I get a red error toast.",
      category: "chat_error",
    },
    {
      subject: "Messages failing in chat",
      body: "None of my messages are going through this morning.",
      category: "chat_error",
    },
  ],
  cloud_outage: [
    {
      subject: "Project stuck deploying",
      body: "My deploy has been queued for over 15 minutes with no progress.",
      category: "cloud_outage",
    },
    {
      subject: "Provisioning timeout creating a project",
      body: "Creating a new project fails with a timeout every time.",
      category: "cloud_outage",
    },
    {
      subject: "Database unreachable",
      body: "My app suddenly cannot connect to its database.",
      category: "cloud_outage",
    },
  ],
};

/** Ordinary background noise — should not form incidents on its own. */
export const NOISE_POOL: PoolItem[] = [
  { subject: "How do I change my billing email?", body: "Invoices should go to our finance inbox.", category: "billing" },
  { subject: "Refund for a duplicate charge", body: "I was charged twice this month.", category: "billing" },
  { subject: "Annual billing discount?", body: "Do you offer a discount for paying yearly?", category: "billing" },
  { subject: "Seat count looks wrong", body: "We were billed for more seats than we have.", category: "billing" },
  { subject: "Feature request: dark mode", body: "A dark theme for the dashboard would be great.", category: "other" },
  { subject: "How do I roll back a deploy?", body: "Can I revert to yesterday's version?", category: "other" },
  { subject: "Cannot invite a teammate", body: "Invites bounce back with an error.", category: "other" },
  { subject: "Export a page as PDF?", body: "Is there any way to export to PDF?", category: "other" },
  { subject: "Search is not finding my files", body: "Search returns nothing even for exact names.", category: "other" },
  { subject: "Account deletion request", body: "Please tell me how to delete my account.", category: "other" },
];

export const SENDER_POOL = [
  "lena@brightfold.co",
  "marcus@northgate.io",
  "sofia@petalstudio.com",
  "ben@lakeviewapps.dev",
  "yuki@harborlab.jp",
  "amara@zuriflow.ke",
  "hugo@lemaire.fr",
  "zoe@mapleford.ca",
  "liu@bambooly.cn",
  "rita@almeida.pt",
  "dan@oakbridge.us",
  "elena@borealis.fi",
];
