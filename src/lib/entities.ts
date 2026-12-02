export type FieldType = "text" | "textarea" | "number" | "date" | "select" | "ref" | "checkbox" | "items";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  ref?: "clients" | "projects" | "contracts";
  placeholder?: string;
  default?: string | number | boolean;
  half?: boolean;
};

export type EntityName =
  | "clients"
  | "projects"
  | "tasks"
  | "contracts"
  | "quotes"
  | "invoices"
  | "expenses";

export type Entity = {
  label: string;
  singular: string;
  fields: Field[];
};

const opts = (...v: string[]) => v.map((x) => ({ value: x, label: x[0].toUpperCase() + x.slice(1) }));

export const EXPENSE_CATEGORIES = [
  "Activity",
  "Meals",
  "Office supplies",
  "Rewards",
  "Internet&Telephone",
  "Software",
  "Transport",
  "Salaries",
  "Other",
];

export const ENTITIES: Record<EntityName, Entity> = {
  clients: {
    label: "Clients",
    singular: "Client",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "company", label: "Company", type: "text", half: true },
      { name: "email", label: "Email", type: "text", half: true },
      { name: "phone", label: "Phone", type: "text", half: true },
      { name: "address", label: "Address", type: "text", half: true },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  projects: {
    label: "Projects",
    singular: "Project",
    fields: [
      { name: "name", label: "Project name", type: "text", required: true },
      { name: "client_id", label: "Client", type: "ref", ref: "clients" },
      { name: "status", label: "Status", type: "select", options: opts("planned", "active", "paused", "done", "cancelled"), default: "active", half: true },
      { name: "budget", label: "Budget", type: "number", default: 0, half: true },
      { name: "start_date", label: "Start date", type: "date", half: true },
      { name: "deadline", label: "Deadline", type: "date", half: true },
      { name: "description", label: "Description", type: "textarea" },
    ],
  },
  tasks: {
    label: "Tasks",
    singular: "Task",
    fields: [
      { name: "title", label: "Task", type: "text", required: true },
      { name: "project_id", label: "Project", type: "ref", ref: "projects", required: true },
      { name: "status", label: "Status", type: "select", options: opts("todo", "doing", "done"), default: "todo", half: true },
      { name: "priority", label: "Priority", type: "select", options: opts("low", "medium", "high"), default: "medium", half: true },
      { name: "due_date", label: "Deadline", type: "date", half: true },
      { name: "weight", label: "Weight (effort)", type: "number", default: 1, half: true },
    ],
  },
  contracts: {
    label: "Contracts",
    singular: "Contract",
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "reference", label: "Reference", type: "text", half: true },
      { name: "status", label: "Status", type: "select", options: opts("draft", "sent", "signed", "completed", "cancelled"), default: "draft", half: true },
      { name: "client_id", label: "Client", type: "ref", ref: "clients", half: true },
      { name: "project_id", label: "Project", type: "ref", ref: "projects", half: true },
      { name: "total_amount", label: "Total amount", type: "number", default: 0, half: true },
      { name: "deposit_amount", label: "Deposit (acompte)", type: "number", default: 0, half: true },
      { name: "deposit_paid", label: "Deposit received", type: "checkbox" },
      { name: "signed_date", label: "Signed on", type: "date", half: true },
      { name: "start_date", label: "Start date", type: "date", half: true },
      { name: "delivery_date", label: "Delivery date", type: "date", half: true },
      { name: "terms", label: "Terms & conditions", type: "textarea" },
    ],
  },
  quotes: {
    label: "Quotes",
    singular: "Quote (devis proforma)",
    fields: [
      { name: "number", label: "Number (auto if empty)", type: "text", half: true },
      { name: "status", label: "Status", type: "select", options: opts("draft", "sent", "accepted", "rejected"), default: "draft", half: true },
      { name: "client_id", label: "Client", type: "ref", ref: "clients", half: true },
      { name: "project_id", label: "Project", type: "ref", ref: "projects", half: true },
      { name: "issue_date", label: "Issue date", type: "date", half: true },
      { name: "valid_until", label: "Valid until", type: "date", half: true },
      { name: "tax_rate", label: "Tax rate %", type: "number", default: 0, half: true },
      { name: "items", label: "Line items", type: "items" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  invoices: {
    label: "Invoices",
    singular: "Invoice",
    fields: [
      { name: "number", label: "Number (auto if empty)", type: "text", half: true },
      { name: "kind", label: "Type", type: "select", options: opts("deposit", "balance", "full", "other"), default: "full", half: true },
      { name: "client_id", label: "Client", type: "ref", ref: "clients", half: true },
      { name: "project_id", label: "Project", type: "ref", ref: "projects", half: true },
      { name: "contract_id", label: "Contract", type: "ref", ref: "contracts" },
      { name: "amount", label: "Amount", type: "number", default: 0, required: true, half: true },
      { name: "status", label: "Status", type: "select", options: opts("unpaid", "pending", "paid"), default: "unpaid", half: true },
      { name: "due_date", label: "Due date", type: "date", half: true },
      { name: "paid_at", label: "Paid on", type: "date", half: true },
    ],
  },
  expenses: {
    label: "Expenses",
    singular: "Expense",
    fields: [
      { name: "description", label: "Description", type: "text", required: true },
      { name: "amount", label: "Amount", type: "number", default: 0, required: true, half: true },
      { name: "spent_on", label: "Date", type: "date", half: true },
      {
        name: "category",
        label: "Category",
        type: "select",
        options: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })),
        default: "Other",
        half: true,
      },
      { name: "vendor", label: "Vendor", type: "text", half: true },
      { name: "project_id", label: "Project", type: "ref", ref: "projects" },
    ],
  },
};

export const ENTITY_NAMES = Object.keys(ENTITIES) as EntityName[];

export function isEntity(x: string): x is EntityName {
  return x in ENTITIES;
}

export type LineItem = { description: string; qty: number; price: number };

export function quoteTotals(items: LineItem[], taxRate: number) {
  const subtotal = (items ?? []).reduce((s, i) => s + Number(i.qty || 0) * Number(i.price || 0), 0);
  const tax = (subtotal * Number(taxRate || 0)) / 100;
  return { subtotal, tax, total: subtotal + tax };
}
