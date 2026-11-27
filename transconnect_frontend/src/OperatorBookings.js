
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import operatorApi from "./services/operatorApi";

function OperatorBookings({ profile }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [filter, setFilter] = useState("ALL");

  const canManage = [
    "COMPANY_ADMIN",
    "OPERATIONS_MANAGER",
    "BOOKING_OFFICER",
  ].includes(profile?.role);

  const loadBookings = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await operatorApi.get("bookings/operator/");

      const data = Array.isArray(response.data)
        ? response.data
        : response.data.results || [];

      setBookings(data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load company bookings."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const handleBookingAction = async (booking, status) => {
    const action = status === "CONFIRMED" ? "confirm" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this booking?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setUpdatingId(booking.id);

    try {
      await operatorApi.patch(
        `bookings/operator/${booking.id}/`,
        { status }
      );

      setSuccess(
        `Booking ${action === "confirm" ? "confirmed" : "rejected"} successfully.`
      );

      setSelectedBooking(null);
      await loadBookings();
    } catch (err) {
      const responseData = err.response?.data;

      if (responseData && typeof responseData === "object") {
        const messages = Object.entries(responseData)
          .map(([field, value]) => {
            const detail = Array.isArray(value)
              ? value.join(", ")
              : String(value);

            return `${field}: ${detail}`;
          });

        setError(messages.join(" | "));
      } else {
        setError("Unable to update this booking.");
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredBookings = bookings.filter((booking) => {
    if (filter === "ALL") return true;
    return booking.status === filter;
  });

  const formatDate = (date) => {
    if (!date) return "Not specified";

    return new Date(`${date}T00:00:00`).toLocaleDateString(
      "en-KE",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
      }
    );
  };

  const formatAmount = (amount) => {
    if (amount === null || amount === undefined) return "Not available";

    return `KSh ${Number(amount).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const getStatusClass = (status) => {
    return `operator-booking-status operator-booking-status-${(
      status || ""
    ).toLowerCase()}`;
  };

  const pendingCount = bookings.filter(
    (booking) => booking.status === "PENDING"
  ).length;

  const confirmedCount = bookings.filter(
    (booking) => booking.status === "CONFIRMED"
  ).length;

  const rejectedCount = bookings.filter(
    (booking) => booking.status === "REJECTED"
  ).length;

  return (
    <div className="operator-bookings-page">
      <div className="operator-page-heading">
        <div>
          <span className="operator-dashboard-kicker">
            OPERATOR WORKSPACE
          </span>

          <h1>Booking management</h1>

          <p>
            Manage passenger bookings for{" "}
            <strong>{profile?.company || "your company"}</strong>.
          </p>
        </div>

        <Link
          to="/operator-dashboard"
          className="operator-back-link"
        >
          Back to dashboard
        </Link>
      </div>

      {error && (
        <div className="operator-message operator-message-error">
          {error}
        </div>
      )}

      {success && (
        <div className="operator-message operator-message-success">
          {success}
        </div>
      )}

      <div className="operator-booking-summary">
        <div>
          <span>Total bookings</span>
          <strong>{bookings.length}</strong>
        </div>

        <div>
          <span>Pending</span>
          <strong>{pendingCount}</strong>
        </div>

        <div>
          <span>Confirmed</span>
          <strong>{confirmedCount}</strong>
        </div>

        <div>
          <span>Rejected</span>
          <strong>{rejectedCount}</strong>
        </div>
      </div>

      <section className="operator-booking-list-section">
        <div className="operator-booking-list-heading">
          <div>
            <h2>Company bookings</h2>
            <p>
              Review passenger details and booking status.
            </p>
          </div>

          <button
            type="button"
            className="operator-refresh-button"
            onClick={loadBookings}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        <div className="operator-booking-filters">
          {["ALL", "PENDING", "CONFIRMED", "REJECTED", "CANCELLED"].map(
            (status) => (
              <button
                key={status}
                type="button"
                className={
                  filter === status
                    ? "operator-booking-filter active"
                    : "operator-booking-filter"
                }
                onClick={() => setFilter(status)}
              >
                {status === "ALL" ? "All bookings" : status}
              </button>
            )
          )}
        </div>

        {loading ? (
          <p className="operator-empty-message">
            Loading company bookings...
          </p>
        ) : filteredBookings.length === 0 ? (
          <p className="operator-empty-message">
            No bookings found for this filter.
          </p>
        ) : (
          <div className="operator-booking-table-wrapper">
            <table className="operator-booking-table">
              <thead>
                <tr>
                  <th>Booking reference</th>
                  <th>Passenger</th>
                  <th>Journey</th>
                  <th>Travel date</th>
                  <th>Seats</th>
                  <th>Amount</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredBookings.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <strong>
                        {String(booking.booking_reference).slice(0, 8)}
                      </strong>
                    </td>

                    <td>
                      <strong>{booking.passenger_name}</strong>
                      <small>{booking.passenger_phone}</small>
                    </td>

                    <td>
                      {booking.origin} → {booking.destination}
                      <small>{booking.operator}</small>
                    </td>

                    <td>{formatDate(booking.travel_date)}</td>

                    <td>
                      {booking.selected_seats?.join(", ") || "Not available"}
                    </td>

                    <td>{formatAmount(booking.total_amount)}</td>

                    <td>{booking.payment_status || "Not available"}</td>

                    <td>
                      <span className={getStatusClass(booking.status)}>
                        {booking.status}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="operator-view-booking-button"
                        onClick={() => setSelectedBooking(booking)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedBooking && (
        <div className="operator-booking-modal-backdrop">
          <section
            className="operator-booking-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="operator-booking-modal-title"
          >
            <div className="operator-booking-modal-heading">
              <div>
                <span className="operator-dashboard-kicker">
                  BOOKING DETAILS
                </span>

                <h2 id="operator-booking-modal-title">
                  Passenger booking
                </h2>
              </div>

              <button
                type="button"
                className="operator-modal-close"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close booking details"
              >
                ×
              </button>
            </div>

            <div className="operator-booking-detail-grid">
              <div>
                <span>Booking reference</span>
                <strong>{selectedBooking.booking_reference}</strong>
              </div>

              <div>
                <span>Booking status</span>
                <strong>{selectedBooking.status}</strong>
              </div>

              <div>
                <span>Passenger name</span>
                <strong>{selectedBooking.passenger_name}</strong>
              </div>

              <div>
                <span>Email</span>
                <strong>{selectedBooking.passenger_email}</strong>
              </div>

              <div>
                <span>Phone</span>
                <strong>{selectedBooking.passenger_phone}</strong>
              </div>

              <div>
                <span>Operator</span>
                <strong>{selectedBooking.operator}</strong>
              </div>

              <div>
                <span>Origin</span>
                <strong>{selectedBooking.origin}</strong>
              </div>

              <div>
                <span>Destination</span>
                <strong>{selectedBooking.destination}</strong>
              </div>

              <div>
                <span>Departure date</span>
                <strong>{formatDate(selectedBooking.travel_date)}</strong>
              </div>

              <div>
                <span>Arrival date</span>
                <strong>{formatDate(selectedBooking.arrival_date)}</strong>
              </div>

              <div>
                <span>Departure time</span>
                <strong>{selectedBooking.departure_time}</strong>
              </div>

              <div>
                <span>Arrival time</span>
                <strong>{selectedBooking.arrival_time}</strong>
              </div>

              <div>
                <span>Number of seats</span>
                <strong>{selectedBooking.seats_requested}</strong>
              </div>

              <div>
                <span>Selected seats</span>
                <strong>
                  {selectedBooking.selected_seats?.join(", ") || "Not available"}
                </strong>
              </div>

              <div>
                <span>Fare per seat</span>
                <strong>{formatAmount(selectedBooking.fare_per_seat)}</strong>
              </div>

              <div>
                <span>Total amount</span>
                <strong>{formatAmount(selectedBooking.total_amount)}</strong>
              </div>

              <div>
                <span>Payment status</span>
                <strong>{selectedBooking.payment_status}</strong>
              </div>

              <div>
                <span>Created</span>
                <strong>
                  {selectedBooking.created_at
                    ? new Date(selectedBooking.created_at).toLocaleString()
                    : "Not available"}
                </strong>
              </div>
            </div>

            {selectedBooking.status === "PENDING" && canManage && (
              <div className="operator-booking-modal-actions">
                <button
                  type="button"
                  className="operator-confirm-booking-button"
                  onClick={() =>
                    handleBookingAction(selectedBooking, "CONFIRMED")
                  }
                  disabled={updatingId === selectedBooking.id}
                >
                  {updatingId === selectedBooking.id
                    ? "Updating..."
                    : "Confirm booking"}
                </button>

                <button
                  type="button"
                  className="operator-reject-booking-button"
                  onClick={() =>
                    handleBookingAction(selectedBooking, "REJECTED")
                  }
                  disabled={updatingId === selectedBooking.id}
                >
                  Reject booking
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default OperatorBookings;
