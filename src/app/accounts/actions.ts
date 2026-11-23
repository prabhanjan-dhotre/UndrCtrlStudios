"use server";
// M5 Accounts (PRD §14, AC-01, AC-02). Module access (Super Admin + Accounts only, per the
// permission matrix) is RLS-gated; this just adds the "unconfirmed entries are marked in
// reports" workflow (AC-02) and the deactivate-not-delete rule (CLAUDE.md rule 2) on top.
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { rupees } from "@/lib/money";

export type ExpenseFormState = { error?: string; ok?: boolean; expenseId?: number };

function readExpenseForm(formData: FormData) {
  return {
    expense_date: String(formData.get("expense_date") ?? ""),
    category: String(formData.get("category") ?? "").trim(),
    payee: String(formData.get("payee") ?? "").trim(),
    amount_rupees: Number(formData.get("amount_rupees") ?? 0),
    gst_rupees: Number(formData.get("gst_rupees") ?? 0),
    payment_mode: String(formData.get("payment_mode") ?? ""),
    is_capital: formData.get("is_capital") === "on",
    bill_note: String(formData.get("bill_note") ?? "").trim() || null,
  };
}

function validate(f: ReturnType<typeof readExpenseForm>): string | null {
  if (!f.expense_date) return "Pick a date";
  if (!f.category) return "Pick a category";
  if (!f.payee) return "Enter who was paid";
  if (!f.amount_rupees || f.amount_rupees <= 0) return "Enter an amount";
  if (!["cash", "upi", "bank_transfer", "card", "cheque"].includes(f.payment_mode)) return "Pick a payment mode";
  return null;
}

export async function createExpense(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const f = readExpenseForm(formData);
  const err = validate(f);
  if (err) return { error: err };

  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase.from("expenses").insert({
    expense_date: f.expense_date, category: f.category, payee: f.payee,
    amount_paise: rupees(f.amount_rupees), gst_paise: rupees(f.gst_rupees || 0),
    payment_mode: f.payment_mode, is_capital: f.is_capital, bill_note: f.bill_note,
    paid_by: user?.id ?? null, created_by: user?.id ?? null,
  }).select("id").single();
  if (error) return { error: error.message };

  revalidatePath("/accounts");
  return { ok: true, expenseId: data.id };
}

export async function updateExpense(id: number, formData: FormData): Promise<ExpenseFormState> {
  const f = readExpenseForm(formData);
  const err = validate(f);
  if (err) return { error: err };

  const supabase = await supabaseServer();
  const { data: existing } = await supabase.from("expenses").select("confirmed").eq("id", id).maybeSingle();
  if (existing?.confirmed) return { error: "A confirmed expense can't be edited" };

  const { error } = await supabase.from("expenses").update({
    expense_date: f.expense_date, category: f.category, payee: f.payee,
    amount_paise: rupees(f.amount_rupees), gst_paise: rupees(f.gst_rupees || 0),
    payment_mode: f.payment_mode, is_capital: f.is_capital, bill_note: f.bill_note,
  }).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/accounts");
  return { ok: true, expenseId: id };
}

/** AC-02: Accounts staff confirm each entry; unconfirmed ones are flagged in reports rather
 * than excluded, so nothing silently disappears before someone checks it. */
export async function confirmExpense(id: number): Promise<ExpenseFormState> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("expenses").update({
    confirmed: true, confirmed_by: user?.id ?? null, confirmed_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/accounts");
  return { ok: true };
}

export async function deactivateExpense(id: number): Promise<ExpenseFormState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("expenses").update({ active: false }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/accounts");
  return { ok: true };
}
