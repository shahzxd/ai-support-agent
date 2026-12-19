import { CREATE_CUSTOMERS, CREATE_TICKETS, SEED_CUSTOMERS, SEED_TICKETS } from "./schema";
import type { Category, Customer, Priority, Status, Ticket } from "./types";

type Row = Record<string, unknown>;

/** Minimal database interface. A pg Pool and a pg-mem Pool both satisfy it. */
export interface Db {
  query(text: string, params?: unknown[]): Promise<{ rows: Row[] }>;
}

function toTicket(r: Row): Ticket {
  return {
    id: r.id as string,
    customerId: r.customer_id as string,
    subject: r.subject as string,
    body: r.body as string,
    status: r.status as Status,
    category: (r.category as Category | null) ?? null,
    priority: (r.priority as Priority | null) ?? null,
    draftReply: (r.draft_reply as string | null) ?? null,
    customerName: (r.customer_name as string | null | undefined) ?? null,
    customerPlan: (r.customer_plan as string | null | undefined) ?? null,
  };
}

function toCustomer(r: Row): Customer {
  return {
    id: r.id as string,
    name: r.name as string,
    email: r.email as string,
    plan: r.plan as string,
    openTickets: Number(r.open_tickets),
    notes: r.notes as string,
  };
}

export async function initSchema(db: Db): Promise<void> {
  await db.query(CREATE_CUSTOMERS);
  await db.query(CREATE_TICKETS);
}

/** Loads the demo data. With reset=true it wipes existing rows first. */
export async function seed(db: Db, reset = false): Promise<void> {
  if (reset) {
    await db.query("DELETE FROM tickets");
    await db.query("DELETE FROM customers");
  }
  const { rows } = await db.query("SELECT COUNT(*) AS n FROM customers");
  if (Number(rows[0].n) > 0) return;
  for (const c of SEED_CUSTOMERS) {
    await db.query(
      "INSERT INTO customers (id, name, email, plan, open_tickets, notes) VALUES ($1, $2, $3, $4, $5, $6)",
      [c.id, c.name, c.email, c.plan, c.openTickets, c.notes],
    );
  }
  for (const t of SEED_TICKETS) {
    await db.query("INSERT INTO tickets (id, customer_id, subject, body) VALUES ($1, $2, $3, $4)", [
      t.id,
      t.customerId,
      t.subject,
      t.body,
    ]);
  }
}

const TICKET_SELECT = `
SELECT t.id, t.customer_id, t.subject, t.body, t.status, t.category, t.priority, t.draft_reply,
       c.name AS customer_name, c.plan AS customer_plan
FROM tickets t LEFT JOIN customers c ON c.id = t.customer_id`;

export async function listTickets(db: Db, status?: Status): Promise<Ticket[]> {
  const { rows } = status
    ? await db.query(`${TICKET_SELECT} WHERE t.status = $1 ORDER BY t.id`, [status])
    : await db.query(`${TICKET_SELECT} ORDER BY t.id`);
  return rows.map(toTicket);
}

export async function getTicket(db: Db, id: string): Promise<Ticket | null> {
  const { rows } = await db.query(`${TICKET_SELECT} WHERE t.id = $1`, [id]);
  return rows[0] ? toTicket(rows[0]) : null;
}

export async function getCustomer(db: Db, id: string): Promise<Customer | null> {
  const { rows } = await db.query("SELECT * FROM customers WHERE id = $1", [id]);
  return rows[0] ? toCustomer(rows[0]) : null;
}

export async function updateTicket(
  db: Db,
  id: string,
  category: Category,
  priority: Priority,
): Promise<boolean> {
  const { rows } = await db.query(
    "UPDATE tickets SET category = $2, priority = $3 WHERE id = $1 RETURNING id",
    [id, category, priority],
  );
  return rows.length > 0;
}

/** Stores a draft only. Nothing is sent until a human approves it. */
export async function saveDraftReply(db: Db, id: string, reply: string): Promise<boolean> {
  const { rows } = await db.query(
    "UPDATE tickets SET draft_reply = $2, status = 'awaiting_review' WHERE id = $1 RETURNING id",
    [id, reply],
  );
  return rows.length > 0;
}

export async function setStatus(
  db: Db,
  id: string,
  status: Status,
  reply?: string,
): Promise<boolean> {
  const { rows } =
    reply === undefined
      ? await db.query("UPDATE tickets SET status = $2 WHERE id = $1 RETURNING id", [id, status])
      : await db.query(
          "UPDATE tickets SET status = $2, draft_reply = $3 WHERE id = $1 RETURNING id",
          [id, status, reply],
        );
  return rows.length > 0;
}
