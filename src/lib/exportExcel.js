import * as XLSX from "xlsx";

const humanizeKey = (key) =>
	key
		.replace(/_/g, " ")
		.replace(/([a-z])([A-Z])/g, "$1 $2")
		.replace(/\b\w/g, (char) => char.toUpperCase());

const ISO_DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

const formatCellValue = (value) => {
	if (value === null || value === undefined) return "";
	if (typeof value === "boolean") return value ? "Yes" : "No";
	if (typeof value === "object") {
		if (value instanceof Date && !Number.isNaN(value.getTime())) {
			return value.toISOString().replace("T", " ").slice(0, 19);
		}
		return JSON.stringify(value);
	}
	if (typeof value === "string") {
		if (ISO_DATE_ONLY_RE.test(value)) return value;
		if (ISO_DATETIME_RE.test(value)) {
			const date = new Date(value);
			if (!Number.isNaN(date.getTime())) {
				return date.toLocaleString("en-IN", {
					day: "2-digit",
					month: "short",
					year: "numeric",
					hour: "2-digit",
					minute: "2-digit",
				});
			}
		}
	}
	return value;
};

/**
 * Exports an array of record objects to an Excel (.xlsx) file.
 * Includes every field found across the records (including fields hidden from the table).
 */
export const exportRecordsToExcel = (
	records,
	{
		fileName = "export",
		sheetName = "Records",
		columnOrder = [],
		columnLabels = {},
		excludeKeys = [],
	} = {},
) => {
	if (!Array.isArray(records) || records.length === 0) {
		alert("No records available to export.");
		return;
	}

	const excluded = new Set(excludeKeys);
	const discoveredKeys = new Set();

	records.forEach((record) => {
		if (!record || typeof record !== "object") return;
		Object.keys(record).forEach((key) => {
			if (!excluded.has(key)) discoveredKeys.add(key);
		});
	});

	const orderedKeys = [
		...columnOrder.filter((key) => discoveredKeys.has(key)),
		...[...discoveredKeys].filter((key) => !columnOrder.includes(key)),
	];

	const headers = orderedKeys.map((key) => columnLabels[key] || humanizeKey(key));

	const rows = records.map((record) => {
		const row = {};
		orderedKeys.forEach((key, index) => {
			row[headers[index]] = formatCellValue(record?.[key]);
		});
		return row;
	});

	const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });

	// Auto-size columns reasonably
	worksheet["!cols"] = headers.map((header, index) => {
		const key = orderedKeys[index];
		let maxLen = header.length;
		records.forEach((record) => {
			const cell = String(formatCellValue(record?.[key]) ?? "");
			if (cell.length > maxLen) maxLen = cell.length;
		});
		return { wch: Math.min(Math.max(maxLen + 2, 12), 50) };
	});

	const workbook = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));

	const dateStamp = new Date().toISOString().slice(0, 10);
	XLSX.writeFile(workbook, `${fileName}-${dateStamp}.xlsx`);
};
