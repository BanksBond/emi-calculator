# EMI Calculator

A loan EMI calculator for reducing-balance loans in Indian rupees. Enter the loan amount, interest rate, tenure and first EMI month to see the monthly EMI, total interest, total payable, and a full month-by-month repayment schedule.

## Features

- **Instant results:** everything updates as you type or drag a slider. There's no Calculate button.
- **Tenure in years or months:** switching units converts the value, so 18 months becomes 1.5 years.
- **Full amortization table:** EMI, principal, interest and balance for every month, 12 rows a page (one year), with a totals row.
- **Bank-statement rounding:** every amount is in whole paise, and each row and column adds up exactly. The last EMI absorbs the rounding, so it is up to a few rupees less than the others.
- **Indian number format:** amounts are grouped in lakhs and crores (₹10,00,000).

### Input limits

| Field | Range |
|---|---|
| Loan amount | ₹10,000 to ₹100 crore |
| Interest rate | 0% to 50% per year |
| Tenure | 1 to 480 months (40 years) |

## Tech stack

React 19, TypeScript, Vite, Ant Design 6 and Tailwind CSS 4. The React Compiler is turned on.

## Run locally

You need [Node.js](https://nodejs.org) **20.19 or later** (or **22.12 or later**), plus npm.

```bash
git clone git@github.com:BanksBond/emi-calculator.git
cd emi-calculator
npm install
npm run dev
```

Then open the address Vite prints, usually http://localhost:5173.

### Other scripts

| Command | What it does |
|---|---|
| `npm run build` | Type-checks and builds a production bundle into `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run lint` | Runs ESLint |

## Project structure

```
src/
├── lib/
│   ├── emi.ts          # Loan maths: EMI formula, validation, amortization schedule
│   └── format.ts       # Rupee formatting and lakh/crore digit grouping
├── components/
│   ├── LoanForm.tsx    # Inputs and sliders
│   ├── LoanSummary.tsx # EMI and totals panel
│   ├── ScheduleTable.tsx
│   └── Navbar.tsx
└── App.tsx             # Layout, theme, and the link between form and results
```

The calculation code in `src/lib/emi.ts` is plain TypeScript with no React, so it can be tested on its own.

## Disclaimer

Results are estimates. A lender's figures can differ slightly because of rounding, processing fees, or how it counts days.
