import { useState } from "react";
import { Card, Col, ConfigProvider, Empty, Form, Layout, Row } from "antd";
import type { ThemeConfig } from "antd";
import dayjs from "dayjs";
import LoanForm from "./components/LoanForm";
import LoanSummary from "./components/LoanSummary";
import Navbar from "./components/Navbar";
import ScheduleTable from "./components/ScheduleTable";
import { buildSchedule, isValidInput, type LoanInput } from "./lib/emi";

/** The one accent color: deep teal (Tailwind's `teal-700`), used for actions, focus and the sliders. */
const ACCENT = "#0f766e";

/**
 * App-wide antd theme: warm stone neutrals, a single teal accent, IBM Plex Sans,
 * small radii and hairline borders instead of shadows.
 *
 * `colorLink` and `colorInfo` are set to the accent as well, because in antd v6 link buttons
 * take their color from `colorLink`, not `colorPrimary`.
 */
const theme: ThemeConfig = {
  token: {
    colorPrimary: ACCENT,
    colorLink: ACCENT,
    colorInfo: ACCENT,
    colorText: "#1c1917",
    colorTextSecondary: "#57534e",
    colorBorder: "#d6d3d1",
    colorBorderSecondary: "#e7e5e4",
    colorBgLayout: "#f5f5f4",
    borderRadius: 6,
    borderRadiusLG: 8,
    fontFamily: "'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  components: {
    Layout: {
      headerBg: "#ffffff",
      headerHeight: 56,
      headerPadding: 0,
      footerBg: "transparent",
      footerPadding: 0,
    },
    Card: { headerFontSize: 15, headerHeight: 52 },
    Slider: {
      railBg: "#e7e5e4",
      railHoverBg: "#d6d3d1",
      trackBg: ACCENT,
      trackHoverBg: ACCENT,
      handleColor: ACCENT,
      handleActiveColor: ACCENT,
      handleSize: 12,
      handleSizeHover: 14,
    },
    Table: {
      headerBg: "transparent",
      headerColor: "#78716c",
      headerSplitColor: "transparent",
      footerBg: "transparent",
      rowHoverBg: "#fafaf9",
    },
  },
};

/**
 * Example loan shown on first load and restored by Reset: ₹10 lakh at 10% for 20 years,
 * with the first EMI due next month. A function, not a constant, so "next month" is worked
 * out each time rather than once when the page loads.
 */
const makeInitialValues = (): LoanInput => ({
  principal: 1_000_000,
  annualRate: 10,
  tenure: 20,
  tenureUnit: "years",
  startDate: dayjs().add(1, "month").startOf("month"),
});

/**
 * Root component: page layout plus the state that connects the form to the results.
 *
 * It keeps the latest form values and recalculates the schedule on every render while they're
 * valid, so the results update as the user types. The React Compiler memoizes the
 * calculation, so no manual `useMemo` is needed. When the input is invalid, an empty
 * state is shown in place of the results.
 */
function App() {
  const [form] = Form.useForm<LoanInput>();
  const [initialValues] = useState(makeInitialValues);
  const [values, setValues] = useState<Partial<LoanInput>>(initialValues);
  /** Calculated loan, or `null` while the form values are incomplete or out of range. */
  const result = isValidInput(values) ? buildSchedule(values) : null;

  return (
    <ConfigProvider theme={theme}>
      <Layout className="min-h-screen">
        <Navbar />

        <Layout.Content className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
          <Row gutter={[24, 24]}>
            <Col xs={24} lg={8}>
              <div className="lg:sticky lg:top-20">
                <LoanForm
                  form={form}
                  initialValues={initialValues}
                  resetValues={makeInitialValues}
                  onChange={setValues}
                />
              </div>
            </Col>

            <Col xs={24} lg={16}>
              {result ? (
                <div className="flex flex-col gap-6">
                  <LoanSummary result={result} />
                  <ScheduleTable result={result} />
                </div>
              ) : (
                <Card className="py-8">
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Fix the highlighted fields to see your EMI." />
                </Card>
              )}
            </Col>
          </Row>
        </Layout.Content>

        <Layout.Footer className="border-t border-stone-200">
          <p className="mx-auto my-0 max-w-6xl px-4 py-5 text-[13px] text-stone-500 md:px-8">
            Estimates for a reducing-balance loan with monthly installments. Your lender's figures may differ
            slightly because of rounding, processing fees or how they count days.
          </p>
        </Layout.Footer>
      </Layout>
    </ConfigProvider>
  );
}

export default App;
