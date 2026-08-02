import { db } from "@/lib/db";
import { Card, SectionTitle, Badge, StatCard } from "@/components/ui";
import { InvoiceForm, ReverifyButton, InvoiceStatusForm, DeleteHire, ApproveButton } from "@/components/HireForms";
import { unitOf } from "@/lib/hire";
import { inr, num, fmtDate } from "@/lib/utils";
import { FileCheck2, TriangleAlert, IndianRupee, HandCoins, Fuel } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = {
  RECEIVED: "bg-slate-100 text-slate-600 ring-slate-500/20",
  VERIFIED: "bg-emerald-100 text-emerald-700 ring-emerald-600/20",
  DISPUTED: "bg-rose-100 text-rose-700 ring-rose-600/20",
  APPROVED: "bg-brand-100 text-brand-700 ring-brand-600/20",
  PAID: "bg-violet-100 text-violet-700 ring-violet-600/20",
};

export default async function HireInvoicesPage() {
  const [invoices, contracts] = await Promise.all([
    db.hireInvoice.findMany({
      include: { contract: { include: { asset: true } } },
      orderBy: [{ date: "desc" }],
      take: 200,
    }),
    db.hireContract.findMany({ where: { status: "Active" }, include: { asset: true }, orderBy: { vendor: "asc" } }),
  ]);

  const contractOpts = contracts.map((c) => ({ id: c.id, label: `${c.asset.code} — ${c.vendor} (${inr(c.rate)} ${unitOf(c.rateType)})` }));

  const claimed = invoices.reduce((s, i) => s + i.claimedAmount, 0);
  const payable = invoices.reduce((s, i) => s + i.payableAmount, 0);
  const overbilled = invoices.reduce((s, i) => s + Math.max(0, i.varianceAmount), 0);
  const recovered = invoices.reduce((s, i) => s + i.recovered, 0);
  const fuelRecovered = invoices.reduce((s, i) => s + i.fuelDeduction, 0);
  const disputes = invoices.filter((i) => i.status === "DISPUTED").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Invoice Verification</h1>
          <p className="text-sm text-slate-500">
            What the vendor claims, against what the logs and the contract actually support
          </p>
        </div>
        <InvoiceForm contracts={contractOpts} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Claimed" value={inr(claimed, { compact: true })} sub={`${num(invoices.length)} invoices`} accent="violet" icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard label="Verified Payable" value={inr(payable, { compact: true })} sub="after all deductions" accent="emerald" icon={<FileCheck2 className="h-5 w-5" />} />
        <StatCard label="Overbilled" value={inr(overbilled, { compact: true })} sub={`${disputes} in dispute`} accent="rose" icon={<TriangleAlert className="h-5 w-5" />} />
        <StatCard label="Diesel Recovered" value={inr(fuelRecovered, { compact: true })} sub="vendor-borne fuel" accent="amber" icon={<Fuel className="h-5 w-5" />} />
        <StatCard label="Recovered" value={inr(recovered, { compact: true })} sub="settled with vendors" accent="emerald" icon={<HandCoins className="h-5 w-5" />} />
      </div>

      <Card className="p-0">
        <div className="p-5 pb-3">
          <SectionTitle title="Invoices" subtitle="Newest first — findings explain every rupee of difference" />
        </div>
        <div className="divide-y divide-slate-100">
          {invoices.map((i) => {
            const unit = unitOf(i.contract.rateType);
            const over = i.varianceAmount > 0;
            const findings = (i.findings ?? "").split("\n").filter(Boolean);
            return (
              <div key={i.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/fleet/${i.contract.assetId}`} className="font-bold text-brand-700 hover:underline">{i.contract.asset.code}</Link>
                      <span className="font-semibold text-ink-900">{i.contract.vendor}</span>
                      {i.invoiceNo && <span className="text-sm text-slate-500">· {i.invoiceNo}</span>}
                      <Badge color={STATUS[i.status] ?? STATUS.RECEIVED}>{i.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Period {fmtDate(i.periodStart)} → {fmtDate(i.periodEnd)} · invoiced {fmtDate(i.date)}
                      {i.verifiedBy ? ` · verified by ${i.verifiedBy}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <ReverifyButton id={i.id} />
                    <InvoiceStatusForm invoice={{ id: i.id, status: i.status, recovered: i.recovered, findings: i.findings }} />
                    <ApproveButton id={i.id} kind="invoice" status={i.status} />
                    <DeleteHire id={i.id} kind="invoice" />
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Claimed</p>
                    <p className="mt-0.5 font-bold text-ink-900">{inr(i.claimedAmount)}</p>
                    <p className="text-xs text-slate-500">{num(i.claimedQty)} {unit}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Logs support</p>
                    <p className="mt-0.5 font-bold text-ink-900">{inr(i.verifiedAmount)}</p>
                    <p className="text-xs text-slate-500">{num(i.verifiedQty)} {unit}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Diesel deducted</p>
                    <p className={`mt-0.5 font-bold ${i.fuelDeduction > 0 ? "text-amber-600" : "text-slate-400"}`}>{i.fuelDeduction > 0 ? inr(i.fuelDeduction) : "—"}</p>
                    <p className="text-xs text-slate-500">vendor-borne</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Other deductions</p>
                    <p className={`mt-0.5 font-bold ${i.otherDeduction > 0 ? "text-amber-600" : "text-slate-400"}`}>{i.otherDeduction > 0 ? inr(i.otherDeduction) : "—"}</p>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-emerald-600">Payable</p>
                    <p className="mt-0.5 font-bold text-emerald-700">{inr(i.payableAmount)}</p>
                  </div>
                  <div className={`rounded-lg p-3 ${over ? "bg-rose-50" : "bg-slate-50"}`}>
                    <p className={`text-[11px] uppercase tracking-wide ${over ? "text-rose-600" : "text-slate-400"}`}>{over ? "Overbilled" : "Variance"}</p>
                    <p className={`mt-0.5 font-bold ${over ? "text-rose-700" : "text-slate-500"}`}>{inr(Math.abs(i.varianceAmount))}</p>
                    {i.recovered > 0 && <p className="text-xs text-emerald-600">{inr(i.recovered)} recovered</p>}
                  </div>
                </div>

                {findings.length > 0 && (
                  <ul className="mt-3 list-inside list-disc rounded-lg bg-amber-50/60 px-4 py-3 text-sm text-slate-700">
                    {findings.map((f, k) => <li key={k}>{f}</li>)}
                  </ul>
                )}

                {i.invoicePhoto && (
                  <a href={i.invoicePhoto} target="_blank" rel="noreferrer" className="mt-3 inline-block">
                    <img src={i.invoicePhoto} alt="invoice" className="h-16 w-16 rounded object-cover ring-1 ring-slate-200" />
                  </a>
                )}
              </div>
            );
          })}

          {invoices.length === 0 && (
            <div className="py-16 text-center">
              <FileCheck2 className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-ink-900">No invoices recorded</p>
              <p className="mt-1 text-sm text-slate-500">
                Add a hire contract and log its working days under{" "}
                <Link href="/hire" className="font-medium text-brand-600 hover:underline">Hire &amp; Contractor Billing</Link>, then verify the vendor&apos;s bill here.
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
