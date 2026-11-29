
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import operatorApi from "./services/operatorApi";

function OperatorSchedules({ profile }) {
  const [schedules, setSchedules] = useState([]);
  const [routes, setRoutes] = useState([]);

  const [routeForm, setRouteForm] = useState({
    origin: "",
    destination: "",
    distance_km: "",
  });

  const [form, setForm] = useState({
    route: "",
    departure_time: "",
    arrival_time: "",
    seat_capacity: 40,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [routeSaving, setRouteSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canManage = [
    "COMPANY_ADMIN",
    "OPERATIONS_MANAGER",
  ].includes(profile?.role);

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [scheduleResponse, routeResponse] = await Promise.all([
        operatorApi.get("schedules/"),
        operatorApi.get("routes/"),
      ]);

      setSchedules(
        Array.isArray(scheduleResponse.data)
          ? scheduleResponse.data
          : scheduleResponse.data.results || []
      );

      const routeData = Array.isArray(routeResponse.data)
        ? routeResponse.data
        : routeResponse.data.results || [];

      setRoutes(routeData.filter((route) => route.is_active));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load schedules and routes. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRouteChange = (event) => {
    const { name, value } = event.target;

    setRouteForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleScheduleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // CREATE A NEW ROUTE
  const handleCreateRoute = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const origin = routeForm.origin.trim();
    const destination = routeForm.destination.trim();

    if (!origin || !destination) {
      setError("Please enter both the origin and destination.");
      return;
    }

    if (origin.toLowerCase() === destination.toLowerCase()) {
      setError("Origin and destination cannot be the same.");
      return;
    }

    if (
      routeForm.distance_km &&
      Number(routeForm.distance_km) <= 0
    ) {
      setError("Distance must be greater than zero.");
      return;
    }

    setRouteSaving(true);

    try {
      const response = await operatorApi.post("routes/", {
        origin,
        destination,
        distance_km: routeForm.distance_km
          ? Number(routeForm.distance_km)
          : null,
        is_active: true,
      });

      setRouteForm({
        origin: "",
        destination: "",
        distance_km: "",
      });

      await loadData();

      // Automatically select the newly created route.
      setForm((previous) => ({
        ...previous,
        route: String(response.data.id),
      }));

      setSuccess("Route created successfully. You can now create its schedule.");
    } catch (err) {
      const responseData = err.response?.data;

      if (responseData && typeof responseData === "object") {
        const messages = Object.entries(responseData).map(
          ([field, value]) => {
            const detail = Array.isArray(value)
              ? value.join(", ")
              : String(value);

            return `${field}: ${detail}`;
          }
        );

        setError(messages.join(" | "));
      } else {
        setError("Unable to create route. Please try again.");
      }
    } finally {
      setRouteSaving(false);
    }
  };

  // CREATE A TRAVEL SCHEDULE
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.route) {
      setError("Please select a route.");
      return;
    }

    if (form.departure_time >= form.arrival_time) {
      setError("Arrival time must be later than departure time.");
      return;
    }

    if (Number(form.seat_capacity) < 1) {
      setError("Seat capacity must be at least 1.");
      return;
    }

    setSaving(true);

    try {
      await operatorApi.post("schedules/", {
        route: Number(form.route),
        departure_time: form.departure_time,
        arrival_time: form.arrival_time,
        seat_capacity: Number(form.seat_capacity),
      });

      setSuccess("Schedule created successfully.");

      setForm({
        route: "",
        departure_time: "",
        arrival_time: "",
        seat_capacity: 40,
      });

      await loadData();
    } catch (err) {
      const responseData = err.response?.data;

      if (responseData && typeof responseData === "object") {
        const messages = Object.entries(responseData).map(
          ([field, value]) => {
            const detail = Array.isArray(value)
              ? value.join(", ")
              : String(value);

            return `${field}: ${detail}`;
          }
        );

        setError(messages.join(" | "));
      } else {
        setError("Unable to create schedule. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (scheduleId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this schedule?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await operatorApi.delete(`schedules/${scheduleId}/`);

      setSchedules((previous) =>
        previous.filter((schedule) => schedule.id !== scheduleId)
      );

      setSuccess("Schedule deleted successfully.");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to delete this schedule."
      );
    }
  };

  return (
    <div className="operator-schedules-page">
      <div className="operator-page-heading">
        <div>
          <span className="operator-dashboard-kicker">
            OPERATOR WORKSPACE
          </span>

          <h1>Routes and travel schedules</h1>

          <p>
            Manage routes and departure times for{" "}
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

      
      {/* ROUTE AND SCHEDULE MANAGEMENT */}
      {canManage && (
        <div className="operator-management-cards">

          {/* ADD ROUTE CARD */}
          <section className="operator-route-form-card">
            <h2>Add a new route</h2>

            <p>
              Enter the starting point and destination of the journey.
            </p>

            <form onSubmit={handleCreateRoute}>
              <div className="operator-schedule-form-grid">
                <div className="operator-form-group">
                  <label htmlFor="route-origin">Origin</label>
                  <input
                    id="route-origin"
                    type="text"
                    name="origin"
                    placeholder="e.g. Nairobi"
                    value={routeForm.origin}
                    onChange={handleRouteChange}
                    maxLength={100}
                    required
                  />
                </div>

                <div className="operator-form-group">
                  <label htmlFor="route-destination">Destination</label>
                  <input
                    id="route-destination"
                    type="text"
                    name="destination"
                    placeholder="e.g. Mombasa"
                    value={routeForm.destination}
                    onChange={handleRouteChange}
                    maxLength={100}
                    required
                  />
                </div>

                <div className="operator-form-group">
                  <label htmlFor="route-distance">
                    Distance (km) - optional
                  </label>
                  <input
                    id="route-distance"
                    type="number"
                    name="distance_km"
                    min="0.1"
                    step="0.1"
                    placeholder="e.g. 485"
                    value={routeForm.distance_km}
                    onChange={handleRouteChange}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="operator-primary-button"
                disabled={routeSaving}
              >
                {routeSaving ? "Adding route..." : "Add route"}
              </button>
            </form>
          </section>

          {/* CREATE SCHEDULE CARD */}
          <section className="operator-schedule-form-card">
            <h2>Create a travel schedule</h2>

            <p>
              Select a route and provide its departure and arrival times.
            </p>

            <form onSubmit={handleSubmit}>
              <div className="operator-schedule-form-grid">
                <div className="operator-form-group">
                  <label htmlFor="schedule-route">Travel route</label>
                  <select
                    id="schedule-route"
                    name="route"
                    value={form.route}
                    onChange={handleScheduleChange}
                    required
                  >
                    <option value="">Select a route</option>

                    {routes.map((route) => (
                      <option key={route.id} value={route.id}>
                        {route.origin} → {route.destination}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="operator-form-group">
                  <label htmlFor="departure-time">
                    Departure time
                  </label>
                  <input
                    id="departure-time"
                    type="time"
                    name="departure_time"
                    value={form.departure_time}
                    onChange={handleScheduleChange}
                    required
                  />
                </div>

                <div className="operator-form-group">
                  <label htmlFor="arrival-time">
                    Arrival time
                  </label>
                  <input
                    id="arrival-time"
                    type="time"
                    name="arrival_time"
                    value={form.arrival_time}
                    onChange={handleScheduleChange}
                    required
                  />
                </div>

                <div className="operator-form-group">
                  <label htmlFor="seat-capacity">Seat capacity</label>
                  <input
                    id="seat-capacity"
                    type="number"
                    name="seat_capacity"
                    min="1"
                    value={form.seat_capacity}
                    onChange={handleScheduleChange}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="operator-primary-button"
                disabled={saving || routes.length === 0}
              >
                {saving ? "Creating schedule..." : "Create schedule"}
              </button>
            </form>
          </section>

        </div>
      )}


      {/* COMPANY SCHEDULES */}
      <section className="operator-schedule-list-section">
        <div className="operator-schedule-list-heading">
          <div>
            <h2>Company schedules</h2>
            <p>
              Schedules associated with your transport company.
            </p>
          </div>

          <button
            type="button"
            className="operator-refresh-button"
            onClick={loadData}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="operator-empty-message">
            Loading schedules...
          </p>
        ) : schedules.length === 0 ? (
          <p className="operator-empty-message">
            No schedules have been added to your company yet.
          </p>
        ) : (
          <div className="operator-schedule-table-wrapper">
            <table className="operator-schedule-table">
              <thead>
                <tr>
                  <th>Route</th>
                  <th>Departure</th>
                  <th>Arrival</th>
                  <th>Seats</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>

              <tbody>
                {schedules.map((schedule) => (
                  <tr key={schedule.id}>
                    <td>
                      {schedule.route_details
                        ? `${schedule.route_details.origin} → ${schedule.route_details.destination}`
                        : `Route #${schedule.route}`}
                    </td>

                    <td>{schedule.departure_time}</td>
                    <td>{schedule.arrival_time}</td>
                    <td>{schedule.seat_capacity}</td>

                    {canManage && (
                      <td>
                        <button
                          type="button"
                          className="operator-delete-button"
                          onClick={() => handleDelete(schedule.id)}
                        >
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default OperatorSchedules;
