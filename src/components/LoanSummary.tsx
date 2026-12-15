import { Card, Col, Row } from "antd";
import type { LoanResult } from "../lib/emi";
import { formatINR } from "../lib/format";

/** Props for {@link LoanSummary}. */
interface Props {
  /** Calculated loan to summarize. */
  result: LoanResult;
}

/**
 * Shows an amount with the rupees large and the paise smaller, e.g. **₹9,650**.22.
 *
 * @param props.value - Amount in rupees.
 */
function Amount({ value }: { value: number }) {
  const text = formatINR(value);
  const dot = text.lastIndexOf(".");
  return (
    <>
      {text.slice(0, dot)}
      <span className="text-[0.55em] font-medium text-stone-400">{text.slice(dot)}</span>
    </>
  );
}

/**
 * Loan summary in one panel: the monthly EMI set large on the left, with the repayment
 * period under it, and the principal / interest / total breakdown on the right.
 * The two halves stack below `md`.
 */
export default function LoanSummary({ result }: Props) {
  const { schedule } = result;
  const months = schedule.length;
  const principal = result.totalPayment - result.totalInterest;
  const interestShare = result.totalPayment ? (result.totalInterest / result.totalPayment) * 100 : 0;
  const first = schedule[0].date.format("MMM YYYY");
  const last = schedule[months - 1].date.format("MMM YYYY");

  const rows = [
    { label: "Principal", value: formatINR(principal) },
    { label: "Total interest", value: formatINR(result.totalInterest), note: `${interestShare.toFixed(1)}%` },
    { label: "Total payable", value: formatINR(result.totalPayment), strong: true },
  ];

  return (
    <Card>
      <Row gutter={[32, 20]} align="middle">
        <Col xs={24} md={11}>
          <div className="text-sm text-stone-500">Monthly EMI</div>
          <div className="mt-1 text-[36px] leading-none font-semibold tracking-tight text-stone-900 md:text-[42px]">
            <Amount value={result.emi} />
          </div>
          <div className="mt-3 text-[13px] text-stone-500">
            {months} {months === 1 ? "payment" : "payments"}, {first} to {last}
          </div>
        </Col>
        <Col xs={24} md={13}>
          <dl className="m-0 border-t border-stone-200 md:border-t-0 md:border-l md:pl-8">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline justify-between gap-4 border-b border-stone-100 py-2.5 last:border-b-0"
              >
                <dt className="text-stone-600">{row.label}</dt>
                <dd className={`m-0 text-right ${row.strong ? "font-semibold text-stone-900" : "text-stone-800"}`}>
                  {row.note && <span className="mr-2 text-xs text-stone-400">{row.note}</span>}
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </Col>
      </Row>
    </Card>
  );
}
