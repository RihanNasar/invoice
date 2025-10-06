import React, { useState } from "react";
import {
  Upload,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader,
  FileText,
  TrendingUp,
  Package,
  DollarSign,
  Building2,
  Sparkles,
} from "lucide-react";

const InvoicePOMatcher = () => {
  const [invoiceFiles, setInvoiceFiles] = useState([]);
  const [poFiles, setPOFiles] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [step, setStep] = useState("upload");
  const [error, setError] = useState(null);

  const API_BASE_URL = "http://localhost:8000/api";

  const handleFileUpload = (e, type) => {
    const newFiles = Array.from(e.target.files);
    if (type === "invoice") {
      setInvoiceFiles((prev) => [...prev, ...newFiles]);
    } else {
      setPOFiles((prev) => [...prev, ...newFiles]);
    }
    setError(null);
  };

  const processDocuments = async () => {
    if (invoiceFiles.length === 0 || poFiles.length === 0) return;

    setProcessing(true);
    setStep("processing");
    setError(null);

    try {
      const formData = new FormData();

      invoiceFiles.forEach((file, idx) => {
        formData.append("invoices", file); // backend should use getlist("invoices")
      });

      poFiles.forEach((file, idx) => {
        formData.append("pos", file); // backend should use getlist("pos")
      });

      setStep("extracting");

      const response = await fetch(`${API_BASE_URL}/batch-validate`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Validation failed");
      }

      setStep("comparing");
      const data = await response.json();

      // Handle multiple detailed validation results
      if (data.validations && data.validations.length > 0) {
        // Transform to comprehensive multi-document format
        const transformedResult = {
          isMultiDocument: true,
          summary: {
            totalPairs: data.total_combinations || data.validations.length,
            approvedPairs: data.summary?.approved_pairs || 0,
            reviewRequiredPairs: data.summary?.review_pairs || 0,
            perfectMatches: data.summary?.perfect_matches || 0,
            vendorMismatches: data.summary?.vendor_mismatches || 0,
            amountMismatches: data.summary?.amount_mismatches || 0,
            averageConfidence:
              data.validations.length > 0
                ? Math.round(
                    data.validations.reduce(
                      (sum, v) => sum + (v.confidence || 0),
                      0
                    ) / data.validations.length
                  )
                : 0,
            processingTime: data.processing_time_seconds || 0,
          },
          validationPairs: data.validations.map((validation, index) => ({
            pairId: `pair-${index}`,
            invoice: {
              filename: validation.invoice_filename,
              number: validation.invoice_number,
              vendor: validation.invoice_vendor,
              total: validation.invoice_total,
              items: validation.invoice_data?.items || [],
            },
            po: {
              filename: validation.po_filename,
              number: validation.po_number,
              vendor: validation.po_vendor,
              total: validation.po_total,
              items: validation.po_data?.items || [],
            },
            status: validation.status,
            confidence: validation.confidence,
            vendor: {
              match: validation.vendor_match,
              status: validation.vendor_match ? "✅ MATCHED" : "❌ MISMATCH",
              invoiceVendor: validation.invoice_vendor,
              poVendor: validation.po_vendor,
              analysis: validation.vendor_match
                ? "Vendor names match perfectly"
                : "Vendor names do not match",
            },
            total: {
              match: validation.total_match,
              status: validation.total_match ? "✅ MATCHED" : "❌ MISMATCH",
              invoiceTotal: validation.invoice_total,
              poTotal: validation.po_total,
              difference: validation.amount_difference,
              percentageDiff: validation.percentage_difference,
              analysis: validation.total_match
                ? "Amounts match exactly"
                : `Price difference of $${validation.amount_difference?.toFixed(
                    2
                  )} (${validation.percentage_difference?.toFixed(1)}%)`,
            },
            items: {
              match: validation.items_match,
              status: validation.items_match
                ? "✅ VALIDATED"
                : "⚠️ NEEDS REVIEW",
              matched: validation.matched_items || [],
              mismatched: validation.mismatched_items || [],
              totalMatched: (validation.matched_items || []).length,
              totalMismatched: (validation.mismatched_items || []).length,
              matchRate:
                validation.matched_items && validation.mismatched_items
                  ? (
                      (validation.matched_items.length /
                        (validation.matched_items.length +
                          validation.mismatched_items.length)) *
                      100
                    ).toFixed(1) + "%"
                  : "N/A",
              invoiceItems: validation.invoice_data?.items || [],
              poItems: validation.po_data?.items || [],
            },
            issues: validation.issues || [],
            recommendation: validation.recommendation || "review",
          })),
        };

        setResult(transformedResult);
      } else {
        // Handle case with no results
        const transformedResult = {
          isMultiDocument: true,
          summary: {
            totalPairs: 0,
            approvedPairs: 0,
            reviewRequiredPairs: 0,
            perfectMatches: 0,
            vendorMismatches: 0,
            amountMismatches: 0,
            averageConfidence: 0,
            processingTime: data.processing_time_seconds || 0,
          },
          validationPairs: [],
          message: "No documents could be processed for validation",
        };
        setResult(transformedResult);
      }

      setStep("complete");
    } catch (err) {
      console.error("Error:", err);
      setError(err.message || "Failed to process documents. Please try again.");
      setStep("upload");
    } finally {
      setProcessing(false);
    }
  };

  const resetForm = () => {
    setInvoiceFiles([]);
    setPOFiles([]);
    setResult(null);
    setStep("upload");
    setError(null);
  };

  const removeFile = (index, type) => {
    if (type === "invoice") {
      setInvoiceFiles((prev) => prev.filter((_, i) => i !== index));
    } else {
      setPOFiles((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const exportDetailedReport = (format = "json") => {
    if (!result) return;

    const timestamp = new Date().toISOString().split("T")[0];
    const reportData = {
      reportMetadata: {
        title: "Invoice-PO Validation Report",
        generatedAt: new Date().toISOString(),
        reportDate: timestamp,
        reportId: `RPT-${Date.now()}`,
        validationType: "Invoice to Purchase Order Matching",
      },
      summary: {
        overallStatus: result.status,
        confidenceScore: result.confidence,
        documentsProcessed: {
          invoices: invoiceFiles.length,
          purchaseOrders: poFiles.length,
        },
        validationResults: {
          vendorMatch: result.vendor.match,
          totalMatch: result.total.match,
          itemsMatch: result.items.match,
          issuesFound: result.issues ? result.issues.length : 0,
        },
      },
      documentDetails: {
        invoice: {
          documentNumber: result.invoiceNumber,
          vendor: result.vendor.invoiceVendor,
          totalAmount: result.total.invoiceTotal,
          currency: "USD",
        },
        purchaseOrder: {
          documentNumber: result.poNumber,
          vendor: result.vendor.poVendor || result.vendor.invoiceVendor,
          totalAmount: result.total.poTotal,
          currency: "USD",
        },
      },
      comparisonResults: {
        vendor: {
          status: result.vendor.match ? "✅ MATCHED" : "❌ MISMATCH",
          invoiceVendor: result.vendor.invoiceVendor,
          poVendor: result.vendor.poVendor || result.vendor.invoiceVendor,
          analysis: result.vendor.match
            ? "Vendor names match perfectly"
            : "Vendor names do not match - review required",
        },
        amounts: {
          status: result.total.match ? "✅ MATCHED" : "❌ MISMATCH",
          invoiceTotal: result.total.invoiceTotal,
          poTotal: result.total.poTotal,
          difference: result.total.difference || 0,
          percentageDifference:
            result.total.invoiceTotal > 0
              ? (
                  (Math.abs(result.total.difference || 0) /
                    result.total.invoiceTotal) *
                  100
                ).toFixed(2) + "%"
              : "0%",
          analysis: result.total.match
            ? "Amounts match exactly"
            : `Price difference of $${Math.abs(
                result.total.difference || 0
              ).toFixed(2)} detected`,
        },
        lineItems: {
          status: result.items.match ? "✅ VALIDATED" : "⚠️ NEEDS REVIEW",
          itemsProcessed: result.items.matched
            ? result.items.matched.length
            : 0,
          matchedItems: result.items.matched || [],
          analysis: result.items.match
            ? "All line items validated successfully"
            : "Some line items require manual review",
        },
      },
      itemBreakdown: {
        matched: result.items.matched || [],
        mismatched: result.items.mismatched || [],
        invoiceItems: result.items.invoiceItems || [],
        poItems: result.items.poItems || [],
        totalMatched: (result.items.matched || []).length,
        totalMismatched: (result.items.mismatched || []).length,
        analysis: {
          matchRate:
            result.items.matched && result.items.mismatched
              ? (
                  (result.items.matched.length /
                    (result.items.matched.length +
                      result.items.mismatched.length)) *
                  100
                ).toFixed(1) + "%"
              : "N/A",
          criticalIssues: (result.items.mismatched || []).filter(
            (item) =>
              item.issue &&
              (item.issue.toLowerCase().includes("price") ||
                item.issue.toLowerCase().includes("amount"))
          ).length,
        },
      },
      issues: {
        count: result.issues ? result.issues.length : 0,
        details: result.issues || [],
        severity: result.issues && result.issues.length > 0 ? "HIGH" : "NONE",
      },
      recommendation: {
        action: result.status === "approved" ? "APPROVE" : "REVIEW",
        reasoning:
          result.status === "approved"
            ? "All validation checks passed. Documents match perfectly."
            : "Discrepancies found. Manual review required before approval.",
        nextSteps:
          result.status === "approved"
            ? [
                "Process payment",
                "Update accounting system",
                "Archive documents",
              ]
            : [
                "Review discrepancies",
                "Contact vendor if needed",
                "Resolve issues before approval",
              ],
      },
    };

    if (format === "json") {
      // Export as JSON
      const jsonString = JSON.stringify(reportData, null, 2);
      const blob = new Blob([jsonString], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Invoice-PO-Validation-Report-${timestamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } else if (format === "pdf") {
      // Export as PDF (HTML to PDF)
      exportToPDF(reportData);
    }
  };

  const exportToPDF = (reportData) => {
    const timestamp = new Date().toISOString().split("T")[0];

    // Create a comprehensive HTML report
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Invoice-PO Validation Report</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #333; background: #f8f9fa; }
          .container { max-width: 800px; margin: 0 auto; padding: 20px; background: white; }
          .header { text-align: center; padding: 30px 0; border-bottom: 3px solid #6366f1; margin-bottom: 30px; }
          .header h1 { font-size: 28px; color: #1f2937; margin-bottom: 10px; }
          .header p { color: #6b7280; font-size: 14px; }
          .status-banner { padding: 20px; border-radius: 12px; margin-bottom: 30px; text-align: center; }
          .status-approved { background: #d1fae5; border: 2px solid #10b981; color: #065f46; }
          .status-review { background: #fee2e2; border: 2px solid #ef4444; color: #991b1b; }
          .section { margin-bottom: 30px; }
          .section h2 { font-size: 20px; color: #1f2937; margin-bottom: 15px; border-left: 4px solid #6366f1; padding-left: 15px; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
          .card { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; }
          .card h3 { color: #374151; margin-bottom: 10px; font-size: 16px; }
          .metric { text-align: center; padding: 15px; }
          .metric .value { font-size: 24px; font-weight: bold; margin-bottom: 5px; }
          .metric .label { font-size: 12px; color: #6b7280; text-transform: uppercase; }
          .match { color: #10b981; }
          .mismatch { color: #ef4444; }
          .warning { color: #f59e0b; }
          .issue-item { background: #fef2f2; border-left: 4px solid #ef4444; padding: 12px; margin-bottom: 8px; }
          .recommendation { background: #eff6ff; border: 1px solid #3b82f6; border-radius: 8px; padding: 20px; }
          .footer { text-align: center; padding-top: 30px; border-top: 1px solid #e5e7eb; color: #6b7280; font-size: 12px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          th, td { padding: 12px; text-align: left; border-bottom: 1px solid #e5e7eb; }
          th { background: #f9fafb; font-weight: 600; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📊 Invoice-PO Validation Report</h1>
            <p>Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}</p>
            <p>Report ID: ${reportData.reportMetadata.reportId}</p>
          </div>

          <div class="status-banner ${
            reportData.summary.overallStatus === "approved"
              ? "status-approved"
              : "status-review"
          }">
            <h2>${
              reportData.summary.overallStatus === "approved"
                ? "✅ Validation Successful"
                : "⚠️ Review Required"
            }</h2>
            <p>${reportData.recommendation.reasoning}</p>
          </div>

          <div class="section">
            <h2>📋 Document Summary</h2>
            <div class="grid">
              <div class="card">
                <h3>📄 Invoice Details</h3>
                <p><strong>Number:</strong> ${
                  reportData.documentDetails.invoice.documentNumber
                }</p>
                <p><strong>Vendor:</strong> ${
                  reportData.documentDetails.invoice.vendor
                }</p>
                <p><strong>Amount:</strong> $${reportData.documentDetails.invoice.totalAmount.toFixed(
                  2
                )}</p>
              </div>
              <div class="card">
                <h3>🛒 Purchase Order Details</h3>
                <p><strong>Number:</strong> ${
                  reportData.documentDetails.purchaseOrder.documentNumber
                }</p>
                <p><strong>Vendor:</strong> ${
                  reportData.documentDetails.purchaseOrder.vendor
                }</p>
                <p><strong>Amount:</strong> $${reportData.documentDetails.purchaseOrder.totalAmount.toFixed(
                  2
                )}</p>
              </div>
            </div>
          </div>

          <div class="section">
            <h2>🎯 Validation Results</h2>
            <table>
              <thead>
                <tr>
                  <th>Validation Check</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Vendor Match</td>
                  <td class="${
                    reportData.comparisonResults.vendor.status.includes("✅")
                      ? "match"
                      : "mismatch"
                  }">
                    ${reportData.comparisonResults.vendor.status}
                  </td>
                  <td>${reportData.comparisonResults.vendor.analysis}</td>
                </tr>
                <tr>
                  <td>Amount Match</td>
                  <td class="${
                    reportData.comparisonResults.amounts.status.includes("✅")
                      ? "match"
                      : "mismatch"
                  }">
                    ${reportData.comparisonResults.amounts.status}
                  </td>
                  <td>${reportData.comparisonResults.amounts.analysis}</td>
                </tr>
                <tr>
                  <td>Line Items</td>
                  <td class="${
                    reportData.comparisonResults.lineItems.status.includes("✅")
                      ? "match"
                      : "warning"
                  }">
                    ${reportData.comparisonResults.lineItems.status}
                  </td>
                  <td>${reportData.comparisonResults.lineItems.analysis}</td>
                </tr>
              </tbody>
            </table>
          </div>

          ${
            reportData.issues.count > 0
              ? `
          <div class="section">
            <h2>⚠️ Issues Identified</h2>
            ${reportData.issues.details
              .map((issue) => `<div class="issue-item">• ${issue}</div>`)
              .join("")}
          </div>
          `
              : ""
          }

          <div class="section">
            <h2>💡 Recommendations</h2>
            <div class="recommendation">
              <h3>Recommended Action: ${reportData.recommendation.action}</h3>
              <p>${reportData.recommendation.reasoning}</p>
              <h4>Next Steps:</h4>
              <ul>
                ${reportData.recommendation.nextSteps
                  .map((step) => `<li>${step}</li>`)
                  .join("")}
              </ul>
            </div>
          </div>

          <div class="footer">
            <p>Reported generated at: ${
              reportData.reportMetadata.generatedAt
            }</p>
            <p>Confidence Score: ${
              reportData.summary.confidenceScore
            }% | Report Generated: ${reportData.reportMetadata.generatedAt}</p>
          </div>
        </div>
      </body>
      </html>
    `;

    // Create a new window and print to PDF
    const printWindow = window.open("", "_blank");
    printWindow.document.write(htmlContent);
    printWindow.document.close();

    // Wait for content to load, then trigger print
    setTimeout(() => {
      printWindow.print();
      // The print dialog will allow user to save as PDF
    }, 500);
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

      {/* Animated Background */}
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
          maxWidth: "1400px",
          margin: "0 auto",
          padding: "60px 40px",
        }}
      >
        {/* Header */}
        <div
          style={{
            textAlign: "center",
            marginBottom: "60px",
          }}
        >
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
              POWERED BY AI
            </span>
          </div>

          <h1
            style={{
              color: "#ffffff",
              fontSize: "56px",
              fontWeight: "800",
              margin: "0 0 16px 0",
              letterSpacing: "-2px",
              background: "linear-gradient(135deg, #ffffff 0%, #a78bfa 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Invoice Validator
          </h1>
          <p
            style={{
              color: "#94a3b8",
              fontSize: "18px",
              fontWeight: "400",
              margin: 0,
              maxWidth: "600px",
              marginLeft: "auto",
              marginRight: "auto",
            }}
          >
            Match invoices with purchase orders instantly using advanced AI
            technology
          </p>
        </div>

        {!result ? (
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

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "40px",
                marginBottom: "50px",
              }}
            >
              {/* Invoice Upload */}
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "16px",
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
                    Invoice Document
                  </label>
                </div>

                <label
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    border:
                      invoiceFiles.length > 0
                        ? "2px solid rgba(167, 139, 250, 0.5)"
                        : "2px dashed rgba(148, 163, 184, 0.3)",
                    borderRadius: "24px",
                    padding:
                      invoiceFiles.length > 0 ? "32px 24px" : "50px 30px",
                    cursor: "pointer",
                    transition: "all 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
                    background:
                      invoiceFiles.length > 0
                        ? "rgba(167, 139, 250, 0.05)"
                        : "rgba(255, 255, 255, 0.02)",
                    position: "relative",
                    overflow: "hidden",
                    minHeight: "280px",
                  }}
                >
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => handleFileUpload(e, "invoice")}
                    style={{ display: "none" }}
                  />

                  {invoiceFiles.length > 0 ? (
                    <>
                      <div
                        style={{
                          width: "64px",
                          height: "64px",
                          borderRadius: "16px",
                          background:
                            "linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          marginBottom: "20px",
                          boxShadow: "0 8px 32px rgba(139, 92, 246, 0.25)",
                        }}
                      >
                        <CheckCircle
                          size={32}
                          color="white"
                          strokeWidth={2.5}
                        />
                      </div>
                      <div
                        style={{
                          fontSize: "16px",
                          fontWeight: "700",
                          color: "#f1f5f9",
                          marginBottom: "8px",
                          textAlign: "center",
                        }}
                      >
                        {invoiceFiles.length} Invoice
                        {invoiceFiles.length > 1 ? "s" : ""}
                      </div>
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#a78bfa",
                          marginBottom: "20px",
                          textAlign: "center",
                          fontWeight: "600",
                        }}
                      >
                        {invoiceFiles.reduce(
                          (total, file) => total + file.size,
                          0
                        ) >
                        1024 * 1024
                          ? `${(
                              invoiceFiles.reduce(
                                (total, file) => total + file.size,
                                0
                              ) /
                              (1024 * 1024)
                            ).toFixed(1)} MB total`
                          : `${(
                              invoiceFiles.reduce(
                                (total, file) => total + file.size,
                                0
                              ) / 1024
                            ).toFixed(0)} KB total`}
                      </div>

                      {/* Show first 3 files, then summary */}
                      <div style={{ width: "100%", marginBottom: "16px" }}>
                        {invoiceFiles.slice(0, 3).map((file, index) => (
                          <div
                            key={index}
                            style={{
                              background: "rgba(167, 139, 250, 0.08)",
                              border: "1px solid rgba(167, 139, 250, 0.15)",
                              borderRadius: "12px",
                              padding: "12px 16px",
                              marginBottom: "8px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              transition: "all 0.2s ease",
                            }}
                          >
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: "13px",
                                  fontWeight: "600",
                                  color: "#e2e8f0",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                  marginBottom: "2px",
                                }}
                              >
                                {file.name}
                              </div>
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "#a78bfa",
                                  fontWeight: "500",
                                }}
                              >
                                {(file.size / 1024).toFixed(1)} KB
                              </div>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removeFile(index, "invoice");
                              }}
                              style={{
                                background: "rgba(248, 113, 113, 0.1)",
                                border: "1px solid rgba(248, 113, 113, 0.2)",
                                color: "#f87171",
                                cursor: "pointer",
                                fontSize: "14px",
                                fontWeight: "600",
                                padding: "4px 8px",
                                borderRadius: "8px",
                                transition: "all 0.2s ease",
                                marginLeft: "12px",
                              }}
                              onMouseEnter={(e) => {
                                e.target.style.background =
                                  "rgba(248, 113, 113, 0.15)";
                                e.target.style.borderColor =
                                  "rgba(248, 113, 113, 0.3)";
                              }}
                              onMouseLeave={(e) => {
                                e.target.style.background =
                                  "rgba(248, 113, 113, 0.1)";
                                e.target.style.borderColor =
                                  "rgba(248, 113, 113, 0.2)";
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}

                        {invoiceFiles.length > 3 && (
                          <div
                            style={{
                              background: "rgba(255, 255, 255, 0.03)",
                              border: "1px solid rgba(255, 255, 255, 0.08)",
                              borderRadius: "12px",
                              padding: "12px 16px",
                              textAlign: "center",
                              fontSize: "13px",
                              color: "#94a3b8",
                              fontWeight: "500",
                            }}
                          >
                            +{invoiceFiles.length - 3} more file
                            {invoiceFiles.length - 3 > 1 ? "s" : ""}
                          </div>
                        )}
                      </div>

                      <div
                        style={{
                          fontSize: "12px",
                          color: "#34d399",
                          fontWeight: "600",
                          textAlign: "center",
                          background: "rgba(52, 211, 153, 0.1)",
                          padding: "6px 12px",
                          borderRadius: "8px",
                          border: "1px solid rgba(52, 211, 153, 0.2)",
                        }}
                      >
                        Ready to validate
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        style={{
                          width: "80px",
                          height: "80px",
                          borderRadius: "20px",
                          background: "rgba(148, 163, 184, 0.1)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          marginBottom: "24px",
                          transition: "all 0.3s ease",
                        }}
                      >
                        <Upload size={36} color="#64748b" strokeWidth={2} />
                      </div>
                      <div
                        style={{
                          fontSize: "17px",
                          fontWeight: "600",
                          color: "#cbd5e1",
                          marginBottom: "8px",
                        }}
                      >
                        Drop invoice here
                      </div>
                      <div
                        style={{
                          fontSize: "14px",
                          color: "#64748b",
                          marginBottom: "16px",
                        }}
                      >
                        or click to browse files
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#475569",
                          background: "rgba(148, 163, 184, 0.1)",
                          padding: "6px 16px",
                          borderRadius: "20px",
                        }}
                      >
                        PDF, JPG, PNG • Max 10MB
                      </div>
                    </>
                  )}
                </label>
              </div>

              {/* PO Upload */}
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "16px",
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
                    Purchase Order
                  </label>
                </div>

                <label
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    border:
                      poFiles.length > 0
                        ? "2px solid rgba(167, 139, 250, 0.5)"
                        : "2px dashed rgba(148, 163, 184, 0.3)",
                    borderRadius: "24px",
                    padding: poFiles.length > 0 ? "32px 24px" : "50px 30px",
                    cursor: "pointer",
                    transition: "all 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
                    background:
                      poFiles.length > 0
                        ? "rgba(167, 139, 250, 0.05)"
                        : "rgba(255, 255, 255, 0.02)",
                    position: "relative",
                    overflow: "hidden",
                    minHeight: "280px",
                  }}
                >
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => handleFileUpload(e, "po")}
                    style={{ display: "none" }}
                  />

                  {poFiles.length > 0 ? (
                    <>
                      <div
                        style={{
                          width: "64px",
                          height: "64px",
                          borderRadius: "16px",
                          background:
                            "linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          marginBottom: "20px",
                          boxShadow: "0 8px 32px rgba(139, 92, 246, 0.25)",
                        }}
                      >
                        <CheckCircle
                          size={32}
                          color="white"
                          strokeWidth={2.5}
                        />
                      </div>
                      <div
                        style={{
                          fontSize: "16px",
                          fontWeight: "700",
                          color: "#f1f5f9",
                          marginBottom: "8px",
                          textAlign: "center",
                        }}
                      >
                        {poFiles.length} PO{poFiles.length > 1 ? "s" : ""}
                      </div>
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#a78bfa",
                          marginBottom: "20px",
                          textAlign: "center",
                          fontWeight: "600",
                        }}
                      >
                        {poFiles.reduce((total, file) => total + file.size, 0) >
                        1024 * 1024
                          ? `${(
                              poFiles.reduce(
                                (total, file) => total + file.size,
                                0
                              ) /
                              (1024 * 1024)
                            ).toFixed(1)} MB total`
                          : `${(
                              poFiles.reduce(
                                (total, file) => total + file.size,
                                0
                              ) / 1024
                            ).toFixed(0)} KB total`}
                      </div>

                      {/* Show first 3 files, then summary */}
                      <div style={{ width: "100%", marginBottom: "16px" }}>
                        {poFiles.slice(0, 3).map((file, index) => (
                          <div
                            key={index}
                            style={{
                              background: "rgba(167, 139, 250, 0.08)",
                              border: "1px solid rgba(167, 139, 250, 0.15)",
                              borderRadius: "12px",
                              padding: "12px 16px",
                              marginBottom: "8px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              transition: "all 0.2s ease",
                            }}
                          >
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: "13px",
                                  fontWeight: "600",
                                  color: "#e2e8f0",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                  marginBottom: "2px",
                                }}
                              >
                                {file.name}
                              </div>
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "#a78bfa",
                                  fontWeight: "500",
                                }}
                              >
                                {(file.size / 1024).toFixed(1)} KB
                              </div>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removeFile(index, "po");
                              }}
                              style={{
                                background: "rgba(248, 113, 113, 0.1)",
                                border: "1px solid rgba(248, 113, 113, 0.2)",
                                color: "#f87171",
                                cursor: "pointer",
                                fontSize: "14px",
                                fontWeight: "600",
                                padding: "4px 8px",
                                borderRadius: "8px",
                                transition: "all 0.2s ease",
                                marginLeft: "12px",
                              }}
                              onMouseEnter={(e) => {
                                e.target.style.background =
                                  "rgba(248, 113, 113, 0.15)";
                                e.target.style.borderColor =
                                  "rgba(248, 113, 113, 0.3)";
                              }}
                              onMouseLeave={(e) => {
                                e.target.style.background =
                                  "rgba(248, 113, 113, 0.1)";
                                e.target.style.borderColor =
                                  "rgba(248, 113, 113, 0.2)";
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}

                        {poFiles.length > 3 && (
                          <div
                            style={{
                              background: "rgba(255, 255, 255, 0.03)",
                              border: "1px solid rgba(255, 255, 255, 0.08)",
                              borderRadius: "12px",
                              padding: "12px 16px",
                              textAlign: "center",
                              fontSize: "13px",
                              color: "#94a3b8",
                              fontWeight: "500",
                            }}
                          >
                            +{poFiles.length - 3} more file
                            {poFiles.length - 3 > 1 ? "s" : ""}
                          </div>
                        )}
                      </div>

                      <div
                        style={{
                          fontSize: "12px",
                          color: "#34d399",
                          fontWeight: "600",
                          textAlign: "center",
                          background: "rgba(52, 211, 153, 0.1)",
                          padding: "6px 12px",
                          borderRadius: "8px",
                          border: "1px solid rgba(52, 211, 153, 0.2)",
                        }}
                      >
                        Ready to validate
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        style={{
                          width: "80px",
                          height: "80px",
                          borderRadius: "20px",
                          background: "rgba(148, 163, 184, 0.1)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          marginBottom: "24px",
                          transition: "all 0.3s ease",
                        }}
                      >
                        <Upload size={36} color="#64748b" strokeWidth={2} />
                      </div>
                      <div
                        style={{
                          fontSize: "17px",
                          fontWeight: "600",
                          color: "#cbd5e1",
                          marginBottom: "8px",
                        }}
                      >
                        Drop PO here
                      </div>
                      <div
                        style={{
                          fontSize: "14px",
                          color: "#64748b",
                          marginBottom: "16px",
                        }}
                      >
                        or click to browse files
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#475569",
                          background: "rgba(148, 163, 184, 0.1)",
                          padding: "6px 16px",
                          borderRadius: "20px",
                        }}
                      >
                        PDF, JPG, PNG • Max 10MB
                      </div>
                    </>
                  )}
                </label>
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
                <div
                  style={{
                    width: "64px",
                    height: "64px",
                    margin: "0 auto 24px",
                    position: "relative",
                  }}
                >
                  <Loader
                    size={64}
                    color="#a78bfa"
                    style={{
                      animation:
                        "spin 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite",
                    }}
                    strokeWidth={2}
                  />
                </div>
                <div
                  style={{
                    color: "#f1f5f9",
                    fontSize: "22px",
                    fontWeight: "700",
                    marginBottom: "12px",
                    letterSpacing: "-0.5px",
                  }}
                >
                  {step === "processing" && "Reading documents..."}
                  {step === "extracting" && "Extracting key information..."}
                  {step === "comparing" && "AI comparing data points..."}
                </div>
                <div
                  style={{
                    color: "#94a3b8",
                    fontSize: "15px",
                    fontWeight: "500",
                  }}
                >
                  This may take a few moments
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
                transform: "translateY(0)",
                position: "relative",
                overflow: "hidden",
              }}
              onMouseEnter={(e) => {
                if (
                  invoiceFiles.length > 0 &&
                  poFiles.length > 0 &&
                  !processing
                ) {
                  e.target.style.transform = "translateY(-2px)";
                  e.target.style.boxShadow =
                    "0 15px 50px rgba(139, 92, 246, 0.4)";
                }
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = "translateY(0)";
                e.target.style.boxShadow =
                  invoiceFiles.length > 0 && poFiles.length > 0 && !processing
                    ? "0 10px 40px rgba(139, 92, 246, 0.3)"
                    : "none";
              }}
            >
              {processing ? "Processing Documents..." : "Start Validation"}
            </button>
          </div>
        ) : (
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
            {/* Multi-Document Results Display */}
            {result.isMultiDocument ? (
              <>
                {result.validationPairs.length === 0 ? (
                  /* No Results Display */
                  <div
                    style={{
                      textAlign: "center",
                      padding: "60px 40px",
                    }}
                  >
                    <div
                      style={{
                        width: "100px",
                        height: "100px",
                        margin: "0 auto 24px",
                        borderRadius: "50%",
                        background:
                          "linear-gradient(135deg, #6b7280 0%, #4b5563 100%)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: "0 20px 60px rgba(107, 114, 128, 0.3)",
                      }}
                    >
                      <span style={{ fontSize: "50px", color: "white" }}>
                        📄
                      </span>
                    </div>

                    <h2
                      style={{
                        fontSize: "36px",
                        fontWeight: "800",
                        color: "#fbbf24",
                        margin: "0 0 12px 0",
                        letterSpacing: "-1px",
                      }}
                    >
                      No Validation Results
                    </h2>

                    <p
                      style={{
                        fontSize: "16px",
                        color: "#94a3b8",
                        marginBottom: "24px",
                        maxWidth: "500px",
                        margin: "0 auto 24px",
                        lineHeight: "1.6",
                      }}
                    >
                      {result.message ||
                        "The uploaded documents could not be processed for validation. Please check that you have uploaded both invoice and PO files in supported formats (PDF)."}
                    </p>

                    <div
                      style={{
                        fontSize: "14px",
                        color: "#64748b",
                        background: "rgba(100, 116, 139, 0.1)",
                        padding: "12px 20px",
                        borderRadius: "8px",
                        display: "inline-block",
                      }}
                    >
                      Processing time: {result.summary.processingTime}s
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Summary Header */}
                    <div
                      style={{
                        textAlign: "center",
                        marginBottom: "50px",
                      }}
                    >
                      <div
                        style={{
                          width: "100px",
                          height: "100px",
                          margin: "0 auto 24px",
                          borderRadius: "50%",
                          background:
                            result.summary.overallStatus === "ALL_APPROVED"
                              ? "linear-gradient(135deg, #10b981 0%, #059669 100%)"
                              : "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          boxShadow:
                            result.summary.overallStatus === "ALL_APPROVED"
                              ? "0 20px 60px rgba(16, 185, 129, 0.3)"
                              : "0 20px 60px rgba(245, 158, 11, 0.3)",
                        }}
                      >
                        {result.summary.overallStatus === "ALL_APPROVED" ? (
                          <CheckCircle
                            size={50}
                            color="white"
                            strokeWidth={2.5}
                          />
                        ) : (
                          <AlertCircle
                            size={50}
                            color="white"
                            strokeWidth={2.5}
                          />
                        )}
                      </div>

                      <h2
                        style={{
                          fontSize: "36px",
                          fontWeight: "800",
                          color:
                            result.summary.overallStatus === "ALL_APPROVED"
                              ? "#34d399"
                              : "#fbbf24",
                          margin: "0 0 12px 0",
                          letterSpacing: "-1px",
                        }}
                      >
                        {result.summary.overallStatus === "ALL_APPROVED"
                          ? "All Validations Complete!"
                          : "Review Required"}
                      </h2>

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "center",
                          gap: "32px",
                          marginBottom: "24px",
                        }}
                      >
                        <div style={{ textAlign: "center" }}>
                          <div
                            style={{
                              fontSize: "28px",
                              fontWeight: "800",
                              color: "#34d399",
                            }}
                          >
                            ✓ {result.summary.approvedPairs}
                          </div>
                          <div
                            style={{
                              fontSize: "14px",
                              color: "#94a3b8",
                              fontWeight: "500",
                            }}
                          >
                            Approved
                          </div>
                        </div>

                        {result.summary.reviewRequiredPairs > 0 && (
                          <div style={{ textAlign: "center" }}>
                            <div
                              style={{
                                fontSize: "28px",
                                fontWeight: "800",
                                color: "#fbbf24",
                              }}
                            >
                              ⚠️ {result.summary.reviewRequiredPairs}
                            </div>
                            <div
                              style={{
                                fontSize: "14px",
                                color: "#94a3b8",
                                fontWeight: "500",
                              }}
                            >
                              Need Review
                            </div>
                          </div>
                        )}

                        <div style={{ textAlign: "center" }}>
                          <div
                            style={{
                              fontSize: "28px",
                              fontWeight: "800",
                              color: "#a78bfa",
                            }}
                          >
                            {result.summary.averageConfidence}%
                          </div>
                          <div
                            style={{
                              fontSize: "14px",
                              color: "#94a3b8",
                              fontWeight: "500",
                            }}
                          >
                            Avg Confidence
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Individual Validation Results */}
                    <div
                      style={{
                        display: "grid",
                        gap: "32px",
                        marginBottom: "40px",
                      }}
                    >
                      {result.validationPairs.map((pair, index) => (
                        <div
                          key={pair.pairId}
                          style={{
                            background:
                              pair.status === "approved"
                                ? "rgba(16, 185, 129, 0.05)"
                                : "rgba(245, 158, 11, 0.05)",
                            border:
                              pair.status === "approved"
                                ? "2px solid rgba(16, 185, 129, 0.2)"
                                : "2px solid rgba(245, 158, 11, 0.2)",
                            borderRadius: "24px",
                            padding: "32px",
                            position: "relative",
                            overflow: "hidden",
                          }}
                        >
                          {/* Pair Header */}
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginBottom: "24px",
                            }}
                          >
                            <div>
                              <h3
                                style={{
                                  fontSize: "22px",
                                  fontWeight: "700",
                                  color: "#e2e8f0",
                                  margin: "0 0 8px 0",
                                }}
                              >
                                Invoice {pair.invoice.document_number} ↔ PO{" "}
                                {pair.po.document_number}
                              </h3>
                              <div
                                style={{
                                  fontSize: "14px",
                                  color: "#94a3b8",
                                  display: "flex",
                                  gap: "16px",
                                }}
                              >
                                <span>📄 {pair.invoice.filename}</span>
                                <span>🛒 {pair.po.filename}</span>
                              </div>
                            </div>

                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "16px",
                              }}
                            >
                              <div
                                style={{
                                  background:
                                    pair.status === "approved"
                                      ? "rgba(16, 185, 129, 0.15)"
                                      : "rgba(245, 158, 11, 0.15)",
                                  padding: "8px 16px",
                                  borderRadius: "12px",
                                  fontSize: "14px",
                                  fontWeight: "600",
                                  color:
                                    pair.status === "approved"
                                      ? "#34d399"
                                      : "#fbbf24",
                                }}
                              >
                                {pair.status === "approved"
                                  ? "✅ APPROVED"
                                  : "⚠️ REVIEW"}
                              </div>

                              <div
                                style={{
                                  fontSize: "18px",
                                  fontWeight: "700",
                                  color: "#a78bfa",
                                }}
                              >
                                {pair.confidence}%
                              </div>
                            </div>
                          </div>

                          {/* Validation Grid */}
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(3, 1fr)",
                              gap: "20px",
                              marginBottom: "24px",
                            }}
                          >
                            {/* Vendor Check */}
                            <div
                              style={{
                                background: pair.vendor.match
                                  ? "rgba(16, 185, 129, 0.1)"
                                  : "rgba(239, 68, 68, 0.1)",
                                border: pair.vendor.match
                                  ? "1px solid rgba(16, 185, 129, 0.2)"
                                  : "1px solid rgba(239, 68, 68, 0.2)",
                                borderRadius: "16px",
                                padding: "20px",
                                textAlign: "center",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: "32px",
                                  marginBottom: "8px",
                                }}
                              >
                                {pair.vendor.match ? "✅" : "❌"}
                              </div>
                              <div
                                style={{
                                  fontSize: "14px",
                                  fontWeight: "600",
                                  color: "#e2e8f0",
                                  marginBottom: "4px",
                                }}
                              >
                                Vendor Match
                              </div>
                              <div
                                style={{
                                  fontSize: "12px",
                                  color: "#94a3b8",
                                }}
                              >
                                {pair.vendor.analysis}
                              </div>
                            </div>

                            {/* Amount Check */}
                            <div
                              style={{
                                background: pair.total.match
                                  ? "rgba(16, 185, 129, 0.1)"
                                  : "rgba(239, 68, 68, 0.1)",
                                border: pair.total.match
                                  ? "1px solid rgba(16, 185, 129, 0.2)"
                                  : "1px solid rgba(239, 68, 68, 0.2)",
                                borderRadius: "16px",
                                padding: "20px",
                                textAlign: "center",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: "32px",
                                  marginBottom: "8px",
                                }}
                              >
                                {pair.total.match ? "✅" : "❌"}
                              </div>
                              <div
                                style={{
                                  fontSize: "14px",
                                  fontWeight: "600",
                                  color: "#e2e8f0",
                                  marginBottom: "4px",
                                }}
                              >
                                Amount Match
                              </div>
                              <div
                                style={{
                                  fontSize: "12px",
                                  color: "#94a3b8",
                                }}
                              >
                                {pair.total.analysis}
                              </div>
                            </div>

                            {/* Items Check */}
                            <div
                              style={{
                                background: pair.items.match
                                  ? "rgba(16, 185, 129, 0.1)"
                                  : "rgba(245, 158, 11, 0.1)",
                                border: pair.items.match
                                  ? "1px solid rgba(16, 185, 129, 0.2)"
                                  : "1px solid rgba(245, 158, 11, 0.2)",
                                borderRadius: "16px",
                                padding: "20px",
                                textAlign: "center",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: "32px",
                                  marginBottom: "8px",
                                }}
                              >
                                {pair.items.match ? "✅" : "⚠️"}
                              </div>
                              <div
                                style={{
                                  fontSize: "14px",
                                  fontWeight: "600",
                                  color: "#e2e8f0",
                                  marginBottom: "4px",
                                }}
                              >
                                Items ({pair.items.matchRate?.toFixed(1)}%
                                match)
                              </div>
                              <div
                                style={{
                                  fontSize: "12px",
                                  color: "#94a3b8",
                                }}
                              >
                                {pair.items.totalMatched} matched,{" "}
                                {pair.items.totalMismatched} issues
                              </div>
                            </div>
                          </div>

                          {/* Detailed Amounts */}
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 1fr 1fr",
                              gap: "16px",
                              marginBottom: "20px",
                            }}
                          >
                            <div style={{ textAlign: "center" }}>
                              <div
                                style={{
                                  fontSize: "12px",
                                  color: "#94a3b8",
                                  marginBottom: "4px",
                                }}
                              >
                                Invoice Total
                              </div>
                              <div
                                style={{
                                  fontSize: "18px",
                                  fontWeight: "700",
                                  color: "#e2e8f0",
                                }}
                              >
                                ${pair.total.invoiceTotal.toFixed(2)}
                              </div>
                            </div>

                            <div style={{ textAlign: "center" }}>
                              <div
                                style={{
                                  fontSize: "12px",
                                  color: "#94a3b8",
                                  marginBottom: "4px",
                                }}
                              >
                                PO Total
                              </div>
                              <div
                                style={{
                                  fontSize: "18px",
                                  fontWeight: "700",
                                  color: "#e2e8f0",
                                }}
                              >
                                ${pair.total.poTotal.toFixed(2)}
                              </div>
                            </div>

                            <div style={{ textAlign: "center" }}>
                              <div
                                style={{
                                  fontSize: "12px",
                                  color: "#94a3b8",
                                  marginBottom: "4px",
                                }}
                              >
                                Difference
                              </div>
                              <div
                                style={{
                                  fontSize: "18px",
                                  fontWeight: "700",
                                  color: pair.total.match
                                    ? "#34d399"
                                    : "#f87171",
                                }}
                              >
                                ${pair.total.difference.toFixed(2)}
                              </div>
                            </div>
                          </div>

                          {/* Issues */}
                          {pair.issues && pair.issues.length > 0 && (
                            <div
                              style={{
                                background: "rgba(239, 68, 68, 0.1)",
                                border: "1px solid rgba(239, 68, 68, 0.2)",
                                borderRadius: "12px",
                                padding: "16px",
                                marginBottom: "16px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: "14px",
                                  fontWeight: "600",
                                  color: "#f87171",
                                  marginBottom: "8px",
                                }}
                              >
                                ⚠️ Issues Found ({pair.issues.length})
                              </div>
                              {pair.issues.slice(0, 3).map((issue, idx) => (
                                <div
                                  key={idx}
                                  style={{
                                    fontSize: "13px",
                                    color: "#fca5a5",
                                    marginBottom: "4px",
                                  }}
                                >
                                  • {issue}
                                </div>
                              ))}
                              {pair.issues.length > 3 && (
                                <div
                                  style={{
                                    fontSize: "13px",
                                    color: "#94a3b8",
                                    fontStyle: "italic",
                                  }}
                                >
                                  ... and {pair.issues.length - 3} more issues
                                </div>
                              )}
                            </div>
                          )}

                          {/* Recommendation */}
                          <div
                            style={{
                              background:
                                pair.recommendation.action === "APPROVE"
                                  ? "rgba(16, 185, 129, 0.1)"
                                  : "rgba(245, 158, 11, 0.1)",
                              border:
                                pair.recommendation.action === "APPROVE"
                                  ? "1px solid rgba(16, 185, 129, 0.2)"
                                  : "1px solid rgba(245, 158, 11, 0.2)",
                              borderRadius: "12px",
                              padding: "16px",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <div>
                              <div
                                style={{
                                  fontSize: "14px",
                                  fontWeight: "600",
                                  color: "#e2e8f0",
                                  marginBottom: "4px",
                                }}
                              >
                                Recommendation: {pair.recommendation.action}
                              </div>
                              <div
                                style={{
                                  fontSize: "13px",
                                  color: "#94a3b8",
                                }}
                              >
                                {pair.recommendation.reasoning}
                              </div>
                            </div>
                            <div
                              style={{
                                background:
                                  pair.recommendation.priority === "HIGH"
                                    ? "rgba(239, 68, 68, 0.2)"
                                    : pair.recommendation.priority === "MEDIUM"
                                    ? "rgba(245, 158, 11, 0.2)"
                                    : "rgba(16, 185, 129, 0.2)",
                                color:
                                  pair.recommendation.priority === "HIGH"
                                    ? "#f87171"
                                    : pair.recommendation.priority === "MEDIUM"
                                    ? "#fbbf24"
                                    : "#34d399",
                                padding: "4px 12px",
                                borderRadius: "8px",
                                fontSize: "12px",
                                fontWeight: "600",
                              }}
                            >
                              {pair.recommendation.priority} PRIORITY
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Action Buttons */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "20px",
                      }}
                    >
                      <button
                        onClick={resetForm}
                        style={{
                          padding: "20px",
                          background: "rgba(255, 255, 255, 0.03)",
                          border: "1px solid rgba(167, 139, 250, 0.3)",
                          color: "#a78bfa",
                          borderRadius: "16px",
                          fontSize: "16px",
                          fontWeight: "700",
                          cursor: "pointer",
                          fontFamily: "'Poppins', sans-serif",
                          transition: "all 0.3s ease",
                          letterSpacing: "0.3px",
                        }}
                      >
                        Validate New Documents
                      </button>
                      <button
                        onClick={() => exportDetailedReport("pdf")}
                        style={{
                          padding: "20px",
                          background:
                            "linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)",
                          border: "none",
                          color: "white",
                          borderRadius: "16px",
                          fontSize: "16px",
                          fontWeight: "700",
                          cursor: "pointer",
                          fontFamily: "'Poppins', sans-serif",
                          transition: "all 0.3s ease",
                          letterSpacing: "0.3px",
                          boxShadow: "0 10px 40px rgba(139, 92, 246, 0.3)",
                        }}
                      >
                        Export Comprehensive Report
                      </button>
                    </div>
                  </>
                )}
              </>
            ) : (
              /* Single Document Results (Fallback) */
              <>
                {/* Comprehensive Results Header */}
                <div
                  style={{
                    textAlign: "center",
                    marginBottom: "48px",
                  }}
                >
                  <div
                    style={{
                      width: "100px",
                      height: "100px",
                      margin: "0 auto 24px",
                      borderRadius: "50%",
                      background:
                        result?.overallMatch === "good" ||
                        result?.overallConfidence >= 80
                          ? "linear-gradient(135deg, #10b981 0%, #059669 100%)"
                          : "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow:
                        result?.overallMatch === "good" ||
                        result?.overallConfidence >= 80
                          ? "0 20px 60px rgba(16, 185, 129, 0.3)"
                          : "0 20px 60px rgba(245, 158, 11, 0.3)",
                    }}
                  >
                    {result?.overallMatch === "good" ||
                    result?.overallConfidence >= 80 ? (
                      <CheckCircle size={50} color="white" strokeWidth={2.5} />
                    ) : (
                      <AlertCircle size={50} color="white" strokeWidth={2.5} />
                    )}
                  </div>

                  <h2
                    style={{
                      fontSize: "36px",
                      fontWeight: "800",
                      color:
                        result?.overallMatch === "good" ||
                        result?.overallConfidence >= 80
                          ? "#34d399"
                          : "#fbbf24",
                      margin: "0 0 12px 0",
                      letterSpacing: "-1px",
                    }}
                  >
                    {result?.overallMatch === "good" ||
                    result?.overallConfidence >= 80
                      ? "Documents Match!"
                      : "Review Required"}
                  </h2>

                  <div
                    style={{
                      fontSize: "18px",
                      color: "#94a3b8",
                      fontWeight: "500",
                      marginBottom: "32px",
                    }}
                  >
                    Confidence: {result?.overallConfidence || 0}%
                  </div>
                </div>

                {/* Validation Grid */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: "24px",
                    marginBottom: "40px",
                  }}
                >
                  {/* Vendor Check */}
                  <div
                    style={{
                      background: result?.vendor?.match
                        ? "rgba(16, 185, 129, 0.1)"
                        : "rgba(239, 68, 68, 0.1)",
                      border: result?.vendor?.match
                        ? "2px solid rgba(16, 185, 129, 0.2)"
                        : "2px solid rgba(239, 68, 68, 0.2)",
                      borderRadius: "20px",
                      padding: "32px",
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "48px",
                        marginBottom: "16px",
                      }}
                    >
                      {result?.vendor?.match ? "✅" : "❌"}
                    </div>
                    <h3
                      style={{
                        fontSize: "18px",
                        fontWeight: "700",
                        color: "#e2e8f0",
                        marginBottom: "8px",
                        margin: 0,
                      }}
                    >
                      Vendor Match
                    </h3>
                    <p
                      style={{
                        fontSize: "14px",
                        color: "#94a3b8",
                        margin: 0,
                      }}
                    >
                      {result?.vendor?.analysis || "Vendor validation"}
                    </p>
                  </div>

                  {/* Amount Check */}
                  <div
                    style={{
                      background: result?.total?.match
                        ? "rgba(16, 185, 129, 0.1)"
                        : "rgba(239, 68, 68, 0.1)",
                      border: result?.total?.match
                        ? "2px solid rgba(16, 185, 129, 0.2)"
                        : "2px solid rgba(239, 68, 68, 0.2)",
                      borderRadius: "20px",
                      padding: "32px",
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "48px",
                        marginBottom: "16px",
                      }}
                    >
                      {result?.total?.match ? "✅" : "❌"}
                    </div>
                    <h3
                      style={{
                        fontSize: "18px",
                        fontWeight: "700",
                        color: "#e2e8f0",
                        marginBottom: "8px",
                        margin: 0,
                      }}
                    >
                      Amount Match
                    </h3>
                    <p
                      style={{
                        fontSize: "14px",
                        color: "#94a3b8",
                        margin: 0,
                      }}
                    >
                      {result?.total?.analysis || "Amount validation"}
                    </p>
                  </div>

                  {/* Items Check */}
                  <div
                    style={{
                      background: result?.items?.match
                        ? "rgba(16, 185, 129, 0.1)"
                        : "rgba(245, 158, 11, 0.1)",
                      border: result?.items?.match
                        ? "2px solid rgba(16, 185, 129, 0.2)"
                        : "2px solid rgba(245, 158, 11, 0.2)",
                      borderRadius: "20px",
                      padding: "32px",
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "48px",
                        marginBottom: "16px",
                      }}
                    >
                      {result?.items?.match ? "✅" : "⚠️"}
                    </div>
                    <h3
                      style={{
                        fontSize: "18px",
                        fontWeight: "700",
                        color: "#e2e8f0",
                        marginBottom: "8px",
                        margin: 0,
                      }}
                    >
                      Items Match
                    </h3>
                    <p
                      style={{
                        fontSize: "14px",
                        color: "#94a3b8",
                        margin: 0,
                      }}
                    >
                      {result?.items?.analysis || "Items validation"}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "20px",
                  }}
                >
                  <button
                    onClick={resetForm}
                    style={{
                      padding: "20px",
                      background: "rgba(255, 255, 255, 0.03)",
                      border: "1px solid rgba(167, 139, 250, 0.3)",
                      color: "#a78bfa",
                      borderRadius: "16px",
                      fontSize: "16px",
                      fontWeight: "700",
                      cursor: "pointer",
                      fontFamily: "'Poppins', sans-serif",
                      transition: "all 0.3s ease",
                      letterSpacing: "0.3px",
                    }}
                  >
                    Validate New Documents
                  </button>
                  <button
                    onClick={() => exportDetailedReport("pdf")}
                    style={{
                      padding: "20px",
                      background:
                        "linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)",
                      border: "none",
                      color: "white",
                      borderRadius: "16px",
                      fontSize: "16px",
                      fontWeight: "700",
                      cursor: "pointer",
                      fontFamily: "'Poppins', sans-serif",
                      transition: "all 0.3s ease",
                      letterSpacing: "0.3px",
                      boxShadow: "0 10px 40px rgba(139, 92, 246, 0.3)",
                    }}
                  >
                    Export Report
                  </button>
                </div>
              </>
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
      `}</style>
    </div>
  );
};

export default InvoicePOMatcher;
