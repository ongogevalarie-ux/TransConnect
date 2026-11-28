
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import operatorApi from "./services/operatorApi";

const getList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
};

function OperatorManifests({ profile }) {
  const [departures, setDepartures] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selectedDeparture, setSelectedDeparture] = useState("");
  const [statusFilter, setStatusFilter] = useState("CONFIRMED");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadManifestData();
  }, []);

  const loadManifestData = async () => {
    setLoading(true);
    setError("");

    try {
      const [departureResponse, bookingResponse] = await Promise.all([
        operatorApi.get("schedules/departures/"),
        operatorApi.get("bookings/operator/"),
      ]);

      const departureList = getList(departureResponse.data);
      const bookingList = getList(bookingResponse.data);

      departureList.sort((a, b) =>
        String(a.travel_date || "").localeCompare(
          String(b.travel_date || "")
        )
      );

      setDepartures(departureList);
      setBookings(bookingList);

      if (departureList.length > 0) {
        setSelectedDeparture(String(departureList[0].id));
      }
    } catch (err) {
      console.error("Unable to load passenger manifests:", err);
      setError(
        "Unable to load passenger manifest information. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const currentDeparture = departures.find(
    (departure) => String(departure.id) === selectedDeparture
  );

  const departureBookings = useMemo(() => {
    return bookings.filter(
      (booking) =>
        String(booking.departure) === selectedDeparture
    );
  }, [bookings, selectedDeparture]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === "ALL") return departureBookings;

    return departureBookings.filter(
      (booking) => booking.status === statusFilter
    );
  }, [departureBookings, statusFilter]);

  const confirmedCount = departureBookings.filter(
    (booking) => booking.status === "CONFIRMED"
  ).length;

  const totalSeats = departureBookings
    .filter((booking) => booking.status === "CONFIRMED")
    .reduce(
      (total, booking) => total + Number(booking.seats_requested || 0),
      0
    );

  const getSeats = (booking) => {
    if (Array.isArray(booking.selected_seats)) {
      return booking.selected_seats.join(", ") || "Not allocated";
    }

    return booking.selected_seats || "Not allocated";
  };

  const getReference = (booking) => {
    return booking.booking_reference
      ? String(booking.booking_reference).slice(0, 8).toUpperCase()
      : `#${booking.id}`;
  };

  const exportCSV = () => {
    if (filteredBookings.length === 0) return;

    const rows = [
      [
        "Passenger Name",
        "Phone",
        "Booking Reference",
        "Seats",
        "Number of Seats",
        "Booking Status",
        "Payment Status",
      ],
      ...filteredBookings.map((booking) => [
        booking.passenger_name,
        booking.passenger_phone,
        booking.booking_reference,
        getSeats(booking),
        booking.seats_requested,
        booking.status,
        booking.payment_status,
      ]),
    ];

    const csvContent = rows
      .map((row) =>
        row
          .map((value) =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `passenger-manifest-${currentDeparture?.travel_date || "export"}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="operator-page operator-manifests-page">
      <div className="operator-page-heading">
        <div>
          <span className="operator-dashboard-kicker">
            OPERATOR WORKSPACE
          </span>

          <h1>Passenger Manifests</h1>

          <p>
            View and prepare passenger lists for your company's scheduled departures.
          </p>
        </div>

        <Link
          to="/operator-dashboard"
          className="operator-secondary-button"
        >
          Back to dashboard
        </Link>
      </div>

      {error && (
        <div className="operator-message operator-message-error">
          {error}
        </div>
      )}

      {loading ? (
        <div className="operator-manifest-empty">
          Loading passenger manifest information...
        </div>
      ) : (
        <>
          <div className="operator-manifest-controls">
            <div className="operator-manifest-field">
              <label htmlFor="manifest-departure">
                Select departure
              </label>

              <select
                id="manifest-departure"
                value={selectedDeparture}
                onChange={(e) => setSelectedDeparture(e.target.value)}
              >
                <option value="">Choose a departure</option>

                {departures.map((departure) => (
                  <option key={departure.id} value={departure.id}>
                    {departure.schedule_details?.route || "Route"}
                    {" — "}
                    {departure.travel_date}
                    {" — "}
                    {departure.schedule_details?.departure_time || ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="operator-manifest-field">
              <label htmlFor="manifest-status">
                Booking status
              </label>

              <select
                id="manifest-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="CONFIRMED">Confirmed passengers</option>
                <option value="PENDING">Pending bookings</option>
                <option value="REJECTED">Rejected bookings</option>
                <option value="CANCELLED">Cancelled bookings</option>
                <option value="ALL">All bookings</option>
              </select>
            </div>

            <button
              type="button"
              className="operator-primary-button"
              onClick={loadManifestData}
            >
              Refresh
            </button>
          </div>

          {!selectedDeparture ? (
            <div className="operator-manifest-empty">
              <h3>No departures available</h3>
              <p>
                Create a departure before preparing a passenger manifest.
              </p>
            </div>
          ) : (
            <>
              <div className="operator-manifest-summary">
                <div>
                  <span>Confirmed passengers</span>
                  <strong>{confirmedCount}</strong>
                </div>

                <div>
                  <span>Confirmed seats</span>
                  <strong>{totalSeats}</strong>
                </div>

                <div>
                  <span>Total bookings</span>
                  <strong>{departureBookings.length}</strong>
                </div>
              </div>

              <div className="operator-manifest-trip">
                <div>
                  <span>SELECTED JOURNEY</span>
                  <h2>
                    {currentDeparture?.schedule_details?.route || "Journey"}
                  </h2>
                  <p>
                    Travel date: {currentDeparture?.travel_date || "Not specified"}
                  </p>
                </div>

                <div>
                  <span>Departure time</span>
                  <strong>
                    {currentDeparture?.schedule_details?.departure_time || "Not specified"}
                  </strong>
                </div>

                <div>
                  <span>Arrival time</span>
                  <strong>
                    {currentDeparture?.schedule_details?.arrival_time || "Not specified"}
                  </strong>
                </div>
              </div>

              <div className="operator-manifest-table-heading">
                <div>
                  <h2>Passenger list</h2>
                  <p>
                    {filteredBookings.length} booking(s) displayed
                  </p>
                </div>

                <div className="operator-manifest-actions">
                  <button
                    type="button"
                    className="operator-export-button"
                    onClick={exportCSV}
                    disabled={filteredBookings.length === 0}
                  >
                    Export CSV
                  </button>

                  <button
                    type="button"
                    className="operator-primary-button"
                    onClick={handlePrint}
                    disabled={filteredBookings.length === 0}
                  >
                    Print manifest
                  </button>
                </div>
              </div>

              <div className="operator-manifest-table-wrap">
                <table className="operator-manifest-table">
                  <thead>
                    <tr>
                      <th>No.</th>
                      <th>Passenger</th>
                      <th>Phone number</th>
                      <th>Booking reference</th>
                      <th>Seat numbers</th>
                      <th>Seats</th>
                      <th>Booking status</th>
                      <th>Payment status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredBookings.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="operator-manifest-no-data">
                          No bookings found for this selection.
                        </td>
                      </tr>
                    ) : (
                      filteredBookings.map((booking, index) => (
                        <tr key={booking.id}>
                          <td>{index + 1}</td>
                          <td>{booking.passenger_name}</td>
                          <td>{booking.passenger_phone}</td>
                          <td>{getReference(booking)}</td>
                          <td>{getSeats(booking)}</td>
                          <td>{booking.seats_requested}</td>
                          <td>
                            <span className={`operator-manifest-status ${String(
                              booking.status || ""
                            ).toLowerCase()}`}>
                              {booking.status}
                            </span>
                          </td>
                          <td>{booking.payment_status || "Not available"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default OperatorManifests;
