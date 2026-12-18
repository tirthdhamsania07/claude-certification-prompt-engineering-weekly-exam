type Error = {
  field: string;
  reason: string;
};

function validate(data: any): Error[] {
  const errors: Error[] = [];

  const required = [
    "invoice_number", "invoice_date", "vendor",
    "currency", "po_number", "line_items", "total"
  ];

  required.forEach(field => {
    if (!(field in data))
      errors.push({ field, reason: "Missing field" });
  });

  if (typeof data.invoice_number !== "string")
    errors.push({ field: "invoice_number", reason: "Must be a string" });

  if (typeof data.vendor !== "string")
    errors.push({ field: "vendor", reason: "Must be a string" });

  const d = data.invoice_date;
  const parsedDate = typeof d === "string" ? new Date(d + "T00:00:00Z") : null;

  if (
    typeof d !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(d) ||
    !parsedDate ||
    isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== d
  ) {
    errors.push({ field: "invoice_date", reason: "Invalid date format" });
  }

  if (!["INR", "USD", "EUR"].includes(data.currency))
    errors.push({ field: "currency", reason: "Invalid currency" });

  if ("po_number" in data &&
      data.po_number !== null &&
      typeof data.po_number !== "string")
    errors.push({ field: "po_number", reason: "Must be string or null" });

  if (typeof data.total !== "number" || !Number.isFinite(data.total))
    errors.push({ field: "total", reason: "Must be a number" });

  if (!Array.isArray(data.line_items)) {
    errors.push({ field: "line_items", reason: "Must be an array" });
    return errors;
  }

  let sum = 0;
  let valid = true;

  data.line_items.forEach((item: any, i: number) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push({ field: `line_items[${i}]`, reason: "Must be an object" });
      valid = false;
      return;
    }

    if (typeof item.description !== "string") {
      errors.push({ field: `line_items[${i}].description`, reason: "Must be a string" });
      valid = false;
    }

    if (typeof item.qty !== "number" || !Number.isFinite(item.qty) || item.qty <= 0) {
      errors.push({ field: `line_items[${i}].qty`, reason: "Must be greater than 0" });
      valid = false;
    }

    if (typeof item.unit_price !== "number" ||
        !Number.isFinite(item.unit_price) || item.unit_price < 0) {
      errors.push({ field: `line_items[${i}].unit_price`, reason: "Must be >= 0" });
      valid = false;
    }

    if (
      typeof item.qty === "number" && Number.isFinite(item.qty) && item.qty > 0 &&
      typeof item.unit_price === "number" &&
      Number.isFinite(item.unit_price) && item.unit_price >= 0
    ) {
      sum += item.qty * item.unit_price;
    }
  });

  if (valid && typeof data.total === "number" &&
      Number.isFinite(data.total) && Math.abs(sum - data.total) > 0.01) {
    errors.push({
      field: "total",
      reason: `Expected ${sum}, received ${data.total}`
    });
  }

  return errors;
}

function build_retry_message(errors: Error[]): string {
  return "Please fix these errors:\n" +
    errors.map(e => `${e.field}: ${e.reason}`).join("\n");
}

function call_model(prompt: string): any {
  console.log("Retry prompt:", prompt);
  return null;
}

function process_invoice(invoice: any) {
  let errors = validate(invoice);

  for (let i = 1; errors.length > 0 && i <= 2; i++) {
    console.log(`Retry ${i}/2`);

    const corrected = call_model(build_retry_message(errors));

    if (corrected === null) break;

    invoice = corrected;
    errors = validate(invoice);
  }

  return errors.length === 0
    ? "Approved"
    : "Send to Human Review";
}

const samples = [
  {
    invoice_number: "INV-2135",
    invoice_date: "2026-12-05",
    vendor: "Patel Packaging",
    currency: "USD",
    po_number: null,
    line_items: [
      { description: "Mouse", qty: 4, unit_price: 800 },
      { description: "Paper ream", qty: 2, unit_price: 320 },
      { description: "Cable", qty: 2, unit_price: 250 }
    ],
    total: 4340
  },
  {
    invoice_number: "INV-5490",
    invoice_date: "2026-12-09",
    vendor: "Kaveri Foods",
    currency: "RS",
    po_number: "PO-48",
    line_items: [
      { description: "Keyboard", qty: "2", unit_price: 650 },
      { description: "Toner", qty: 2, unit_price: 1450 }
    ],
    total: 4200
  },
  {
    invoice_number: "INV-9282",
    invoice_date: "2026-12-11",
    vendor: "Bluewave Tech",
    currency: "USD",
    line_items: [
      { description: "Cable", qty: 5, unit_price: 250 },
      { description: "Licence", qty: 2, unit_price: 1200 },
      { description: "Toner", qty: 4, unit_price: 1450 }
    ],
    total: 9450
  }
];


samples.forEach((sample, index) => {
  const errors = validate(sample);

  console.log(`\nSample ${index + 1}:`);
  console.log(errors.length === 0 ? "PASS" : "FAIL");
  console.log("Errors:", errors);
});


console.log("\nRetry demonstration:");
console.log("Final status:", process_invoice(samples[1]));
