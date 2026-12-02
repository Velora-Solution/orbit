import type { SupabaseClient } from "@supabase/supabase-js";
import { ENTITIES, ENTITY_NAMES, isEntity, quoteTotals, type LineItem } from "./entities";
import { insertRecord, updateRecord } from "./records";
import { projectProgress } from "./progress";
import { iso } from "./format";

const SELECT: Record<string, string> = {
  clients: "*",
  projects: "*, clients(name)",
  tasks: "*, projects(name)",
  contracts: "*, clients(name), projects(name)",
  quotes: "*, clients(name), projects(name)",
  invoices: "*, clients(name), projects(name)",
  expenses: "*, projects(name)",
};

const OPS = ["eq", "neq", "gt", "gte", "lt", "lte", "ilike", "is_null", "not_null"] as const;

export const CUSTOM_TOOLS = [
  {
    name: "list_records",
    description:
      "Read records of the user's workspace. Entities: clients, projects, tasks, contracts, quotes, invoices, expenses. Supports simple filters, ordering and a limit. Relations return the related client/project name. Use this for any question about the user's data.",
    input_schema: {
      type: "object",
      properties: {
        entity: { type: "string", enum: ENTITY_NAMES },
        filters: {
          type: "array",
          description: "AND-combined filters. For ilike use % wildcards. For dates use YYYY-MM-DD.",
          items: {
            type: "object",
            properties: {
              column: { type: "string" },
              op: { type: "string", enum: OPS },
              value: { type: "string" },
            },
            required: ["column", "op"],
          },
        },
        order_by: { type: "string", description: "Column to sort by (default created_at)" },
        ascending: { type: "boolean" },
        limit: { type: "integer", description: "Max rows (default 50, max 200)" },
      },
      required: ["entity"],
    },
  },
  {
    name: "get_overview",
    description:
      "Compute a business overview: revenue (paid invoices) per month for the last 12 months, outstanding and overdue invoices, expenses by category, net result, and every project with its automatic progress %, deadline, overdue tasks and financials. Use it for summaries, analyses and spending analysis.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "create_record",
    description:
      "Create a record. `values` uses the column names of the entity (e.g. invoices: amount, due_date, client_id, project_id, status; tasks: title, project_id, due_date, weight; quotes: items=[{description,qty,price}], tax_rate). Look up client_id / project_id with list_records first. Invoice/quote numbers are generated automatically.",
    input_schema: {
      type: "object",
      properties: { entity: { type: "string", enum: ENTITY_NAMES }, values: { type: "object" } },
      required: ["entity", "values"],
    },
  },
  {
    name: "update_record",
    description: "Update specific columns of one record (by id). Only the provided columns change.",
    input_schema: {
      type: "object",
      properties: { entity: { type: "string", enum: ENTITY_NAMES }, id: { type: "string" }, values: { type: "object" } },
      required: ["entity", "id", "values"],
    },
  },
  {
    name: "delete_record",
    description:
      "Permanently delete one record. Only call with confirmed=true AFTER the user explicitly confirmed this exact deletion in the conversation.",
    input_schema: {
      type: "object",
      properties: { entity: { type: "string", enum: ENTITY_NAMES }, id: { type: "string" }, confirmed: { type: "boolean" } },
      required: ["entity", "id", "confirmed"],
    },
  },
  {
    name: "export_data",
    description:
      "Create a download link for a CSV export of a whole entity (clients, projects, tasks, contracts, quotes, invoices or expenses). Give the returned markdown link to the user.",
    input_schema: {
      type: "object",
      properties: { entity: { type: "string", enum: ENTITY_NAMES } },
      required: ["entity"],
    },
  },
] as const;

const clip = (v: unknown, max = 30000) => {
  const s = JSON.stringify(v);
  return s.length > max ? s.slice(0, max) + `…[truncated, ${s.length} chars total — narrow your filters]` : s;
};

function strip(rows: Record<string, unknown>[] | null) {
  return (rows ?? []).map((r) => { const c = { ...r }; delete c.user_id; return c; });
}

