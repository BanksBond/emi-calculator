import { Button, Card, DatePicker, Form, InputNumber, Select, Slider, Space } from "antd";
import type { FormInstance } from "antd";
import type { ReactNode } from "react";
import { useDebouncedCallback } from "../hooks/useDebouncedCallback";
import {
  MAX_MONTHS,
  MAX_PRINCIPAL,
  MAX_RATE,
  MIN_PRINCIPAL,
  tenureInMonths,
  type LoanInput,
  type TenureUnit,
} from "../lib/emi";
import { groupIndian, parseNumber } from "../lib/format";

/** Props for {@link LoanForm}. */
interface Props {
  /** Form instance from `Form.useForm()`, owned by the parent so it can control the form. */
  form: FormInstance<LoanInput>;
  /** Values the form starts with. */
  initialValues: LoanInput;
  /**
   * Builds the values Reset restores. Called on every Reset rather than reusing
   * `initialValues`, so a default that depends on today's date (the first EMI month) is current.
   */
  resetValues: () => LoanInput;
  /**
   * Called with all current values on every change, and after Reset.
   * Values may be incomplete or invalid while the user is typing. Check them with `isValidInput`.
   */
  onChange: (values: Partial<LoanInput>) => void;
}

/** Slider ranges. They only bound the slider: you can still type values outside them, up to the validation limits. */
const SLIDER = {
  principal: { min: 100_000, max: 10_000_000, step: 50_000 },
  annualRate: { min: 1, max: 20, step: 0.05 },
  years: { min: 1, max: 30, step: 1 },
  months: { min: 1, max: 360, step: 1 },
} as const;

/**
 * How long the results wait after the last slider movement before recalculating.
 * Letting go of the slider recalculates straight away.
 */
const SLIDE_DEBOUNCE_MS = 150;

/** Form fields that have a slider. */
type SliderField = "principal" | "annualRate" | "tenure";

/** Props for {@link FieldSlider}. */
interface FieldSliderProps {
  /** Form the field belongs to. */
  form: FormInstance<LoanInput>;
  /** Field the slider edits. */
  name: SliderField;
  /** Accessible name for the slider handle. */
  label: string;
  /** Slider bounds and step. */
  range: { readonly min: number; readonly max: number; readonly step: number };
  /** Called on every movement, after the form value has been updated. */
  onSlide: () => void;
  /** Called once when the user lets go or finishes with the keyboard. */
  onSlideEnd: () => void;
}

/**
 * Slider that writes straight into the form instead of being bound with `Form.Item`.
 *
 * `form.setFields` updates the field (and the input showing it) without firing the form's
 * `onValuesChange`. That lets {@link LoanForm} tell slider movement apart from typing and
 * debounce only the slider. Only this component re-renders while dragging, because it alone
 * watches the value.
 */
function FieldSlider({ form, name, label, range, onSlide, onSlideEnd }: FieldSliderProps) {
  const value: number | undefined = Form.useWatch(name, form);
  return (
    <Slider
      {...range}
      value={value ?? range.min}
      tooltip={{ open: false }}
      ariaLabelForHandle={label}
      onChange={(v: number) => {
        // Slider values are always in range, so clear any error left from typing.
        form.setFields([{ name, value: v, errors: [] }]);
        onSlide();
      }}
      onChangeComplete={onSlideEnd}
    />
  );
}

/** Props for {@link Field}. */
interface FieldProps {
  /** Visible label text. */
  label: string;
  /** Id of the input the label points to. Form.Item gives each input its field name as its id. */
  htmlFor: string;
  /** Input shown to the right of the label. */
  input: ReactNode;
  /** Optional slider under the row. */
  slider?: ReactNode;
  /** Labels for the slider's two ends. */
  range?: [string, string];
}

/**
 * One form row: label on the left, input on the right, an optional slider underneath.
 * The outer `Form.Item` has no name: it only collects and shows the validation errors
 * of the `noStyle` items inside it.
 */
function Field({ label, htmlFor, input, slider, range }: FieldProps) {
  return (
    <Form.Item className="mb-7!">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={htmlFor} className="text-sm text-stone-600">
          {label}
        </label>
        {input}
      </div>
      {slider && <div className="mt-2">{slider}</div>}
      {range && (
        <div className="-mt-1 flex justify-between text-xs text-stone-400">
          <span>{range[0]}</span>
          <span>{range[1]}</span>
        </div>
      )}
    </Form.Item>
  );
}

/**
 * Loan details form: amount, annual interest rate, tenure (years or months) and first EMI month.
 *
 * Amount, rate and tenure each have a typed input and a slider for the same field.
 * Typing is reported through `onChange` straight away. Slider movement updates the
 * input instantly but reports to `onChange` debounced, and again the moment the slider is
 * released, because recalculating the whole schedule on every pixel of a drag makes it stutter.
 * There's no Calculate button. The validation rules match `isValidInput`, so invalid fields show
 * an error at the same time as the results are hidden.
 */
