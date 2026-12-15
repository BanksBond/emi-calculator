import { Layout } from "antd";

/**
 * App header: a plain wordmark on the left and a short note on the right about what the
 * calculator assumes (hidden below `sm`). The inner row uses the same max width and padding
 * as the page content, so the wordmark lines up with the form below it.
 */
export default function Navbar() {
  return (
    <Layout.Header className="sticky top-0 z-10 border-b border-stone-200">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 md:px-8">
        <h1 className="m-0 flex items-baseline gap-1.5 text-[17px] font-semibold tracking-tight text-stone-900">
          <span className="text-teal-700">₹</span>
          EMI Calculator
        </h1>
        <span className="hidden text-[13px] text-stone-500 sm:inline">
          Reducing-balance loans · amounts in INR
        </span>
      </div>
    </Layout.Header>
  );
}
