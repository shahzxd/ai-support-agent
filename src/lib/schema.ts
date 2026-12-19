import type { Customer } from "./types";

export const CREATE_CUSTOMERS = `
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  plan TEXT NOT NULL,
  open_tickets INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT ''
)`;

export const CREATE_TICKETS = `
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  category TEXT,
  priority TEXT,
  draft_reply TEXT
)`;

export const SEED_CUSTOMERS: Customer[] = [
  { id: "C001", name: "Aoife Murphy", email: "aoife@brightshop.example", plan: "Enterprise", openTickets: 1, notes: "B2B eCommerce client, checkout API integration" },
  { id: "C002", name: "Liam O'Connor", email: "liam@northtrade.example", plan: "Business", openTickets: 0, notes: "Uses ERP sync" },
  { id: "C003", name: "Sara Khan", email: "sara@gulfparts.example", plan: "Enterprise", openTickets: 2, notes: "Reports slow catalogue imports" },
];

export const SEED_TICKETS = [
  { id: "T-1001", customerId: "C001", subject: "Checkout failing with 500 error", body: "Since this morning our customers get a 500 error at checkout. Orders are not going through. We are losing sales." },
  { id: "T-1002", customerId: "C002", subject: "How do I reset a user password?", body: "One of our staff forgot their password. Where do I reset it in the admin panel?" },
  { id: "T-1003", customerId: "C003", subject: "Catalogue import very slow", body: "Importing our 20k product catalogue takes over an hour now. It used to take 10 minutes." },
];
