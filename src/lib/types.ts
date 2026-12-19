export const CATEGORIES = ["bug", "how_to", "performance", "billing", "access", "other"] as const;
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export const STATUSES = ["new", "awaiting_review", "sent"] as const;

export type Category = (typeof CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];

export interface Customer {
  id: string;
  name: string;
  email: string;
  plan: string;
  openTickets: number;
  notes: string;
}

export interface Ticket {
  id: string;
  customerId: string;
  subject: string;
  body: string;
  status: Status;
  category: Category | null;
  priority: Priority | null;
  draftReply: string | null;
  customerName?: string | null;
  customerPlan?: string | null;
}
