import React, { useState, useCallback } from "react";
import {
  Upload,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  FileText,
  TrendingUp,
  Package,
  DollarSign,
  Building2,
  Sparkles,
  Clock,
  Eye,
  Download,
  Trash2,
  ArrowRight,
  BarChart3,
  AlertTriangle,
  ThumbsUp,
  ThumbsDown,
  RefreshCw,
  FileCheck,
  Users,
  Calendar,
  Hash,
  Zap,
} from "lucide-react";

const InvoiceMatcherNew = () => {
  const [invoiceFiles, setInvoiceFiles] = useState([]);
  const [poFiles, setPOFiles] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState("summary"); // summary, detailed, raw

  const API_BASE_URL = "http://localhost:8000/api";

  // File upload handlers
  const handleFileUpload = useCallback((e, type) => {
    const newFiles = Array.from(e.target.files);
    if (type === "invoice") {
      setInvoiceFiles((prev) => [...prev, ...newFiles]);
    } else {
      setPOFiles((prev) => [...prev, ...newFiles]);
    }
    setError(null);
  }, []);

  const removeFile = useCallback((index, type) => {
    if (type === "invoice") {
      setInvoiceFiles((prev) => prev.filter((_, i) => i !== index));
    } else {
      setPOFiles((prev) => prev.filter((_, i) => i !== index));
    }
  }, []);

  // Process documents using the new optimized endpoint
  const processDocuments = async () => {
    if (invoiceFiles.length === 0 || poFiles.length === 0) return;

    setProcessing(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();

      invoiceFiles.forEach((file) => {
        formData.append("invoices", file);
      });

      poFiles.forEach((file) => {
        formData.append("pos", file);
      });

      const response = await fetch(`${API_BASE_URL}/smart-match-and-compare`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Processing failed");
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      console.error("Error:", err);
      setError(err.message || "Failed to process documents. Please try again.");
    } finally {
      setProcessing(false);
    }
  };

  const resetForm = () => {
    setInvoiceFiles([]);
    setPOFiles([]);
    setResult(null);
    setSelectedMatch(null);
    setError(null);
    setViewMode("summary");
  };

  // Export functionality
  const exportReport = (format = "json") => {
    if (!result) return;

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `invoice-validation-report-${timestamp}.${format}`;

    let content, mimeType;

    if (format === "json") {
      content = JSON.stringify(result, null, 2);
      mimeType = "application/json";
    } else if (format === "csv") {
      const csvData = result.matches.map((match) => ({
        InvoiceFile: match.invoice.filename,
        POFile: match.matched_po.filename,
        MatchScore: match.match_score,
        Status: match.validation.status,
        Confidence: match.validation.confidence,
        VendorMatch: match.validation.vendor_match,
        TotalMatch: match.validation.total_match,
        TotalDifference: match.validation.total_difference,
        Recommendation: match.validation.recommendation,
      }));

      const headers = Object.keys(csvData[0] || {}).join(",");
      const rows = csvData.map((row) => Object.values(row).join(","));
      content = [headers, ...rows].join("\n");
      mimeType = "text/csv";
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Get status color and icon
  const getStatusDisplay = (status) => {
    switch (status) {
      case "approved":
        return {
          color: "#22c55e",
          icon: <CheckCircle size={20} />,
          bg: "#dcfce7",
        };
      case "needs_review":
        return {
          color: "#f59e0b",
          icon: <AlertCircle size={20} />,
          bg: "#fef3c7",
        };
      case "rejected":
        return { color: "#ef4444", icon: <XCircle size={20} />, bg: "#fee2e2" };
      default:
        return {
          color: "#6b7280",
          icon: <AlertTriangle size={20} />,
          bg: "#f3f4f6",
        };
    }
  };

  // Render file upload area
  const renderFileUpload = () => (
    <div
      style={{
        background: "linear-gradient(135deg, #1e293b 0%, #334155 100%)",
        borderRadius: "20px",
        padding: "40px",
        marginBottom: "30px",
        border: "1px solid #475569",
      }}
    >
      <div style={{ display: "flex", gap: "30px", flexWrap: "wrap" }}>
        {/* Invoice Upload */}
        <div style={{ flex: 1, minWidth: "300px" }}>
          <div
            style={{
              border: "2px dashed #3b82f6",
              borderRadius: "15px",
              padding: "30px",
              textAlign: "center",
              background: "rgba(59, 130, 246, 0.05)",
              transition: "all 0.3s ease",
            }}
          >
            <FileText
              size={40}
              style={{ color: "#3b82f6", marginBottom: "15px" }}
            />
            <h3
              style={{
                color: "#e2e8f0",
                marginBottom: "10px",
                fontSize: "18px",
              }}
            >
              Upload Invoices
            </h3>
            <p style={{ color: "#94a3b8", marginBottom: "20px" }}>
              PDF, PNG, JPG files supported
            </p>
            <input
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => handleFileUpload(e, "invoice")}
              style={{ display: "none" }}
              id="invoice-upload"
            />
            <label
              htmlFor="invoice-upload"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                background: "#3b82f6",
                color: "white",
                padding: "12px 24px",
                borderRadius: "10px",
                cursor: "pointer",
                transition: "all 0.3s ease",
                fontSize: "14px",
                fontWeight: "500",
              }}
            >
              <Upload size={18} />
              Choose Files
            </label>
            {invoiceFiles.length > 0 && (
              <div style={{ marginTop: "20px" }}>
                {invoiceFiles.map((file, index) => (
                  <div
                    key={index}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      background: "rgba(59, 130, 246, 0.1)",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      marginBottom: "5px",
                      fontSize: "14px",
                    }}
                  >
                    <span style={{ color: "#e2e8f0" }}>{file.name}</span>
                    <button
                      onClick={() => removeFile(index, "invoice")}
                      style={{
                        background: "none",
                        border: "none",
                        color: "#ef4444",
                        cursor: "pointer",
                        padding: "4px",
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* PO Upload */}
        <div style={{ flex: 1, minWidth: "300px" }}>
          <div
            style={{
              border: "2px dashed #10b981",
              borderRadius: "15px",
              padding: "30px",
              textAlign: "center",
              background: "rgba(16, 185, 129, 0.05)",
              transition: "all 0.3s ease",
            }}
          >
            <Package
              size={40}
              style={{ color: "#10b981", marginBottom: "15px" }}
            />
            <h3
              style={{
                color: "#e2e8f0",
                marginBottom: "10px",
                fontSize: "18px",
              }}
            >
              Upload Purchase Orders
            </h3>
            <p style={{ color: "#94a3b8", marginBottom: "20px" }}>
              PDF, PNG, JPG files supported
            </p>
            <input
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => handleFileUpload(e, "po")}
              style={{ display: "none" }}
              id="po-upload"
            />
            <label
              htmlFor="po-upload"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                background: "#10b981",
                color: "white",
                padding: "12px 24px",
                borderRadius: "10px",
                cursor: "pointer",
                transition: "all 0.3s ease",
                fontSize: "14px",
                fontWeight: "500",
              }}
            >
              <Upload size={18} />
              Choose Files
            </label>
            {poFiles.length > 0 && (
              <div style={{ marginTop: "20px" }}>
                {poFiles.map((file, index) => (
                  <div
                    key={index}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      background: "rgba(16, 185, 129, 0.1)",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      marginBottom: "5px",
                      fontSize: "14px",
                    }}
                  >
                    <span style={{ color: "#e2e8f0" }}>{file.name}</span>
                    <button
                      onClick={() => removeFile(index, "po")}
                      style={{
                        background: "none",
                        border: "none",
                        color: "#ef4444",
                        cursor: "pointer",
                        padding: "4px",
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Process Button */}
      <div style={{ textAlign: "center", marginTop: "30px" }}>
        <button
          onClick={processDocuments}
          disabled={
            invoiceFiles.length === 0 || poFiles.length === 0 || processing
          }
          style={{
            background:
              invoiceFiles.length > 0 && poFiles.length > 0
                ? "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)"
                : "#374151",
            color: "white",
            border: "none",
            padding: "15px 40px",
            borderRadius: "12px",
            fontSize: "16px",
            fontWeight: "600",
            cursor:
              invoiceFiles.length > 0 && poFiles.length > 0
                ? "pointer"
                : "not-allowed",
            display: "inline-flex",
            alignItems: "center",
            gap: "10px",
            transition: "all 0.3s ease",
            boxShadow: "0 4px 15px rgba(99, 102, 241, 0.4)",
          }}
        >
          {processing ? (
            <>
              <Loader2
                size={20}
                style={{ animation: "spin 1s linear infinite" }}
              />
              Processing...
            </>
          ) : (
            <>
              <Zap size={20} />
              Smart Match & Compare
            </>
          )}
        </button>
      </div>
    </div>
  );

  // Render processing state
  const renderProcessing = () => (
    <div
      style={{
        background: "linear-gradient(135deg, #1e293b 0%, #334155 100%)",
        borderRadius: "20px",
        padding: "60px",
        textAlign: "center",
        border: "1px solid #475569",
      }}
    >
      <div style={{ marginBottom: "30px" }}>
        <Loader2
          size={60}
          style={{
            color: "#6366f1",
            animation: "spin 1s linear infinite",
            marginBottom: "20px",
          }}
        />
        <h2 style={{ color: "#e2e8f0", marginBottom: "10px" }}>
          Processing Documents
        </h2>
        <p style={{ color: "#94a3b8", fontSize: "16px" }}>
          Extracting data, matching documents, and running validation
          algorithms...
        </p>
      </div>

      <div
        style={{
          background: "rgba(99, 102, 241, 0.1)",
          borderRadius: "10px",
          padding: "20px",
          marginTop: "20px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: "20px",
            marginBottom: "15px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <FileText size={20} style={{ color: "#3b82f6" }} />
            <span style={{ color: "#e2e8f0" }}>
              {invoiceFiles.length} Invoices
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Package size={20} style={{ color: "#10b981" }} />
            <span style={{ color: "#e2e8f0" }}>
              {poFiles.length} Purchase Orders
            </span>
          </div>
        </div>
        <p style={{ color: "#94a3b8", fontSize: "14px" }}>
          Using advanced algorithms for fast, accurate matching
        </p>
      </div>
    </div>
  );

  // Render summary statistics
  const renderSummary = () => {
    if (!result || !result.summary) return null;

    const { summary } = result;

    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "20px",
          marginBottom: "30px",
        }}
      >
        <div
          style={{
            background: "linear-gradient(135deg, #059669 0%, #10b981 100%)",
            borderRadius: "15px",
            padding: "25px",
            color: "white",
            textAlign: "center",
          }}
        >
          <CheckCircle size={40} style={{ marginBottom: "10px" }} />
          <div
            style={{
              fontSize: "32px",
              fontWeight: "bold",
              marginBottom: "5px",
            }}
          >
            {summary.approved_matches}
          </div>
          <div style={{ fontSize: "14px", opacity: 0.9 }}>Approved Matches</div>
        </div>

        <div
          style={{
            background: "linear-gradient(135deg, #d97706 0%, #f59e0b 100%)",
            borderRadius: "15px",
            padding: "25px",
            color: "white",
            textAlign: "center",
          }}
        >
          <AlertCircle size={40} style={{ marginBottom: "10px" }} />
          <div
            style={{
              fontSize: "32px",
              fontWeight: "bold",
              marginBottom: "5px",
            }}
          >
            {summary.review_required}
          </div>
          <div style={{ fontSize: "14px", opacity: 0.9 }}>Need Review</div>
        </div>

        <div
          style={{
            background: "linear-gradient(135deg, #dc2626 0%, #ef4444 100%)",
            borderRadius: "15px",
            padding: "25px",
            color: "white",
            textAlign: "center",
          }}
        >
          <XCircle size={40} style={{ marginBottom: "10px" }} />
          <div
            style={{
              fontSize: "32px",
              fontWeight: "bold",
              marginBottom: "5px",
            }}
          >
            {summary.rejected_matches}
          </div>
          <div style={{ fontSize: "14px", opacity: 0.9 }}>Rejected</div>
        </div>

        <div
          style={{
            background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
            borderRadius: "15px",
            padding: "25px",
            color: "white",
            textAlign: "center",
          }}
        >
          <TrendingUp size={40} style={{ marginBottom: "10px" }} />
          <div
            style={{
              fontSize: "32px",
              fontWeight: "bold",
              marginBottom: "5px",
            }}
          >
            {summary.average_confidence}%
          </div>
          <div style={{ fontSize: "14px", opacity: 0.9 }}>Avg Confidence</div>
        </div>

        <div
          style={{
            background: "linear-gradient(135deg, #1e293b 0%, #334155 100%)",
            borderRadius: "15px",
            padding: "25px",
            color: "white",
            textAlign: "center",
            border: "1px solid #475569",
          }}
        >
          <Clock size={40} style={{ marginBottom: "10px" }} />
          <div
            style={{
              fontSize: "32px",
              fontWeight: "bold",
              marginBottom: "5px",
            }}
          >
            {result.processing_time_seconds}s
          </div>
          <div style={{ fontSize: "14px", opacity: 0.9 }}>Processing Time</div>
        </div>
      </div>
    );
  };

  // Render matches table
  const renderMatches = () => {
    if (!result || !result.matches) return null;

    return (
      <div
        style={{
          background: "linear-gradient(135deg, #1e293b 0%, #334155 100%)",
          borderRadius: "20px",
          padding: "30px",
          marginBottom: "30px",
          border: "1px solid #475569",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "25px",
          }}
        >
          <h2 style={{ color: "#e2e8f0", margin: 0, fontSize: "24px" }}>
            Matched Documents ({result.matches.length})
          </h2>
          <div style={{ display: "flex", gap: "10px" }}>
            <button
              onClick={() =>
                setViewMode(viewMode === "summary" ? "detailed" : "summary")
              }
              style={{
                background: "#6366f1",
                color: "white",
                border: "none",
                padding: "8px 16px",
                borderRadius: "8px",
                cursor: "pointer",
                fontSize: "14px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <Eye size={16} />
              {viewMode === "summary" ? "Detailed View" : "Summary View"}
            </button>
            <button
              onClick={() => exportReport("json")}
              style={{
                background: "#10b981",
                color: "white",
                border: "none",
                padding: "8px 16px",
                borderRadius: "8px",
                cursor: "pointer",
                fontSize: "14px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <Download size={16} />
              Export
            </button>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
          {result.matches.map((match, index) => {
            const statusDisplay = getStatusDisplay(match.validation.status);

            return (
              <div
                key={index}
                style={{
                  background: "rgba(15, 23, 42, 0.6)",
                  borderRadius: "15px",
                  padding: "25px",
                  border: `1px solid ${statusDisplay.color}20`,
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                }}
                onClick={() =>
                  setSelectedMatch(selectedMatch === index ? null : index)
                }
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "15px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "15px",
                    }}
                  >
                    <div
                      style={{
                        background: statusDisplay.bg,
                        color: statusDisplay.color,
                        padding: "8px",
                        borderRadius: "10px",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        fontSize: "14px",
                        fontWeight: "600",
                      }}
                    >
                      {statusDisplay.icon}
                      {match.validation.status.replace("_", " ").toUpperCase()}
                    </div>
                    <div
                      style={{
                        background: "rgba(99, 102, 241, 0.2)",
                        color: "#6366f1",
                        padding: "6px 12px",
                        borderRadius: "8px",
                        fontSize: "14px",
                        fontWeight: "600",
                      }}
                    >
                      {match.match_score}% Match
                    </div>
                    <div
                      style={{
                        background: "rgba(168, 85, 247, 0.2)",
                        color: "#a855f7",
                        padding: "6px 12px",
                        borderRadius: "8px",
                        fontSize: "14px",
                        fontWeight: "600",
                      }}
                    >
                      {match.validation.confidence}% Confidence
                    </div>
                  </div>
                  <ArrowRight
                    size={20}
                    style={{
                      color: "#94a3b8",
                      transform:
                        selectedMatch === index
                          ? "rotate(90deg)"
                          : "rotate(0deg)",
                      transition: "transform 0.3s ease",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "20px",
                    alignItems: "center",
                    marginBottom: "15px",
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        marginBottom: "8px",
                      }}
                    >
                      <FileText size={16} style={{ color: "#3b82f6" }} />
                      <span style={{ color: "#e2e8f0", fontWeight: "500" }}>
                        Invoice
                      </span>
                    </div>
                    <div
                      style={{
                        color: "#94a3b8",
                        fontSize: "14px",
                        marginBottom: "4px",
                      }}
                    >
                      {match.invoice.filename}
                    </div>
                    <div
                      style={{ display: "flex", gap: "15px", fontSize: "12px" }}
                    >
                      <span style={{ color: "#64748b" }}>
                        #{match.invoice.document_number}
                      </span>
                      <span style={{ color: "#64748b" }}>
                        {match.invoice.vendor_name}
                      </span>
                      <span style={{ color: "#64748b" }}>
                        ${match.invoice.total}
                      </span>
                    </div>
                  </div>

                  <ArrowRight size={16} style={{ color: "#6b7280" }} />

                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        marginBottom: "8px",
                      }}
                    >
                      <Package size={16} style={{ color: "#10b981" }} />
                      <span style={{ color: "#e2e8f0", fontWeight: "500" }}>
                        Purchase Order
                      </span>
                    </div>
                    <div
                      style={{
                        color: "#94a3b8",
                        fontSize: "14px",
                        marginBottom: "4px",
                      }}
                    >
                      {match.matched_po.filename}
                    </div>
                    <div
                      style={{ display: "flex", gap: "15px", fontSize: "12px" }}
                    >
                      <span style={{ color: "#64748b" }}>
                        #{match.matched_po.document_number}
                      </span>
                      <span style={{ color: "#64748b" }}>
                        {match.matched_po.vendor_name}
                      </span>
                      <span style={{ color: "#64748b" }}>
                        ${match.matched_po.total}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Validation Summary */}
                <div
                  style={{ display: "flex", gap: "15px", marginBottom: "15px" }}
                >
                  <div
                    style={{
                      background: match.validation.vendor_match
                        ? "rgba(34, 197, 94, 0.2)"
                        : "rgba(239, 68, 68, 0.2)",
                      color: match.validation.vendor_match
                        ? "#22c55e"
                        : "#ef4444",
                      padding: "6px 12px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    {match.validation.vendor_match ? (
                      <CheckCircle size={14} />
                    ) : (
                      <XCircle size={14} />
                    )}
                    Vendor: {match.validation.vendor_similarity}%
                  </div>
                  <div
                    style={{
                      background: match.validation.total_match
                        ? "rgba(34, 197, 94, 0.2)"
                        : "rgba(239, 68, 68, 0.2)",
                      color: match.validation.total_match
                        ? "#22c55e"
                        : "#ef4444",
                      padding: "6px 12px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    {match.validation.total_match ? (
                      <CheckCircle size={14} />
                    ) : (
                      <XCircle size={14} />
                    )}
                    Amount: ${match.validation.total_difference} diff
                  </div>
                  <div
                    style={{
                      background: match.validation.items_match
                        ? "rgba(34, 197, 94, 0.2)"
                        : "rgba(239, 68, 68, 0.2)",
                      color: match.validation.items_match
                        ? "#22c55e"
                        : "#ef4444",
                      padding: "6px 12px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    {match.validation.items_match ? (
                      <CheckCircle size={14} />
                    ) : (
                      <XCircle size={14} />
                    )}
                    Items: {match.validation.matched_items_count}/
                    {match.validation.matched_items_count +
                      match.validation.mismatched_items_count}
                  </div>
                </div>

                {/* Issues */}
                {match.validation.issues &&
                  match.validation.issues.length > 0 && (
                    <div style={{ marginBottom: "15px" }}>
                      <div
                        style={{
                          color: "#f59e0b",
                          fontSize: "14px",
                          fontWeight: "500",
                          marginBottom: "8px",
                        }}
                      >
                        Issues Found:
                      </div>
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "8px",
                        }}
                      >
                        {match.validation.issues.map((issue, issueIndex) => (
                          <div
                            key={issueIndex}
                            style={{
                              background: "rgba(245, 158, 11, 0.2)",
                              color: "#f59e0b",
                              padding: "4px 8px",
                              borderRadius: "6px",
                              fontSize: "12px",
                            }}
                          >
                            {issue}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Expanded Details */}
                {selectedMatch === index && (
                  <div
                    style={{
                      borderTop: "1px solid #374151",
                      paddingTop: "20px",
                      marginTop: "20px",
                    }}
                  >
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "30px",
                      }}
                    >
                      {/* Invoice Details */}
                      <div>
                        <h4
                          style={{
                            color: "#e2e8f0",
                            marginBottom: "15px",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <FileText size={18} style={{ color: "#3b82f6" }} />
                          Invoice Details
                        </h4>
                        <div
                          style={{
                            background: "rgba(59, 130, 246, 0.1)",
                            borderRadius: "10px",
                            padding: "15px",
                          }}
                        >
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 1fr",
                              gap: "10px",
                              fontSize: "14px",
                            }}
                          >
                            <div>
                              <span style={{ color: "#94a3b8" }}>
                                Document #:
                              </span>
                              <div
                                style={{ color: "#e2e8f0", fontWeight: "500" }}
                              >
                                {match.invoice.document_number}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: "#94a3b8" }}>Vendor:</span>
                              <div
                                style={{ color: "#e2e8f0", fontWeight: "500" }}
                              >
                                {match.invoice.vendor_name}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: "#94a3b8" }}>Total:</span>
                              <div
                                style={{ color: "#e2e8f0", fontWeight: "500" }}
                              >
                                ${match.invoice.total}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: "#94a3b8" }}>Items:</span>
                              <div
                                style={{ color: "#e2e8f0", fontWeight: "500" }}
                              >
                                {match.invoice.data.items?.length || 0}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* PO Details */}
                      <div>
                        <h4
                          style={{
                            color: "#e2e8f0",
                            marginBottom: "15px",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <Package size={18} style={{ color: "#10b981" }} />
                          Purchase Order Details
                        </h4>
                        <div
                          style={{
                            background: "rgba(16, 185, 129, 0.1)",
                            borderRadius: "10px",
                            padding: "15px",
                          }}
                        >
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 1fr",
                              gap: "10px",
                              fontSize: "14px",
                            }}
                          >
                            <div>
                              <span style={{ color: "#94a3b8" }}>
                                Document #:
                              </span>
                              <div
                                style={{ color: "#e2e8f0", fontWeight: "500" }}
                              >
                                {match.matched_po.document_number}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: "#94a3b8" }}>Vendor:</span>
                              <div
                                style={{ color: "#e2e8f0", fontWeight: "500" }}
                              >
                                {match.matched_po.vendor_name}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: "#94a3b8" }}>Total:</span>
                              <div
                                style={{ color: "#e2e8f0", fontWeight: "500" }}
                              >
                                ${match.matched_po.total}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: "#94a3b8" }}>Items:</span>
                              <div
                                style={{ color: "#e2e8f0", fontWeight: "500" }}
                              >
                                {match.matched_po.data.items?.length || 0}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Recommendation */}
                    <div style={{ marginTop: "20px" }}>
                      <h4 style={{ color: "#e2e8f0", marginBottom: "10px" }}>
                        Recommendation
                      </h4>
                      <div
                        style={{
                          background: statusDisplay.bg,
                          color: statusDisplay.color,
                          padding: "15px",
                          borderRadius: "10px",
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                        }}
                      >
                        {match.validation.recommendation === "approve" ? (
                          <ThumbsUp size={20} />
                        ) : match.validation.recommendation === "review" ? (
                          <AlertCircle size={20} />
                        ) : (
                          <ThumbsDown size={20} />
                        )}
                        <strong>
                          {match.validation.recommendation === "approve"
                            ? "APPROVE this match"
                            : match.validation.recommendation === "review"
                            ? "REVIEW REQUIRED"
                            : "REJECT this match"}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Render unmatched invoices
  const renderUnmatchedInvoices = () => {
    if (
      !result ||
      !result.unmatched_invoices ||
      result.unmatched_invoices.length === 0
    )
      return null;

    return (
      <div
        style={{
          background: "linear-gradient(135deg, #dc2626 0%, #ef4444 100%)",
          borderRadius: "20px",
          padding: "30px",
          marginBottom: "30px",
          color: "white",
        }}
      >
        <h2
          style={{
            marginBottom: "20px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <AlertTriangle size={24} />
          Unmatched Invoices ({result.unmatched_invoices.length})
        </h2>
        <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
          {result.unmatched_invoices.map((invoice, index) => (
            <div
              key={index}
              style={{
                background: "rgba(255, 255, 255, 0.1)",
                borderRadius: "10px",
                padding: "15px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ fontWeight: "600", marginBottom: "5px" }}>
                  {invoice.filename}
                </div>
                <div style={{ fontSize: "14px", opacity: 0.9 }}>
                  {invoice.vendor_name} • #{invoice.document_number} • $
                  {invoice.total}
                </div>
              </div>
              <div
                style={{
                  background: "rgba(255, 255, 255, 0.2)",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              >
                {invoice.reason}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        minHeight: "100vh",
        background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
        padding: "20px",
        color: "#e2e8f0",
      }}
    >
      <div style={{ maxWidth: "1400px", margin: "0 auto" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "40px" }}>
          <h1
            style={{
              fontSize: "48px",
              fontWeight: "800",
              background:
                "linear-gradient(135deg, #6366f1 0%, #8b5cf6 40%, #ec4899 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              marginBottom: "10px",
            }}
          >
            AI Invoice Matcher
          </h1>
          <p
            style={{ fontSize: "18px", color: "#94a3b8", marginBottom: "20px" }}
          >
            Lightning-fast document processing with smart matching algorithms
          </p>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "15px",
              background: "rgba(99, 102, 241, 0.1)",
              padding: "10px 20px",
              borderRadius: "20px",
              border: "1px solid rgba(99, 102, 241, 0.3)",
            }}
          >
            <Sparkles size={20} style={{ color: "#6366f1" }} />
            <span style={{ color: "#e2e8f0", fontSize: "14px" }}>
              Powered by Advanced AI & Smart Algorithms
            </span>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div
            style={{
              background: "linear-gradient(135deg, #dc2626 0%, #ef4444 100%)",
              color: "white",
              padding: "20px",
              borderRadius: "15px",
              marginBottom: "30px",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <XCircle size={24} />
            <div>
              <strong>Error:</strong> {error}
            </div>
          </div>
        )}

        {/* Main Content */}
        {!result && !processing && renderFileUpload()}
        {processing && renderProcessing()}

        {result && (
          <>
            {renderSummary()}
            {renderMatches()}
            {renderUnmatchedInvoices()}

            {/* Actions */}
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: "20px",
                marginTop: "40px",
              }}
            >
              <button
                onClick={() => exportReport("json")}
                style={{
                  background:
                    "linear-gradient(135deg, #059669 0%, #10b981 100%)",
                  color: "white",
                  border: "none",
                  padding: "12px 24px",
                  borderRadius: "10px",
                  cursor: "pointer",
                  fontSize: "14px",
                  fontWeight: "600",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <Download size={18} />
                Export JSON Report
              </button>
              <button
                onClick={() => exportReport("csv")}
                style={{
                  background:
                    "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
                  color: "white",
                  border: "none",
                  padding: "12px 24px",
                  borderRadius: "10px",
                  cursor: "pointer",
                  fontSize: "14px",
                  fontWeight: "600",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <BarChart3 size={18} />
                Export CSV Report
              </button>
              <button
                onClick={resetForm}
                style={{
                  background:
                    "linear-gradient(135deg, #374151 0%, #4b5563 100%)",
                  color: "white",
                  border: "none",
                  padding: "12px 24px",
                  borderRadius: "10px",
                  cursor: "pointer",
                  fontSize: "14px",
                  fontWeight: "600",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <RefreshCw size={18} />
                Start Over
              </button>
            </div>
          </>
        )}
      </div>

      {/* Add CSS animations */}
      <style>
        {`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');
        `}
      </style>
    </div>
  );
};

export default InvoiceMatcherNew;