export async function runTool(supabase: SupabaseClient, name: string, input: Record<string, unknown>): Promise<{ text: string; error?: boolean }> {
  try {
    switch (name) {
      case "list_records": {
        const entity = String(input.entity);
        if (!isEntity(entity)) return { text: "Unknown entity", error: true };
        const allowed = new Set(["id", "created_at", "completed_at", ...ENTITIES[entity].fields.map((f) => f.name)]);
        let q = supabase.from(entity).select(SELECT[entity]);
        for (const f of (input.filters as { column: string; op: string; value?: string }[]) ?? []) {
          if (!allowed.has(f.column)) return { text: `Unknown column '${f.column}' for ${entity}. Allowed: ${[...allowed].join(", ")}`, error: true };
          if (!(OPS as readonly string[]).includes(f.op)) return { text: `Unsupported op ${f.op}`, error: true };
          if (f.op === "is_null") q = q.is(f.column, null);
          else if (f.op === "not_null") q = q.not(f.column, "is", null);
          else q = (q as unknown as Record<string, (c: string, v: unknown) => typeof q>)[f.op](f.column, f.value);
        }
        const order = allowed.has(String(input.order_by)) ? String(input.order_by) : "created_at";
        const limit = Math.min(Number(input.limit) || 50, 200);
        const { data, error } = await q.order(order, { ascending: input.ascending === true }).limit(limit);
        if (error) return { text: error.message, error: true };
        return { text: clip({ count: data?.length ?? 0, rows: strip(data as unknown as Record<string, unknown>[]) }) };
      }

      case "get_overview": {
        const today = iso(new Date());
        const [inv, exp, proj, tasks] = await Promise.all([
          supabase.from("invoices").select("number,amount,status,due_date,paid_at,project_id,client_id,clients(name)"),
          supabase.from("expenses").select("amount,category,spent_on,project_id"),
          supabase.from("projects").select("id,name,status,deadline,budget,clients(name)"),
          supabase.from("tasks").select("project_id,status,weight,due_date,title"),
        ]);
        const invoices = inv.data ?? [];
        const expenses = exp.data ?? [];
        const monthly: Record<string, number> = {};
        const now = new Date();
        for (let i = 11; i >= 0; i--) monthly[iso(new Date(now.getFullYear(), now.getMonth() - i, 1)).slice(0, 7)] = 0;
        invoices.filter((i) => i.status === "paid" && i.paid_at).forEach((i) => {
          const k = String(i.paid_at).slice(0, 7);
          if (k in monthly) monthly[k] += Number(i.amount);
        });
        const byCat: Record<string, number> = {};
        const since = iso(new Date(Date.now() - 90 * 86400000));
        expenses.filter((e) => e.spent_on >= since).forEach((e) => (byCat[e.category] = (byCat[e.category] ?? 0) + Number(e.amount)));
        const sum = (a: { amount: unknown }[]) => a.reduce((s, x) => s + Number(x.amount), 0);
        const open = invoices.filter((i) => i.status !== "paid");
        const projects = (proj.data ?? []).map((p) => {
          const pt = (tasks.data ?? []).filter((t) => t.project_id === p.id);
          return {
            name: p.name,
            client: (p.clients as unknown as { name: string } | null)?.name,
            status: p.status,
            progress_pct: projectProgress(pt, p.status),
            deadline: p.deadline,
            days_left: p.deadline ? Math.round((new Date(p.deadline).getTime() - new Date(today).getTime()) / 86400000) : null,
            tasks_total: pt.length,
            tasks_done: pt.filter((t) => t.status === "done").length,
            overdue_tasks: pt.filter((t) => t.status !== "done" && t.due_date && t.due_date < today).map((t) => t.title),
            budget: p.budget,
            invoiced: sum(invoices.filter((i) => i.project_id === p.id)),
            received: sum(invoices.filter((i) => i.project_id === p.id && i.status === "paid")),
            expenses: sum(expenses.filter((e) => e.project_id === p.id)),
          };
        });
        return {
          text: clip({
            today,
            revenue_paid_by_month: monthly,
            revenue_total_last_12_months: Object.values(monthly).reduce((a, b) => a + b, 0),
            outstanding_total: sum(open),
            overdue_invoices: open.filter((i) => i.due_date && i.due_date < today).map((i) => ({ number: i.number, amount: i.amount, due: i.due_date, client: (i.clients as unknown as { name: string } | null)?.name })),
            expenses_last_90_days_by_category: byCat,
            expenses_last_90_days_total: Object.values(byCat).reduce((a, b) => a + b, 0),
            projects,
          }),
        };
      }

      case "create_record": {
        const entity = String(input.entity);
        if (!isEntity(entity)) return { text: "Unknown entity", error: true };
        const { data, error } = await insertRecord(supabase, entity, (input.values as Record<string, unknown>) ?? {});
        if (error) return { text: error.message, error: true };
        const row = { ...(data as Record<string, unknown>) };
        delete row.user_id;
        return { text: clip({ created: row }) };
      }

      case "update_record": {
        const entity = String(input.entity);
        if (!isEntity(entity)) return { text: "Unknown entity", error: true };
        const { data, error } = await updateRecord(supabase, entity, String(input.id), (input.values as Record<string, unknown>) ?? {}, true);
        if (error) return { text: error.message, error: true };
        const row = { ...(data as Record<string, unknown>) };
        delete row.user_id;
        return { text: clip({ updated: row }) };
      }

      case "delete_record": {
        const entity = String(input.entity);
        if (!isEntity(entity)) return { text: "Unknown entity", error: true };
        if (input.confirmed !== true) return { text: "Not deleted: ask the user to confirm first.", error: true };
        const { error } = await supabase.from(entity).delete().eq("id", String(input.id));
        return error ? { text: error.message, error: true } : { text: "Deleted." };
      }

      case "export_data": {
        const entity = String(input.entity);
        if (!isEntity(entity)) return { text: "Unknown entity", error: true };
        return { text: `Markdown link to give the user: [Download ${entity}.csv](/api/export?entity=${entity})` };
      }

      default:
        return { text: `Unknown tool ${name}`, error: true };
    }
  } catch (e) {
    return { text: e instanceof Error ? e.message : "Tool failed", error: true };
  }
}

export { quoteTotals };
export type { LineItem };
