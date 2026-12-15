import { Card, Grid, Table } from "antd";
import type { TableColumnsType } from "antd";
import type { Installment, LoanResult } from "../lib/emi";
import { formatINR } from "../lib/format";

/** Cell renderer for amount columns. Wraps {@link formatINR} so the table's extra render arguments are ignored. */
const money = (n: number) => formatINR(n);

/** Schedule columns. Interest is muted so principal and balance stand out. The Month column is hidden below `sm`. */
const columns: TableColumnsType<Installment> = [
  { title: "#", dataIndex: "month", width: 56, className: "text-stone-400" },
  {
    title: "Month",
    dataIndex: "date",
    render: (d: Installment["date"]) => d.format("MMM YYYY"),
    responsive: ["sm"],
  },
  { title: "EMI", dataIndex: "emi", align: "right", render: money },
  { title: "Principal", dataIndex: "principal", align: "right", render: money },
  { title: "Interest", dataIndex: "interest", align: "right", render: money, className: "text-stone-500" },
  { title: "Balance", dataIndex: "balance", align: "right", render: money },
];

/** Props for {@link ScheduleTable}. */
interface Props {
  /** Calculated loan whose schedule is shown. */
  result: LoanResult;
}

/**
 * Amortization table with one row per installment and a totals row. Each page holds
 * 12 rows, so the pager reads as "Year 3 of 20".
 *
 * On small screens it uses compact sizing, hides the Month column and scrolls horizontally
 * instead of squeezing the columns.
 */
export default function ScheduleTable({ result }: Props) {
  const screens = Grid.useBreakpoint();
  const totalPrincipal = result.totalPayment - result.totalInterest;

  return (
    <Card title="Repayment schedule" styles={{ body: { padding: screens.sm ? "8px 24px 20px" : 8 } }}>
      <Table<Installment>
        rowKey="month"
        columns={columns}
        dataSource={result.schedule}
        size={screens.md ? "middle" : "small"}
        scroll={{ x: "max-content" }}
        pagination={{
          pageSize: 12,
          showSizeChanger: false,
          showTotal: (total, [from]) => `Year ${Math.ceil(from / 12)} of ${Math.ceil(total / 12)}`,
          size: screens.sm ? undefined : "small",
        }}
        summary={() => (
          <Table.Summary>
            <Table.Summary.Row className="font-semibold">
              {/* Span the Month column too when it's visible, so the totals stay under their columns. */}
              <Table.Summary.Cell index={0} colSpan={screens.sm ? 2 : 1}>
                Total
              </Table.Summary.Cell>
              <Table.Summary.Cell index={2} align="right">
                {money(result.totalPayment)}
              </Table.Summary.Cell>
              <Table.Summary.Cell index={3} align="right">
                {money(totalPrincipal)}
              </Table.Summary.Cell>
              <Table.Summary.Cell index={4} align="right">
                {money(result.totalInterest)}
              </Table.Summary.Cell>
              <Table.Summary.Cell index={5} />
            </Table.Summary.Row>
          </Table.Summary>
        )}
      />
    </Card>
  );
}
