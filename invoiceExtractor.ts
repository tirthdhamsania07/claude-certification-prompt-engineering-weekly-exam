type Invoice = {
  invoice_number: string;
  invoice_date: string;
  vendor: string;
  currency: string;
  po_number: string | null;
  line_items: {
    description: string;
    qty: number;
    unit_price: number;
  }[];
  total: number;
};

type Error = { field: string; reason: string };

function validate(data: any): Error[] {
  const errors: Error[] = [];

  const fields = [
    "invoice_number",
    "invoice_date",
    "vendor",
    "currency",
    "po_number",
    "line_items",
    "total",
  ];

  fields.forEach((f) => {
    if (!(f in data)) errors.push({ field: f, reason: "Missing field" });
  });

  if (typeof data.invoice_number !== "string")
    errors.push({ field: "invoice_number", reason: "Must be a string" });

  if (typeof data.vendor !== "string")
    errors.push({ field: "vendor", reason: "Must be a string" });

  if (
    typeof data.invoice_date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(data.invoice_date) ||
    isNaN(Date.parse(data.invoice_date)) ||
    new Date(data.invoice_date).toISOString().slice(0, 10) !== data.invoice_date
  ) {
    errors.push({ field: "invoice_date", reason: "Invalid YYYY-MM-DD date" });
  }

  if (!["INR", "USD", "EUR"].includes(data.currency))
    errors.push({ field: "currency", reason: "Invalid currency" });

  if (data.po_number !== null && typeof data.po_number !== "string")
    errors.push({ field: "po_number", reason: "Must be string or null" });

  if (typeof data.total !== "number" || !Number.isFinite(data.total)) {
    errors.push({ field: "total", reason: "Must be a number" });
  }

  if (!Array.isArray(data.line_items)) {
    errors.push({ field: "line_items", reason: "Must be an array" });
    return errors;
  }

  let sum = 0;
  let validItems = true;

  data.line_items.forEach((item: any, i: number) => {
    if (typeof item.description !== "string")
      errors.push({
        field: `line_items[${i}].description`,
        reason: "Must be a string",
      });

    if (
      typeof item.qty !== "number" ||
      !Number.isFinite(item.qty) ||
      item.qty <= 0
    ) {
      errors.push({
        field: `line_items[${i}].qty`,
        reason: "Must be a number greater than 0",
      });
      validItems = false;
    }

    if (
      typeof item.unit_price !== "number" ||
      !Number.isFinite(item.unit_price) ||
      item.unit_price < 0
    ) {
      errors.push({
        field: `line_items[${i}].unit_price`,
        reason: "Must be a number >= 0",
      });
      validItems = false;
    }

    if (
      typeof item.qty === "number" &&
      Number.isFinite(item.qty) &&
      item.qty > 0 &&
      typeof item.unit_price === "number" &&
      Number.isFinite(item.unit_price) &&
      item.unit_price >= 0
    ) {
      sum += item.qty * item.unit_price;
    }
  });

  if (
    validItems &&
    typeof data.total === "number" &&
    Number.isFinite(data.total) &&
    Math.abs(sum - data.total) > 0.01
  ) {
    errors.push({
      field: "total",
      reason: `Expected ${sum}, received ${data.total}`,
    });
  }

  return errors;
}

function build_retry_message(errors: Error[]): string {
  return (
    "Fix these invoice errors:\n" +
    errors.map((e) => `${e.field}: ${e.reason}`).join("\n")
  );
}

function call_model(prompt: string): any {
  console.log(prompt);
  return null;
}

function process_invoice(invoice: any) {
  let errors = validate(invoice);

  for (let retry = 1; errors.length > 0 && retry <= 2; retry++) {
    const corrected = call_model(build_retry_message(errors));

    if (!corrected) break;

    invoice = corrected;
    errors = validate(invoice);
  }

  return errors.length === 0
    ? { status: "Approved", invoice }
    : { status: "Human Review", errors };
}
