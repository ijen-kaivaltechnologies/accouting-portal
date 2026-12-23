import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import {
	Loader2,
	Users,
	CheckCircle,
	XCircle,
	Clock,
	ChevronRight,
	Filter,
	Trash2,
	Download,
} from "lucide-react";
import { api } from "../api";
import { exportRecordsToExcel } from "../lib/exportExcel";

const StatusBadge = ({ status }) => {
	const m = {
		approved: {
			bg: "#f0fdf4",
			color: "#16a34a",
			border: "#bbf7d0",
			Icon: CheckCircle,
			label: "Approved",
		},
		rejected: {
			bg: "#fef2f2",
			color: "#dc2626",
			border: "#fecaca",
			Icon: XCircle,
			label: "Rejected",
		},
	};
	const c = m[status] || {
		bg: "#fefce8",
		color: "#ca8a04",
		border: "#fde68a",
		Icon: Clock,
		label: "Pending",
	};
	return (
		<span
			style={{
				display: "inline-flex",
				alignItems: "center",
				gap: "4px",
				background: c.bg,
				color: c.color,
				border: `1px solid ${c.border}`,
				fontSize: "11px",
				fontWeight: "600",
				padding: "3px 9px",
				borderRadius: "20px",
			}}>
			<c.Icon size={11} />
			{c.label}
		</span>
	);
};

