
import React, { useEffect, useState } from "react";
import operatorApi from "./services/operatorApi";
import "./OperatorReports.css";

function OperatorReports() {
  const [period, setPeriod] = useState("month");
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchReports = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await operatorApi.get(
        `bookings/operator/reports/?period=${period}`
      );

      setReports(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        err.response?.data?.error ||
        "Unable to load reports. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [period]);

  const formatMoney = (amount) =>
    `KSh ${Number(amount || 0).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const getStatusCount = (items, status) =>
    items?.find((item) => item.status === status)?.count || 0;

  const exportCSV = () => {
    if (!reports) return;

    const rows = [
      ["TRANS-CONNECT - OPERATOR REPORT"],
      ["Operator", reports.operator],
      ["Period", reports.period.type],
      [],
      ["BOOKING SUMMARY"],
      ["Total bookings", reports.booking_summary.total_bookings],
      ["Pending", getStatusCount(reports.booking_summary.status_breakdown, "PENDING")],
      ["Confirmed", getStatusCount(reports.booking_summary.status_breakdown, "CONFIRMED")],
      ["Rejected", getStatusCount(reports.booking_summary.status_breakdown, "REJECTED")],
      ["Cancelled", getStatusCount(reports.booking_summary.status_breakdown, "CANCELLED")],
      [],
      ["REVENUE SUMMARY"],
      ["Verified revenue", reports.revenue_summary.verified_revenue],
      ["Successful verified payments", reports.revenue_summary.successful_verified_payments],
      [],
      ["POPULAR ROUTES"],
      ["Origin", "Destination", "Bookings"],
      ...reports.popular_routes.map((route) => [
        route.schedule__route__origin,
        route.schedule__route__destination,
        route.booking_count,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "transconnect-operator-report.csv";
    link.click();

    window.URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="operator-reports-page">
        <p className="operator-reports-message">Loading reports...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="operator-reports-page">
        <h2>Reports & Analytics</h2>
        <p className="operator-reports-error">{error}</p>
        <button onClick={fetchReports}>Try again</button>
      </div>
    );
  }

  if (!reports) return null;

  const bookingStatuses = [
    { label: "Confirmed", status: "CONFIRMED" },
    { label: "Pending", status: "PENDING" },
    { label: "Rejected", status: "REJECTED" },
    { label: "Cancelled", status: "CANCELLED" },
  ];

  return (
    <div className="operator-reports-page">

      <div className="operator-reports-header">
        <div>
          <h2>Reports & Analytics</h2>
          <p>
            Monitor bookings, revenue and transport performance for{" "}
            <strong>{reports.operator}</strong>.
          </p>
        </div>

        <div className="operator-reports-actions">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="day">Today</option>
            <option value="week">This week</option>
            <option value="month">This month</option>
            <option value="all">All time</option>
          </select>

          <button onClick={exportCSV}>
            Export CSV
          </button>
        </div>
      </div>

      <div className="operator-report-cards">

        <div className="operator-report-card">
          <span>Total Bookings</span>
          <h3>{reports.booking_summary.total_bookings}</h3>
          <small>Bookings in selected period</small>
        </div>

        <div className="operator-report-card">
          <span>Confirmed Bookings</span>
          <h3>
            {getStatusCount(
              reports.booking_summary.status_breakdown,
              "CONFIRMED"
            )}
          </h3>
          <small>Confirmed passenger bookings</small>
        </div>

        <div className="operator-report-card">
          <span>Verified Revenue</span>
          <h3>{formatMoney(reports.revenue_summary.verified_revenue)}</h3>
          <small>Safaricom-verified payments</small>
        </div>

        <div className="operator-report-card">
          <span>Successful Payments</span>
          <h3>
            {reports.revenue_summary.successful_verified_payments}
          </h3>
          <small>Verified M-Pesa transactions</small>
        </div>

      </div>

      <div className="operator-report-section">
        <h3>Booking Overview</h3>

        <div className="operator-report-status-grid">
          {bookingStatuses.map((item) => (
            <div className="operator-report-status" key={item.status}>
              <span>{item.label}</span>
              <strong>
                {getStatusCount(
                  reports.booking_summary.status_breakdown,
                  item.status
                )}
              </strong>
            </div>
          ))}
        </div>
      </div>

      <div className="operator-report-section">
        <h3>Payment Overview</h3>

        <div className="operator-report-status-grid">
          {["SUCCESS", "PENDING", "FAILED", "CANCELLED"].map((status) => (
            <div className="operator-report-status" key={status}>
              <span>{status}</span>
              <strong>
                {getStatusCount(
                  reports.payment_summary.status_breakdown,
                  status
                )}
              </strong>
            </div>
          ))}
        </div>

        <p className="operator-report-note">
          Revenue includes only successful payments verified by Safaricom.
        </p>
      </div>

      <div className="operator-report-section">
        <h3>Popular Routes</h3>

        {reports.popular_routes.length === 0 ? (
          <p>No route booking data available for this period.</p>
        ) : (
          <div className="operator-report-table-wrapper">
            <table className="operator-report-table">
              <thead>
                <tr>
                  <th>Origin</th>
                  <th>Destination</th>
                  <th>Total Bookings</th>
                </tr>
              </thead>

              <tbody>
                {reports.popular_routes.map((route, index) => (
                  <tr key={index}>
                    <td>{route.schedule__route__origin}</td>
                    <td>{route.schedule__route__destination}</td>
                    <td>{route.booking_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="operator-report-section">
        <h3>Departure Performance</h3>

        {reports.departure_performance.length === 0 ? (
          <p>No departure data available for this period.</p>
        ) : (
          <div className="operator-report-table-wrapper">
            <table className="operator-report-table">
              <thead>
                <tr>
                  <th>Travel Date</th>
                  <th>Route</th>
                  <th>Departure Time</th>
                  <th>Bookings</th>
                </tr>
              </thead>

              <tbody>
                {reports.departure_performance.map((departure, index) => (
                  <tr key={index}>
                    <td>{departure.departure__travel_date}</td>
                    <td>
                      {departure.schedule__route__origin} -{" "}
                      {departure.schedule__route__destination}
                    </td>
                    <td>{departure.schedule__departure_time}</td>
                    <td>{departure.booking_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}

export default OperatorReports;
