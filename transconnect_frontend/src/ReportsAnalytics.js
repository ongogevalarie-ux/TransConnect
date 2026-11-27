
import React, { useCallback, useEffect, useState } from "react";
import api from "./services/api";

function ReportsAnalytics() {
  const [report, setReport] = useState(null);
  const [period, setPeriod] = useState("12m");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState("");

  const getReports = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("reports/admin/", {
        params: { period },
      });

      setReport(response.data);
    } catch (err) {
      if (err.response?.status === 401) {
        setError("Your session has expired. Please log in again.");
      } else if (err.response?.status === 403) {
        setError("Administrator access is required to view reports.");
      } else {
        setError(
          err.response?.data?.detail ||
          "Unable to retrieve platform reports."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    getReports();
  }, [getReports]);

  const exportReport = async (format) => {
    try {
      setExporting(format);

      const response = await api.get("reports/admin/", {
        params: { period, export: format },
        responseType: "blob",
      });

      const contentType =
        format === "xlsx"
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "application/pdf";

      const blob = new Blob([response.data], {
        type: contentType,
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download =
        format === "xlsx"
          ? "transconnect_report.xlsx"
          : "transconnect_report.pdf";

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Unable to export the report. Please try again.");
    } finally {
      setExporting("");
    }
  };

  const currency = (value) =>
    `KSh ${Number(value || 0).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const StatCard = ({ label, value, description }) => (
    <div className="tc-report-stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{description}</small>
    </div>
  );

  const BarChart = ({ title, data, labelKey, valueKey }) => {
    const maximum = Math.max(
      1,
      ...data.map((item) => Number(item[valueKey] || 0))
    );

    return (
      <div className="tc-report-chart-card">
        <h3>{title}</h3>

        {data.length === 0 ? (
          <p className="tc-report-empty">No data available for this period.</p>
        ) : (
          <div className="tc-report-bars">
            {data.map((item, index) => (
              <div className="tc-report-bar-row" key={index}>
                <span className="tc-report-bar-label">
                  {item[labelKey]}
                </span>

                <div className="tc-report-bar-track">
                  <div
                    className="tc-report-bar-fill"
                    style={{
                      width: `${
                        (Number(item[valueKey] || 0) / maximum) * 100
                      }%`,
                    }}
                  />
                </div>

                <strong>{item[valueKey]}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="tc-reports-section">
      <div className="tc-reports-header">
        <div>
          <span className="tc-admin-eyebrow">PLATFORM INSIGHTS</span>
          <h2>Reports & Analytics</h2>
          <p>
            Monitor platform performance, bookings, payments and operators.
          </p>
        </div>

        <button
          className="tc-admin-refresh"
          onClick={getReports}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh reports"}
        </button>
      </div>

      <div className="tc-reports-toolbar">
        <div>
          <label htmlFor="tc-report-period">Reporting period</label>

          <select
            id="tc-report-period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="12m">Last 12 months</option>
            <option value="all">All time</option>
          </select>
        </div>

        <div className="tc-report-export-buttons">
          <button
            onClick={() => exportReport("xlsx")}
            disabled={loading || !!exporting}
          >
            {exporting === "xlsx" ? "Exporting..." : "Export Excel"}
          </button>

          <button
            onClick={() => exportReport("pdf")}
            disabled={loading || !!exporting}
          >
            {exporting === "pdf" ? "Exporting..." : "Export PDF"}
          </button>
        </div>
      </div>

      {error && <div className="tc-admin-error">{error}</div>}

      {loading && !report ? (
        <div className="tc-report-loading">
          Loading platform analytics...
        </div>
      ) : report ? (
        <>
          <div className="tc-report-subheading">
            <h3>Platform overview</h3>
            <span>
              Generated {new Date(report.generated_at).toLocaleString("en-KE")}
            </span>
          </div>

          <div className="tc-report-stat-grid">
            <StatCard
              label="Total bookings"
              value={report.booking_statistics.total}
              description="Bookings in selected period"
            />

            <StatCard
              label="Confirmed bookings"
              value={report.booking_statistics.confirmed}
              description="Approved reservations"
            />

            <StatCard
              label="Verified revenue"
              value={currency(report.verified_revenue)}
              description="Safaricom-verified successful payments"
            />

            <StatCard
              label="Successful payments"
              value={report.payment_statistics.successful}
              description="Successful transactions"
            />

            <StatCard
              label="Total passengers"
              value={report.passenger_statistics.total}
              description="Registered passenger accounts"
            />

            <StatCard
              label="Active operators"
              value={report.operator_statistics.active}
              description="Currently active companies"
            />
          </div>

          <div className="tc-report-subheading">
            <h3>Booking performance</h3>
          </div>

          <div className="tc-report-stat-grid">
            <StatCard
              label="Pending"
              value={report.booking_statistics.pending}
              description="Awaiting confirmation"
            />

            <StatCard
              label="Rejected"
              value={report.booking_statistics.rejected}
              description="Rejected bookings"
            />

            <StatCard
              label="Cancelled"
              value={report.booking_statistics.cancelled}
              description="Cancelled bookings"
            />

            <StatCard
              label="Failed payments"
              value={report.payment_statistics.failed}
              description="Failed transactions"
            />
          </div>

          <div className="tc-report-chart-grid">
            <BarChart
              title="Monthly booking trends"
              data={report.booking_trends}
              labelKey="month"
              valueKey="total"
            />

            <BarChart
              title="Passenger registration trends"
              data={report.passenger_trends}
              labelKey="month"
              valueKey="total"
            />
          </div>

          <div className="tc-report-chart-grid">
            <BarChart
              title="Bookings by operator"
              data={report.operator_performance}
              labelKey="name"
              valueKey="total_bookings"
            />

            <BarChart
              title="Popular routes"
              data={report.popular_routes}
              labelKey="origin"
              valueKey="total_bookings"
            />
          </div>

          <div className="tc-report-table-card">
            <h3>Operator performance</h3>

            <div className="tc-report-table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Operator</th>
                    <th>Status</th>
                    <th>Total bookings</th>
                  </tr>
                </thead>

                <tbody>
                  {report.operator_performance.map((operator) => (
                    <tr key={operator.id}>
                      <td>{operator.name}</td>
                      <td>{operator.status}</td>
                      <td>{operator.total_bookings}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="tc-report-table-card">
            <h3>Verified revenue by operator</h3>

            <div className="tc-report-table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Operator</th>
                    <th>Verified revenue</th>
                  </tr>
                </thead>

                <tbody>
                  {report.revenue_by_operator.map((item, index) => (
                    <tr key={index}>
                      <td>{item.operator}</td>
                      <td>{currency(item.revenue)}</td>
                    </tr>
                  ))}

                  {report.revenue_by_operator.length === 0 && (
                    <tr>
                      <td colSpan="2">No verified revenue recorded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="tc-report-table-card">
            <h3>Popular routes</h3>

            <div className="tc-report-table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Origin</th>
                    <th>Destination</th>
                    <th>Bookings</th>
                  </tr>
                </thead>

                <tbody>
                  {report.popular_routes.map((route) => (
                    <tr key={route.id}>
                      <td>{route.origin}</td>
                      <td>{route.destination}</td>
                      <td>{route.total_bookings}</td>
                    </tr>
                  ))}

                  {report.popular_routes.length === 0 && (
                    <tr>
                      <td colSpan="3">No route bookings recorded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}

export default ReportsAnalytics;