export default function LoanForm({ form, initialValues, resetValues, onChange }: Props) {
  const unit: TenureUnit = Form.useWatch("tenureUnit", form) ?? initialValues.tenureUnit;
  const tenureRange = unit === "years" ? SLIDER.years : SLIDER.months;

  /** Sends the current values up after the slider has been still for {@link SLIDE_DEBOUNCE_MS}. */
  const notifySlide = useDebouncedCallback(() => onChange(form.getFieldsValue()), SLIDE_DEBOUNCE_MS);

  /**
   * Restores freshly built default values. `resetFields` clears errors and touched state;
   * `setFieldsValue` then applies the new defaults. Neither fires `onValuesChange`, so notify
   * the parent directly.
   */
  const reset = () => {
    notifySlide.cancel();
    const values = resetValues();
    form.resetFields();
    form.setFieldsValue(values);
    onChange(values);
  };

  /**
   * Passes changes up. Switching the tenure unit also converts the number, so
   * 20 years becomes 240 months instead of 20 months. Years keep 2 decimals
   * (18 months becomes 1.5 years, 5 months 0.42 years), which always converts back
   * to the same whole number of months, so switching back and forth never changes the loan.
   */
  const handleValuesChange = (changed: Partial<LoanInput>, all: Partial<LoanInput>) => {
    // `all` already includes any slider movement, so a pending slider update is redundant.
    notifySlide.cancel();
    if (changed.tenureUnit && all.tenure) {
      const tenure =
        changed.tenureUnit === "months"
          ? tenureInMonths(all.tenure, "years")
          : Math.round((tenureInMonths(all.tenure, "months") / 12) * 100) / 100;
      form.setFieldValue("tenure", tenure);
      // Validation already ran against the old number when the unit changed; check the converted one.
      form.validateFields(["tenure"]).catch(() => {});
      all = { ...all, tenure };
    }
    onChange(all);
  };

  return (
    <Card
      title="Loan details"
      extra={
        <Button type="link" size="small" onClick={reset} className="px-0!">
          Reset
        </Button>
      }
    >
      <Form
        form={form}
        initialValues={initialValues}
        onValuesChange={handleValuesChange}
        requiredMark={false}
        className="[&_.ant-form-item:last-child]:mb-0!"
      >
        <Field
          label="Loan amount"
          htmlFor="principal"
          range={["₹1 L", "₹1 Cr"]}
          input={
            <Form.Item
              name="principal"
              noStyle
              rules={[
                { required: true, message: "Enter the loan amount" },
                {
                  type: "number",
                  min: MIN_PRINCIPAL,
                  max: MAX_PRINCIPAL,
                  message: `Amount must be ₹${groupIndian(MIN_PRINCIPAL)} to ₹${groupIndian(MAX_PRINCIPAL)}`,
                },
              ]}
            >
              <InputNumber<number>
                className="w-44!"
                prefix="₹"
                min={0}
                max={MAX_PRINCIPAL}
                step={10000}
                formatter={(v) => groupIndian(v)}
                // Return the cleaned text, not a number: InputNumber parses it and treats "" as empty,
                // whereas Number("") is 0, which would hide the "Enter the loan amount" message.
                parser={(v) => parseNumber(v) as unknown as number}
              />
            </Form.Item>
          }
          slider={
            <FieldSlider
              form={form}
              name="principal"
              label="Loan amount"
              range={SLIDER.principal}
              onSlide={notifySlide}
              onSlideEnd={notifySlide.flush}
            />
          }
        />

        <Field
          label="Interest rate (p.a.)"
          htmlFor="annualRate"
          range={["1%", "20%"]}
          input={
            <Form.Item
              name="annualRate"
              noStyle
              rules={[
                { required: true, message: "Enter the interest rate" },
                { type: "number", min: 0, max: MAX_RATE, message: `Rate must be 0–${MAX_RATE}%` },
              ]}
            >
              <InputNumber<number>
                className="w-28!"
                suffix="%"
                min={0}
                max={MAX_RATE}
                step={0.05}
                // Show 10 rather than 10.00, but leave the text alone while the user is typing.
                formatter={(v, { userTyping, input }) => (userTyping ? input : v == null ? "" : `${Number(v)}`)}
              />
            </Form.Item>
          }
          slider={
            <FieldSlider
              form={form}
              name="annualRate"
              label="Interest rate"
              range={SLIDER.annualRate}
              onSlide={notifySlide}
              onSlideEnd={notifySlide.flush}
            />
          }
        />

        <Field
          label="Tenure"
          htmlFor="tenure"
          range={unit === "years" ? ["1 yr", "30 yrs"] : ["1 mo", "360 mo"]}
          input={
            <Space.Compact className="w-44!">
              <Form.Item
                name="tenure"
                noStyle
                dependencies={["tenureUnit"]}
                rules={[
                  { required: true, message: "Enter the tenure" },
                  // The limit is in months, so check the value together with the selected unit.
                  ({ getFieldValue }) => ({
                    validator(_, value?: number) {
                      if (value == null) return Promise.resolve();
                      const months = tenureInMonths(value, getFieldValue("tenureUnit"));
                      return months >= 1 && months <= MAX_MONTHS
                        ? Promise.resolve()
                        : Promise.reject(new Error(`Tenure must be 1–${MAX_MONTHS} months (40 years)`));
                    },
                  }),
                ]}
              >
                {/* Whole months, but years may be fractional (1.5 years = 18 months). */}
                <InputNumber className="w-full!" min={0} precision={unit === "months" ? 0 : undefined} />
              </Form.Item>
              <Form.Item name="tenureUnit" noStyle>
                <Select
                  className="w-24! shrink-0"
                  aria-label="Tenure unit"
                  options={[
                    { value: "years", label: "Years" },
                    { value: "months", label: "Months" },
                  ]}
                />
              </Form.Item>
            </Space.Compact>
          }
          slider={
            <FieldSlider
              form={form}
              name="tenure"
              label="Tenure"
              range={tenureRange}
              onSlide={notifySlide}
              onSlideEnd={notifySlide.flush}
            />
          }
        />

        <Field
          label="First EMI"
          htmlFor="startDate"
          input={
            <Form.Item name="startDate" noStyle rules={[{ required: true, message: "Pick the first EMI month" }]}>
              <DatePicker className="w-44!" picker="month" format="MMM YYYY" allowClear={false} />
            </Form.Item>
          }
        />
      </Form>
    </Card>
  );
}