const AdminReferrers = () => {
	const navigate = useNavigate();
	const [statusFilter, setStatusFilter] = useState("all");
	const [referrers, setReferrers] = useState([]);
	const [loading, setLoading] = useState(true);
	const [pendingCount, setPendingCount] = useState(0);
	const [selectedIds, setSelectedIds] = useState(new Set());
	const [exporting, setExporting] = useState(false);

	useEffect(() => {
		setSelectedIds(new Set());
		fetchReferrers(statusFilter);
		if (statusFilter !== "pending") fetchPendingCount();
	}, [statusFilter]);

	const fetchReferrers = async (status) => {
		setLoading(true);
		try {
			const res = await api.getAdminReferrers(status === "all" ? "" : status);
			setReferrers(res.data.referrers || []);
			if (status === "pending") setPendingCount(res.data.total || 0);
		} catch (err) {
			console.error(err);
		} finally {
			setLoading(false);
		}
	};

	const fetchPendingCount = async () => {
		try {
			const res = await api.getAdminReferrers("pending", 1, 1);
			setPendingCount(res.data.total || 0);
		} catch (err) {
			console.error(err);
		}
	};

	const handleDelete = async (id, name, event) => {
		event.stopPropagation();
		if (
			!window.confirm(
				`Are you sure you want to delete referrer "${name}"? This will also delete all their related data (requests, documents, etc.) and cannot be undone.`,
			)
		) {
			return;
		}
		try {
			await api.deleteAdminReferrer(id);
			alert(`Referrer "${name}" deleted successfully!`);
			fetchReferrers(statusFilter);
		} catch (err) {
			console.error(err);
			alert(err.response?.data?.error || "Failed to delete referrer");
		}
	};

	const toggleSelectAll = () => {
		if (referrers.length === 0) return;
		const allSelected = referrers.every((r) => selectedIds.has(r.id));
		if (allSelected) {
			setSelectedIds(new Set());
		} else {
			setSelectedIds(new Set(referrers.map((r) => r.id)));
		}
	};

	const toggleSelectOne = (id) => {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const fetchAllReferrersForExport = async () => {
		const statusParam = statusFilter === "all" ? "" : statusFilter;
		const pageSize = 500;
		let page = 1;
		let allRows = [];
		while (true) {
			const res = await api.getAdminReferrers(statusParam, page, pageSize);
			const rows = res.data.referrers || [];
			const total = res.data.total ?? rows.length;
			allRows = allRows.concat(rows);
			if (allRows.length >= total || rows.length === 0) break;
			page += 1;
		}
		return allRows;
	};

	const handleExportExcel = async () => {
		setExporting(true);
		try {
			const recordsToExport =
				selectedIds.size > 0
					? referrers.filter((r) => selectedIds.has(r.id))
					: await fetchAllReferrersForExport();

			exportRecordsToExcel(recordsToExport, {
				fileName: "referrers",
				sheetName: "Referrers",
				columnOrder: [
					"id",
					"referrer_code",
					"full_name",
					"email",
					"mobile",
					"pan_no",
					"aadhar_no",
					"dob",
					"address",
					"status",
					"admin_note",
					"has_aadhar_file",
					"has_pan_file",
					"has_bank_cancel_check",
					"created_at",
					"reviewed_at",
				],
				columnLabels: {
					id: "ID",
					referrer_code: "Referrer Code",
					full_name: "Full Name",
					email: "Email",
					mobile: "Mobile",
					pan_no: "PAN No",
					aadhar_no: "Aadhaar No",
					dob: "Date of Birth",
					address: "Address",
					status: "Status",
					admin_note: "Admin Note",
					has_aadhar_file: "Aadhaar Uploaded",
					has_pan_file: "PAN Uploaded",
					has_bank_cancel_check: "Cancel Cheque Uploaded",
					created_at: "Registered At",
					reviewed_at: "Reviewed At",
				},
			});
		} catch (err) {
			console.error("Failed to export referrers:", err);
			alert("Failed to export referrers. Please try again.");
		} finally {
			setExporting(false);
		}
	};

	const allVisibleSelected =
		referrers.length > 0 && referrers.every((r) => selectedIds.has(r.id));
	const filters = ["all", "pending", "approved", "rejected"];

	return (
		<div style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
			{/* Header */}
			<div
				style={{
					display: "flex",
					alignItems: "flex-start",
					justifyContent: "space-between",
					marginBottom: "24px",
					flexWrap: "wrap",
					gap: "12px",
				}}>
				<div>
					<h1
						style={{
							fontSize: "22px",
							fontWeight: "700",
							color: "#0f172a",
							letterSpacing: "-0.3px",
						}}>
						Referrers
					</h1>
					<p style={{ color: "#64748b", fontSize: "14px", marginTop: "4px" }}>
						Review and manage all referrer registrations.
					</p>
				</div>
				<div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
					{pendingCount > 0 && (
						<div
							style={{
								display: "inline-flex",
								alignItems: "center",
								gap: "8px",
								background: "#fefce8",
								border: "1px solid #fde68a",
								borderRadius: "10px",
								padding: "8px 14px",
							}}>
							<Clock size={14} style={{ color: "#ca8a04" }} />
							<span
								style={{ fontSize: "13px", fontWeight: "600", color: "#92400e" }}>
								{pendingCount} pending review
							</span>
						</div>
					)}
					<button
						onClick={handleExportExcel}
						disabled={exporting || loading}
						style={{
							display: "inline-flex",
							alignItems: "center",
							gap: "6px",
							padding: "8px 14px",
							background: "#16a34a",
							color: "white",
							border: "none",
							borderRadius: "10px",
							fontSize: "13px",
							fontWeight: "600",
							cursor: exporting || loading ? "not-allowed" : "pointer",
							opacity: exporting || loading ? 0.65 : 1,
							transition: "all 0.15s",
						}}>
						{exporting ? (
							<Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
						) : (
							<Download size={14} />
						)}
						{exporting
							? "Exporting..."
							: selectedIds.size > 0
								? `Export Selected (${selectedIds.size})`
								: "Export Excel (All)"}
					</button>
				</div>
			</div>

			{/* Filters */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					gap: "6px",
					marginBottom: "18px",
				}}>
				<Filter size={14} style={{ color: "#94a3b8" }} />
				{filters.map((f) => {
					const active = statusFilter === f;
					return (
						<button
							key={f}
							onClick={() => setStatusFilter(f)}
							style={{
								padding: "5px 14px",
								borderRadius: "8px",
								border: "none",
								cursor: "pointer",
								fontSize: "12px",
								fontWeight: "600",
								textTransform: "capitalize",
								background: active ? "#0f172a" : "#f1f5f9",
								color: active ? "white" : "#64748b",
								transition: "all 0.15s",
							}}
							onMouseEnter={(e) => {
								if (!active) e.currentTarget.style.background = "#e2e8f0";
							}}
							onMouseLeave={(e) => {
								if (!active) e.currentTarget.style.background = "#f1f5f9";
							}}>
							{f}
							{f === "pending" && pendingCount > 0 ? ` (${pendingCount})` : ""}
						</button>
					);
				})}
			</div>

			{/* Table Card */}
			<div
				style={{
					background: "white",
					borderRadius: "14px",
					border: "1px solid #e2e8f0",
					overflow: "hidden",
					minHeight: "300px",
				}}>
				{loading ? (
					<div
						style={{
							display: "flex",
							justifyContent: "center",
							alignItems: "center",
							height: "200px",
						}}>
						<Loader2
							size={26}
							style={{ color: "#6366f1", animation: "spin 1s linear infinite" }}
						/>
					</div>
				) : referrers.length === 0 ? (
					<div style={{ padding: "56px 24px", textAlign: "center" }}>
						<div
							style={{
								width: "52px",
								height: "52px",
								background: "#f8fafc",
								borderRadius: "12px",
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								margin: "0 auto 14px",
							}}>
							<Users size={22} style={{ color: "#cbd5e1" }} />
						</div>
						<p
							style={{ fontSize: "14px", fontWeight: "600", color: "#374151" }}>
							No referrers found
						</p>
						<p style={{ fontSize: "13px", color: "#94a3b8", marginTop: "4px" }}>
							No referrers match the selected filter.
						</p>
					</div>
				) : (
					<div style={{ overflowX: "auto" }}>
						<table style={{ width: "100%", borderCollapse: "collapse" }}>
							<thead>
								<tr style={{ background: "#f8fafc" }}>
									<th
										style={{
											padding: "10px 14px 10px 18px",
											borderBottom: "1px solid #f1f5f9",
											width: "40px",
										}}>
										<input
											type="checkbox"
											checked={allVisibleSelected}
											onChange={toggleSelectAll}
											aria-label="Select all referrers"
											style={{ cursor: "pointer", width: "15px", height: "15px" }}
										/>
									</th>
									{[
										"ID",
										"Name",
										"Contact",
										"PAN No",
										"Registered",
										"Status",
										"Actions",
									].map((h, i) => (
										<th
											key={i}
											style={{
												padding: "10px 18px",
												textAlign: i === 6 ? "right" : "left",
												fontSize: "11px",
												fontWeight: "600",
												color: "#94a3b8",
												textTransform: "uppercase",
												letterSpacing: "0.05em",
												borderBottom: "1px solid #f1f5f9",
												whiteSpace: "nowrap",
											}}>
											{h}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{referrers.map((r, i) => (
									<tr
										key={r.id}
										style={{
											borderBottom:
												i < referrers.length - 1 ? "1px solid #f8fafc" : "none",
											transition: "background 0.15s",
											background: selectedIds.has(r.id) ? "#eef2ff" : "transparent",
										}}
										onMouseEnter={(e) => {
											if (!selectedIds.has(r.id))
												e.currentTarget.style.background = "#f8fafc";
										}}
										onMouseLeave={(e) => {
											e.currentTarget.style.background = selectedIds.has(r.id)
												? "#eef2ff"
												: "transparent";
										}}>
										<td
											style={{
												padding: "13px 14px 13px 18px",
												width: "40px",
											}}>
											<input
												type="checkbox"
												checked={selectedIds.has(r.id)}
												onChange={() => toggleSelectOne(r.id)}
												aria-label={`Select referrer ${r.full_name || r.id}`}
												style={{ cursor: "pointer", width: "15px", height: "15px" }}
											/>
										</td>
										<td
											style={{
												padding: "13px 18px",
												fontSize: "12px",
												color: "#334155",
												fontWeight: "600",
												fontFamily: "monospace",
												whiteSpace: "nowrap",
											}}>
											{r.referrer_code || `#${r.id}`}
										</td>
										<td style={{ padding: "13px 18px" }}>
											<div
												style={{
													display: "flex",
													alignItems: "center",
													gap: "10px",
												}}>
												<div
													style={{
														width: "30px",
														height: "30px",
														background:
															"linear-gradient(135deg, #6366f1, #818cf8)",
														borderRadius: "50%",
														display: "flex",
														alignItems: "center",
														justifyContent: "center",
														flexShrink: 0,
													}}>
													<span
														style={{
															color: "white",
															fontSize: "11px",
															fontWeight: "700",
														}}>
														{r.full_name
															?.split(" ")
															.map((n) => n[0])
															.join("")
															.toUpperCase()
															.slice(0, 2)}
													</span>
												</div>
												<span
													style={{
														fontSize: "13px",
														fontWeight: "600",
														color: "#0f172a",
													}}>
													{r.full_name}
												</span>
											</div>
										</td>
										<td style={{ padding: "13px 18px" }}>
											<div style={{ fontSize: "13px", color: "#374151" }}>
												{r.email}
											</div>
											<div
												style={{
													fontSize: "11px",
													color: "#94a3b8",
													marginTop: "2px",
												}}>
												{r.mobile}
											</div>
										</td>
										<td
											style={{
												padding: "13px 18px",
												fontSize: "12px",
												color: "#64748b",
												fontFamily: "monospace",
											}}>
											{r.pan_no || "—"}
										</td>
										<td
											style={{
												padding: "13px 18px",
												fontSize: "12px",
												color: "#94a3b8",
												whiteSpace: "nowrap",
											}}>
											{new Date(r.created_at).toLocaleDateString("en-IN", {
												day: "2-digit",
												month: "short",
												year: "numeric",
											})}
										</td>
										<td style={{ padding: "13px 18px" }}>
											<StatusBadge status={r.status} />
										</td>
										<td
											style={{
												padding: "13px 18px",
												textAlign: "right",
												display: "flex",
												gap: "8px",
												justifyContent: "flex-end",
											}}>
											<button
												onClick={(event) =>
													handleDelete(r.id, r.full_name, event)
												}
												style={{
													display: "inline-flex",
													alignItems: "center",
													gap: "4px",
													padding: "6px 12px",
													background: "#fee2e2",
													color: "#dc2626",
													border: "none",
													borderRadius: "7px",
													fontSize: "12px",
													fontWeight: "600",
													cursor: "pointer",
													transition: "all 0.15s",
												}}
												onMouseEnter={(e) => {
													e.currentTarget.style.background = "#dc2626";
													e.currentTarget.style.color = "white";
												}}
												onMouseLeave={(e) => {
													e.currentTarget.style.background = "#fee2e2";
													e.currentTarget.style.color = "#dc2626";
												}}>
												<Trash2 size={13} />
											</button>
											<button
												onClick={() => navigate(`/admin/referrers/${r.id}`)}
												style={{
													display: "inline-flex",
													alignItems: "center",
													gap: "4px",
													padding: "6px 12px",
													background: "#f1f5f9",
													color: "#475569",
													border: "none",
													borderRadius: "7px",
													fontSize: "12px",
													fontWeight: "600",
													cursor: "pointer",
													transition: "all 0.15s",
												}}
												onMouseEnter={(e) => {
													e.currentTarget.style.background = "#0f172a";
													e.currentTarget.style.color = "white";
												}}
												onMouseLeave={(e) => {
													e.currentTarget.style.background = "#f1f5f9";
													e.currentTarget.style.color = "#475569";
												}}>
												Review <ChevronRight size={13} />
											</button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
			</div>
			<style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
		</div>
	);
};

export default AdminReferrers;
