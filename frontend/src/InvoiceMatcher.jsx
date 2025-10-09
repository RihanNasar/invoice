import React, { useState, useEffect } from "react";
import {
  Upload,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader,
  FileText,
  Package,
  DollarSign,
  Building2,
  Sparkles,
  X,
  Plus,
  Download,
  Clock,
  TrendingUp,
  AlertTriangle,
  Info,
} from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

const InvoicePOMatcher = () => {
  const [invoiceFiles, setInvoiceFiles] = useState([]);
  const [poFiles, setPOFiles] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [useGeminiOCR, setUseGeminiOCR] = useState(false); // Toggle for PDF extraction method

  const API_BASE_URL = "http://localhost:8000/api";

  // Fetch current OCR method on component mount
  useEffect(() => {
    const fetchOCRMethod = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/pdf-method`);
        if (response.ok) {
          const data = await response.json();
          setUseGeminiOCR(data.use_gemini_ocr);
        }
      } catch (err) {
        console.error("Error fetching OCR method:", err);
      }
    };
    fetchOCRMethod();
  }, []);

  const handleFileUpload = (e, type) => {
    const files = Array.from(e.target.files);
    if (type === "invoice") {
      setInvoiceFiles([...invoiceFiles, ...files]);
    } else {
      setPOFiles([...poFiles, ...files]);
    }
    setError(null);
  };

  const removeFile = (index, type) => {
    if (type === "invoice") {
      setInvoiceFiles(invoiceFiles.filter((_, i) => i !== index));
    } else {
      setPOFiles(poFiles.filter((_, i) => i !== index));
    }
  };

  const processDocuments = async () => {
    if (invoiceFiles.length === 0 || poFiles.length === 0) return;

    setProcessing(true);
    setError(null);

    try {
      const formData = new FormData();
      invoiceFiles.forEach((file) => formData.append("invoices", file));
      poFiles.forEach((file) => formData.append("pos", file));

      const response = await fetch(`${API_BASE_URL}/smart-match-and-compare`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Processing failed");
      }

      const data = await response.json();
      console.log("📊 API Response:", data);
      console.log("📦 First match validation:", data.matches?.[0]?.validation);
      console.log(
        "✓ Matched items:",
        data.matches?.[0]?.validation?.matched_items
      );
      console.log(
        "✗ Mismatched items:",
        data.matches?.[0]?.validation?.mismatched_items
      );
      setResults(data);
    } catch (err) {
      console.error("Error:", err);
      setError(err.message || "Failed to process documents");
    } finally {
      setProcessing(false);
    }
  };

  const resetForm = () => {
    setInvoiceFiles([]);
    setPOFiles([]);
    setResults(null);
    setError(null);
  };

  const toggleOCRMethod = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/toggle-pdf-method`, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to toggle OCR method");
      }

      const data = await response.json();
      setUseGeminiOCR(data.current_method === "Gemini OCR");
      console.log("✓ OCR Method toggled:", data.current_method);
    } catch (err) {
      console.error("Error toggling OCR method:", err);
    }
  };

  const exportToPDF = () => {
    if (!results) return;

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    // Color Palette - Minimalistic
    const colors = {
      primary: "#8b5cf6",
      secondary: "#a78bfa",
      success: "#10b981",
      warning: "#f59e0b",
      error: "#ef4444",
      dark: "#1a1a2e",
      gray: "#6b7280",
      lightGray: "#e5e7eb",
      white: "#ffffff",
    };

    let yPos = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const contentWidth = pageWidth - 2 * margin;

    // Header - Minimalistic
    doc.setFillColor(colors.primary);
    doc.rect(0, 0, pageWidth, 45, "F");

    doc.setTextColor(colors.white);
    doc.setFontSize(32);
    doc.setFont("helvetica", "bold");
    doc.text("MatchWise", margin, 25);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Invoice Validation Report", margin, 33);
    doc.setFontSize(8);
    doc.text(
      new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      margin,
      38
    );

    yPos = 55;

    // Summary Cards - Clean Grid
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(colors.dark);
    doc.text("Summary", margin, yPos);

    yPos += 8;

    const cardWidth = (contentWidth - 8) / 5;
    const summaryData = [
      {
        label: "Total",
        value: results.summary.total_invoices_processed,
        color: colors.primary,
      },
      {
        label: "Approved",
        value: results.summary.approved_matches,
        color: colors.success,
      },
      {
        label: "Review",
        value: results.summary.review_required,
        color: colors.warning,
      },
      {
        label: "Unmatched",
        value: results.summary.unmatched_invoices,
        color: colors.error,
      },
      {
        label: "Avg Score",
        value: results.summary.average_match_score + "%",
        color: colors.primary,
      },
    ];

    summaryData.forEach((item, idx) => {
      const x = margin + idx * (cardWidth + 2);

      // Card background
      doc.setFillColor(250, 250, 250);
      doc.roundedRect(x, yPos, cardWidth, 20, 2, 2, "F");

      // Border accent
      doc.setDrawColor(item.color);
      doc.setLineWidth(0.5);
      doc.line(x, yPos, x + cardWidth, yPos);

      // Value
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(item.color);
      doc.text(String(item.value), x + cardWidth / 2, yPos + 10, {
        align: "center",
      });

      // Label
      doc.setFontSize(7);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(colors.gray);
      doc.text(item.label.toUpperCase(), x + cardWidth / 2, yPos + 16, {
        align: "center",
      });
    });

    yPos += 30;

    // Matches Section
    if (results.matches && results.matches.length > 0) {
      results.matches.forEach((match, idx) => {
        // Start each match on a new page (except the first one)
        if (idx > 0) {
          doc.addPage();
          yPos = 20;
        }

        // Match Card
        const statusColor =
          match.validation.status === "approved"
            ? colors.success
            : match.validation.status === "needs_review"
            ? colors.warning
            : colors.error;

        // Card header with status
        doc.setFillColor(statusColor);
        doc.rect(margin, yPos, contentWidth, 8, "F");

        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(colors.white);
        const statusText =
          match.validation.status === "approved"
            ? "✓ APPROVED"
            : match.validation.status === "needs_review"
            ? "⚠ REVIEW REQUIRED"
            : "✗ REJECTED";
        doc.text(statusText, margin + 3, yPos + 5.5);

        // Match score on right
        doc.setFontSize(8);
        doc.text(
          `Match: ${match.match_score}%`,
          pageWidth - margin - 3,
          yPos + 5.5,
          { align: "right" }
        );

        yPos += 10;

        // Document comparison
        doc.setFillColor(colors.white);
        doc.setDrawColor(colors.lightGray);
        doc.setLineWidth(0.3);
        doc.roundedRect(margin, yPos, contentWidth, 30, 1, 1, "FD");

        const colWidth = contentWidth / 2 - 2;

        // Invoice side
        doc.setFontSize(7);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(colors.gray);
        doc.text("INVOICE", margin + 3, yPos + 5);

        doc.setFontSize(11);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(colors.dark);
        doc.text(match.invoice.document_number || "N/A", margin + 3, yPos + 11);

        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(colors.gray);
        doc.text(match.invoice.vendor_name || "N/A", margin + 3, yPos + 17);

        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(colors.primary);
        doc.text(`$${match.invoice.total.toFixed(2)}`, margin + 3, yPos + 25);

        // Divider line
        doc.setDrawColor(colors.lightGray);
        doc.line(
          margin + contentWidth / 2,
          yPos + 2,
          margin + contentWidth / 2,
          yPos + 28
        );

        // PO side
        doc.setFontSize(7);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(colors.gray);
        doc.text("PURCHASE ORDER", margin + contentWidth / 2 + 3, yPos + 5);

        doc.setFontSize(11);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(colors.dark);
        doc.text(
          match.matched_po.document_number || "N/A",
          margin + contentWidth / 2 + 3,
          yPos + 11
        );

        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(colors.gray);
        doc.text(
          match.matched_po.vendor_name || "N/A",
          margin + contentWidth / 2 + 3,
          yPos + 17
        );

        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(colors.primary);
        doc.text(
          `$${match.matched_po.total.toFixed(2)}`,
          margin + contentWidth / 2 + 3,
          yPos + 25
        );

        yPos += 35;

        // Validation badges
        const badgeWidth = (contentWidth - 4) / 3;
        const validations = [
          {
            label: "Vendor",
            pass: match.validation.vendor_match,
            detail: `${match.validation.vendor_similarity}% similar`,
          },
          {
            label: "Amount",
            pass: match.validation.total_match,
            detail: match.validation.total_match
              ? "Exact"
              : `±$${Math.abs(match.validation.total_difference).toFixed(2)}`,
          },
          {
            label: "Items",
            pass: match.validation.items_match,
            detail: `${match.validation.matched_items_count} matched`,
          },
        ];

        validations.forEach((val, idx) => {
          const x = margin + idx * (badgeWidth + 2);
          const badgeColor = val.pass ? colors.success : colors.error;

          // Background color - use RGB values
          if (val.pass) {
            doc.setFillColor(240, 253, 244); // Light green
          } else {
            doc.setFillColor(254, 242, 242); // Light red
          }
          doc.setDrawColor(badgeColor);
          doc.setLineWidth(0.3);
          doc.roundedRect(x, yPos, badgeWidth, 16, 1, 1, "FD");

          // Label
          doc.setFontSize(7);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(colors.gray);
          doc.text(val.label.toUpperCase(), x + badgeWidth / 2, yPos + 5, {
            align: "center",
          });

          // Status icon
          doc.setFontSize(9);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(badgeColor);
          doc.text(val.pass ? "✓" : "✗", x + badgeWidth / 2, yPos + 10, {
            align: "center",
          });

          // Detail text
          doc.setFontSize(6);
          doc.setFont("helvetica", "normal");
          doc.setTextColor(colors.gray);
          doc.text(val.detail, x + badgeWidth / 2, yPos + 14, {
            align: "center",
          });
        });

        yPos += 20;

        // Items table
        if (
          match.validation.matched_items &&
          match.validation.matched_items.length > 0
        ) {
          autoTable(doc, {
            startY: yPos,
            head: [["Item", "Qty", "Price", "Total", "Match"]],
            body: match.validation.matched_items.map((item) => [
              item.invoice_item.name || "N/A",
              item.invoice_item.quantity || 0,
              `$${(item.invoice_item.unit_price || 0).toFixed(2)}`,
              `$${(item.invoice_item.total_price || 0).toFixed(2)}`,
              `${Math.round((item.match_score || 0) * 100)}%`,
            ]),
            margin: { left: margin, right: margin, top: 20, bottom: 20 },
            styles: {
              fontSize: 8,
              cellPadding: 3,
              lineColor: [229, 231, 235],
              lineWidth: 0.1,
            },
            headStyles: {
              fillColor: [16, 185, 129],
              textColor: [255, 255, 255],
              fontStyle: "bold",
              fontSize: 8,
              halign: "center",
            },
            alternateRowStyles: {
              fillColor: [249, 250, 251],
            },
            columnStyles: {
              0: { cellWidth: "auto" },
              1: { halign: "center", cellWidth: 20 },
              2: { halign: "right", cellWidth: 25 },
              3: { halign: "right", cellWidth: 25 },
              4: { halign: "center", cellWidth: 20 },
            },
            theme: "grid",
            tableLineColor: [16, 185, 129],
            tableLineWidth: 0.5,
          });

          yPos = doc.lastAutoTable.finalY + 5;
        }

        if (
          match.validation.mismatched_items &&
          match.validation.mismatched_items.length > 0
        ) {
          autoTable(doc, {
            startY: yPos,
            head: [["Mismatched Items", "Qty", "Price", "Total"]],
            body: match.validation.mismatched_items.map((item) => [
              item.name || "N/A",
              item.quantity || 0,
              `$${(item.unit_price || 0).toFixed(2)}`,
              `$${(item.total_price || 0).toFixed(2)}`,
            ]),
            margin: { left: margin, right: margin, top: 20, bottom: 20 },
            styles: {
              fontSize: 8,
              cellPadding: 3,
              lineColor: [229, 231, 235],
              lineWidth: 0.1,
            },
            headStyles: {
              fillColor: [239, 68, 68],
              textColor: [255, 255, 255],
              fontStyle: "bold",
              fontSize: 8,
              halign: "center",
            },
            alternateRowStyles: {
              fillColor: [254, 242, 242],
            },
            columnStyles: {
              0: { cellWidth: "auto" },
              1: { halign: "center", cellWidth: 20 },
              2: { halign: "right", cellWidth: 30 },
              3: { halign: "right", cellWidth: 30 },
            },
            theme: "grid",
            tableLineColor: [239, 68, 68],
            tableLineWidth: 0.5,
          });

          yPos = doc.lastAutoTable.finalY + 5;
        }

        yPos += 10;
      });
    }

    // Footer on last page
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(colors.gray);
      doc.text(
        `Page ${i} of ${pageCount}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 10,
        { align: "center" }
      );
      doc.text(
        "Generated by MatchWise",
        pageWidth - margin,
        doc.internal.pageSize.getHeight() - 10,
        { align: "right" }
      );
    }

    // Save the PDF
    doc.save(`MatchWise-Report-${new Date().toISOString().split("T")[0]}.pdf`);
  };

  return (
    <div
      style={{
        fontFamily: "'Poppins', sans-serif",
        minHeight: "100vh",
        width: "100%",
        background: "#0a0a0f",
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        overflow: "auto",
      }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet"
      />

      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background:
            "radial-gradient(circle at 20% 50%, rgba(120, 119, 198, 0.15), transparent 50%), radial-gradient(circle at 80% 80%, rgba(139, 92, 246, 0.15), transparent 50%)",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      <div
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: "1600px",
          margin: "0 auto",
          padding: "60px 40px",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "60px" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "12px",
              background: "rgba(139, 92, 246, 0.1)",
              border: "1px solid rgba(139, 92, 246, 0.2)",
              borderRadius: "50px",
              padding: "8px 20px",
              marginBottom: "20px",
            }}
          >
            <Sparkles size={16} color="#a78bfa" />
            <span
              style={{
                color: "#a78bfa",
                fontSize: "13px",
                fontWeight: "600",
                letterSpacing: "0.5px",
              }}
            >
              AUTOMATED SMART MATCHING
            </span>
          </div>

          <h1
            style={{
              fontSize: "56px",
              fontWeight: "800",
              margin: "0 0 16px 0",
              letterSpacing: "-2px",
            }}
          >
            <span style={{ color: "#ffffff" }}>Match</span>
            <span
              style={{
                background: "linear-gradient(135deg, #a78bfa 0%, #8b5cf6 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              Wise
            </span>
          </h1>
          <p
            style={{
              color: "#94a3b8",
              fontSize: "18px",
              fontWeight: "400",
              margin: 0,
            }}
          >
            Intelligent bulk validation with automatic matching
          </p>
        </div>

        {!results ? (
          <div
            style={{
              background: "rgba(255, 255, 255, 0.03)",
              backdropFilter: "blur(20px)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderRadius: "32px",
              padding: "60px",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.4)",
            }}
          >
            {error && (
              <div
                style={{
                  background: "rgba(239, 68, 68, 0.1)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  borderRadius: "16px",
                  padding: "20px",
                  marginBottom: "40px",
                  display: "flex",
                  alignItems: "center",
                  gap: "16px",
                }}
              >
                <AlertCircle size={24} color="#f87171" />
                <span
                  style={{
                    color: "#fca5a5",
                    fontSize: "15px",
                    fontWeight: "500",
                  }}
                >
                  {error}
                </span>
              </div>
            )}

            {/* OCR Method Toggle */}
            <div
              style={{
                background: "rgba(139, 92, 246, 0.05)",
                border: "1px solid rgba(139, 92, 246, 0.2)",
                borderRadius: "16px",
                padding: "20px 24px",
                marginBottom: "40px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "6px",
                  }}
                >
                  <Sparkles size={18} color="#a78bfa" />
                  <span
                    style={{
                      fontSize: "15px",
                      fontWeight: "700",
                      color: "#f1f5f9",
                      letterSpacing: "0.3px",
                    }}
                  >
                    PDF Extraction Method
                  </span>
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    color: "#94a3b8",
                    lineHeight: "1.5",
                  }}
                >
                  {useGeminiOCR
                    ? "🤖 Gemini OCR: Best for scanned/image PDFs (slower, more accurate)"
                    : "⚡ PyPDF2: Fast for text-based PDFs (quick, efficient)"}
                </p>
              </div>
              <div
                onClick={toggleOCRMethod}
                style={{
                  width: "56px",
                  height: "32px",
                  background: useGeminiOCR
                    ? "linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)"
                    : "rgba(148, 163, 184, 0.2)",
                  borderRadius: "16px",
                  position: "relative",
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  boxShadow: useGeminiOCR
                    ? "0 4px 12px rgba(139, 92, 246, 0.4)"
                    : "none",
                }}
              >
                <div
                  style={{
                    width: "26px",
                    height: "26px",
                    background: "white",
                    borderRadius: "50%",
                    position: "absolute",
                    top: "3px",
                    left: useGeminiOCR ? "27px" : "3px",
                    transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.2)",
                  }}
                />
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "40px",
                marginBottom: "50px",
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "16px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <FileText size={20} color="#a78bfa" />
                    <label
                      style={{
                        fontSize: "15px",
                        fontWeight: "600",
                        color: "#e2e8f0",
                        textTransform: "uppercase",
                        letterSpacing: "1px",
                      }}
                    >
                      Invoices
                    </label>
                  </div>
                  <span
                    style={{
                      fontSize: "13px",
                      color: "#64748b",
                      fontWeight: "600",
                    }}
                  >
                    {invoiceFiles.length} file
                    {invoiceFiles.length !== 1 ? "s" : ""}
                  </span>
                </div>

                <label
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "2px dashed rgba(148, 163, 184, 0.3)",
                    borderRadius: "24px",
                    padding: "40px 30px",
                    cursor: "pointer",
                    transition: "all 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
                    background: "rgba(255, 255, 255, 0.02)",
                    minHeight: "180px",
                    marginBottom: "20px",
                  }}
                >
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    multiple
                    onChange={(e) => handleFileUpload(e, "invoice")}
                    style={{ display: "none" }}
                  />
                  <Plus
                    size={36}
                    color="#8b5cf6"
                    strokeWidth={2}
                    style={{ marginBottom: "16px" }}
                  />
                  <div
                    style={{
                      fontSize: "16px",
                      fontWeight: "600",
                      color: "#cbd5e1",
                      marginBottom: "8px",
                    }}
                  >
                    Add Invoices
                  </div>
                  <div style={{ fontSize: "13px", color: "#64748b" }}>
                    Drop files or click • Unlimited files
                  </div>
                </label>

                <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                  {invoiceFiles.map((file, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "rgba(139, 92, 246, 0.08)",
                        border: "1px solid rgba(139, 92, 246, 0.2)",
                        borderRadius: "12px",
                        padding: "12px 16px",
                        marginBottom: "8px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <FileText size={18} color="#a78bfa" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: "13px",
                              fontWeight: "600",
                              color: "#f1f5f9",
                              marginBottom: "2px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {file.name}
                          </div>
                          <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                            {(file.size / 1024).toFixed(1)} KB
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => removeFile(idx, "invoice")}
                        style={{
                          background: "rgba(239, 68, 68, 0.1)",
                          border: "none",
                          borderRadius: "6px",
                          padding: "6px",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <X size={14} color="#f87171" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "16px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <Package size={20} color="#a78bfa" />
                    <label
                      style={{
                        fontSize: "15px",
                        fontWeight: "600",
                        color: "#e2e8f0",
                        textTransform: "uppercase",
                        letterSpacing: "1px",
                      }}
                    >
                      Purchase Orders
                    </label>
                  </div>
                  <span
                    style={{
                      fontSize: "13px",
                      color: "#64748b",
                      fontWeight: "600",
                    }}
                  >
                    {poFiles.length} file{poFiles.length !== 1 ? "s" : ""}
                  </span>
                </div>

                <label
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "2px dashed rgba(148, 163, 184, 0.3)",
                    borderRadius: "24px",
                    padding: "40px 30px",
                    cursor: "pointer",
                    transition: "all 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
                    background: "rgba(255, 255, 255, 0.02)",
                    minHeight: "180px",
                    marginBottom: "20px",
                  }}
                >
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    multiple
                    onChange={(e) => handleFileUpload(e, "po")}
                    style={{ display: "none" }}
                  />
                  <Plus
                    size={36}
                    color="#8b5cf6"
                    strokeWidth={2}
                    style={{ marginBottom: "16px" }}
                  />
                  <div
                    style={{
                      fontSize: "16px",
                      fontWeight: "600",
                      color: "#cbd5e1",
                      marginBottom: "8px",
                    }}
                  >
                    Add Purchase Orders
                  </div>
                  <div style={{ fontSize: "13px", color: "#64748b" }}>
                    Drop files or click • Unlimited files
                  </div>
                </label>

                <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                  {poFiles.map((file, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "rgba(139, 92, 246, 0.08)",
                        border: "1px solid rgba(139, 92, 246, 0.2)",
                        borderRadius: "12px",
                        padding: "12px 16px",
                        marginBottom: "8px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <Package size={18} color="#a78bfa" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: "13px",
                              fontWeight: "600",
                              color: "#f1f5f9",
                              marginBottom: "2px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {file.name}
                          </div>
                          <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                            {(file.size / 1024).toFixed(1)} KB
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => removeFile(idx, "po")}
                        style={{
                          background: "rgba(239, 68, 68, 0.1)",
                          border: "none",
                          borderRadius: "6px",
                          padding: "6px",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <X size={14} color="#f87171" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {processing && (
              <div
                style={{
                  background:
                    "linear-gradient(135deg, rgba(139, 92, 246, 0.1) 0%, rgba(99, 102, 241, 0.1) 100%)",
                  border: "1px solid rgba(167, 139, 250, 0.2)",
                  borderRadius: "24px",
                  padding: "40px",
                  marginBottom: "40px",
                  textAlign: "center",
                }}
              >
                <Loader
                  size={64}
                  color="#a78bfa"
                  style={{
                    animation:
                      "spin 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite",
                    margin: "0 auto 24px",
                  }}
                  strokeWidth={2}
                />
                <div
                  style={{
                    color: "#f1f5f9",
                    fontSize: "22px",
                    fontWeight: "700",
                    marginBottom: "12px",
                  }}
                >
                  Processing {invoiceFiles.length} invoice
                  {invoiceFiles.length !== 1 ? "s" : ""} and {poFiles.length} PO
                  {poFiles.length !== 1 ? "s" : ""}
                </div>
                <div
                  style={{
                    color: "#94a3b8",
                    fontSize: "15px",
                    fontWeight: "500",
                  }}
                >
                  AI is analyzing and matching documents...
                </div>
              </div>
            )}

            <button
              onClick={processDocuments}
              disabled={
                invoiceFiles.length === 0 || poFiles.length === 0 || processing
              }
              style={{
                width: "100%",
                padding: "22px",
                background:
                  invoiceFiles.length > 0 && poFiles.length > 0 && !processing
                    ? "linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)"
                    : "rgba(148, 163, 184, 0.1)",
                color:
                  invoiceFiles.length > 0 && poFiles.length > 0 && !processing
                    ? "white"
                    : "#475569",
                border: "none",
                borderRadius: "16px",
                fontSize: "17px",
                fontWeight: "700",
                cursor:
                  invoiceFiles.length > 0 && poFiles.length > 0 && !processing
                    ? "pointer"
                    : "not-allowed",
                transition: "all 0.3s ease",
                fontFamily: "'Poppins', sans-serif",
                letterSpacing: "0.3px",
                boxShadow:
                  invoiceFiles.length > 0 && poFiles.length > 0 && !processing
                    ? "0 10px 40px rgba(139, 92, 246, 0.3)"
                    : "none",
              }}
            >
              {processing ? "Processing..." : `Smart Match & Validate All`}
            </button>
          </div>
        ) : (
          <div>
            {/* Results Header */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.03)",
                backdropFilter: "blur(20px)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: "24px",
                padding: "32px 40px",
                marginBottom: "32px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: "32px",
                }}
              >
                <div>
                  <h2
                    style={{
                      color: "#f1f5f9",
                      fontSize: "32px",
                      fontWeight: "800",
                      margin: "0 0 12px 0",
                    }}
                  >
                    Validation Complete
                  </h2>
                  <div
                    style={{
                      display: "flex",
                      gap: "24px",
                      alignItems: "center",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <Clock size={16} color="#94a3b8" />
                      <span style={{ color: "#94a3b8", fontSize: "14px" }}>
                        {results.processing_time_seconds}s processing time
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <TrendingUp size={16} color="#a78bfa" />
                      <span
                        style={{
                          color: "#a78bfa",
                          fontSize: "14px",
                          fontWeight: "600",
                        }}
                      >
                        {results.summary.average_confidence}% avg confidence
                      </span>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "12px" }}>
                  <button
                    onClick={exportToPDF}
                    style={{
                      padding: "14px 24px",
                      background: "rgba(139, 92, 246, 0.1)",
                      border: "1px solid rgba(139, 92, 246, 0.3)",
                      color: "#a78bfa",
                      borderRadius: "12px",
                      fontSize: "14px",
                      fontWeight: "600",
                      cursor: "pointer",
                      fontFamily: "'Poppins', sans-serif",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <Download size={16} />
                    Export PDF
                  </button>
                  <button
                    onClick={resetForm}
                    style={{
                      padding: "14px 24px",
                      background: "rgba(255, 255, 255, 0.03)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      color: "#cbd5e1",
                      borderRadius: "12px",
                      fontSize: "14px",
                      fontWeight: "600",
                      cursor: "pointer",
                      fontFamily: "'Poppins', sans-serif",
                    }}
                  >
                    New Validation
                  </button>
                </div>
              </div>

              {/* Summary Stats */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(5, 1fr)",
                  gap: "20px",
                }}
              >
                <div
                  style={{
                    background: "rgba(139, 92, 246, 0.1)",
                    border: "1px solid rgba(139, 92, 246, 0.2)",
                    borderRadius: "16px",
                    padding: "20px",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontSize: "32px",
                      fontWeight: "800",
                      color: "#a78bfa",
                      marginBottom: "8px",
                    }}
                  >
                    {results.summary.total_invoices_processed}
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#94a3b8",
                      fontWeight: "600",
                      textTransform: "uppercase",
                    }}
                  >
                    Invoices
                  </div>
                </div>

                <div
                  style={{
                    background: "rgba(16, 185, 129, 0.1)",
                    border: "1px solid rgba(16, 185, 129, 0.2)",
                    borderRadius: "16px",
                    padding: "20px",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontSize: "32px",
                      fontWeight: "800",
                      color: "#34d399",
                      marginBottom: "8px",
                    }}
                  >
                    {results.summary.approved_matches}
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#94a3b8",
                      fontWeight: "600",
                      textTransform: "uppercase",
                    }}
                  >
                    Approved
                  </div>
                </div>

                <div
                  style={{
                    background: "rgba(245, 158, 11, 0.1)",
                    border: "1px solid rgba(245, 158, 11, 0.2)",
                    borderRadius: "16px",
                    padding: "20px",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontSize: "32px",
                      fontWeight: "800",
                      color: "#fbbf24",
                      marginBottom: "8px",
                    }}
                  >
                    {results.summary.review_required}
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#94a3b8",
                      fontWeight: "600",
                      textTransform: "uppercase",
                    }}
                  >
                    Review
                  </div>
                </div>

                <div
                  style={{
                    background: "rgba(239, 68, 68, 0.1)",
                    border: "1px solid rgba(239, 68, 68, 0.2)",
                    borderRadius: "16px",
                    padding: "20px",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontSize: "32px",
                      fontWeight: "800",
                      color: "#f87171",
                      marginBottom: "8px",
                    }}
                  >
                    {results.summary.unmatched_invoices}
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#94a3b8",
                      fontWeight: "600",
                      textTransform: "uppercase",
                    }}
                  >
                    Unmatched
                  </div>
                </div>

                <div
                  style={{
                    background: "rgba(167, 139, 250, 0.1)",
                    border: "1px solid rgba(167, 139, 250, 0.2)",
                    borderRadius: "16px",
                    padding: "20px",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontSize: "32px",
                      fontWeight: "800",
                      color: "#a78bfa",
                      marginBottom: "8px",
                    }}
                  >
                    {results.summary.average_match_score}%
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#94a3b8",
                      fontWeight: "600",
                      textTransform: "uppercase",
                    }}
                  >
                    Match Score
                  </div>
                </div>
              </div>
            </div>

            {/* Matched Results */}
            {results.matches.length > 0 && (
              <div style={{ marginBottom: "32px" }}>
                <h3
                  style={{
                    color: "#e2e8f0",
                    fontSize: "20px",
                    fontWeight: "700",
                    marginBottom: "20px",
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <CheckCircle size={24} color="#34d399" />
                  Matched Documents ({results.matches.length})
                </h3>

                <div style={{ display: "grid", gap: "20px" }}>
                  {results.matches.map((match, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "rgba(255, 255, 255, 0.03)",
                        backdropFilter: "blur(20px)",
                        border:
                          match.validation.status === "approved"
                            ? "2px solid rgba(16, 185, 129, 0.4)"
                            : "2px solid rgba(245, 158, 11, 0.4)",
                        borderRadius: "20px",
                        padding: "28px",
                        boxShadow: "0 10px 40px rgba(0, 0, 0, 0.3)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          gap: "24px",
                          marginBottom: "24px",
                        }}
                      >
                        <div
                          style={{
                            width: "72px",
                            height: "72px",
                            borderRadius: "50%",
                            background:
                              match.validation.status === "approved"
                                ? "linear-gradient(135deg, #10b981 0%, #059669 100%)"
                                : "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                            boxShadow:
                              match.validation.status === "approved"
                                ? "0 10px 30px rgba(16, 185, 129, 0.3)"
                                : "0 10px 30px rgba(245, 158, 11, 0.3)",
                          }}
                        >
                          {match.validation.status === "approved" ? (
                            <CheckCircle
                              size={36}
                              color="white"
                              strokeWidth={2.5}
                            />
                          ) : (
                            <AlertTriangle
                              size={36}
                              color="white"
                              strokeWidth={2.5}
                            />
                          )}
                        </div>

                        <div style={{ flex: 1 }}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-start",
                              marginBottom: "12px",
                            }}
                          >
                            <div>
                              <h4
                                style={{
                                  color:
                                    match.validation.status === "approved"
                                      ? "#34d399"
                                      : "#fbbf24",
                                  fontSize: "24px",
                                  fontWeight: "800",
                                  margin: "0 0 8px 0",
                                }}
                              >
                                {match.validation.status === "approved"
                                  ? "✓ Match Approved"
                                  : "⚠ Review Required"}
                              </h4>
                              <p
                                style={{
                                  color: "#94a3b8",
                                  fontSize: "13px",
                                  margin: 0,
                                }}
                              >
                                Match Score: {match.match_score}%
                              </p>
                            </div>
                            <div
                              style={{
                                background: "rgba(167, 139, 250, 0.15)",
                                border: "1px solid rgba(167, 139, 250, 0.3)",
                                borderRadius: "12px",
                                padding: "12px 20px",
                                textAlign: "center",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: "28px",
                                  fontWeight: "800",
                                  color: "#a78bfa",
                                  marginBottom: "4px",
                                }}
                              >
                                {match.validation.confidence}%
                              </div>
                              <div
                                style={{
                                  fontSize: "10px",
                                  color: "#64748b",
                                  fontWeight: "600",
                                }}
                              >
                                CONFIDENCE
                              </div>
                            </div>
                          </div>

                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 1fr",
                              gap: "16px",
                              marginBottom: "20px",
                            }}
                          >
                            <div
                              style={{
                                background: "rgba(139, 92, 246, 0.08)",
                                border: "1px solid rgba(139, 92, 246, 0.2)",
                                borderRadius: "12px",
                                padding: "16px",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "8px",
                                  marginBottom: "10px",
                                }}
                              >
                                <FileText size={16} color="#a78bfa" />
                                <span
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: "700",
                                    color: "#94a3b8",
                                    textTransform: "uppercase",
                                  }}
                                >
                                  Invoice
                                </span>
                              </div>
                              <div
                                style={{
                                  fontSize: "15px",
                                  fontWeight: "700",
                                  color: "#f1f5f9",
                                  marginBottom: "4px",
                                }}
                              >
                                {match.invoice.document_number}
                              </div>
                              <div
                                style={{
                                  fontSize: "13px",
                                  color: "#cbd5e1",
                                  marginBottom: "8px",
                                }}
                              >
                                {match.invoice.vendor_name}
                              </div>
                              <div
                                style={{
                                  fontSize: "18px",
                                  fontWeight: "700",
                                  color: "#a78bfa",
                                }}
                              >
                                ${match.invoice.total.toFixed(2)}
                              </div>
                            </div>

                            <div
                              style={{
                                background: "rgba(139, 92, 246, 0.08)",
                                border: "1px solid rgba(139, 92, 246, 0.2)",
                                borderRadius: "12px",
                                padding: "16px",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "8px",
                                  marginBottom: "10px",
                                }}
                              >
                                <Package size={16} color="#a78bfa" />
                                <span
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: "700",
                                    color: "#94a3b8",
                                    textTransform: "uppercase",
                                  }}
                                >
                                  Purchase Order
                                </span>
                              </div>
                              <div
                                style={{
                                  fontSize: "15px",
                                  fontWeight: "700",
                                  color: "#f1f5f9",
                                  marginBottom: "4px",
                                }}
                              >
                                {match.matched_po.document_number}
                              </div>
                              <div
                                style={{
                                  fontSize: "13px",
                                  color: "#cbd5e1",
                                  marginBottom: "8px",
                                }}
                              >
                                {match.matched_po.vendor_name}
                              </div>
                              <div
                                style={{
                                  fontSize: "18px",
                                  fontWeight: "700",
                                  color: "#a78bfa",
                                }}
                              >
                                ${match.matched_po.total.toFixed(2)}
                              </div>
                            </div>
                          </div>

                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(3, 1fr)",
                              gap: "12px",
                              marginBottom: "16px",
                            }}
                          >
                            <div
                              style={{
                                background: match.validation.vendor_match
                                  ? "rgba(16, 185, 129, 0.1)"
                                  : "rgba(239, 68, 68, 0.1)",
                                border: match.validation.vendor_match
                                  ? "1px solid rgba(16, 185, 129, 0.3)"
                                  : "1px solid rgba(239, 68, 68, 0.3)",
                                borderRadius: "10px",
                                padding: "14px",
                                textAlign: "center",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "6px",
                                  marginBottom: "8px",
                                }}
                              >
                                <Building2
                                  size={16}
                                  color={
                                    match.validation.vendor_match
                                      ? "#34d399"
                                      : "#f87171"
                                  }
                                />
                                <span
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: "700",
                                    color: "#94a3b8",
                                    textTransform: "uppercase",
                                  }}
                                >
                                  Vendor
                                </span>
                              </div>
                              <div
                                style={{
                                  fontSize: "13px",
                                  fontWeight: "700",
                                  color: match.validation.vendor_match
                                    ? "#34d399"
                                    : "#f87171",
                                }}
                              >
                                {match.validation.vendor_match
                                  ? "✓ MATCH"
                                  : "✗ MISMATCH"}
                              </div>
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "#64748b",
                                  marginTop: "4px",
                                }}
                              >
                                {match.validation.vendor_similarity}% similar
                              </div>
                            </div>

                            <div
                              style={{
                                background: match.validation.total_match
                                  ? "rgba(16, 185, 129, 0.1)"
                                  : "rgba(239, 68, 68, 0.1)",
                                border: match.validation.total_match
                                  ? "1px solid rgba(16, 185, 129, 0.3)"
                                  : "1px solid rgba(239, 68, 68, 0.3)",
                                borderRadius: "10px",
                                padding: "14px",
                                textAlign: "center",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "6px",
                                  marginBottom: "8px",
                                }}
                              >
                                <DollarSign
                                  size={16}
                                  color={
                                    match.validation.total_match
                                      ? "#34d399"
                                      : "#f87171"
                                  }
                                />
                                <span
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: "700",
                                    color: "#94a3b8",
                                    textTransform: "uppercase",
                                  }}
                                >
                                  Amount
                                </span>
                              </div>
                              <div
                                style={{
                                  fontSize: "13px",
                                  fontWeight: "700",
                                  color: match.validation.total_match
                                    ? "#34d399"
                                    : "#f87171",
                                }}
                              >
                                {match.validation.total_match
                                  ? "✓ MATCH"
                                  : "✗ DIFFERENCE"}
                              </div>
                              {!match.validation.total_match && (
                                <div
                                  style={{
                                    fontSize: "11px",
                                    color: "#f87171",
                                    marginTop: "4px",
                                    fontWeight: "600",
                                  }}
                                >
                                  $
                                  {match.validation.total_difference.toFixed(2)}{" "}
                                  (
                                  {
                                    match.validation
                                      .amount_difference_percentage
                                  }
                                  %)
                                </div>
                              )}
                            </div>

                            <div
                              style={{
                                background: match.validation.items_match
                                  ? "rgba(16, 185, 129, 0.1)"
                                  : "rgba(233, 129, 10, 0.373)",
                                border: match.validation.items_match
                                  ? "1px solid rgba(16, 185, 129, 0.3)"
                                  : "1px solid rgba(239, 68, 68, 0.3)",
                                borderRadius: "10px",
                                padding: "14px",
                                textAlign: "center",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "6px",
                                  marginBottom: "8px",
                                }}
                              >
                                <Package
                                  size={16}
                                  color={
                                    match.validation.items_match
                                      ? "#34d399"
                                      : "#f87171"
                                  }
                                />
                                <span
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: "700",
                                    color: "#94a3b8",
                                    textTransform: "uppercase",
                                  }}
                                >
                                  Items
                                </span>
                              </div>
                              <div
                                style={{
                                  fontSize: "13px",
                                  fontWeight: "700",
                                  color: match.validation.items_match
                                    ? "#34d399"
                                    : "#f87171",
                                }}
                              >
                                {match.validation.items_match
                                  ? "✓ MATCH"
                                  : "⚠ CHECK"}
                              </div>
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "#64748b",
                                  marginTop: "4px",
                                }}
                              >
                                {match.validation.matched_items_count} matched
                              </div>
                            </div>
                          </div>

                          {/* Item-Level Details - Matched Items */}
                          {match.validation.matched_items &&
                            match.validation.matched_items.length > 0 && (
                              <div
                                style={{
                                  background: "rgba(16, 185, 129, 0.05)",
                                  border: "1px solid rgba(16, 185, 129, 0.2)",
                                  borderRadius: "12px",
                                  padding: "20px",
                                  marginBottom: "16px",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    marginBottom: "16px",
                                  }}
                                >
                                  <CheckCircle size={16} color="#34d399" />
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      fontWeight: "700",
                                      color: "#34d399",
                                      textTransform: "uppercase",
                                    }}
                                  >
                                    ✓ Matched Items (
                                    {match.validation.matched_items.length})
                                  </span>
                                </div>

                                {/* Matched Items Table Header */}
                                <div
                                  style={{
                                    display: "grid",
                                    gridTemplateColumns: "2fr 1fr 1fr 1fr 80px",
                                    gap: "12px",
                                    padding: "12px 16px",
                                    background: "rgba(16, 185, 129, 0.1)",
                                    borderRadius: "8px",
                                    marginBottom: "8px",
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                    }}
                                  >
                                    Item Name
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                      textAlign: "right",
                                    }}
                                  >
                                    Quantity
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                      textAlign: "right",
                                    }}
                                  >
                                    Unit Price
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                      textAlign: "right",
                                    }}
                                  >
                                    Total
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                      textAlign: "center",
                                    }}
                                  >
                                    Match
                                  </div>
                                </div>

                                {/* Matched Items Rows */}
                                {match.validation.matched_items.map(
                                  (matchedItem, itemIdx) => {
                                    const invItem = matchedItem.invoice_item;
                                    const matchScore =
                                      matchedItem.match_score || 0;

                                    return (
                                      <div
                                        key={itemIdx}
                                        style={{
                                          display: "grid",
                                          gridTemplateColumns:
                                            "2fr 1fr 1fr 1fr 80px",
                                          gap: "12px",
                                          padding: "12px 16px",
                                          background:
                                            "rgba(16, 185, 129, 0.05)",
                                          borderRadius: "8px",
                                          marginBottom: "6px",
                                          borderLeft: "3px solid #10b981",
                                        }}
                                      >
                                        <div
                                          style={{
                                            fontSize: "13px",
                                            color: "#f1f5f9",
                                            fontWeight: "500",
                                          }}
                                        >
                                          {invItem.name || "N/A"}
                                        </div>
                                        <div
                                          style={{
                                            fontSize: "13px",
                                            color: "#cbd5e1",
                                            textAlign: "right",
                                          }}
                                        >
                                          {invItem.quantity || 0}
                                        </div>
                                        <div
                                          style={{
                                            fontSize: "13px",
                                            color: "#34d399",
                                            textAlign: "right",
                                          }}
                                        >
                                          $
                                          {(invItem.unit_price || 0).toFixed(2)}
                                        </div>
                                        <div
                                          style={{
                                            fontSize: "13px",
                                            color: "#10b981",
                                            fontWeight: "700",
                                            textAlign: "right",
                                          }}
                                        >
                                          $
                                          {(invItem.total_price || 0).toFixed(
                                            2
                                          )}
                                        </div>
                                        <div
                                          style={{
                                            fontSize: "11px",
                                            color: "#10b981",
                                            fontWeight: "700",
                                            textAlign: "center",
                                          }}
                                        >
                                          {Math.round(matchScore * 100)}%
                                        </div>
                                      </div>
                                    );
                                  }
                                )}
                              </div>
                            )}

                          {/* Item-Level Details - Mismatched Items */}
                          {match.validation.mismatched_items &&
                            match.validation.mismatched_items.length > 0 && (
                              <div
                                style={{
                                  background: "rgba(239, 68, 68, 0.05)",
                                  border: "1px solid rgba(239, 68, 68, 0.2)",
                                  borderRadius: "12px",
                                  padding: "20px",
                                  marginBottom: "16px",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    marginBottom: "16px",
                                  }}
                                >
                                  <XCircle size={16} color="#f87171" />
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      fontWeight: "700",
                                      color: "#f87171",
                                      textTransform: "uppercase",
                                    }}
                                  >
                                    ✗ Mismatched Items (
                                    {match.validation.mismatched_items.length})
                                  </span>
                                </div>

                                {/* Mismatched Items Table Header */}
                                <div
                                  style={{
                                    display: "grid",
                                    gridTemplateColumns: "2fr 1fr 1fr 1fr",
                                    gap: "12px",
                                    padding: "12px 16px",
                                    background: "rgba(239, 68, 68, 0.1)",
                                    borderRadius: "8px",
                                    marginBottom: "8px",
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                    }}
                                  >
                                    Item Name
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                      textAlign: "right",
                                    }}
                                  >
                                    Quantity
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                      textAlign: "right",
                                    }}
                                  >
                                    Unit Price
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                      textAlign: "right",
                                    }}
                                  >
                                    Total
                                  </div>
                                </div>

                                {/* Mismatched Items Rows */}
                                {match.validation.mismatched_items.map(
                                  (item, itemIdx) => (
                                    <div
                                      key={itemIdx}
                                      style={{
                                        display: "grid",
                                        gridTemplateColumns: "2fr 1fr 1fr 1fr",
                                        gap: "12px",
                                        padding: "12px 16px",
                                        background: "rgba(239, 68, 68, 0.05)",
                                        borderRadius: "8px",
                                        marginBottom: "6px",
                                        borderLeft: "3px solid #ef4444",
                                      }}
                                    >
                                      <div
                                        style={{
                                          fontSize: "13px",
                                          color: "#f1f5f9",
                                          fontWeight: "500",
                                        }}
                                      >
                                        {item.name || "N/A"}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: "13px",
                                          color: "#cbd5e1",
                                          textAlign: "right",
                                        }}
                                      >
                                        {item.quantity || 0}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: "13px",
                                          color: "#f87171",
                                          textAlign: "right",
                                        }}
                                      >
                                        ${(item.unit_price || 0).toFixed(2)}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: "13px",
                                          color: "#ef4444",
                                          fontWeight: "700",
                                          textAlign: "right",
                                        }}
                                      >
                                        ${(item.total_price || 0).toFixed(2)}
                                      </div>
                                    </div>
                                  )
                                )}

                                <div
                                  style={{
                                    marginTop: "12px",
                                    paddingTop: "12px",
                                    borderTop:
                                      "1px solid rgba(239, 68, 68, 0.2)",
                                    fontSize: "12px",
                                    color: "#fca5a5",
                                    fontStyle: "italic",
                                  }}
                                >
                                  ⚠ These items were not found in the matching
                                  Purchase Order
                                </div>
                              </div>
                            )}

                          {/* Show all items if no match/mismatch data available */}
                          {(!match.validation.matched_items ||
                            match.validation.matched_items.length === 0) &&
                            (!match.validation.mismatched_items ||
                              match.validation.mismatched_items.length === 0) &&
                            match.invoice.data &&
                            match.invoice.data.items &&
                            match.invoice.data.items.length > 0 && (
                              <div
                                style={{
                                  background: "rgba(139, 92, 246, 0.05)",
                                  border: "1px solid rgba(139, 92, 246, 0.15)",
                                  borderRadius: "12px",
                                  padding: "20px",
                                  marginBottom: "16px",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    marginBottom: "16px",
                                  }}
                                >
                                  <Package size={16} color="#a78bfa" />
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      fontWeight: "700",
                                      color: "#a78bfa",
                                      textTransform: "uppercase",
                                    }}
                                  >
                                    All Invoice Items (
                                    {match.invoice.data.items.length})
                                  </span>
                                </div>

                                {/* Items Table Header */}
                                <div
                                  style={{
                                    display: "grid",
                                    gridTemplateColumns: "2fr 1fr 1fr 1fr",
                                    gap: "12px",
                                    padding: "12px 16px",
                                    background: "rgba(139, 92, 246, 0.1)",
                                    borderRadius: "8px",
                                    marginBottom: "8px",
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                    }}
                                  >
                                    Item Name
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                      textAlign: "right",
                                    }}
                                  >
                                    Quantity
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                      textAlign: "right",
                                    }}
                                  >
                                    Unit Price
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: "700",
                                      color: "#94a3b8",
                                      textTransform: "uppercase",
                                      textAlign: "right",
                                    }}
                                  >
                                    Total
                                  </div>
                                </div>

                                {/* Items Rows */}
                                {match.invoice.data.items.map(
                                  (item, itemIdx) => (
                                    <div
                                      key={itemIdx}
                                      style={{
                                        display: "grid",
                                        gridTemplateColumns: "2fr 1fr 1fr 1fr",
                                        gap: "12px",
                                        padding: "12px 16px",
                                        background: "rgba(255, 255, 255, 0.02)",
                                        borderRadius: "8px",
                                        marginBottom: "6px",
                                        borderLeft:
                                          "3px solid rgba(139, 92, 246, 0.3)",
                                      }}
                                    >
                                      <div
                                        style={{
                                          fontSize: "13px",
                                          color: "#f1f5f9",
                                          fontWeight: "500",
                                        }}
                                      >
                                        {item.name || "N/A"}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: "13px",
                                          color: "#cbd5e1",
                                          textAlign: "right",
                                        }}
                                      >
                                        {item.quantity || 0}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: "13px",
                                          color: "#a78bfa",
                                          textAlign: "right",
                                        }}
                                      >
                                        ${(item.unit_price || 0).toFixed(2)}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: "13px",
                                          color: "#8b5cf6",
                                          fontWeight: "700",
                                          textAlign: "right",
                                        }}
                                      >
                                        ${(item.total_price || 0).toFixed(2)}
                                      </div>
                                    </div>
                                  )
                                )}

                                {/* Items Summary */}
                                <div
                                  style={{
                                    marginTop: "12px",
                                    paddingTop: "12px",
                                    borderTop:
                                      "1px solid rgba(139, 92, 246, 0.2)",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#94a3b8",
                                    }}
                                  >
                                    Total Items:{" "}
                                    {match.invoice.data.items.length}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "16px",
                                      fontWeight: "700",
                                      color: "#a78bfa",
                                    }}
                                  >
                                    Subtotal: $
                                    {(
                                      match.invoice.data.subtotal ||
                                      match.invoice.total
                                    ).toFixed(2)}
                                  </div>
                                </div>
                              </div>
                            )}

                          {match.validation.issues &&
                            match.validation.issues.length > 0 && (
                              <div
                                style={{
                                  background: "rgba(245, 158, 11, 0.1)",
                                  border: "1px solid rgba(245, 158, 11, 0.2)",
                                  borderRadius: "12px",
                                  padding: "16px",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    marginBottom: "10px",
                                  }}
                                >
                                  <Info size={16} color="#fbbf24" />
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      fontWeight: "700",
                                      color: "#fbbf24",
                                      textTransform: "uppercase",
                                    }}
                                  >
                                    Issues Detected (
                                    {match.validation.issues.length})
                                  </span>
                                </div>
                                {match.validation.issues.map(
                                  (issue, issueIdx) => (
                                    <div
                                      key={issueIdx}
                                      style={{
                                        fontSize: "13px",
                                        color: "#fcd34d",
                                        marginBottom: "6px",
                                        paddingLeft: "12px",
                                      }}
                                    >
                                      • {issue}
                                    </div>
                                  )
                                )}
                              </div>
                            )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Unmatched Invoices */}
            {results.unmatched_invoices &&
              results.unmatched_invoices.length > 0 && (
                <div>
                  <h3
                    style={{
                      color: "#e2e8f0",
                      fontSize: "20px",
                      fontWeight: "700",
                      marginBottom: "20px",
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                    }}
                  >
                    <XCircle size={24} color="#f87171" />
                    Unmatched Invoices ({results.unmatched_invoices.length})
                  </h3>

                  <div style={{ display: "grid", gap: "16px" }}>
                    {results.unmatched_invoices.map((invoice, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: "rgba(239, 68, 68, 0.05)",
                          border: "2px solid rgba(239, 68, 68, 0.3)",
                          borderRadius: "16px",
                          padding: "20px 24px",
                          display: "flex",
                          alignItems: "center",
                          gap: "20px",
                        }}
                      >
                        <div
                          style={{
                            width: "48px",
                            height: "48px",
                            borderRadius: "50%",
                            background: "rgba(239, 68, 68, 0.2)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <XCircle
                            size={24}
                            color="#f87171"
                            strokeWidth={2.5}
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <div
                            style={{
                              fontSize: "16px",
                              fontWeight: "700",
                              color: "#f1f5f9",
                              marginBottom: "6px",
                            }}
                          >
                            {invoice.document_number} • {invoice.vendor_name}
                          </div>
                          <div style={{ fontSize: "13px", color: "#94a3b8" }}>
                            Amount: ${invoice.total.toFixed(2)}
                          </div>
                        </div>
                        <div
                          style={{
                            background: "rgba(239, 68, 68, 0.1)",
                            border: "1px solid rgba(239, 68, 68, 0.2)",
                            borderRadius: "8px",
                            padding: "8px 16px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "12px",
                              color: "#fca5a5",
                              fontWeight: "600",
                            }}
                          >
                            {invoice.reason}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }
        
        body {
          background: #0a0a0f !important;
          margin: 0;
          padding: 0;
          overflow-x: hidden;
        }
        
        #root {
          background: #0a0a0f;
          min-height: 100vh;
        }

        /* Custom scrollbar */
        ::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        
        ::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 4px;
        }
        
        ::-webkit-scrollbar-thumb {
          background: rgba(139, 92, 246, 0.3);
          border-radius: 4px;
        }
        
        ::-webkit-scrollbar-thumb:hover {
          background: rgba(139, 92, 246, 0.5);
        }
      `}</style>
    </div>
  );
};

export default InvoicePOMatcher;
