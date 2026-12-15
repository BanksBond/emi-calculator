/**
 * Loan math for the EMI calculator: EMI formula, input validation and the
 * month-by-month amortization schedule. Pure functions with no React or UI
 * dependencies, so they can be unit-tested in isolation.
 *
 * @module
 */
import type { Dayjs } from "dayjs";

/** Unit the tenure is entered in. */
export type TenureUnit = "years" | "months";

/** Loan details as entered in the form. */
export interface LoanInput {
  /** Amount borrowed, in rupees. */
  principal: number;
  /** Nominal annual interest rate as a percentage, e.g. `8.5` for 8.5% p.a. */
  annualRate: number;
  /** Loan duration, measured in {@link LoanInput.tenureUnit}. */
  tenure: number;
  /** Whether {@link LoanInput.tenure} is in years or months. */
  tenureUnit: TenureUnit;
  /** Month of the first installment. Only the month and year are used. */
  startDate: Dayjs;
}

/** One row of the amortization schedule. All amounts are in rupees, rounded to paise. */
export interface Installment {
  /** 1-based installment number. */
  month: number;
  /** Calendar month this installment falls due. */
  date: Dayjs;
  /** Amount paid this month: `principal + interest`. Equal every month except the last, which absorbs rounding. */
  emi: number;
  /** Portion of {@link Installment.emi} that repays principal. */
  principal: number;
  /** Portion of {@link Installment.emi} that pays interest on the opening balance. */
  interest: number;
  /** Principal still outstanding after this payment. `0` after the last installment. */
  balance: number;
}

/** Result of {@link buildSchedule}. Totals are the exact sums of the schedule's columns. */
export interface LoanResult {
  /** Regular monthly installment: the exact EMI rounded up to the next paisa. */
  emi: number;
  /** Sum of the interest column across all installments. */
  totalInterest: number;
  /** Sum of all payments: principal plus {@link LoanResult.totalInterest}. */
  totalPayment: number;
  /** One entry per month, in order. */
  schedule: Installment[];
}

/**
 * Smallest loan amount accepted, in rupees. It keeps the EMI above ₹5 even over {@link MAX_MONTHS},
 * which {@link buildSchedule} relies on: rounding the EMI up overpays at most a paisa a month,
 * and that must never exceed what is left to repay.
 */
export const MIN_PRINCIPAL = 10_000;

/** Largest loan amount accepted, in rupees (₹100 crore). */
export const MAX_PRINCIPAL = 1_000_000_000;

/** Longest tenure accepted, in months (40 years). */
export const MAX_MONTHS = 480;

/** Highest annual interest rate accepted, as a percentage. */
export const MAX_RATE = 50;

/**
 * Converts a tenure to whole months.
 *
 * @param tenure - Duration in `unit`s. Fractional years are allowed (1.5 years = 18 months).
 * @param unit - Unit `tenure` is expressed in.
 * @returns The tenure in months, rounded to the nearest whole month.
 *
 * @example
 * tenureInMonths(20, "years");  // 240
 * tenureInMonths(18, "months"); // 18
 */
export function tenureInMonths(tenure: number, unit: TenureUnit): number {
  return unit === "years" ? Math.round(tenure * 12) : Math.round(tenure);
}

/**
 * Present value of ₹1 paid at the end of each month for `months` months at monthly rate `r`:
 * `(1 − (1+r)^−n) / r`, or simply `n` at 0%.
 *
 * Uses `log1p`/`expm1` rather than `Math.pow(1 + r, n)`. For a tiny but non-zero `r`,
 * `1 + r` rounds to exactly `1` in floating point, which would make the plain formula 0 / 0.
 */
function annuityFactor(r: number, months: number): number {
  return r === 0 ? months : -Math.expm1(-months * Math.log1p(r)) / r;
}

/**
 * Calculates the unrounded monthly EMI on a reducing-balance loan:
 *
 * `EMI = P·r·(1+r)^n / ((1+r)^n − 1)`, where `r` is the monthly rate (`annualRate / 12 / 100`).
 *
 * A 0% loan is split evenly: `P / n`.
 *
 * @param principal - Amount borrowed. Must be positive.
 * @param annualRate - Annual interest rate as a percentage, e.g. `10` for 10%.
 * @param months - Number of monthly installments. Must be at least 1.
 * @returns The monthly installment, not rounded.
 *
 * @example
 * calculateEmi(1_000_000, 10, 240); // ≈ 9650.22
 */
export function calculateEmi(principal: number, annualRate: number, months: number): number {
  return principal / annuityFactor(annualRate / 12 / 100, months);
}

