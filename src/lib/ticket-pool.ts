export type Category =
  | "cloud_outage"
  | "domain_verification"
  | "chat_error"
  | "billing"
  | "how_to"
  | "feature_request"
  | "account_access"
  | "integrations"
  | "feedback";

/** Categories we no longer ingest, count or display anywhere. */
export const IGNORED_CATEGORIES = ["other"];

export const CATEGORY_LABELS: Record<Category, string> = {
  cloud_outage: "Cloud outage",
  domain_verification: "Domain verification",
  chat_error: "Chat error",
  billing: "Billing",
  how_to: "How-to",
  feature_request: "Feature request",
  account_access: "Account access",
  integrations: "Integrations",
  feedback: "Feedback",
};

export const CATEGORY_AREAS: Record<Category, string> = {
  cloud_outage: "Cloud / Provisioning",
  domain_verification: "Domains / DNS",
  chat_error: "Chat / Messaging",
  billing: "Billing / Payments",
  how_to: "Product guidance",
  feature_request: "Product feedback",
  account_access: "Accounts / Login",
  integrations: "Integrations",
  feedback: "Product feedback",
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

/** Categories that are allowed to group into an incident. */
export const INCIDENT_CATEGORIES = Object.keys(CLUSTER_POOL);

/**
 * Ordinary day-to-day support traffic. These categories are never grouped into
 * an incident — they are the everyday variety around the clusters.
 */
export const NOISE_POOL: PoolItem[] = [
  { subject: "How do I change my billing email?", body: "Invoices should go to our finance inbox.", category: "billing" },
  { subject: "Refund for a duplicate charge", body: "I was charged twice this month.", category: "billing" },
  { subject: "Annual billing discount?", body: "Do you offer a discount for paying yearly?", category: "billing" },
  { subject: "Seat count looks wrong", body: "We were billed for more seats than we have.", category: "billing" },
  { subject: "Invoice VAT number is missing", body: "Our finance team needs the VAT number on invoices.", category: "billing" },
  { subject: "Card declined on renewal", body: "Our renewal payment failed even though the card is valid.", category: "billing" },

  { subject: "How do I invite a teammate?", body: "I cannot find where to add someone to my workspace.", category: "how_to" },
  { subject: "Where do I find my usage history?", body: "I would like to review what we used last month.", category: "how_to" },
  { subject: "Can I rename a project?", body: "I picked the wrong name when I created it.", category: "how_to" },
  { subject: "How do I export my data?", body: "We need a copy of our records for an internal review.", category: "how_to" },
  { subject: "Best way to organise environments?", body: "Should I use separate projects for staging and production?", category: "how_to" },

  { subject: "Please add dark mode to the mobile view", body: "The desktop app has it but my phone does not.", category: "feature_request" },
  { subject: "Bulk actions would save us hours", body: "Selecting items one by one is slow for large lists.", category: "feature_request" },
  { subject: "Can we get weekly summary emails?", body: "A Monday digest would help the team stay aligned.", category: "feature_request" },
  { subject: "Request: custom roles", body: "We need something between viewer and admin.", category: "feature_request" },

  { subject: "Password reset email never arrived", body: "I have tried three times and nothing lands in my inbox.", category: "account_access" },
  { subject: "Two-factor code not accepted", body: "My authenticator codes are being rejected since I changed phones.", category: "account_access" },
  { subject: "Locked out after too many attempts", body: "Could you unlock my account please?", category: "account_access" },
  { subject: "Need to transfer workspace ownership", body: "Our previous admin has left the company.", category: "account_access" },

  { subject: "Slack notifications stopped for my workspace", body: "Only my own workspace seems affected since I reinstalled the app.", category: "integrations" },
  { subject: "How do I connect GitHub?", body: "I want commits to show up against my project.", category: "integrations" },
  { subject: "Zapier step returns an empty payload", body: "The trigger fires but the fields come through blank.", category: "integrations" },

  { subject: "Thanks for the quick fix yesterday", body: "Just wanted to say the team was very helpful.", category: "feedback" },
  { subject: "Onboarding was confusing", body: "It took me a while to understand the first screen.", category: "feedback" },
  { subject: "Love the new layout", body: "Much easier to find what I need now.", category: "feedback" },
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
