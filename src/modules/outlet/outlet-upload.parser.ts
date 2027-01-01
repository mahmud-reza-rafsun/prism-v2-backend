import * as XLSX from "xlsx";

// Retailer/Outlet Excel upload parser — format source:
// "Update Customer List 2026 - SCL Pabna" (merged customer list).
// Header row 1-e na thakte pare (source file-e row 2), tai prothom
// 15 row-er moddhe Outlet_Code header khuje ber kora hoy.
// Extra column (Cluster Serial, PDA_Status, Previous Survey Result,
// Prism Memo Status, Final Validation) Outlet model-e nai — ignore.

export interface ParsedOutletRow {
  rowNumber: number;
  outletCode: string;
  data: Record<string, string>;
}

export interface ParsedWorkbook {
  sheetName: string;
  headerRowNumber: number;
  rows: ParsedOutletRow[];
}

// Excel header (normalized) -> Outlet model field
const COLUMN_ALIASES: Record<string, string[]> = {
  region: ["region"],
  area: ["area"],
  house: ["house", "distribution_house", "distributor"],
  territory: ["territory"],
  point: ["point", "distribution_point"],
  routeNumber: ["route", "route_number", "route_no"],
  section: ["section"],
  routeSec: ["route_sec"],
  prismID: ["outlet_code", "prismid", "prism_id", "outlet_id"],
  retailerName: ["outlet_name", "retailer_name", "outlet", "retailer"],
  ownerName: ["owner_name", "owner"],
  contactNumber: [
    "contact_number",
    "contact",
    "mobile",
    "mobile_number",
    "phone",
    "phone_number",
  ],
  partnerCode: ["partner_code"],
  geoClass: ["geo_class"],
  clusterName: ["cluster_name", "cluster"],
  clusterType: ["cluster_type"],
  superTPG: ["super_tpg"],
  tpg: ["tpg"],
  subChannel: ["sub_channel"],
  channel: ["channel"],
  pmmInformation: ["pmm", "pmm_information"],
  dccScope: ["dcc_scope", "dcc"],
};

// Outlet model-e required (non-null) field gulo, Excel naam soho
export const REQUIRED_UPLOAD_FIELDS: { field: string; label: string }[] = [
  { field: "prismID", label: "Outlet_Code" },
  { field: "region", label: "Region" },
  { field: "area", label: "Area" },
  { field: "house", label: "House" },
  { field: "territory", label: "Territory" },
  { field: "point", label: "Point" },
  { field: "routeNumber", label: "Route" },
  { field: "section", label: "Section" },
  { field: "retailerName", label: "Outlet_Name" },
  { field: "ownerName", label: "Owner_Name" },
  { field: "contactNumber", label: "Contact_Number" },
  { field: "geoClass", label: "Geo_Class" },
  { field: "clusterName", label: "Cluster_Name" },
  { field: "clusterType", label: "Cluster Type" },
  { field: "superTPG", label: "Super_TPG" },
  { field: "tpg", label: "TPG" },
  { field: "subChannel", label: "Sub_Channel" },
  { field: "channel", label: "Channel" },
];

export const TEMPLATE_HEADERS = [
  "Region",
  "Area",
  "House",
  "Territory",
  "Point",
  "Route",
  "Section",
  "Route/Sec",
  "Outlet_Code",
  "Outlet_Name",
  "Owner_Name",
  "Contact_Number",
  "Partner_Code",
  "Geo_Class",
  "Cluster_Name",
  "Cluster Type",
  "Super_TPG",
  "TPG",
  "Sub_Channel",
  "Channel",
  "PMM",
  "DCC_Scope",
];

const normalizeHeader = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s/-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");

const cellToString = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : String(value);
  }
  return String(value).trim();
};