/**
 * Checks whether partially filled form values make a loan that can be calculated:
 * principal from {@link MIN_PRINCIPAL} to {@link MAX_PRINCIPAL}, rate from 0 to {@link MAX_RATE}%,
 * and tenure from 1 to {@link MAX_MONTHS} months.
 *
 * This mirrors the form's validation rules, so results show only when the form has no errors.
 *
 * @param input - Current form values. Any field may be missing while the user is typing.
 * @returns `true` if every field is present and in range. It also narrows `input` to {@link LoanInput}.
 */
export function isValidInput(input: Partial<LoanInput>): input is LoanInput {
  const { principal, annualRate, tenure, tenureUnit, startDate } = input;
  if (principal == null || principal < MIN_PRINCIPAL || principal > MAX_PRINCIPAL) return false;
  if (annualRate == null || annualRate < 0 || annualRate > MAX_RATE) return false;
  if (!tenure || !tenureUnit || !startDate) return false;
  const months = tenureInMonths(tenure, tenureUnit);
  return months >= 1 && months <= MAX_MONTHS;
}

/**
 * Builds the month-by-month amortization schedule for a loan.
 *
 * Rows are in whole paise, as on a bank statement, so the columns add up exactly: each row's
 * `principal + interest` is its EMI, and the balance falls by exactly the principal paid.
 *
 * The amounts follow the exact (unrounded) schedule rather than being rebuilt from the previous
 * rounded row. Rebuilding them that way would compound the rounding error by `(1+r)` every month,
 * which at high rates and long tenures pushes the balance below zero or leaves most of the loan for
 * the last month. Instead:
 *
 * - The EMI is the exact EMI rounded **up** to the paisa, so it is never short of what is due.
 * - Each month's interest is the rise in the exact running total of interest, rounded down to the
 *   paisa. Rounding the running total, not each month, stops errors adding up, and the column
 *   sums to the exact total interest. It is `0` on a 0% loan.
 * - The principal is the rest of the EMI. Because the EMI is rounded up and the interest down, it is
 *   never negative.
 *
 * The borrower overpays by less than a paisa a month, so the last installment, which clears the
 * balance to exactly `0`, is less than the regular EMI by at most a few rupees.
 *
 * @param input - Validated loan details. Check them with {@link isValidInput} first.
 * @returns The EMI, the totals and one {@link Installment} per month.
 *
 * @example
 * const { emi, schedule } = buildSchedule({
 *   principal: 1_000_000,
 *   annualRate: 10,
 *   tenure: 20,
 *   tenureUnit: "years",
 *   startDate: dayjs("2027-01-01"),
 * });
 * emi;                 // 9650.22
 * schedule.length;     // 240
 * schedule.at(-1)!.balance; // 0
 */
export function buildSchedule(input: LoanInput): LoanResult {
  const months = tenureInMonths(input.tenure, input.tenureUnit);
  const r = input.annualRate / 12 / 100;
  const exactEmi = calculateEmi(input.principal, input.annualRate, months);

  // All rounded amounts are whole paise, so the sums below are exact integers.
  const emiPaise = Math.ceil(exactEmi * 100);
  /** Floors a running total to paise. The tiny tolerance keeps float noise from losing a whole paisa. */
  const floorPaise = (rupees: number) => Math.floor(rupees * 100 + 1e-6);

  const schedule: Installment[] = [];
  let balancePaise = Math.round(input.principal * 100);
  let exactBalance = input.principal;
  let exactInterestSoFar = 0;
  let interestPaiseSoFar = 0;

  for (let m = 1; m <= months; m++) {
    const isLast = m === months;
    exactInterestSoFar += exactBalance * r;
    // Closing balance of the exact schedule: the present value of the installments still due.
    exactBalance = isLast ? 0 : exactEmi * annuityFactor(r, months - m);

    // The last row rounds the running total to the nearest paisa, so total interest is correctly rounded.
    const interestTotal = isLast ? Math.round(exactInterestSoFar * 100) : floorPaise(exactInterestSoFar);
    const interestPaise = interestTotal - interestPaiseSoFar;
    const principalPaise = isLast ? balancePaise : emiPaise - interestPaise;
    interestPaiseSoFar = interestTotal;
    balancePaise -= principalPaise;

    schedule.push({
      month: m,
      date: input.startDate.add(m - 1, "month"),
      emi: (principalPaise + interestPaise) / 100,
      principal: principalPaise / 100,
      interest: interestPaise / 100,
      balance: balancePaise / 100,
    });
  }

  const totalInterest = interestPaiseSoFar / 100;
  return {
    emi: emiPaise / 100,
    totalInterest,
    totalPayment: (Math.round(input.principal * 100) + interestPaiseSoFar) / 100,
    schedule,
  };
}
