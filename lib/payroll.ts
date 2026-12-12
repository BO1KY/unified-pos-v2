export type PayslipComponentKind = "EARNING" | "DEDUCTION";
export type PayslipCalculation = "FIXED" | "PERCENTAGE";
export type PayslipSalesScope = "EMPLOYEE" | "BRANCH";

export type PayslipComponent = {
  name: string;
  kind: PayslipComponentKind;
  calculation: PayslipCalculation;
  amount?: number;       // Fixed amount in cents when calculation=FIXED
  percentage?: number;   // 5 means 5%, used when calculation=PERCENTAGE
  salesScope?: PayslipSalesScope; // Source for percentage commission/deductions
  outputAmount?: number; // Server-calculated amount in cents
  sourceAmount?: number;
};

export function fixedComponent(name: string, kind: PayslipComponentKind, amount: number): PayslipComponent {
  return { name, kind, calculation: "FIXED", amount, outputAmount: amount };
}

export function percentageComponent(name: string, kind: PayslipComponentKind, percentage: number, salesScope: PayslipSalesScope = "EMPLOYEE"): PayslipComponent {
  return { name, kind, calculation: "PERCENTAGE", percentage, salesScope, outputAmount: 0 };
}

export function calculateComponentAmount(component: PayslipComponent, sourceAmountCents: number): number {
  if (component.calculation === "FIXED") return component.amount ?? 0;
  return Math.round((sourceAmountCents * (component.percentage ?? 0)) / 100);
}

export function componentSourceAmount(component: PayslipComponent, employeeSales: number, branchSales: number): number {
  if (component.calculation !== "PERCENTAGE") return 0;
  return component.salesScope === "BRANCH" ? branchSales : employeeSales;
}

export function summarizeComponents(components: PayslipComponent[]): { grossPay: number; deductions: number; netPay: number } {
  let grossPay = 0;
  let deductions = 0;
  for (const c of components) {
    const amount = c.outputAmount ?? c.amount ?? 0;
    if (c.kind === "EARNING") grossPay += amount;
    else deductions += amount;
  }
  return { grossPay, deductions, netPay: grossPay - deductions };
}