// Excel-e number hisebe thakle leading 0 hariye jay (1731340242) —
// 10 digit 1 diye suru hole samne 0 bosiye 01XXXXXXXXX banano hoy.
export const normalizeContact = (raw: string): string => {
  const digits = raw.replace(/[^\d]/g, "");
  if (/^8801\d{9}$/.test(digits)) return `0${digits.slice(3)}`;
  if (/^1\d{9}$/.test(digits)) return `0${digits}`;
  return raw.trim();
};

const fieldByHeader = new Map<string, string>();
for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
  for (const alias of aliases) fieldByHeader.set(alias, field);
}

export const parseOutletWorkbook = (buffer: Buffer): ParsedWorkbook | null => {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: null,
      raw: true,
    });
    let headerIndex = -1;
    let columnFields: (string | null)[] = [];
    for (let i = 0; i < Math.min(grid.length, 15); i++) {
      const fields = (grid[i] || []).map(
        (cell) => fieldByHeader.get(normalizeHeader(cell)) ?? null,
      );
      if (fields.includes("prismID")) {
        headerIndex = i;
        columnFields = fields;
        break;
      }
    }
    if (headerIndex === -1) continue;

    const rows: ParsedOutletRow[] = [];
    for (let i = headerIndex + 1; i < grid.length; i++) {
      const cells = grid[i] || [];
      if (cells.every((c) => c === null || c === undefined || c === "")) {
        continue;
      }
      const data: Record<string, string> = {};
      columnFields.forEach((field, col) => {
        if (!field || data[field]) return;
        const value = cellToString(cells[col]);
        if (value) data[field] = value;
      });
      // Route/Section na thakle Route/Sec (jemon 401A) theke ber kora
      if ((!data.routeNumber || !data.section) && data.routeSec) {
        const match = data.routeSec.trim().match(/^(\d+)\s*([A-Za-z])?$/);
        if (match) {
          if (!data.routeNumber) data.routeNumber = match[1];
          if (!data.section && match[2]) data.section = match[2];
        }
      }
      if (data.section) data.section = data.section.toUpperCase();
      if (data.contactNumber) {
        data.contactNumber = normalizeContact(data.contactNumber);
      }
      delete data.routeSec;
      rows.push({
        rowNumber: i + 1,
        outletCode: data.prismID || "",
        data,
      });
    }
    return { sheetName, headerRowNumber: headerIndex + 1, rows };
  }
  return null;
};

// Row-level validation (DB chara) — karon gulo ferot dey
export const validateParsedRow = (row: ParsedOutletRow): string[] => {
  const reasons: string[] = [];
  for (const { field, label } of REQUIRED_UPLOAD_FIELDS) {
    if (!row.data[field]) reasons.push(`${label} khali`);
  }
  if (row.data.section && !["A", "B", "D"].includes(row.data.section)) {
    reasons.push(`Section '${row.data.section}' thik na (A/B/D hote hobe)`);
  }
  return reasons;
};

export const buildTemplateWorkbook = (): Buffer => {
  const sample = [
    [
      "Rajshahi", "Bogura", "Sales Connect Limited", "Pabna", "Sujanagar",
      "401", "A", "401A", "RAJ-39-00000", "Sample Store", "Sample Owner",
      "01700000000", "", "Urban", "Sample Bazar", "Commercial Hub",
      "Pay & Go", "Structured", "GT", "GT Channel", "Retailers Own", "false",
    ],
    [
      "Rajshahi", "Bogura", "Sales Connect Limited", "Pabna", "Sujanagar",
      "401", "B", "401B", "RAJ-39-00001", "Sample Store 2", "Sample Owner 2",
      "01800000000", "R09P0000", "Rural", "Sample Bazar", "Residential Hub",
      "Pay & Go", "Semi Structured", "GT", "GT Channel", "Retailers Own",
      "false",
    ],
  ];
  const sheet = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, ...sample]);
  sheet["!cols"] = TEMPLATE_HEADERS.map((h) => ({
    wch: Math.max(h.length + 2, 14),
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Update Customer List");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
};
